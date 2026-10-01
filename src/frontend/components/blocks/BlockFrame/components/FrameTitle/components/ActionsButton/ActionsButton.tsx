import React, { useMemo, useContext } from "react";
import classNames from "classnames";
import styles from "./ActionsButton.less";
import { Icon } from "components";
import { IconType } from "enums";
import { Dropdown, MenuProps } from "antd";
import { useI18n } from "hooks";
import { useAppDispatch } from "reducers/store";
import {
  onStartEditBlock,
  onUpdateConfigTime,
} from "reducers/block/blockEditSlice";
import { onShow, onLoadTriggers } from "reducers/block/blockActionSlice";
import { onDeleteBlock, onCloneBlock } from "reducers/block/blockSlice";
import { TimeContext } from "contexts";
import { block } from "utils";
interface ActionsButtonProps {
  // 组件数据
  item: Block.Item;
  onHoverActions: (hover: boolean) => void;
}

// 操作按钮
const ActionsButton = (props: ActionsButtonProps) => {
  const { item, onHoverActions } = props;
  const i18n = useI18n();
  const { startTime, endTime, relativeTime } = useContext(TimeContext);
  const dispatch = useAppDispatch();
  const isLayout = useMemo(() => {
    return block.isLayoutBlock(item.type);
  }, [item.type]);
  // 删除卡片
  const handleRemove = async () => {
    const contentKey = isLayout
      ? "common.block.delete.modal.content"
      : "common.block.delete.modal.simple.content";
    const removeConfirmed = await $.confirm(
      i18n.text("common.block.delete.modal.title"),
      i18n.text(contentKey),
    );
    if (removeConfirmed) {
      dispatch(onDeleteBlock(item));
    }
  };
  const hanldeEditAction = () => {
    dispatch(onLoadTriggers());
    dispatch(onShow(item));
  };
  // 操作菜单
  const menu = useMemo(() => {
    const menuItems: MenuProps["items"] = [
      {
        key: "edit",
        label: i18n.text("common.edit"),
        icon: <Icon type={IconType.EDIT} />,
        extra: "e",
        onClick: () => {
          dispatch(onStartEditBlock(item));
          dispatch(onUpdateConfigTime({ startTime, endTime, relativeTime }));
        },
      },
      {
        key: "clone",
        label: i18n.text("common.clone"),
        icon: <Icon type={IconType.DIFF_ADD} />,
        extra: "c",
        onClick: () => {
          dispatch(onCloneBlock(item));
        },
      },
      {
        key: "rel",
        label: i18n.text("block.menu.action"),
        icon: <Icon type={IconType.ACTION} />,
        extra: "e",
        onClick: () => {
          hanldeEditAction();
        },
      },
      { type: "divider" },
      {
        key: "delete",
        label: i18n.text("common.delete"),
        onClick: () => {
          handleRemove();
        },
        icon: <Icon type={IconType.TRASH} />,
        extra: "r",
      },
    ];
    return menuItems;
  }, [$.toKey(item), i18n.locale, relativeTime, startTime, endTime]);
  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
      }}
      onMouseEnter={() => onHoverActions(true)}
      onMouseLeave={() => onHoverActions(false)}
      className={classNames(styles.container, "operations")}
    >
      <Dropdown
        trigger={["click"]}
        menu={{ items: menu }}
        classNames={{ root: classNames(styles.overlay) }}
      >
        <span>
          <Icon size={12} type={IconType.CHEVRON_DOWN} />
        </span>
      </Dropdown>
    </div>
  );
};

export default ActionsButton;
