import React, { useEffect } from "react";
import { Form, Input, Modal } from "antd";
import { useI18n } from "hooks";
import { ColorSelector } from "components";
import type { SystemTagItem } from "reducers/settings/systemDataSlice";

interface SystemTagModalProps {
  open: boolean;
  item: SystemTagItem | null;
  onCancel: () => void;
  onSubmit: (item: SystemTagItem) => void;
}

const SystemTagModal = (props: SystemTagModalProps) => {
  const { open, item, onCancel, onSubmit } = props;
  const i18n = useI18n();
  const [form] = Form.useForm();

  const isEdit = !!item;
  const title = isEdit
    ? i18n.text("systemData.tags.edit")
    : i18n.text("systemData.tags.add");

  useEffect(() => {
    if (!open) return;
    const model = item || null;
    form.setFieldsValue({
      id: model?.id,
      name: model?.name || "",
      color: model?.color || "#1677ff",
    });
  }, [form, item, open]);

  return (
    <Modal
      open={open}
      title={title}
      okText={i18n.text("common.ok")}
      cancelText={i18n.text("common.cancel")}
      onCancel={onCancel}
      onOk={async () => {
        await form.validateFields();
        const values = form.getFieldsValue(true) as {
          id?: string;
          name?: string;
          color?: string;
        };
        const color = typeof values.color === "string" ? values.color : "";
        const payload: SystemTagItem = {
          id: isEdit ? (values.id as string) : "new",
          name: (values.name || "") as string,
          color,
        };
        onSubmit(payload);
      }}
      destroyOnHidden={true}
      mask={{ closable: false }}
    >
      <Form form={form} layout="vertical">
        <Form.Item name="id" hidden={true}>
          <Input />
        </Form.Item>
        <Form.Item name="color" hidden={true}>
          <Input />
        </Form.Item>

        <Form.Item
          name="name"
          label={i18n.text("systemData.tags.field.name")}
          rules={[
            {
              required: true,
              message: i18n.text("systemData.tags.field.name.required"),
            },
          ]}
        >
          <Input
            placeholder={i18n.text("systemData.tags.field.name.placeholder")}
            allowClear={true}
          />
        </Form.Item>

        <Form.Item label={i18n.text("systemData.tags.field.color")}>
          <Form.Item shouldUpdate={true} noStyle={true}>
            {() => {
              const color = (form.getFieldValue("color") as string) || "";
              return (
                <ColorSelector
                  type="textBg"
                  value={color}
                  allowClear={true}
                  onSelect={(c) => form.setFieldsValue({ color: c || "" })}
                />
              );
            }}
          </Form.Item>
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default SystemTagModal;
