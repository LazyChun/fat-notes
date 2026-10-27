import React from "react";
import { Image, Modal, Space } from "antd";
import { useI18n } from "hooks";
import styles from "./UserMessageBubble.less";
import { Icon, Tip } from "components";
import { IconType } from "enums";
import { getServerBase } from "@/utils/serverInfo";
import type { RetryMessageHandler } from "../../ChatMessageList";

interface UserMessageBubbleProps {
  message: Agent.ChatMessage;
  onDelete?: (messageId: string) => void;
  onRetry?: RetryMessageHandler;
}

const UserMessageBubble = ({
  message,
  onDelete,
  onRetry,
}: UserMessageBubbleProps) => {
  const i18n = useI18n();

  const getImageUrl = (cacheKey: string, ext: string) => {
    return `${getServerBase()}/app/cache/readCacheImageByKey?cacheKey=${cacheKey}&ext=${encodeURIComponent(ext)}`;
  };

  const handleDelete = () => {
    if (!onDelete || !message.id) return;

    Modal.confirm({
      title: i18n.text("common.delete"),
      content: i18n.text("chat.delete.confirm"),
      okText: i18n.text("common.ok"),
      cancelText: i18n.text("common.cancel"),
      onOk: () => {
        onDelete(message.id!);
      },
    });
  };

  const handleRetry = () => {
    if (onRetry && message.content) {
      onRetry(message);
    }
  };

  const handleRetryMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    handleRetry();
  };

  const hasImages = message.images && message.images.length > 0;
  const hasContent = message.content && !message.loading && !message.error;
  const hasRefs = message.refs && message.refs.length > 0;

  return (
    <div className={styles.bubbleWrapper}>
      <div className={styles.actions}>
        {!message.loading && (
          <Space>
            {onRetry && message.content && (
              <Tip
                text={
                  <span
                    className={styles.retryTip}
                    onMouseDown={handleRetryMouseDown}
                  >
                    {i18n.text("chat.retry")}
                  </span>
                }
              >
                <span onMouseDown={handleRetryMouseDown}>
                  <Icon
                    size={14}
                    button
                    type={IconType.REFRESH}
                    onClick={handleRetry}
                  ></Icon>
                </span>
              </Tip>
            )}
            {onDelete && (
              <Tip text={i18n.text("common.delete")}>
                <Icon
                  size={14}
                  button
                  type={IconType.TRASH}
                  onClick={handleDelete}
                ></Icon>
              </Tip>
            )}
          </Space>
        )}
      </div>
      <div className={styles.bubble}>
        {hasRefs && (
          <div className={styles.refsRow}>
            {message.refs!.map((r) => (
              <span
                key={r.id}
                className={`${styles.refChip} ${styles[`refChip_${r.type}`] || ""}`}
                title={r.label}
              >
                @{r.label}
              </span>
            ))}
          </div>
        )}
        {hasImages && (
          <div className={styles.imageGrid}>
            {message.images?.map((img, idx) => (
              <Image
                key={`${img.cacheKey}-${idx}`}
                src={getImageUrl(img.cacheKey, img.ext)}
                className={styles.messageImage}
                preview={{
                  mask: <span className={styles.previewMask}>🔍</span>,
                }}
              />
            ))}
          </div>
        )}
        {hasContent && <pre className={styles.content}>{message.content}</pre>}
      </div>
    </div>
  );
};

export default UserMessageBubble;
