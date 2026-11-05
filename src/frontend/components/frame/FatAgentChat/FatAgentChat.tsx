import React, { useEffect, useRef, useMemo, useCallback } from "react";
import styles from "./FatAgentChat.less";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { fetchAiConf } from "reducers/settings/aiSlice";
import { onLayoutShow, onChatZoom } from "reducers/frame/frameSlice";
import {
  setSelectedModelId,
  setMessages,
  addMessages,
  updateMessage,
  setLoading,
  setCurrentChatId,
  setShowHistory,
  clearMessages,
  deleteMessage as deleteAgentMessage,
  setInputValue,
  setInputDoc,
  clearPendingImages,
  addPendingImage,
} from "reducers/agent/agentSlice";
import {
  ChatEmpty,
  ChatMessageList,
  ChatInput,
  ChatHeader,
  ChatHistoryList,
} from "./components";
import type { PendingImage } from "reducers/agent/agentSlice";
import { contentToInputDoc, type ChatRef } from "./types";
import type { RetryMessageHandler } from "./components/ChatMessageList/ChatMessageList";
import requests from "@/utils/requests";
import classNames from "classnames";
import { message } from "antd";
import { selectActiveBoardId } from "../BigScreen/activeBoard";

export interface FatAgentChatProps {}

// Agent 对话框
const FatAgentChat = (_props: FatAgentChatProps) => {
  const dispatch = useAppDispatch();
  const { models, loading: modelsLoading } = useAppSelector(
    (state) => state.ai,
  );
  const { selectedModelId, messages, loading, currentChatId, showHistory } =
    useAppSelector((state) => state.agent);
  const didFetchRef = useRef(false);

  // 初始化时加载模型列表
  useEffect(() => {
    if (didFetchRef.current) return;
    if (models.length > 0) return;
    if (modelsLoading) return;
    didFetchRef.current = true;
    dispatch(fetchAiConf());
  }, [dispatch, models.length, modelsLoading]);

  const defaultModelId = useMemo(() => {
    const def = models.find((m) => m.isDefault);
    return def?.id || models[0]?.id || "";
  }, [models]);

  const isZoomedIn = useAppSelector((state) => state.frame.chatZoomedIn);
  const activeBoardId = useAppSelector(selectActiveBoardId);
  const activeCatalog = useAppSelector((state) => state.book.activeCatalog);
  const pageInfos = useAppSelector((state) => state.book.pageInfos);
  const abortRef = useRef<AbortController | null>(null);

  // 打开中的页签优先，否则用目录里选中的文件
  const activeFile = useMemo(() => {
    const opened =
      activeBoardId && activeBoardId !== "new" ? activeBoardId : "";
    const selected =
      activeCatalog && activeCatalog !== "new" ? activeCatalog : "";
    const id = opened || selected;
    if (!id) return undefined;
    const info = pageInfos.find((item) => item.id === id);
    return { id, name: info?.name || "" };
  }, [activeBoardId, activeCatalog, pageInfos]);

  // 当默认模型加载出来时设置
  const handleModelChange = useCallback(
    (id: string) => {
      dispatch(setSelectedModelId(id));
    },
    [dispatch],
  );

  useEffect(() => {
    if (!selectedModelId && defaultModelId) {
      dispatch(setSelectedModelId(defaultModelId));
    }
  }, [defaultModelId, selectedModelId, dispatch]);

  const handleSend = async (
    content: string,
    images: PendingImage[],
    refs: ChatRef[] = [],
  ) => {
    const modelId = selectedModelId || defaultModelId;
    if (!modelId) return;

    const userMsg: Agent.ChatMessage = {
      id: Date.now().toString(),
      role: "user",
      content,
      images: images.length > 0 ? images : undefined,
      refs: refs.length > 0 ? refs : undefined,
    };
    const assistantMsg: Agent.ChatMessage = {
      id: (Date.now() + 1).toString(),
      role: "assistant",
      content: "",
      loading: true,
    };

    dispatch(addMessages([userMsg, assistantMsg]));
    dispatch(setLoading(true));

    const abort = new AbortController();
    abortRef.current = abort;

    let accumulatedContent = "";
    let accumulatedThinking = "";
    let currentToolCallName = "";
    let currentToolCallArgs = "";
    const thinkingSteps: Agent.ThinkingStep[] = [];
    let pendingThinkingStep: Agent.ThinkingStep | null = null;
    let pendingToolCalls: any[] = [];

    try {
      const history = [...messages, userMsg]
        .filter((m) => !m.loading)
        .map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          images: m.images
            ? m.images.map((img: PendingImage) => ({
                cacheKey: img.cacheKey,
                ext: img.ext,
              }))
            : undefined,
          refs: m.refs && m.refs.length > 0 ? m.refs : undefined,
        }));

      const stream = requests.postStream("/app/agent/chat/stream", {
        modelId,
        messages: history,
        chatId: currentChatId || undefined,
        assistantMsgId: assistantMsg.id,
        images:
          images.length > 0
            ? images.map((img) => ({ cacheKey: img.cacheKey, ext: img.ext }))
            : undefined,
        refs: refs.length > 0 ? refs : undefined,
        activeFile,
      });

      const updateAssistant = (updates: Partial<Agent.ChatMessage>) => {
        if (abort.signal.aborted) return;
        dispatch(
          updateMessage({
            id: assistantMsg.id,
            updates: {
              loading: true,
              ...updates,
            },
          }),
        );
      };

      // 用于缓冲跨 chunk 被截断的不完整 SSE 行，避免 JSON.parse 失败
      let lineBuffer = "";
      while (true) {
        if (abort.signal.aborted) break;

        const { done, value } = await stream.next();
        console.log("DEBUG: Stream next:", {
          done,
          value: value?.substring(0, 200),
        });
        // 将本次 chunk 追加到缓冲区（done 时也可能带有 flush 的尾部内容）
        if (value) lineBuffer += value;
        if (done || abort.signal.aborted) break;

        // 按换行符切分，最后一段可能不完整，留在缓冲区下次处理
        const segments = lineBuffer.split("\n");
        lineBuffer = segments.pop() || "";
        for (const line of segments) {
          if (!line.startsWith("data: ")) continue;
          const dataStr = line.slice(6).trim();
          if (!dataStr) continue;

          try {
            const data = JSON.parse(dataStr);
            const eventType = data.type;

            if (eventType === "thinking") {
              accumulatedThinking = data.content || "";
              if (pendingThinkingStep) {
                // Redux Toolkit (immer) freezes objects after dispatch,
                // so we must replace the step instead of mutating it.
                const idx = thinkingSteps.indexOf(pendingThinkingStep);
                pendingThinkingStep = {
                  ...pendingThinkingStep,
                  content: accumulatedThinking,
                };
                if (idx !== -1) {
                  thinkingSteps[idx] = pendingThinkingStep;
                }
              } else {
                pendingThinkingStep = {
                  type: "thinking",
                  content: accumulatedThinking,
                  iteration: thinkingSteps.length + 1,
                };
                thinkingSteps.push(pendingThinkingStep);
              }
              // While thinking is streaming, do NOT render assistant content yet
              // so the UI shows the thinking process first, answer after.
              updateAssistant({
                content: "",
                thinkingSteps: [...thinkingSteps],
              });
            } else if (eventType === "content") {
              accumulatedContent = data.content || "";
              updateAssistant({
                content: accumulatedContent,
                thinkingSteps: [...thinkingSteps],
              });
            } else if (eventType === "tool_call_delta") {
              currentToolCallName = data.toolName || "";
              currentToolCallArgs = data.toolArgs || "";
              updateAssistant({
                thinkingSteps: [...thinkingSteps],
              });
            } else if (eventType === "tool_calls") {
              pendingToolCalls = data.toolCalls || [];
              thinkingSteps.push({
                type: "tool_call",
                toolCalls: pendingToolCalls,
                iteration: thinkingSteps.length + 1,
              });
              currentToolCallName = "";
              currentToolCallArgs = "";
              updateAssistant({
                thinkingSteps: [...thinkingSteps],
              });
            } else if (eventType === "tool_result") {
              const toolResults = data.toolResults || [];
              thinkingSteps.push({
                type: "tool_result",
                toolResults,
                iteration: thinkingSteps.length,
              });
              pendingThinkingStep = null;
              updateAssistant({
                thinkingSteps: [...thinkingSteps],
              });
            } else if (eventType === "done") {
              accumulatedContent = data.content || "";
              const finalChatId = data.chatId;
              const finalThinkingSteps = data.thinkingSteps || thinkingSteps;

              if (finalChatId && !currentChatId) {
                dispatch(setCurrentChatId(finalChatId));
              }

              updateAssistant({
                loading: false,
                content: accumulatedContent,
                thinkingSteps: finalThinkingSteps,
                error: undefined,
              });
              return;
            } else if (eventType === "error") {
              updateAssistant({
                loading: false,
                content: "",
                error: data.error || "Unknown error",
              });
              return;
            }
          } catch (e) {
            console.error("Failed to parse SSE data:", e);
          }
        }
      }

      if (abort.signal.aborted) {
        updateAssistant({
          loading: false,
          content: "",
          error: "已取消",
        });
      }
    } catch (e: unknown) {
      if (abort.signal.aborted) return;
      const errMsg = e instanceof Error ? e.message : String(e);
      dispatch(
        updateMessage({
          id: assistantMsg.id,
          updates: { loading: false, content: "", error: errMsg },
        }),
      );
    } finally {
      if (!abort.signal.aborted) {
        dispatch(setLoading(false));
      }
    }
  };

  const handleStop = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    dispatch(setLoading(false));
    dispatch(
      setMessages(
        messages.map((m) =>
          m.loading
            ? { ...m, loading: false, content: "", error: "已取消" }
            : m,
        ),
      ),
    );
  };

  const handleClear = () => {
    handleStop();
    dispatch(clearMessages());
  };

  const handleNewChat = () => {
    handleStop();
    dispatch(clearMessages());
    dispatch(setShowHistory(false));
  };

  const handleSelectChat = async (chatId: string) => {
    try {
      const resp = await requests.get<{
        id: string;
        name: string;
        summary: string;
        content?: any; // 现在是 JSON 格式
      }>(`/app/agent/chats/${chatId}`);
      if (resp.isOk && resp.data) {
        dispatch(setCurrentChatId(chatId));
        // 如果有 content，解析 JSON 内容来恢复消息
        if (resp.data.content && typeof resp.data.content === "object") {
          const chatData = resp.data.content;
          const parsedMessages: Agent.ChatMessage[] = [];
          let msgId = 0;

          if (chatData.messages && Array.isArray(chatData.messages)) {
            for (const msg of chatData.messages) {
              if (msg.role === "user" || msg.role === "assistant") {
                // 跳过中间的空助手消息（tool-call 占位符、content 为空或 null）
                if (
                  msg.role === "assistant" &&
                  (msg.content === null ||
                    msg.content === undefined ||
                    msg.content === "")
                ) {
                  continue;
                }
                parsedMessages.push({
                  id: msg.id || (msgId++).toString(),
                  role: msg.role,
                  content: msg.content || "",
                  images: msg.images || undefined,
                });
              }
            }
          }

          // 如果有 finalContent，且（messages 为空 或 最后一条是用户消息），则添加 finalContent 作为助手回复
          if (chatData.finalContent) {
            const lastMsg = parsedMessages[parsedMessages.length - 1];
            if (
              parsedMessages.length === 0 ||
              (lastMsg && lastMsg.role === "user")
            ) {
              parsedMessages.push({
                id: (msgId++).toString(),
                role: "assistant",
                content: chatData.finalContent,
              });
            }
          }

          // 将保存的 thinkingSteps 附加到最后一条助手消息上，恢复思考过程展示
          if (
            chatData.thinkingSteps &&
            Array.isArray(chatData.thinkingSteps) &&
            chatData.thinkingSteps.length > 0
          ) {
            for (let i = parsedMessages.length - 1; i >= 0; i--) {
              if (parsedMessages[i].role === "assistant") {
                parsedMessages[i] = {
                  ...parsedMessages[i],
                  thinkingSteps: chatData.thinkingSteps,
                };
                break;
              }
            }
          }

          if (parsedMessages.length > 0) {
            dispatch(setMessages(parsedMessages));
          } else {
            dispatch(setMessages([]));
          }
        } else {
          dispatch(setMessages([]));
        }
        // 选择会话后关闭历史面板
        dispatch(setShowHistory(false));
      }
    } catch (e) {
      console.error("Failed to load chat:", e);
    }
  };

  const handleToggleHistory = () => {
    dispatch(setShowHistory(!showHistory));
  };

  const handleCloseSidebar = () => {
    dispatch(onLayoutShow({ key: "secondarySidebar", value: false }));
  };

  const handleZoomIn = () => {
    dispatch(onChatZoom(true));
  };

  const handleZoomOut = () => {
    dispatch(onChatZoom(false));
  };

  const handleDeleteMessage = async (messageId: string) => {
    if (currentChatId) {
      try {
        const resp = await requests.delete(
          `/app/agent/chats/${currentChatId}/messages/${messageId}`,
        );

        if (resp.isOk) {
          dispatch(deleteAgentMessage(messageId));
        } else {
          message.error(resp.message || "Failed to delete message");
        }
      } catch (e) {
        console.error("Failed to delete message:", e);
        message.error("Failed to delete message");
      }
    } else {
      // 如果没有 currentChatId（新会话），直接删除本地消息
      dispatch(deleteAgentMessage(messageId));
    }
  };

  const handleRetryMessage: RetryMessageHandler = (msg) => {
    const content = msg.content || "";
    // 输入框读的是 Slate 文档，只写 inputValue 不会显示出来
    dispatch(setInputValue(content));
    dispatch(setInputDoc(contentToInputDoc(content, msg.refs)));
    dispatch(clearPendingImages());
    (msg.images || []).forEach((img) => {
      dispatch(addPendingImage({ cacheKey: img.cacheKey, ext: img.ext }));
    });
  };

  const hasMessages = messages.length > 0;

  return (
    <div
      className={`${styles.container} ${showHistory ? styles.showHistory : ""} ${isZoomedIn ? styles.zoomedIn : ""}`}
    >
      <ChatHeader
        onClear={handleClear}
        onToggleHistory={handleToggleHistory}
        onNewChat={handleNewChat}
        onCloseSidebar={handleCloseSidebar}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        isZoomedIn={isZoomedIn}
        showHistory={showHistory}
      />
      <div
        className={classNames(styles.mainContent, {
          [styles.contentZoomedIn]: isZoomedIn,
        })}
      >
        {showHistory && (
          <div className={styles.historyPanel}>
            <ChatHistoryList
              currentChatId={currentChatId}
              onSelectChat={handleSelectChat}
              onNewChat={handleNewChat}
              visible={showHistory}
            />
          </div>
        )}
        <div
          className={`${styles.chatArea} ${showHistory ? styles.hidden : ""}`}
        >
          {hasMessages ? (
            <ChatMessageList
              messages={messages}
              chatId={currentChatId}
              onDeleteMessage={handleDeleteMessage}
              onRetryMessage={handleRetryMessage}
            />
          ) : (
            <ChatEmpty />
          )}
          <ChatInput
            models={models}
            selectedModelId={selectedModelId}
            loading={loading}
            onModelChange={handleModelChange}
            onSend={handleSend}
            onStop={handleStop}
          />
        </div>
      </div>
    </div>
  );
};

export default FatAgentChat;
