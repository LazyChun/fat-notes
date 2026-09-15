import React, { useEffect, useMemo, useRef } from "react";
import styles from "./AiSettingsPage.less";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { fetchAiConf, type AiTabType } from "reducers/settings/aiSlice";
import {
  AiOcrSettings,
  AiKnowledgeBaseSettings,
  AiModelSettings,
  AiMemorySettings,
  AiTtsSettings,
  AiAsrSettings,
  AiMcpSettings,
  AiSkillSettings,
  AiAgentStrategySettings,
} from "./components";
import { Switch, Case } from "react-if";

const AiSettingsPage = () => {
  const dispatch = useAppDispatch();
  const {
    activeTab,
    models,
    ocrs,
    knowledgeBases,
    memories,
    tts,
    asrs,
    mcpTools,
    skills,
    agentStrategies,
    loading,
  } = useAppSelector((state) => state.ai);
  const didTryFetchRef = useRef(false);

  const kind = useMemo<AiTabType>(() => activeTab || "model", [activeTab]);

  useEffect(() => {
    if (
      models.length > 0 ||
      ocrs.length > 0 ||
      knowledgeBases.length > 0 ||
      memories.length > 0 ||
      tts.length > 0 ||
      asrs.length > 0 ||
      mcpTools.length > 0 ||
      skills.length > 0 ||
      agentStrategies.length > 0
    )
      return;
    if (loading) return;
    if (didTryFetchRef.current) return;
    didTryFetchRef.current = true;
    dispatch(fetchAiConf());
  }, [
    dispatch,
    knowledgeBases.length,
    loading,
    memories.length,
    mcpTools.length,
    models.length,
    ocrs.length,
    tts.length,
    asrs.length,
    skills.length,
    agentStrategies.length,
  ]);

  return (
    <div className={styles.container}>
      <Switch>
        <Case condition={kind === "ocr"}>
          <AiOcrSettings />
        </Case>
        <Case condition={kind === "kb"}>
          <AiKnowledgeBaseSettings />
        </Case>
        <Case condition={kind === "memory"}>
          <AiMemorySettings />
        </Case>
        <Case condition={kind === "tts"}>
          <AiTtsSettings />
        </Case>
        <Case condition={kind === "asr"}>
          <AiAsrSettings />
        </Case>
        <Case condition={kind === "mcp"}>
          <AiMcpSettings />
        </Case>
        <Case condition={kind === "skill"}>
          <AiSkillSettings />
        </Case>
        <Case condition={kind === "agentStrategy"}>
          <AiAgentStrategySettings />
        </Case>
        <Case condition={true}>
          <AiModelSettings />
        </Case>
      </Switch>
    </div>
  );
};

export default AiSettingsPage;
