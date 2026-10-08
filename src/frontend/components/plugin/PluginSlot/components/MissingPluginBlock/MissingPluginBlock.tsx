import React, { useMemo } from "react";
import { InfoCircleOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import { useAppSelector } from "reducers/store";
import {
  getBlockTypeProvider,
  hasSyncedPlugins,
  isPluginReloading,
} from "@/pluginSdk/registry";
import styles from "./MissingPluginBlock.less";

interface MissingPluginBlockProps {
  type: string;
}

const isOpaqueId = (name: string, pluginId?: string): boolean => {
  const text = name.trim();
  if (!text) {
    return true;
  }
  if (pluginId && text === pluginId) {
    return true;
  }
  if (text.startsWith("plugin_")) {
    return true;
  }
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    text,
  );
};

const readableName = (name: string | undefined, pluginId?: string): string => {
  const text = (name || "").trim();
  if (!text || isOpaqueId(text, pluginId)) {
    return "";
  }
  return text;
};

// 插件卡片类型已不在注册表中时的占位说明
const MissingPluginBlock: React.FC<MissingPluginBlockProps> = (props) => {
  const { type } = props;
  const i18n = useI18n();
  const plugins = useAppSelector(
    (state) => state.bespokePlugin?.plugins || [],
  );
  const pluginsLoading = useAppSelector(
    (state) => !!state.bespokePlugin?.loading,
  );
  const provider = getBlockTypeProvider(type);
  const pluginId = provider?.pluginId || "";
  const waiting =
    !hasSyncedPlugins() || pluginsLoading || isPluginReloading(pluginId);

  const activePlugin = useMemo(() => {
    return (
      plugins.find((plugin) => pluginId && plugin.id === pluginId) ||
      plugins.find((plugin) => {
        const name = (plugin.name || "").trim();
        return !!name && (type === name || type.startsWith(`${name}.`));
      })
    );
  }, [plugins, pluginId, type]);

  const pluginName = useMemo(() => {
    const fromProvider = readableName(provider?.pluginName, pluginId);
    if (fromProvider) {
      return fromProvider;
    }
    const fromActive = readableName(activePlugin?.name, activePlugin?.id);
    if (fromActive) {
      return fromActive;
    }
    const dot = type.indexOf(".");
    if (dot > 0) {
      return readableName(type.slice(0, dot));
    }
    return "";
  }, [activePlugin?.id, activePlugin?.name, pluginId, provider?.pluginName, type]);

  const message = useMemo(() => {
    if (waiting) {
      return i18n.text("common.loading");
    }
    if (activePlugin) {
      return pluginName
        ? i18n.text("block.plugin.loadFailed", { name: pluginName })
        : i18n.text("block.plugin.loadFailed.unnamed");
    }
    return pluginName
      ? i18n.text("block.plugin.unavailable", { name: pluginName })
      : i18n.text("block.plugin.unavailable.unnamed");
  }, [activePlugin, i18n, pluginName, waiting]);

  return (
    <div className={styles.missing}>
      <InfoCircleOutlined className={styles.icon} />
      <div className={styles.message}>{message}</div>
      {provider?.title && !waiting ? (
        <div className={styles.detail}>{provider.title}</div>
      ) : null}
    </div>
  );
};

export default MissingPluginBlock;
