import React, { useEffect } from "react";
import styles from "./EditPluginModal.less";
import classnames from "classnames";
import { Form, Input, Modal, message } from "antd";
import { IconSelector } from "components";
import { useI18n } from "hooks";
import requests from "@/utils/requests";
import RepoUrlFields from "../RepoUrlFields/RepoUrlFields";

const BUILD_CODE_PATTERN = /^[A-Za-z]+(?:-[A-Za-z]+)*$/;
const MIN_VERSION_PATTERN = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

export interface EditPluginFormValues {
  name: string;
  code: string;
  minVersion: string;
  description?: string;
  icon?: string;
  githubUrl?: string;
  giteeUrl?: string;
}

export interface EditPluginTarget {
  id: string;
  name?: string;
  code?: string | null;
  minVersion?: string | null;
  description?: string | null;
  icon?: string | null;
  githubUrl?: string | null;
  giteeUrl?: string | null;
}

interface EditPluginModalProps {
  open: boolean;
  item: EditPluginTarget | null;
  onCancel: () => void;
  onSuccess: () => void;
}

const EditPluginModal: React.FC<EditPluginModalProps> = (props) => {
  const { open, item, onCancel, onSuccess } = props;
  const i18n = useI18n();
  const [form] = Form.useForm<EditPluginFormValues>();

  const iconValue = Form.useWatch("icon", form) as string | undefined;

  useEffect(() => {
    if (!open || !item) return;
    let cancelled = false;
    const stored = String(item.minVersion || "").trim();
    form.setFieldsValue({
      name: item.name || "",
      code: item.code || "",
      minVersion: stored,
      description: item.description || "",
      icon: item.icon || "",
      githubUrl: item.githubUrl || "",
      giteeUrl: item.giteeUrl || "",
    });
    if (stored) {
      return () => {
        cancelled = true;
      };
    }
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
  }, [open, item, form]);

  const handleOk = async () => {
    if (!item) return;
    const values = await form.validateFields();
    const payload = {
      id: item.id,
      name: String(values.name || "").trim(),
      code: String(values.code || "").trim(),
      minVersion: String(values.minVersion || "").trim(),
      description: String(values.description || "").trim(),
      icon: String(values.icon || "").trim(),
      githubUrl: String(values.githubUrl || "").trim(),
      giteeUrl: String(values.giteeUrl || "").trim(),
    };
    const resp = await requests.post<unknown>(
      "app/bespokePlugin/updateBespokePlugin",
      payload,
    );
    if (!resp.isOk) {
      message.error(resp.message || i18n.text("bespokePlugin.edit.failed"));
      return;
    }
    message.success(i18n.text("bespokePlugin.edit.success"));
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
      title={i18n.text("bespokePlugin.edit.title")}
      open={open}
      onCancel={handleCancel}
      onOk={handleOk}
      okText={i18n.text("common.ok")}
      cancelText={i18n.text("common.cancel")}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Form.Item label={i18n.text("bespokePlugin.field.id")}>
          <Input value={item?.id || ""} disabled />
        </Form.Item>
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
      </Form>
    </Modal>
  );
};

export default EditPluginModal;
