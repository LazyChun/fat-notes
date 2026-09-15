import React, { useEffect } from "react";
import { useI18n } from "hooks";
import { useSafeState } from "ahooks";
import classNames from "classnames";
import { DeleteOutlined } from "@ant-design/icons";
import { Tooltip } from "antd";
import requests from "@/utils/requests";
import styles from "./ChatHistoryList.less";
import { time } from "utils";

export interface ChatSession {
  id: string;
  name: string;
  summary: string;
  createdAt: string;
  updatedAt: string;
}

interface ChatHistoryListProps {
  currentChatId: string | null;
  onSelectChat: (chatId: string) => void;
  onNewChat: () => void;
  visible?: boolean;
}

const ChatHistoryList = ({
  currentChatId,
  onSelectChat,
  onNewChat,
  visible = true,
}: ChatHistoryListProps) => {
  const i18n = useI18n();
  const [sessions, setSessions] = useSafeState<ChatSession[]>([]);
  const [loading, setLoading] = useSafeState(false);
  const [deletingId, setDeletingId] = useSafeState<string | null>(null);

  const loadSessions = async () => {
    if (!visible) return;
    setLoading(true);
    try {
      const resp = await requests.get<ChatSession[]>("/app/agent/chats");
      if (resp.isOk && resp.data) {
        setSessions(resp.data);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSessions();
  }, [visible, currentChatId]);

  const handleDelete = async (e: React.MouseEvent, chatId: string) => {
    e.stopPropagation();
    setDeletingId(chatId);
    try {
      const resp = await requests.delete(`/app/agent/chats/${chatId}`);
      if (resp.isOk) {
        setSessions((prev) => prev.filter((s) => s.id !== chatId));
        if (currentChatId === chatId) {
          onNewChat();
        }
      }
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className={styles.panel}>
      <div className={styles.list}>
        {loading ? (
          <div className={styles.empty}>{i18n.text("common.loading")}</div>
        ) : sessions.length === 0 ? (
          <div className={styles.empty}>{i18n.text("chat.history.empty")}</div>
        ) : (
          sessions.map((session) => (
            <div
              key={session.id}
              className={classNames(
                styles.item,
                currentChatId === session.id ? styles.active : undefined,
              )}
              onClick={() => onSelectChat(session.id)}
            >
              <div className={styles.itemContent}>
                <div className={styles.itemName}>{session.name}</div>
              </div>
              <div className={styles.itemTime}>
                {time.format(session.updatedAt)}
              </div>
              <Tooltip title={i18n.text("common.delete")}>
                <button
                  className={styles.deleteBtn}
                  disabled={deletingId === session.id}
                  onClick={(e) => handleDelete(e, session.id)}
                >
                  <DeleteOutlined />
                </button>
              </Tooltip>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default ChatHistoryList;
