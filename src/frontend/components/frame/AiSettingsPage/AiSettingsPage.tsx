import React, { useEffect, useMemo, useRef } from "react";
import styles from "./AiSettingsPage.less";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { fetchAiConf, type AiTabType } from "reducers/settings/aiSlice";
import {
  AiModelSettings,
  AiMemorySettings,
  AiTtsSettings,
  AiAsrSettings,
  AiMcpSettings,
  AiAgentStrategySettings,
} from "./components";
import { Switch, Case } from "react-if";
import { usePluginRegistryVersion } from "hooks";
import {
  getAllPluginAiSettingsSections,
  getAiSettingsSectionProvider,
} from "@/pluginSdk/registry";
import {
  MissingPluginAiSettingsSection,
  PluginAiSettingsSectionRenderer,
} from "./components/PluginAiSettingsSectionUI";

/** 宿主内置 tab id 集合：插件 section 同 id 优先；占位记录仅用于非内置 id。 */
const HOST_TAB_IDS = [
  "model",
  "memory",
  "tts",
  "asr",
  "mcp",
  "agentStrategy",
] as const;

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
    agentStrategies.length,
  ]);

  return (
    <div className={styles.container}>
      <PluginAiSettingsSectionGate tab={kind} />
    </div>
  );
};

/**
 * 内置 tab 与插件区块的分发：插件注册的同 id section 优先于内置 tab；
 * 非内置 id 且存在"曾由插件提供"记录时展示安装指引占位；
 * 其余走宿主内置 Switch。
 */
const PluginAiSettingsSectionGate: React.FC<{ tab: AiTabType }> = ({ tab }) => {
  usePluginRegistryVersion();
  const pluginSection = getAllPluginAiSettingsSections().find(
    (s) => s.id === (tab as string),
  );
  if (pluginSection) {
    return <PluginAiSettingsSectionRenderer sectionId={pluginSection.id} />;
  }
  const isHostTab = (HOST_TAB_IDS as readonly string[]).includes(tab);
  if (!isHostTab && getAiSettingsSectionProvider(tab)) {
    return <MissingPluginAiSettingsSection sectionId={tab} />;
  }
  return (
    <Switch>
      <Case condition={tab === "memory"}>
        <AiMemorySettings />
      </Case>
      <Case condition={tab === "tts"}>
        <AiTtsSettings />
      </Case>
      <Case condition={tab === "asr"}>
        <AiAsrSettings />
      </Case>
      <Case condition={tab === "mcp"}>
        <AiMcpSettings />
      </Case>
      <Case condition={tab === "agentStrategy"}>
        <AiAgentStrategySettings />
      </Case>
      <Case condition={true}>
        <AiModelSettings />
      </Case>
    </Switch>
  );
};

export default AiSettingsPage;
