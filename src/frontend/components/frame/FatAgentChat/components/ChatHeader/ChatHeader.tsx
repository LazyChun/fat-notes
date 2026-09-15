import React from "react";
import { useI18n } from "hooks";
import { Tooltip } from "antd";
import {
  HistoryOutlined,
  PlusOutlined,
  CloseOutlined,
  FullscreenOutlined,
  FullscreenExitOutlined,
} from "@ant-design/icons";
import styles from "./ChatHeader.less";

interface ChatHeaderProps {
  onClear: () => void;
  onToggleHistory: () => void;
  onNewChat: () => void;
  onCloseSidebar: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  isZoomedIn: boolean;
  showHistory: boolean;
}

const ChatHeader = ({
  onClear,
  onToggleHistory,
  onNewChat,
  onCloseSidebar,
  onZoomIn,
  onZoomOut,
  isZoomedIn,
  showHistory,
}: ChatHeaderProps) => {
  const i18n = useI18n();
  return (
    <div className={styles.header}>
      <div className={styles.title}>
        <span className={styles.titleIcon}>✦</span>
        <span>{i18n.text("chat.header.title")}</span>
      </div>
      <div className={styles.actions}>
        <Tooltip title={i18n.text("chat.input.newChat")}>
          <button className={styles.actionBtn} onClick={onNewChat}>
            <PlusOutlined />
          </button>
        </Tooltip>
        <Tooltip title={i18n.text("chat.header.history")}>
          <button
            className={`${styles.actionBtn} ${showHistory ? styles.active : ""}`}
            onClick={onToggleHistory}
          >
            <HistoryOutlined />
          </button>
        </Tooltip>
        {isZoomedIn ? (
          <Tooltip title="Restore Secondary Side Bar">
            <button className={styles.actionBtn} onClick={onZoomOut}>
              <FullscreenExitOutlined />
            </button>
          </Tooltip>
        ) : (
          <Tooltip title="Maximize Secondary Side Bar">
            <button className={styles.actionBtn} onClick={onZoomIn}>
              <FullscreenOutlined />
            </button>
          </Tooltip>
        )}
        <Tooltip title={i18n.text("chat.header.closeSidebar")}>
          <button className={styles.actionBtn} onClick={onCloseSidebar}>
            <CloseOutlined />
          </button>
        </Tooltip>
      </div>
    </div>
  );
};

export default ChatHeader;
