import React, { useCallback } from "react";
import axios from "axios";
import { useI18n } from "hooks";
import { Select } from "antd";
import styles from "./ChatInput.less";
import { ModelItem } from "reducers/settings/aiSlice";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { getServerBase } from "@/utils/serverInfo";
import {
  addPendingImage,
  clearInput,
  PendingImage,
} from "reducers/agent/agentSlice";
import { ChatToolbar, ImgsBar, RichChatInput } from "./components";
import { serializeInputDoc, ChatRef } from "../../types";

interface ChatInputProps {
  models: ModelItem[];
  selectedModelId: string;
  loading: boolean;
  onModelChange: (modelId: string) => void;
  onSend: (content: string, images: PendingImage[], refs: ChatRef[]) => void;
  onStop: () => void;
}

const FILE_INPUT_ID = "chat-image-upload-input";

const ChatInput = ({
  models,
  selectedModelId,
  loading,
  onModelChange,
  onSend,
  onStop,
}: ChatInputProps) => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const inputDoc = useAppSelector((state) => state.agent.inputDoc);
  const pendingImages = useAppSelector((state) => state.agent.pendingImages);

  const selectedModel = models.find((m) => m.id === selectedModelId);
  const supportsImages = selectedModel?.supportImages || false;

  const { text: currentText, refs: currentRefs } = serializeInputDoc(inputDoc);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const formData = new FormData();
      formData.append("file", file);

      try {
        const resp = await axios.post<{
          code: number;
          message: string;
          data: { cacheKey: string; ext: string };
          isOk: boolean;
        }>(getServerBase() + "/app/cache/uploadImage", formData);
        const result = resp.data;
        if (result.isOk && result.data) {
          dispatch(
            addPendingImage({
              cacheKey: result.data.cacheKey,
              ext: result.data.ext,
            }),
          );
        }
      } catch (error) {
        console.error("Failed to upload image:", error);
      }
    }
    e.target.value = "";
  };

  const handleSend = useCallback(() => {
    const text = currentText.trim();
    const hasRefs = currentRefs.length > 0;
    if ((!text && !hasRefs && pendingImages.length === 0) || loading) {
      return;
    }
    onSend(text, pendingImages, currentRefs);
    dispatch(clearInput());
  }, [currentText, currentRefs, pendingImages, loading, onSend, dispatch]);

  const handleImageUploadClick = () => {
    const fileInput = document.getElementById(
      FILE_INPUT_ID,
    ) as HTMLInputElement;
    fileInput?.click();
  };

  const modelOptions = models.map((m) => ({
    label: m.name,
    value: m.id,
  }));

  return (
    <div className={styles.inputBox}>
      {models.length > 0 && (
        <div className={styles.contextBar}>
          <Select
            value={selectedModelId || undefined}
            onChange={onModelChange}
            options={modelOptions}
            size="small"
            placeholder={i18n.text("chat.input.selectModel")}
            className={styles.modelSelect}
            variant="borderless"
            popupMatchSelectWidth={false}
          />
        </div>
      )}
      <div className={styles.textareaWrapper}>
        <ImgsBar />
        <RichChatInput
          disabled={loading}
          placeholder={i18n.text("chat.input.placeholder")}
          onSend={handleSend}
        />
      </div>
      <input
        id={FILE_INPUT_ID}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        style={{ display: "none" }}
      />
      <ChatToolbar
        loading={loading}
        supportsImages={supportsImages}
        value={currentText || (currentRefs.length > 0 ? " " : "")}
        hasImages={pendingImages.length > 0}
        onImageUpload={handleImageUploadClick}
        onSend={handleSend}
        onStop={onStop}
      />
    </div>
  );
};

export default ChatInput;
