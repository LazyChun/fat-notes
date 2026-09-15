import React, { useRef } from "react";
import styles from "./TabItem.less";
import classnames from "classnames";
import { Icon, Tip } from "components";
import { IconType } from "enums";
import { onCloseTab, onActiveTab } from "reducers/frame/workSlice";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { useI18n } from "hooks";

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
  // 关闭tab
  const handleCloseTab = (panelId: string, tabId: string) => {
    dispatch(onCloseTab({ panelId, tabId }));
  };
  // 激活tab
  const handleActiveTab = (tabId: string) => {
    dispatch(onActiveTab({ panelId, tabId }));
  };

  const inEditTabs = useAppSelector((state) => state.board.inEditTabs);
  // 是否是处于编辑状态
  const inEdit = inEditTabs.includes(page?.id);
  // 当前tab也是否是激活的的tab
  const isActive = panel.activeTabId === page?.id;

  return (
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
      })}
    >
      <div className={classnames(styles.tabName, { [styles.inEdit]: inEdit })}>
        <Tip
          placement={"bottom"}
          text={
            inEdit
              ? i18n.text("frame.tab.name", { tabName: tab?.name })
              : tab?.name
          }
          hideArrow
        >
          {tab?.name}
        </Tip>
      </div>

      <Icon
        className="tabCloseBtn"
        size={12}
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
          handleCloseTab(panelId, page.id);
        }}
        button={true}
        type={IconType.CLOSE}
      />
    </div>
  );
};

export default TabItem;
