import React, { useEffect } from "react";
import { Form, Input, Modal } from "antd";
import { useI18n } from "hooks";
import type { SystemI18nTextItem } from "reducers/settings/systemDataSlice";
import { TagsSelector } from "components";

interface SystemI18nTextModalProps {
  open: boolean;
  item: SystemI18nTextItem | null;
  onCancel: () => void;
  onSubmit: (item: SystemI18nTextItem) => void;
}

const SystemI18nTextModal = (props: SystemI18nTextModalProps) => {
  const { open, item, onCancel, onSubmit } = props;
  const i18n = useI18n();
  const [form] = Form.useForm();

  const isEdit = !!item;
  const title = isEdit
    ? i18n.text("systemData.i18nTexts.edit")
    : i18n.text("systemData.i18nTexts.add");

  useEffect(() => {
    if (!open) return;
    const model = item || null;
    form.setFieldsValue({
      id: model?.id,
      prefix: model?.prefix || "",
      textZh: model?.text?.zh_CN || "",
      textEn: model?.text?.en_US || "",
      tags: model?.tags || [],
      createdAt: model?.createdAt || 0,
      updatedAt: model?.updatedAt || 0,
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
        const payload: SystemI18nTextItem = {
          id: isEdit ? (values.id as string) : "new",
          prefix: values.prefix as string,
          text: {
            zh_CN: values.textZh as string,
            en_US: values.textEn as string,
          },
          tags: (values.tags as string[]) || [],
          createdAt: isEdit ? (values.createdAt as number) : 0,
          updatedAt: isEdit ? (values.updatedAt as number) : 0,
        };
        onSubmit(payload);
      }}
      destroyOnHidden={true}
      mask={{ closable: false }}
      width={640}
    >
      <Form form={form} layout="vertical">
        <Form.Item name="id" hidden={true}>
          <Input />
        </Form.Item>
        <Form.Item name="createdAt" hidden={true}>
          <Input />
        </Form.Item>
        <Form.Item name="updatedAt" hidden={true}>
          <Input />
        </Form.Item>

        <Form.Item
          name="prefix"
          label={i18n.text("systemData.i18nTexts.field.prefix")}
          rules={[
            {
              required: true,
              message: i18n.text("systemData.i18nTexts.field.prefix.required"),
            },
          ]}
        >
          <Input
            placeholder={i18n.text(
              "systemData.i18nTexts.field.prefix.placeholder",
            )}
            allowClear={true}
          />
        </Form.Item>

        <Form.Item
          name="textZh"
          label={i18n.text("systemData.i18nTexts.field.textZh")}
          rules={[
            {
              required: true,
              message: i18n.text("systemData.i18nTexts.field.textZh.required"),
            },
          ]}
        >
          <Input.TextArea
            placeholder={i18n.text(
              "systemData.i18nTexts.field.textZh.placeholder",
            )}
            allowClear={true}
            autoSize={{ minRows: 2, maxRows: 6 }}
          />
        </Form.Item>

        <Form.Item
          name="textEn"
          label={i18n.text("systemData.i18nTexts.field.textEn")}
          rules={[
            {
              required: true,
              message: i18n.text("systemData.i18nTexts.field.textEn.required"),
            },
          ]}
        >
          <Input.TextArea
            placeholder={i18n.text(
              "systemData.i18nTexts.field.textEn.placeholder",
            )}
            allowClear={true}
            autoSize={{ minRows: 2, maxRows: 6 }}
          />
        </Form.Item>

        <Form.Item
          name="tags"
          label={i18n.text("systemData.i18nTexts.field.tags")}
          rules={[]}
        >
          <TagsSelector
            allowClear={true}
            placeholderTextId="systemData.i18nTexts.field.tags.placeholder"
          />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default SystemI18nTextModal;
