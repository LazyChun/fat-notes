import React, { useRef, useState } from "react";
import styles from "./TabItem.less";
import classnames from "classnames";
import { Icon, Tip } from "components";
import { IconType } from "enums";
import { onCloseTab, onCloseTabs, onActiveTab } from "reducers/frame/workSlice";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { useI18n } from "hooks";
import { Dropdown, MenuProps } from "antd";

interface TabItemProps {
  page: WorkFrameState.Page;
  tab?: Book.PageInfo;
  // 分割面板
  panel: WorkFrameState.SplitPanel;
  draggable?: boolean;
  isDragging?: boolean;
  isDragOver?: boolean;
  onDragStart?: React.DragEventHandler<HTMLDivElement>;
  onDragEnter?: React.DragEventHandler<HTMLDivElement>;
  onDragOver?: React.DragEventHandler<HTMLDivElement>;
  onDrop?: React.DragEventHandler<HTMLDivElement>;
  onDragEnd?: React.DragEventHandler<HTMLDivElement>;
}

// 页签单项
const TabItem = (props: TabItemProps) => {
  const {
    tab,
    page,
    panel,
    draggable,
    isDragging,
    isDragOver,
    onDragStart,
    onDragEnter,
    onDragOver,
    onDrop,
    onDragEnd,
  } = props;
  // 面板id
  const panelId = panel.id;
  const dispatch = useAppDispatch();
  const i18n = useI18n();
  const ignoreClickRef = useRef(false);
  const [menuOpen, setMenuOpen] = useState(false);
  // 关闭tab
  const handleCloseTab = (tabId: string) => {
    dispatch(onCloseTab({ panelId, tabId }));
  };
  const handleCloseTabs = (tabIds: string[]) => {
    if (!tabIds.length) return;
    dispatch(onCloseTabs({ panelId, tabIds }));
  };
  // 激活tab
  const handleActiveTab = (tabId: string) => {
    dispatch(onActiveTab({ panelId, tabId }));
  };

  const inEditTabs = useAppSelector((state) => state.board.inEditTabs);
  const dirtyBoardIds = useAppSelector((state) => state.board.dirtyBoardIds);
  // 是否是处于编辑状态
  const inEdit = inEditTabs.includes(page?.id);
  // 文件内容相对上次加载或保存有未提交修改
  const isDirty = Boolean(
    page?.boardId && dirtyBoardIds.includes(page.boardId),
  );
  // 当前tab也是否是激活的的tab
  const isActive = panel.activeTabId === page?.id;
  const tabTip = isDirty
    ? i18n.text("frame.tab.unsaved", { tabName: tab?.name || "" })
    : inEdit
      ? i18n.text("frame.tab.name", { tabName: tab?.name || "" })
      : tab?.name;

  const tabIndex = panel.tabs.findIndex((item) => item.id === page.id);
  const hasOthers = panel.tabs.length > 1;
  const hasRight = tabIndex >= 0 && tabIndex < panel.tabs.length - 1;
  const savedTabIds = panel.tabs
    .filter((item) => !dirtyBoardIds.includes(item.boardId))
    .map((item) => item.id);
  const hasSaved = savedTabIds.length > 0;

  const menuItems: MenuProps["items"] = [
    {
      key: "close",
      label: i18n.text("workbench.tabs.close"),
      onClick: () => handleCloseTab(page.id),
    },
    {
      key: "closeOthers",
      label: i18n.text("workbench.tabs.closeOthers"),
      disabled: !hasOthers,
      onClick: () =>
        handleCloseTabs(
          panel.tabs.filter((item) => item.id !== page.id).map((item) => item.id),
        ),
    },
    {
      key: "closeToTheRight",
      label: i18n.text("workbench.tabs.closeToTheRight"),
      disabled: !hasRight,
      onClick: () =>
        handleCloseTabs(panel.tabs.slice(tabIndex + 1).map((item) => item.id)),
    },
    {
      key: "closeSaved",
      label: i18n.text("workbench.tabs.more.closeSaved"),
      disabled: !hasSaved,
      extra: "Ctrl+K U",
      onClick: () => handleCloseTabs(savedTabIds),
    },
    {
      key: "closeAll",
      label: i18n.text("workbench.tabs.more.closeAll"),
      extra: "Ctrl+K W",
      onClick: () => handleCloseTabs(panel.tabs.map((item) => item.id)),
    },
  ];

  return (
    <Dropdown
      trigger={["contextMenu"]}
      classNames={{ root: styles.menuOverlay }}
      menu={{ items: menuItems }}
      open={menuOpen}
      onOpenChange={(open) => {
        setMenuOpen(open);
        if (open) {
          handleActiveTab(page.id);
        }
      }}
      destroyOnHidden
    >
      <div
        data-tab-id={page.id}
        draggable={draggable}
        onDragStart={(e) => {
          ignoreClickRef.current = true;
          onDragStart?.(e);
        }}
        onDragEnter={onDragEnter}
        onDragOver={onDragOver}
        onDrop={onDrop}
        onDragEnd={(e) => {
          requestAnimationFrame(() => {
            ignoreClickRef.current = false;
          });
          onDragEnd?.(e);
        }}
        onClick={() => {
          if (ignoreClickRef.current) return;
          handleActiveTab(page?.id);
        }}
        className={classnames(styles.container, {
          [styles.activeTab]: isActive,
          [styles.dragging]: isDragging,
          [styles.dragOver]: isDragOver,
          [styles.dirty]: isDirty,
        })}
      >
        <div className={classnames(styles.tabName, { [styles.inEdit]: inEdit })}>
          <Tip
            placement={"bottom"}
            text={tabTip}
            hideArrow
            noTipWhen={menuOpen}
          >
            {tab?.name}
          </Tip>
        </div>

        <div className={styles.tabAction}>
          {isDirty ? (
            <span className={styles.dirtyDot} title={tabTip} />
          ) : null}
          <Icon
            className="tabCloseBtn"
            size={12}
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
              handleCloseTab(page.id);
            }}
            button={true}
            type={IconType.CLOSE}
          />
        </div>
      </div>
    </Dropdown>
  );
};

export default TabItem;
