import React, { useEffect } from "react";
import styles from "./CreatePluginModal.less";
import classnames from "classnames";
import { Button, Form, Input, Modal, Space, Switch, message } from "antd";
import { FolderOpenOutlined } from "@ant-design/icons";
import { IconSelector } from "components";
import { useI18n } from "hooks";
import requests from "@/utils/requests";
import RepoUrlFields from "../RepoUrlFields/RepoUrlFields";

const BUILD_CODE_PATTERN = /^[A-Za-z]+(?:-[A-Za-z]+)*$/;
const MIN_VERSION_PATTERN = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

export interface CreatePluginFormValues {
  name: string;
  code: string;
  minVersion: string;
  description?: string;
  icon?: string;
  githubUrl?: string;
  giteeUrl?: string;
  devPath?: string;
  devMode?: boolean;
}

interface CreatePluginModalProps {
  open: boolean;
  onCancel: () => void;
  onSuccess: () => void;
}

const CreatePluginModal: React.FC<CreatePluginModalProps> = (props) => {
  const { open, onCancel, onSuccess } = props;
  const i18n = useI18n();
  const [form] = Form.useForm<CreatePluginFormValues>();

  const iconValue = Form.useWatch("icon", form) as string | undefined;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const loadVersion = async () => {
      try {
        const resp = await $.get<{ appVersion?: string; version?: string }>(
          "app/system/about",
        );
        const version = String(
          resp.data?.appVersion || resp.data?.version || "",
        ).trim();
        if (!cancelled && version && !form.getFieldValue("minVersion")) {
          form.setFieldsValue({ minVersion: version });
        }
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error("load app version failed:", error);
      }
    };
    loadVersion();
    return () => {
      cancelled = true;
    };
  }, [open, form]);

  const handleSelectFolder = async () => {
    try {
      const result = await $.get<{ path?: string }>(`/selectFolder/master`);
      if (result.isOk && result.data?.path) {
        form.setFieldsValue({ devPath: result.data.path });
      }
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error("selectFolder failed:", error);
    }
  };

  const handleOk = async () => {
    const values = await form.validateFields();
    const devPath = (values.devPath || "").trim();
    const devMode = !!values.devMode && !!devPath;
    const payload = {
      ...values,
      code: String(values.code || "").trim(),
      minVersion: String(values.minVersion || "").trim(),
      icon: String(values.icon || "").trim(),
      githubUrl: String(values.githubUrl || "").trim(),
      giteeUrl: String(values.giteeUrl || "").trim(),
      devPath: devPath || undefined,
      devMode,
    };
    const resp = await requests.post<unknown>(
      "app/bespokePlugin/createBespokePlugin",
      payload,
    );
    if (!resp.isOk) {
      message.error(resp.message || i18n.text("bespokePlugin.create.failed"));
      return;
    }
    message.success(i18n.text("bespokePlugin.create.success"));
    form.resetFields();
    onSuccess();
  };

  const handleCancel = () => {
    form.resetFields();
    onCancel();
  };

  return (
    <Modal
      className={classnames(styles.modal)}
      title={i18n.text("bespokePlugin.create.title")}
      open={open}
      onCancel={handleCancel}
      onOk={handleOk}
      okText={i18n.text("common.ok")}
      cancelText={i18n.text("common.cancel")}
      destroyOnHidden
    >
      <Form form={form} layout="vertical" initialValues={{ devMode: false }}>
        <Form.Item
          name="name"
          label={i18n.text("bespokePlugin.field.name")}
          rules={[{ required: true }]}
        >
          <Input />
        </Form.Item>
        <Form.Item
          name="code"
          label={i18n.text("bespokePlugin.field.code")}
          extra={i18n.text("bespokePlugin.field.code.hint")}
          rules={[
            {
              required: true,
              message: i18n.text("bespokePlugin.field.code.required"),
            },
            {
              pattern: BUILD_CODE_PATTERN,
              message: i18n.text("bespokePlugin.field.code.invalid"),
            },
          ]}
        >
          <Input placeholder="fat-charts" maxLength={80} />
        </Form.Item>
        <Form.Item
          name="minVersion"
          label={i18n.text("bespokePlugin.field.minVersion")}
          extra={i18n.text("bespokePlugin.field.minVersion.hint")}
          rules={[
            {
              required: true,
              message: i18n.text("bespokePlugin.field.minVersion.required"),
            },
            {
              pattern: MIN_VERSION_PATTERN,
              message: i18n.text("bespokePlugin.field.minVersion.invalid"),
            },
          ]}
        >
          <Input placeholder="0.1.0" maxLength={32} />
        </Form.Item>
        <Form.Item
          name="description"
          label={i18n.text("bespokePlugin.field.description")}
        >
          <Input.TextArea rows={2} />
        </Form.Item>
        <RepoUrlFields />
        <Form.Item name="icon" hidden={true}>
          <Input />
        </Form.Item>
        <Form.Item label={i18n.text("bespokePlugin.field.icon")}>
          <IconSelector
            value={iconValue || ""}
            placeholder={i18n.text("bespokePlugin.field.icon.placeholder")}
            onChange={(v) => form.setFieldValue("icon", v ? v : "")}
          />
        </Form.Item>
        <Form.Item label={i18n.text("bespokePlugin.field.devPath")}>
          <Space.Compact block>
            <Form.Item name="devPath" noStyle>
              <Input
                placeholder={i18n.text(
                  "bespokePlugin.field.devPath.placeholder",
                )}
              />
            </Form.Item>
            <Button
              icon={<FolderOpenOutlined />}
              onClick={handleSelectFolder}
            >
              {i18n.text("bespokePlugin.action.selectFolder")}
            </Button>
          </Space.Compact>
        </Form.Item>
        <Form.Item
          shouldUpdate={(prev, curr) => prev.devPath !== curr.devPath}
          noStyle
        >
          {({ getFieldValue }) => (
            <Form.Item
              name="devMode"
              label={i18n.text("bespokePlugin.field.devMode")}
              valuePropName="checked"
              extra={i18n.text("bespokePlugin.field.devMode.hint")}
            >
              <Switch disabled={!(getFieldValue("devPath") || "").trim()} />
            </Form.Item>
          )}
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default CreatePluginModal;
