import React, { useEffect } from "react";
import { Form, Input, Modal } from "antd";
import { useI18n } from "hooks";
import type { SystemVarItem } from "reducers/settings/systemDataSlice";

interface SystemVarModalProps {
  open: boolean;
  item: SystemVarItem | null;
  onCancel: () => void;
  onSubmit: (item: SystemVarItem) => void;
}

const SystemVarModal = (props: SystemVarModalProps) => {
  const { open, item, onCancel, onSubmit } = props;
  const i18n = useI18n();
  const [form] = Form.useForm();

  const isEdit = !!item;
  const title = isEdit
    ? i18n.text("systemData.variables.edit")
    : i18n.text("systemData.variables.add");

  useEffect(() => {
    if (!open) return;
    const model = item || null;
    form.setFieldsValue({
      id: model?.id,
      name: model?.name || "",
      value: model?.value || "",
      description: model?.description || "",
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
        const values = await form.validateFields();
        const payload: SystemVarItem = {
          id: isEdit ? (values.id as string) : "new",
          name: values.name as string,
          value: (values.value as string) || "",
          description: (values.description as string) || undefined,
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

        <Form.Item
          name="name"
          label={i18n.text("systemData.variables.field.name")}
          rules={[
            {
              required: true,
              message: i18n.text("systemData.variables.field.name.required"),
            },
          ]}
        >
          <Input
            placeholder={i18n.text("systemData.variables.field.name.placeholder")}
            allowClear={true}
          />
        </Form.Item>

        <Form.Item
          name="value"
          label={i18n.text("systemData.variables.field.value")}
        >
          <Input
            placeholder={i18n.text("systemData.variables.field.value.placeholder")}
            allowClear={true}
          />
        </Form.Item>

        <Form.Item
          name="description"
          label={i18n.text("systemData.variables.field.description")}
        >
          <Input.TextArea
            placeholder={i18n.text(
              "systemData.variables.field.description.placeholder",
            )}
            allowClear={true}
            autoSize={{ minRows: 2, maxRows: 6 }}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default SystemVarModal;

