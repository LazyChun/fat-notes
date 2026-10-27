import React, { useEffect, useRef } from "react";
import classNames from "classnames";
import styles from "./ChatMessageList.less";
import { UserOutlined, RobotOutlined } from "@ant-design/icons";
import { UserMessageBubble, AgentMessageBubble } from "./components";

export type RetryMessageHandler = (message: Agent.ChatMessage) => void;

interface ChatMessageListProps {
  messages: Agent.ChatMessage[];
  chatId?: string;
  onDeleteMessage?: (messageId: string) => void;
  onRetryMessage?: RetryMessageHandler;
}

const ChatMessageList = ({
  messages,
  chatId,
  onDeleteMessage,
  onRetryMessage,
}: ChatMessageListProps) => {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleDelete = (messageId: string) => {
    if (onDeleteMessage) {
      onDeleteMessage(messageId);
    }
  };

  const handleRetry: RetryMessageHandler = (message) => {
    if (onRetryMessage) {
      onRetryMessage(message);
    }
  };

  return (
    <div className={styles.list}>
      {messages.map((msg) => (
        <div
          key={msg.id}
          className={classNames(
            styles.messageRow,
            msg.role === "user" ? styles.userRow : styles.assistantRow,
          )}
        >
          <div
            className={classNames(
              styles.avatar,
              msg.role === "user" ? styles.userAvatar : styles.assistantAvatar,
            )}
          >
            {msg.role === "user" ? <UserOutlined /> : <RobotOutlined />}
          </div>
          <div className={styles.bubbleWrapper}>
            {msg.role === "user" ? (
              <UserMessageBubble
                message={msg}
                onDelete={handleDelete}
                onRetry={handleRetry}
              />
            ) : (
              <AgentMessageBubble message={msg} onDelete={handleDelete} />
            )}
          </div>
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
};

export default ChatMessageList;
