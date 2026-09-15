import React, { useEffect, useState } from "react";
import { Form, Switch, InputNumber, Button, message } from "antd";
import { FatForm } from "components";
import { useI18n } from "hooks";
import styles from "./GitCommitSettings.less";

interface GitConfig {
  auto_commit: boolean;
  commit_on_close: boolean;
  commit_interval: number;
}

const GitCommitSettings: React.FC = () => {
  const [form] = Form.useForm<GitConfig>();
  const [loading, setLoading] = useState(false);
  const i18n = useI18n();

  useEffect(() => {
    const fetchConfig = async () => {
      setLoading(true);
      try {
        const resp = await $.get<GitConfig>("app/git/config");
        if (resp.isOk) {
          form.setFieldsValue(resp.data);
        }
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };
    fetchConfig();
  }, [form]);

  const onValuesChange = async (_: any, allValues: GitConfig) => {
    try {
      const resp = await $.post("app/git/config", allValues);
      if (resp.isOk) {
        message.success(
          i18n.text("common.save") + " " + i18n.text("common.ok"),
        );
      } else {
        message.error(resp.message || "Failed to save");
      }
    } catch (error) {
      console.error(error);
      message.error("Failed to save");
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.title}>
          {i18n.text("settings.git.commitSettings")}
        </div>
      </div>
      <FatForm form={form} onValuesChange={onValuesChange}>
        <FatForm.Item
          label={i18n.text("settings.git.autoCommit")}
          name="auto_commit"
          valuePropName="checked"
        >
          <Switch />
        </FatForm.Item>
        <FatForm.Item
          label={i18n.text("settings.git.commitOnClose")}
          name="commit_on_close"
          valuePropName="checked"
        >
          <Switch />
        </FatForm.Item>
        <FatForm.Item
          label={i18n.text("settings.git.commitInterval")}
          name="commit_interval"
        >
          <InputNumber min={0} />
        </FatForm.Item>
      </FatForm>
    </div>
  );
};

export default GitCommitSettings;
