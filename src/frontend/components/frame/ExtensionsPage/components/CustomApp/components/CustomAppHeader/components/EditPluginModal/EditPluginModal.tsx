import React, { useEffect, useState } from "react";
import { Form, Input, Modal, message } from "antd";
import { IconSelector } from "components";
import { useI18n } from "hooks";
import "./EditPluginModal.less";

interface EditPluginModalProps {
  open: boolean;
  onClose: () => void;
  pluginId: string;
  title: string;
  description?: string | null;
  icon?: string | null;
  onPluginUpdated?: (next: {
    name?: string;
    description?: string | null;
    icon?: string | null;
    lastUpdatedTime?: string;
  }) => void;
}

const EditPluginModal: React.FC<EditPluginModalProps> = (props) => {
  const { open, onClose, pluginId, title, description, icon, onPluginUpdated } =
    props;
  const i18n = useI18n();
  const [form] = Form.useForm();
  const iconValue = Form.useWatch("icon", form) as string | undefined;
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    form.setFieldsValue({
      name: title,
      description: description ?? "",
      icon: icon ?? "",
    });
  }, [description, open, form, icon, title]);

  return (
    <Modal
      open={open}
      title={i18n.text("extensions.catalog.customPlugins.edit.title")}
      okText={i18n.text("common.ok")}
      cancelText={i18n.text("common.cancel")}
      destroyOnHidden={true}
      mask={{ closable: false }}
      confirmLoading={saving}
      onCancel={() => {
        if (saving) return;
        onClose();
        form.resetFields();
      }}
      onOk={async () => {
        if (saving) return;
        await form.validateFields();
        const values = form.getFieldsValue(true) as {
          name?: string;
          description?: string;
          icon?: string;
        };
        const name = String(values.name || "").trim();
        const nextDescription =
          String(values.description || "").trim() || undefined;
        const nextIcon = String(values.icon || "").trim() || undefined;

        setSaving(true);
        try {
          const resp = await $.post<{
            id?: string;
            name?: string;
            description?: string | null;
            icon?: string | null;
            lastUpdatedTime?: string;
          }>("app/extension/updatePlugin", {
            id: pluginId,
            name,
            description: nextDescription,
            icon: nextIcon,
          });
          if (!resp.isOk) {
            message.error(resp.message || "error");
            return;
          }
          onPluginUpdated?.(resp.data || {});
          message.success(
            i18n.text("extensions.catalog.customPlugins.edit.success"),
          );
          onClose();
          form.resetFields();
        } finally {
          setSaving(false);
        }
      }}
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="name"
          label={i18n.text("extensions.catalog.customPlugins.field.name")}
          rules={[
            {
              required: true,
              message: i18n.text(
                "extensions.catalog.customPlugins.field.name.required",
              ),
            },
          ]}
        >
          <Input
            placeholder={i18n.text(
              "extensions.catalog.customPlugins.field.name.placeholder",
            )}
            maxLength={80}
            allowClear
          />
        </Form.Item>
        <Form.Item
          name="description"
          label={i18n.text(
            "extensions.catalog.customPlugins.field.description",
          )}
        >
          <Input.TextArea
            placeholder={i18n.text(
              "extensions.catalog.customPlugins.field.description.placeholder",
            )}
            autoSize={{ minRows: 3, maxRows: 8 }}
            maxLength={500}
            allowClear
          />
        </Form.Item>
        <Form.Item name="icon" hidden={true}>
          <Input />
        </Form.Item>
        <Form.Item
          label={i18n.text("extensions.catalog.customPlugins.field.icon")}
        >
          <IconSelector
            value={iconValue || ""}
            placeholder={i18n.text(
              "extensions.catalog.customPlugins.field.icon.placeholder",
            )}
            onChange={(v) => form.setFieldValue("icon", v ? v : "")}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default EditPluginModal;
