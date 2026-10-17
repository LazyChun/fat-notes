/*
 * 插件贡献的 AI 设置区块 UI 桥接组件。
 *
 * - PluginAiSettingsSectionRenderer：AI 配置页内容区渲染，查注册表取插件
 *   render 回调（渲染在宿主 AiSettingsPage 容器内，插件经
 *   sdk.remoteComponents.FlowEditCommon 上的宿主符号读写配置）
 * - MissingPluginAiSettingsSection：插件未安装时旧 tab id 的兜底占位
 *   （含安装指引），保证不崩溃。
 */
import React from "react";
import { WarningOutlined } from "@ant-design/icons";
import { useI18n, usePluginRegistryVersion } from "hooks";
import {
  getAiSettingsSectionProvider,
  getPluginAiSettingsSection,
} from "@/pluginSdk/registry";

/** 隔离插件组件异常，避免单个区块渲染失败拖垮整个设置页。 */
class PluginSectionErrorBoundary extends React.Component<
  { children: React.ReactNode; fallback: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: {
    children: React.ReactNode;
    fallback: React.ReactNode;
  }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error: unknown) {
    // eslint-disable-next-line no-console
    console.error("[fatNotes] plugin ai settings section render error:", error);
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

interface PluginAiSettingsSectionRendererProps {
  sectionId: string;
}

/** 内容区：渲染插件贡献区块的 render 回调。 */
export const PluginAiSettingsSectionRenderer: React.FC<
  PluginAiSettingsSectionRendererProps
> = ({ sectionId }) => {
  usePluginRegistryVersion();
  const i18n = useI18n();
  const def = getPluginAiSettingsSection(sectionId);
  if (!def) return <MissingPluginAiSettingsSection sectionId={sectionId} />;
  return (
    <PluginSectionErrorBoundary
      fallback={<MissingPluginAiSettingsSection sectionId={sectionId} />}
    >
      {def.render({ i18n: { text: i18n.text } })}
    </PluginSectionErrorBoundary>
  );
};

/** 插件未装时的占位内容。 */
export const MissingPluginAiSettingsSection: React.FC<{
  sectionId: string;
}> = ({ sectionId }) => {
  const i18n = useI18n();
  const record = getAiSettingsSectionProvider(sectionId);
  const pluginName = record?.pluginName || record?.pluginId || "";
  return (
    <div
      style={{
        padding: "48px 16px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 12,
        textAlign: "center",
      }}
    >
      <WarningOutlined style={{ color: "#faad14", fontSize: 28 }} />
      <div style={{ fontSize: 14, fontWeight: 500 }}>
        {i18n.text("ai.settings.pluginMissing.title")}
      </div>
      <div style={{ fontSize: 12, opacity: 0.75 }}>
        {pluginName
          ? i18n.text("ai.settings.pluginMissing.desc", {
              name: pluginName,
            })
          : i18n.text("ai.settings.pluginMissing.unknownDesc")}
      </div>
      <div style={{ fontSize: 11, opacity: 0.5 }}>{sectionId}</div>
    </div>
  );
};
