import React from "react";
import styles from "./AiManage.less";
import { AiManageHeader } from "./components";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { setActiveTab, type AiTabType } from "reducers/settings/aiSlice";
import { Menu } from "antd";
import { useI18n, usePluginRegistryVersion } from "hooks";
import {
  getAllAiSettingsSectionProviders,
  getAllPluginAiSettingsSections,
} from "@/pluginSdk/registry";

/**
 * 宿主内置 tab。order 为固定菜单权重，取拆分迁移前原版菜单序号
 * （model=0/ocr=1/kb=2/memory=3/mcp=4/tts=5/asr=6/agent=7），
 * 删除条目不复用下标，避免与插件 section 的 order 错位碰撞。
 */
const HOST_TABS: Array<{ id: AiTabType; i18nTitleKey: string; order: number }> =
  [
    { id: "model", i18nTitleKey: "ai.manage.tab.model", order: 0 },
    { id: "memory", i18nTitleKey: "ai.manage.tab.memory", order: 3 },
    { id: "mcp", i18nTitleKey: "ai.manage.tab.mcp", order: 4 },
    { id: "tts", i18nTitleKey: "ai.manage.tab.tts", order: 5 },
    { id: "asr", i18nTitleKey: "ai.manage.tab.asr", order: 6 },
    {
      id: "agentStrategy",
      i18nTitleKey: "ai.manage.tab.agentStrategy",
      order: 7,
    },
  ];

const APPEND_ORDER = Number.MAX_SAFE_INTEGER;

const AiManage = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const activeTab = useAppSelector((state) => state.ai.activeTab);
  usePluginRegistryVersion();

  // 合并规则（参照 flow.getSysNodeTypes）：插件同 id section 覆盖宿主内置；
  // 插件卸载后，持久化的 provider 记录让菜单保留占位条目（内容区展示安装指引）。
  const pluginSections = getAllPluginAiSettingsSections();
  const pluginIds = new Set(pluginSections.map((s) => s.id));
  const hostIds = new Set(HOST_TABS.map((t) => t.id as string));
  const providerRecords = getAllAiSettingsSectionProviders().filter(
    (r) => !pluginIds.has(r.id) && !hostIds.has(r.id),
  );

  const entries = [
    // 宿主内置：被插件同 id 覆盖的不再出现
    ...HOST_TABS.map((t) => ({
      key: t.id as string,
      label: i18n.text(t.i18nTitleKey),
      order: t.order,
    })).filter((e) => !pluginIds.has(e.key)),
    // 插件未安装时的占位条目（曾注册过的记录）
    ...providerRecords.map((r) => ({
      key: r.id,
      label: i18n.text(r.i18nTitleKey) || r.id,
      order: r.order ?? APPEND_ORDER,
    })),
    // 插件实时注册的 section
    ...pluginSections.map((s) => ({
      key: s.id,
      label: i18n.text(s.i18nTitleKey) || s.id,
      order: s.order ?? APPEND_ORDER,
    })),
  ].sort((a, b) => a.order - b.order);

  return (
    <div className={styles.container}>
      <AiManageHeader />
      <div className={styles.tabs}>
        <Menu
          mode="inline"
          selectedKeys={[activeTab]}
          items={entries.map((e) => ({ key: e.key, label: e.label }))}
          onClick={(e) => dispatch(setActiveTab(e.key as AiTabType))}
        />
      </div>
    </div>
  );
};

export default AiManage;
