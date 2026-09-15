import React from "react";
import styles from "./AiManage.less";
import { AiManageHeader } from "./components";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { setActiveTab, type AiTabType } from "reducers/settings/aiSlice";
import { Menu } from "antd";
import { useI18n } from "hooks";

const AiManage = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const activeTab = useAppSelector((state) => state.ai.activeTab);

  return (
    <div className={styles.container}>
      <AiManageHeader />
      <div className={styles.tabs}>
        <Menu
          mode="inline"
          selectedKeys={[activeTab]}
          items={[
            {
              key: "model",
              label: i18n.text("ai.manage.tab.model"),
            },

            {
              key: "ocr",
              label: i18n.text("ai.manage.tab.ocr"),
            },
            {
              key: "kb",
              label: i18n.text("ai.manage.tab.kb"),
            },
            {
              key: "memory",
              label: i18n.text("ai.manage.tab.memory"),
            },
            {
              key: "mcp",
              label: i18n.text("ai.manage.tab.mcp"),
            },
            {
              key: "skill",
              label: i18n.text("ai.manage.tab.skill"),
            },
            {
              key: "tts",
              label: i18n.text("ai.manage.tab.tts"),
            },
            {
              key: "asr",
              label: i18n.text("ai.manage.tab.asr"),
            },
            {
              key: "agentStrategy",
              label: i18n.text("ai.manage.tab.agentStrategy"),
            },
          ]}
          onClick={(e) => dispatch(setActiveTab(e.key as AiTabType))}
        />
      </div>
    </div>
  );
};

export default AiManage;
