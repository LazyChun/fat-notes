import React, { useContext } from "react";
import styles from "./MenuItem.less";
import { Icon, Tip } from "components";
import { IconType } from "enums";
import { Else, If, Then, When } from "react-if";
import classNames from "classnames";
import { useI18n } from "hooks";
import { BlockActionsContext, MsgContext } from "contexts";
import { omit } from "lodash";
import { useSafeState } from "ahooks";
import { onAddToEventItem } from "reducers/frame/eventSlice";
import { onSwitchScenePage } from "reducers/frame/sceneSlice";
import { useAppDispatch } from "reducers/store";
import { basic } from "utils";

interface MenuItemProps {
  item: BlockAction.ActionTreeNode;
  onHover: (id: string) => void;
  hoverValue: string;
  hasChildren: boolean;
  drillEventItem?: EventAction.EventItem;
}

const MenuItem = (props: MenuItemProps) => {
  const { item, onHover, hoverValue, hasChildren, drillEventItem } = props;

  const i18n = useI18n();
  const isHovered = item.id === hoverValue;
  const { cBlock, onClose, actionState } = useContext(BlockActionsContext);
  const { clientId } = useContext(MsgContext);
  const [loading, setLoading] = useSafeState(false);
  const dispatch = useAppDispatch();
  const handleHover = () => {
    if (item.id !== hoverValue) {
      onHover(item.id);
    }
  };
  // 点击事件
  const hanldeClick = async () => {
    if (!item.enable || item.validError || loading) {
      return;
    }
    if (item.actionId === "drill") {
      if (item.parentId) {
        // 点击下钻维度下钻
        if (!drillEventItem) {
          const dEventItem: EventAction.EventItem = {
            id: basic.uuid(),
            boardId: cBlock.boardId,
            type: "drill",
            fromBlockId: cBlock.id,
            toBlockId: cBlock.id,
            actionId: item.id,
            params: {
              ...actionState.data,
              drillDimensions: [{ name: item.name, dsColId: item.id }],
            },
          };
          dispatch(onAddToEventItem(dEventItem));
        } else {
          const oldDrillDimensions =
            drillEventItem.params?.drillDimensions || [];
          const newEventItem: EventAction.EventItem = {
            ...drillEventItem,
            params: {
              ...actionState.data,
              drillDimensions: oldDrillDimensions
                .filter((d) => d.dsColId !== item.id)
                .concat({ name: item.name, dsColId: item.id }),
            },
          };
          dispatch(onAddToEventItem(newEventItem));
        }
      }
      return;
    }

    if (item.actionId === "linkTo") {
      const link = item.link;
      const linkUrl = link.url;
      if (linkUrl) {
        switch (link?.displayWay) {
          case "inBrowser":
            $.open(linkUrl);
            break;
          case "currentPage":
            $.push(linkUrl);
            break;
          case "newPage":
            break;
          case "drawer":
            break;
          case "modal":
            break;
        }
      }

      console.log("item==============================>>>>", item);
      return;
    }

    if (item.actionId === "switchScene") {
      // 切换场景页面 纯前端行为 直接写入运行时状态
      const payload = item.switchScene;
      if (payload?.sceneBlockId && payload?.boxId) {
        dispatch(
          onSwitchScenePage({
            blockId: payload.sceneBlockId,
            boxId: payload.boxId,
          }),
        );
        onClose();
      }
      return;
    }
    setLoading(true);
    const resp = await $.post("app/action/executeAction", {
      blockId: cBlock.id,
      boardId: cBlock.boardId,
      action: omit(item, "children"),
      clientId: clientId,
      params: { ...actionState.data },
    });
    if (resp.isOk) {
      onClose();
      console.log("已发送事件");
    } else {
      $.error(resp.message);
    }
    setLoading(false);
  };
  return (
    <div
      className={classNames(styles.container, {
        [styles.hovered]: isHovered,
        [styles.validError]: !!item.validError,
      })}
      onMouseEnter={() => handleHover()}
      onClick={hanldeClick}
    >
      <If condition={!!item.validError}>
        <Then>
          <Tip
            text={i18n.text("action.menu.validError.hint", {
              error: item.validError,
            })}
          >
            <div className={styles.name}>{item.name}</div>
          </Tip>
        </Then>
        <Else>
          <div
            className={classNames(
              item.enable ? styles.name : styles.nameDisabled,
            )}
          >
            {item.name}
          </div>
        </Else>
      </If>

      <div className={styles.iconWrap}>
        <When condition={hasChildren}>
          <Icon type={IconType.CHEVRON_RIGHT} size={16} />
        </When>
      </div>
    </div>
  );
};

export default MenuItem;
