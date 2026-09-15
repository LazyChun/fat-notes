import React from "react";
import { Tooltip } from "antd";
import { SendOutlined, StopOutlined, PictureOutlined } from "@ant-design/icons";
import classNames from "classnames";
import { useI18n } from "hooks";
import styles from "./ChatToolbar.less";

interface ChatToolbarProps {
  loading: boolean;
  supportsImages: boolean;
  value: string;
  hasImages: boolean;
  onImageUpload: () => void;
  onSend: () => void;
  onStop: () => void;
}

const ChatToolbar: React.FC<ChatToolbarProps> = ({
  loading,
  supportsImages,
  value,
  hasImages,
  onImageUpload,
  onSend,
  onStop,
}) => {
  const i18n = useI18n();

  const canSend = value.trim() || hasImages;

  return (
    <div className={styles.toolbar}>
      <div className={styles.toolbarLeft}>
        {supportsImages && (
          <Tooltip title={i18n.text("chat.input.uploadImage")}>
            <button className={styles.toolBtn} onClick={onImageUpload}>
              <PictureOutlined />
            </button>
          </Tooltip>
        )}
      </div>
      <div className={styles.toolbarRight}>
        {loading ? (
          <Tooltip title={i18n.text("chat.input.stop")}>
            <button
              className={classNames(styles.sendBtn, styles.stopBtn)}
              onClick={onStop}
            >
              <StopOutlined />
            </button>
          </Tooltip>
        ) : (
          <Tooltip title={`${i18n.text("chat.input.send")} (Enter)`}>
            <button
              className={classNames(
                styles.sendBtn,
                !canSend ? styles.sendDisabled : undefined,
              )}
              onClick={onSend}
              disabled={!canSend}
            >
              <SendOutlined />
            </button>
          </Tooltip>
        )}
      </div>
    </div>
  );
};

export default ChatToolbar;
