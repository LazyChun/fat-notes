import React, { useEffect } from "react";
import { Checkbox, Form, Input, Modal, Select } from "antd";
import { useI18n } from "hooks";
import type { ModelItem } from "reducers/settings/aiSlice";

interface AiModelModalProps {
  open: boolean;
  item: ModelItem | null;
  onCancel: () => void;
  onSubmit: (item: ModelItem) => void;
}

const AiModelModal = (props: AiModelModalProps) => {
  const { open, item, onCancel, onSubmit } = props;
  const i18n = useI18n();
  const [form] = Form.useForm();

  const isEdit = !!item;

  const title = isEdit
    ? i18n.text("ai.settings.edit.model")
    : i18n.text("ai.settings.add.model");

  useEffect(() => {
    if (!open) return;
    const model = item || null;
    form.setFieldsValue({
      id: model?.id,
      name: model?.name || "",
      url: model?.url || "",
      apiKey: model?.apiKey || "",
      model: model?.model || "",
      supportImages: !!model?.supportImages,
      apiType: model?.apiType || "Chat",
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
        const payload: ModelItem = {
          id: isEdit ? (values.id as string) : "new",
          name: values.name as string,
          url: values.url as string,
          apiKey: (values.apiKey as string) || "",
          model: (values.model as string) || undefined,
          supportImages: !!values.supportImages,
          apiType: (values.apiType as string) || "Chat",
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
          label={i18n.text("ai.settings.form.name")}
          rules={[
            {
              required: true,
              message: i18n.text("ai.settings.form.name.required"),
            },
          ]}
        >
          <Input
            placeholder={i18n.text("ai.settings.form.name.placeholder")}
            allowClear={true}
          />
        </Form.Item>

        <Form.Item
          name="url"
          label={i18n.text("ai.settings.form.url")}
          rules={[
            {
              required: true,
              message: i18n.text("ai.settings.form.url.required"),
            },
          ]}
        >
          <Input
            placeholder={i18n.text("ai.settings.form.url.placeholder")}
            allowClear={true}
          />
        </Form.Item>

        <Form.Item name="apiKey" label={i18n.text("ai.settings.form.apiKey")}>
          <Input.Password
            placeholder={i18n.text("ai.settings.form.apiKey.placeholder")}
            allowClear={true}
          />
        </Form.Item>

        <Form.Item name="model" label={i18n.text("ai.settings.form.model")}>
          <Input
            placeholder={i18n.text("ai.settings.form.model.placeholder")}
            allowClear={true}
          />
        </Form.Item>

        <Form.Item name="apiType" label={i18n.text("ai.settings.form.apiType")}>
          <Select
            options={[
              { value: "Chat", label: i18n.text("ai.settings.apiType.chat") },
              {
                value: "DoubaoResponse",
                label: i18n.text("ai.settings.apiType.doubao"),
              },
            ]}
            placeholder={i18n.text("ai.settings.form.apiType.placeholder")}
          />
        </Form.Item>

        <Form.Item name="supportImages" valuePropName="checked">
          <Checkbox>{i18n.text("ai.settings.form.supportImages")}</Checkbox>
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default AiModelModal;
