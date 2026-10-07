import React, { useEffect } from "react";
import styles from "./EditPluginModal.less";
import classnames from "classnames";
import { Form, Input, Modal, message } from "antd";
import { IconSelector } from "components";
import { useI18n } from "hooks";
import requests from "@/utils/requests";

const BUILD_CODE_PATTERN = /^[A-Za-z]+(?:-[A-Za-z]+)*$/;

export interface EditPluginFormValues {
  name: string;
  code: string;
  description?: string;
  icon?: string;
}

export interface EditPluginTarget {
  id: string;
  name?: string;
  code?: string | null;
  description?: string | null;
  icon?: string | null;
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
    if (open && item) {
      form.setFieldsValue({
        name: item.name || "",
        code: item.code || "",
        description: item.description || "",
        icon: item.icon || "",
      });
    }
  }, [open, item, form]);

  const handleOk = async () => {
    if (!item) return;
    const values = await form.validateFields();
    const payload = {
      id: item.id,
      name: String(values.name || "").trim(),
      code: String(values.code || "").trim(),
      description: String(values.description || "").trim(),
      icon: String(values.icon || "").trim(),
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
      destroyOnClose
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
          name="description"
          label={i18n.text("bespokePlugin.field.description")}
        >
          <Input.TextArea rows={2} />
        </Form.Item>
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
