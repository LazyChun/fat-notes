import React from "react";
import { Image } from "antd";
import {
  LoadingOutlined,
  CopyOutlined,
  CheckOutlined,
  DeleteOutlined,
} from "@ant-design/icons";
import { useSafeState } from "ahooks";
import { useI18n } from "hooks";
import { MarkdownRenderer, ThinkingSteps } from "./components";
import styles from "./AgentMessageBubble.less";
import { getServerBase } from "@/utils/serverInfo";

interface AgentMessageBubbleProps {
  message: Agent.ChatMessage;
  onDelete?: (messageId: string) => void;
}

const AgentMessageBubble = ({ message, onDelete }: AgentMessageBubbleProps) => {
  const i18n = useI18n();
  const [copied, setCopied] = useSafeState(false);

  const handleCopy = () => {
    if (!message.content) return;
    navigator.clipboard.writeText(message.content).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleDelete = () => {
    if (onDelete && message.id) {
      onDelete(message.id);
    }
  };

  const getImageUrl = (cacheKey: string, ext: string) => {
    return `${getServerBase()}/app/cache/readCacheImageByKey?cacheKey=${cacheKey}&ext=${encodeURIComponent(ext)}`;
  };

  const hasImages = message.images && message.images.length > 0;
  const hasContent = message.content && !message.error;
  const hasThinkingSteps =
    message.thinkingSteps && message.thinkingSteps.length > 0;
  const isStreaming = message.loading && message.content;

  return (
    <div className={styles.bubbleWrapper}>
      <div
        className={`${styles.bubble} ${message.error ? styles.errorBubble : ""}`}
      >
        {message.error ? (
          <span className={styles.errorText}>{message.error}</span>
        ) : (
          <>
            {hasThinkingSteps && (
              <ThinkingSteps
                steps={message.thinkingSteps!}
                isStreaming={!!message.loading}
              />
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
            {hasContent && <MarkdownRenderer content={message.content!} />}
            {message.loading && (
              <span className={styles.loadingDots}>
                <LoadingOutlined className={styles.loadingIcon} />
                <span>{i18n.text("chat.thinking")}</span>
              </span>
            )}
          </>
        )}
      </div>
      <div className={styles.actions}>
        {!message.loading && !message.error && message.content && (
          <button
            className={styles.copyBtn}
            onClick={handleCopy}
            title={i18n.text("common.copy")}
          >
            {copied ? (
              <CheckOutlined style={{ color: "#52c41a" }} />
            ) : (
              <CopyOutlined />
            )}
          </button>
        )}
        {onDelete && !message.loading && (
          <button
            className={styles.deleteBtn}
            onClick={handleDelete}
            title={i18n.text("common.delete")}
          >
            <DeleteOutlined />
          </button>
        )}
      </div>
    </div>
  );
};

export default AgentMessageBubble;
