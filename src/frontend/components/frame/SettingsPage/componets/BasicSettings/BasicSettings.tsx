import React, { useEffect, useState } from "react";
import { Alert, Button, Form, InputNumber, Switch, message } from "antd";
import { FatForm } from "components";
import { useI18n } from "hooks";
import { getServerPort } from "@/utils/serverInfo";
import styles from "./BasicSettings.less";

interface PortSection {
  configured: number; // 用户配置值，-1 表示自动
  defaultPort: number;
  desired: number; // 本次启动期望端口
  actual: number; // 本次启动实际端口
  portSwitched: boolean; // 期望端口被占用，启动时自动切换
  pendingRestart: boolean; // 配置在启动后被修改，重启应用后生效
}

interface PortInfo {
  server: PortSection;
  ui: PortSection;
}

type PortKind = "server" | "ui";

interface PortFormValues {
  auto: boolean;
  port?: number;
}

const BasicSettings: React.FC = () => {
  const [serverForm] = Form.useForm<PortFormValues>();
  const [uiForm] = Form.useForm<PortFormValues>();
  const [info, setInfo] = useState<PortInfo | null>(null);
  const [saving, setSaving] = useState(false);
  const i18n = useI18n();
  const serverAuto = Form.useWatch("auto", serverForm);
  const uiAuto = Form.useWatch("auto", uiForm);

  const applyInfo = (data: PortInfo) => {
    setInfo(data);
    serverForm.setFieldsValue({
      auto: data.server.configured === -1,
      port:
        data.server.configured === -1
          ? data.server.defaultPort
          : data.server.configured,
    });
    uiForm.setFieldsValue({
      auto: data.ui.configured === -1,
      port:
        data.ui.configured === -1
          ? data.ui.defaultPort
          : data.ui.configured,
    });
  };

  const fetchInfo = async () => {
    try {
      const resp = await $.get<PortInfo>("app/system/portInfo");
      if (resp.isOk && resp.data) {
        applyInfo(resp.data);
      }
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    fetchInfo();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSave = async () => {
    const serverValues = await serverForm.validateFields();
    const uiValues = await uiForm.validateFields();
    setSaving(true);
    try {
      const [serverResp, uiResp] = await Promise.all([
        $.post<{ port: number }>("app/system/setServerPort", {
          port: serverValues.auto ? -1 : serverValues.port,
        }),
        $.post<{ port: number }>("app/system/setUiPort", {
          port: uiValues.auto ? -1 : uiValues.port,
        }),
      ]);
      if (serverResp.isOk && uiResp.isOk) {
        message.success(
          i18n.text("common.save") + " " + i18n.text("common.ok"),
        );
        await fetchInfo();
      } else {
        message.error(
          !serverResp.isOk
            ? serverResp.message
            : uiResp.message || "Failed to save",
        );
      }
    } catch (error) {
      console.error(error);
      message.error("Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const renderPortSection = (kind: PortKind) => {
    const section = info?.[kind];
    const form = kind === "server" ? serverForm : uiForm;
    const isAuto = kind === "server" ? serverAuto : uiAuto;
    const titleKey =
      kind === "server"
        ? "settings.basic.serverPort.title"
        : "settings.basic.uiPort.title";
    const autoKey =
      kind === "server"
        ? "settings.basic.serverPort.auto"
        : "settings.basic.uiPort.auto";
    const autoDescKey =
      kind === "server"
        ? "settings.basic.serverPort.autoDesc"
        : "settings.basic.uiPort.autoDesc";
    const currentPort =
      section?.actual ?? (kind === "server" ? getServerPort() : 8888);

    return (
      <div className={styles.section}>
        <div className={styles.title}>{i18n.text(titleKey)}</div>
        {section?.portSwitched && (
          <Alert
            className={styles.hint}
            type="warning"
            showIcon
            message={i18n.text(
              kind === "server"
                ? "settings.basic.serverPort.switchedHint"
                : "settings.basic.uiPort.switchedHint",
              {
                desired: section.desired,
                actual: section.actual,
              },
            )}
          />
        )}
        {section?.pendingRestart && (
          <Alert
            className={styles.hint}
            type="info"
            showIcon
            message={i18n.text(
              kind === "server"
                ? "settings.basic.serverPort.restartHint"
                : "settings.basic.uiPort.restartHint",
              {
                port:
                  section.configured === -1
                    ? section.defaultPort
                    : section.configured,
              },
            )}
          />
        )}
        <FatForm form={form}>
          <FatForm.Item
            label={i18n.text(autoKey)}
            name="auto"
            valuePropName="checked"
            extra={i18n.text(autoDescKey, {
              port: section?.defaultPort ?? (kind === "server" ? 8022 : 8888),
            })}
          >
            <Switch />
          </FatForm.Item>
          <FatForm.Item
            label={i18n.text("settings.basic.serverPort.port")}
            name="port"
            rules={[
              {
                required: true,
                message: i18n.text("settings.basic.serverPort.portRequired"),
              },
            ]}
          >
            <InputNumber
              min={1}
              max={65535}
              disabled={isAuto === true}
              style={{ width: 200 }}
            />
          </FatForm.Item>
        </FatForm>
        <div className={styles.currentPort}>
          {i18n.text("settings.basic.serverPort.current", {
            port: currentPort,
          })}
        </div>
      </div>
    );
  };

  return (
    <div className={styles.container}>
      {renderPortSection("server")}
      {renderPortSection("ui")}
      <Button type="primary" loading={saving} onClick={onSave}>
        {i18n.text("common.save")}
      </Button>
    </div>
  );
};

export default BasicSettings;
