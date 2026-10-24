import React, { useEffect, useMemo, useContext, useState } from "react";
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
import { action as aUtils, block } from "utils";
import { subscribe } from "@/pluginSdk/registry";
interface ActionsButtonProps {
  // 组件数据
  item: Block.Item;
}

// 操作按钮
const ActionsButton = (props: ActionsButtonProps) => {
  const { item } = props;
  const i18n = useI18n();
  const { startTime, endTime, relativeTime } = useContext(TimeContext);
  const dispatch = useAppDispatch();
  const isLayout = useMemo(() => {
    return block.isLayoutBlock(item.type);
  }, [item.type]);
  const [registryVersion, setRegistryVersion] = useState(0);
  useEffect(() => {
    const disposable = subscribe(() => setRegistryVersion((v) => v + 1));
    return () => disposable.dispose();
  }, []);
  // 没有可配置事件的卡片（功能卡片，以及文本、图片等同类卡片）不显示事件菜单。插件卡片注册了 actionIds 时仍显示
  const showActionMenu = useMemo(() => {
    return aUtils.supportsActions(item.type);
  }, [item.type, registryVersion]);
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
      ...(showActionMenu
        ? [
            {
              key: "rel",
              label: i18n.text("block.menu.action"),
              icon: <Icon type={IconType.ACTION} />,
              extra: "e",
              onClick: () => {
                hanldeEditAction();
              },
            },
          ]
        : []),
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
  }, [
    $.toKey(item),
    i18n.locale,
    relativeTime,
    startTime,
    endTime,
    showActionMenu,
  ]);
  return (
    <div
      onMouseDown={(e) => {
        // 阻止冒泡到 GridStack 拖动手柄，避免点菜单时开始拖拽
        e.stopPropagation();
      }}
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
      }}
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
