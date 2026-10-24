import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  CSSProperties,
} from "react";
import styles from "./Group.less";
import classNames from "classnames";
import { BlockFrame, BlocksBox } from "../";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { isEqual } from "lodash";
import { block, basic } from "utils";
import { Space } from "antd";
import { Icon } from "components";
import { IconType } from "enums";
import { onUpdateBlock, onUpdateBlocks } from "reducers/board/boardSlice";
import { When } from "react-if";
import { MulitHighLight } from "components";
import { BlockContext } from "contexts";
import { useBoardVariables } from "hooks";
import { replaceBoardVariables } from "@/utils/boardVariable";

interface GroupProps {
  item: Block.Item;
  inConfig?: boolean;
}

const Group = (props: GroupProps) => {
  const { item, inConfig } = props;
  const boardId = item.boardId;
  const { readonly, rowHeight } = useContext(BlockContext);
  const board = useAppSelector(
    (state) => state.board?.boards?.find((b) => b.id === boardId),
    isEqual,
  );
  const allWidgets = useMemo(() => board?.blocks || [], [board?.blocks]);
  const isBoardLevel = useMemo(
    () => block.filterBoardBlocks(allWidgets).some((w) => w.id === item.id),
    [allWidgets, item.id],
  );
  const dispatch = useAppDispatch();
  const group = item.options?.group;
  const expand = !!group?.expand;
  const showContent = expand || !!inConfig;
  const headerRows = block.getGroupHeaderRows();
  const fallbackBoxIdRef = useRef(basic.uuid());
  const box = group?.box?.id
    ? group.box
    : {
        id: fallbackBoxIdRef.current,
        blocks: group?.box?.blocks || [],
      };
  const variableValues = useBoardVariables(item.boardId);
  const showName = item.showTitle;
  const base = item.commonOptions;
  const titleHightLight = base?.titleHighLight || [];

  const headerStyle = useMemo(() => {
    return block.getHeaderStyle(item);
  }, [$.toKey(item.options?.group?.headerStyle)]);

  const titleStyle = useMemo(() => {
    const style: CSSProperties = {};
    if (base?.titleBold) {
      style.fontWeight = "bold";
    }
    if (base?.titleItalic) {
      style.fontStyle = "italic";
    }
    if (base?.titleColor) {
      style.color = base.titleColor;
    }
    return style;
  }, [base?.titleBold, base?.titleItalic, base?.titleColor]);

  const mergeWidgetUpdates = useCallback(
    (updates: Block.Item[]) => {
      if (!updates.length) {
        return;
      }
      dispatch(
        onUpdateBlocks(
          allWidgets.map((blockItem) => {
            const nextItem = updates.find((w) => w.id === blockItem.id);
            return nextItem || blockItem;
          }),
        ),
      );
    },
    [allWidgets, dispatch],
  );

  const buildGroupHeightUpdates = useCallback(
    (
      nextItem: Block.Item,
      nextExpand: boolean,
      nextBox?: BlockOptions.ItemsBox,
    ) => {
      const nextGroup = nextItem.options?.group;
      const contentRows = block.calcGroupContentRows(
        allWidgets,
        nextBox || nextGroup?.box,
      );
      const prevH = Number(item.layout?.h || headerRows);
      const nextExpandedH = nextExpand
        ? block.resolveGroupExpandedHeight(contentRows, nextGroup?.expandedH)
        : block.saveGroupExpandedHeight(prevH, nextGroup?.expandedH);
      const nextH = nextExpand
        ? nextExpandedH
        : block.calcGroupTotalHeight(false, contentRows);
      const groupUpdate: Block.Item = {
        ...nextItem,
        options: {
          ...nextItem.options,
          group: {
            ...nextGroup,
            expand: nextExpand,
            expandedH: nextExpandedH,
            box: nextBox || nextGroup?.box,
            headerStyle:
              nextGroup?.headerStyle || block.getDefaultGroupHeaderStyle(),
          },
        },
        layout: {
          ...nextItem.layout,
          w: isBoardLevel
            ? (nextItem.layout?.w ?? item.layout?.w ?? 24)
            : (nextItem.layout?.w ?? item.layout?.w ?? 1),
          h: nextH,
        },
      };
      if (prevH === nextH) {
        return [groupUpdate];
      }
      if (!isBoardLevel) {
        return [groupUpdate];
      }
      return [
        groupUpdate,
        ...block.applyGroupHeightShift(allWidgets, groupUpdate, prevH, nextH),
      ];
    },
    [allWidgets, headerRows, isBoardLevel, item],
  );

  const handleUpdateBox = (nextBox: BlockOptions.ItemsBox) => {
    const nextItem: Block.Item = {
      ...item,
      options: {
        ...item?.options,
        group: {
          ...item?.options?.group,
          expand: !!group?.expand,
          box: nextBox,
          headerStyle:
            item.options?.group?.headerStyle ||
            block.getDefaultGroupHeaderStyle(),
        },
      },
    };
    if (!expand) {
      dispatch(onUpdateBlock(nextItem));
      return;
    }
    mergeWidgetUpdates(buildGroupHeightUpdates(nextItem, true, nextBox));
  };

  const handleExpand = (nextExpand: boolean) => {
    if (readonly || nextExpand === expand) {
      return;
    }
    const nextItem: Block.Item = {
      ...item,
      options: {
        ...item?.options,
        group: {
          ...item?.options?.group,
          expand: nextExpand,
          box,
          headerStyle:
            item.options?.group?.headerStyle ||
            block.getDefaultGroupHeaderStyle(),
        },
      },
    };
    mergeWidgetUpdates(buildGroupHeightUpdates(nextItem, nextExpand, box));
  };

  const childPosKey = useMemo(() => {
    return $.toKey(
      (box?.blocks || []).map((rel) => {
        const child = allWidgets.find((w) => w.id === rel.id);
        return child?.layout;
      }),
    );
  }, [allWidgets, box?.blocks]);

  useEffect(() => {
    if (group?.box?.id && group?.headerStyle) {
      return;
    }
    dispatch(
      onUpdateBlock({
        ...item,
        options: {
          ...item.options,
          group: {
            expand: group?.expand ?? false,
            expandedH: group?.expandedH,
            box,
            headerStyle:
              group?.headerStyle || block.getDefaultGroupHeaderStyle(),
          },
        },
      }),
    );
  }, [item.id]);

  useEffect(() => {
    if (!isBoardLevel) {
      return;
    }
    if (!expand) {
      const updates = buildGroupHeightUpdates(item, false, box);
      const groupUpdate = updates.find((w) => w.id === item.id);
      const nextH = Number(groupUpdate?.layout?.h);
      const currentH = Number(item.layout?.h);
      if (
        !groupUpdate ||
        !Number.isFinite(nextH) ||
        (nextH === currentH && updates.length <= 1)
      ) {
        return;
      }
      mergeWidgetUpdates(updates);
      return;
    }
    const contentRows = block.calcGroupContentRows(allWidgets, box);
    const minRequiredH = block.resolveGroupExpandedHeight(
      contentRows,
      group?.expandedH,
    );
    const currentH = Number(item.layout?.h);
    if (!Number.isFinite(minRequiredH) || currentH >= minRequiredH) {
      return;
    }
    mergeWidgetUpdates(buildGroupHeightUpdates(item, true, box));
  }, [childPosKey, expand, isBoardLevel]);

  return (
    <BlockFrame item={item} hideName={true} inConfig={inConfig}>
      <div className={classNames(styles.group)}>
        <div
          className={styles.header}
          style={{
            ...headerStyle,
            minHeight: headerRows * rowHeight,
          }}
        >
          <Space style={{ zIndex: 2 }}>
            <div className={styles.icon}>
              <Icon
                type={expand ? IconType.CHEVRON_DOWN : IconType.CHEVRON_RIGHT}
                onClick={() => handleExpand(!expand)}
                size={16}
                button
              />
            </div>
            <When condition={showName}>
              <div className={classNames(styles.title)} style={titleStyle}>
                <MulitHighLight
                  highLightFontWeight={base?.titleBold ? 800 : 600}
                  items={titleHightLight}
                >
                  {replaceBoardVariables(
                    item.title || item.defaultTitle || "--",
                    variableValues,
                  )}
                </MulitHighLight>
              </div>
            </When>
          </Space>
        </div>
        <div
          className={classNames(styles.content, {
            [styles.contentHidden]: !showContent,
          })}
        >
          <BlocksBox
            cols={item.layout?.w || 24}
            boardId={item.boardId}
            blockId={item.id}
            box={box}
            onUpdateBox={handleUpdateBox}
            inConfig={inConfig}
            excludeCollapsedGroupIds={[item.id]}
          />
        </div>
      </div>
    </BlockFrame>
  );
};

export default Group;
