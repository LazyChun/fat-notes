import React, { ReactNode, useContext, useEffect, useMemo, useRef } from "react";
import { ErrorFallBack, FrameTitle, EventTags, Slots } from "./components";
import styles from "./BlockFrame.less";
import classNames from "classnames";
import { ErrorBoundary } from "react-error-boundary";
import { block } from "utils";
import { BlockType } from "enums";
import { BlockFrameContext, BlockContext, TimeContext } from "contexts";
import { useSafeState } from "ahooks";
import { When } from "react-if";
import { bindBlockHoverEdit } from "./blockHoverEdit";

interface BlockFrameProps {
  children: ReactNode;
  // 组件数据
  item: Block.Item;
  // 是否是配置状态
  inConfig?: boolean;
  // 隐藏名称
  hideName?: boolean;
  // 是否可移动
  unmovable?: boolean;
}

// 组件Frame
const BlockFrame = (props: BlockFrameProps) => {
  const {
    children,
    item,
    inConfig,
    hideName,
    unmovable: propUnmovable,
  } = props;
  const showTitle = !hideName && item.showTitle;
  const panelStyle = useMemo(() => {
    const style = block.getPanelStyle(item);
    // 标题绝对定位在顶部，高度 32px。配置里的上内边距叠在标题下方
    if (showTitle && style.paddingTop != null) {
      const top = Number(style.paddingTop);
      if (!Number.isNaN(top)) {
        style.paddingTop = top + 32;
      }
    }
    return style;
  }, [
    $.toKey(item.commonOptions),
    $.toKey((item.options as { base?: unknown } | undefined)?.base),
    showTitle,
  ]);
  const hideRelateLabel =
    item.type === BlockType.filter ||
    item.type === BlockType.timeFilter ||
    item.type === BlockType.variable ||
    item.commonOptions?.hideRelateLabel;
  // 是否是布局组件
  const layoutWidget = useMemo(() => {
    return block.isLayoutBlock(item.type);
  }, [item.type]);
  const [loading, setLoading] = useSafeState(false);
  const { readonly } = useContext(BlockContext);
  const time = useContext(TimeContext);
  const canHoverEdit = !inConfig && !readonly;
  const hoverPayloadRef = useRef({ item, time });
  hoverPayloadRef.current = { item, time };
  useEffect(() => {
    if (!canHoverEdit) {
      return;
    }
    return bindBlockHoverEdit(item.id, () => hoverPayloadRef.current);
  }, [canHoverEdit, item.id]);
  const unmovable = useMemo(() => {
    if (propUnmovable) {
      return propUnmovable;
    }
    return readonly;
  }, [propUnmovable, readonly]);
  return (
    <BlockFrameContext.Provider
      value={{ panelBg: panelStyle.backgroundColor, setLoading, loading }}
    >
      <div
        className={styles.shell}
        data-block-hover-edit={canHoverEdit ? item.id : undefined}
      >
        <div
          key={item.id}
          className={classNames(styles.container, {
            [styles.hasName]: showTitle,
            [styles.layoutWidget]: layoutWidget,
          })}
          style={panelStyle}
        >
          <When condition={loading}>
            <div className={styles.loadingWrap}>
              <div className={styles.loadingBar} />
            </div>
          </When>
          {!showTitle && inConfig ? null : (
            <FrameTitle
              item={item}
              hideName={hideName}
              unmovable={unmovable}
              inConfig={inConfig}
            />
          )}
          {hideRelateLabel ? null : (
            <EventTags bConfig={item} inConfig={!!inConfig} />
          )}
          <ErrorBoundary FallbackComponent={ErrorFallBack}>
            {children}
          </ErrorBoundary>
        </div>
        <When condition={!readonly}>
          <Slots bConfig={item} inConfig={inConfig} />
        </When>
      </div>
    </BlockFrameContext.Provider>
  );
};

export default BlockFrame;
