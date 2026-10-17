/*
 * 插件贡献的 flow 节点 UI 桥接组件。
 *
 * - PluginFlowNodeRenderer：画布卡片渲染，查注册表取插件 render 组件
 * - PluginFlowNodeEditRenderer：编辑抽屉渲染，查注册表取插件 edit 组件
 *   （渲染在宿主 FlowNodeContext.Provider 内，插件通过
 *   sdk.remoteComponents.FlowEditCommon.useFlowNode 读写节点）
 * - MissingPluginFlowNode / MissingPluginFlowNodeEdit：插件未安装时旧
 *   flow 中残留插件节点的兜底占位（含安装指引），保证不崩溃。
 */
import React from "react";
import { WarningOutlined } from "@ant-design/icons";
import { useI18n, usePluginRegistryVersion } from "hooks";
import {
  getFlowNodeTypeProvider,
  getPluginFlowNodeType,
} from "@/pluginSdk/registry";
import type { PluginFlowNodeTypeDef } from "@/pluginSdk/types";

/** 隔离插件组件异常，避免单个节点渲染失败拖垮整张画布。 */
class PluginNodeErrorBoundary extends React.Component<
  { children: React.ReactNode; fallback: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; fallback: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error: unknown) {
    // eslint-disable-next-line no-console
    console.error("[fatNotes] plugin flow node render error:", error);
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

interface PluginFlowNodeRendererProps {
  node: LogicFlow.Node;
  i18n: I18nFn;
}

/** 画布卡片：渲染插件贡献节点的 render 组件。 */
export const PluginFlowNodeRenderer: React.FC<PluginFlowNodeRendererProps> = (
  props,
) => {
  const { node, i18n } = props;
  usePluginRegistryVersion();
  const def = getPluginFlowNodeType(node.type.valueOf()) as
    | PluginFlowNodeTypeDef
    | undefined;
  if (!def) return null;
  const RenderComp = def.render;
  return (
    <PluginNodeErrorBoundary
      fallback={
        <MissingPluginFlowNode nodeType={String(node.type || "")} quiet />
      }
    >
      <RenderComp node={node} i18n={i18n as unknown} />
    </PluginNodeErrorBoundary>
  );
};

interface PluginFlowNodeEditRendererProps {
  nodeType: string;
}

/** 编辑抽屉：渲染插件贡献节点的 edit 组件（宿主已包好 FlowNodeContext）。 */
export const PluginFlowNodeEditRenderer: React.FC<
  PluginFlowNodeEditRendererProps
> = ({ nodeType }) => {
  usePluginRegistryVersion();
  const def = getPluginFlowNodeType(nodeType) as
    | PluginFlowNodeTypeDef
    | undefined;
  if (!def) return <MissingPluginFlowNodeEdit nodeType={nodeType} />;
  const EditComp = def.edit;
  return (
    <PluginNodeErrorBoundary fallback={<MissingPluginFlowNodeEdit nodeType={nodeType} />}>
      <EditComp />
    </PluginNodeErrorBoundary>
  );
};

/** 插件未装时的占位卡片内容。 */
export const MissingPluginFlowNode: React.FC<{
  nodeType: string;
  quiet?: boolean;
}> = ({ nodeType, quiet }) => {
  const i18n = useI18n();
  const record = getFlowNodeTypeProvider(nodeType);
  const pluginName = record?.pluginName || record?.pluginId || "";
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 4,
        padding: "8px 12px",
        opacity: 0.85,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <WarningOutlined style={{ color: "#faad14", fontSize: 14 }} />
        <span style={{ fontSize: 12, fontWeight: 500 }}>
          {i18n.text("block.flow.node.pluginMissing.title")}
        </span>
      </div>
      <div style={{ fontSize: 12, opacity: 0.75, paddingLeft: 20 }}>
        {pluginName
          ? i18n.text("block.flow.node.pluginMissing.desc", {
              name: pluginName,
            })
          : i18n.text("block.flow.node.pluginMissing.unknownDesc")}
      </div>
      {!quiet && (
        <div style={{ fontSize: 11, opacity: 0.55, paddingLeft: 20 }}>
          {nodeType}
        </div>
      )}
    </div>
  );
};

/** 插件未装时的编辑抽屉占位。 */
export const MissingPluginFlowNodeEdit: React.FC<{ nodeType: string }> = ({
  nodeType,
}) => {
  const i18n = useI18n();
  const record = getFlowNodeTypeProvider(nodeType);
  const pluginName = record?.pluginName || record?.pluginId || "";
  return (
    <div
      style={{
        padding: "24px 16px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 12,
        textAlign: "center",
      }}
    >
      <WarningOutlined style={{ color: "#faad14", fontSize: 28 }} />
      <div style={{ fontSize: 14, fontWeight: 500 }}>
        {i18n.text("block.flow.node.pluginMissing.title")}
      </div>
      <div style={{ fontSize: 12, opacity: 0.75 }}>
        {pluginName
          ? i18n.text("block.flow.node.pluginMissing.desc", {
              name: pluginName,
            })
          : i18n.text("block.flow.node.pluginMissing.unknownDesc")}
      </div>
      <div style={{ fontSize: 11, opacity: 0.5 }}>{nodeType}</div>
    </div>
  );
};
