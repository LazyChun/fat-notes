import React, { useEffect, useState } from "react";
import { Form, Input, Modal, message } from "antd";
import { useI18n } from "hooks";
import type { CustomSkillItem } from "../CreateSkillButton/CreateSkillButton";

interface SkillEditModalProps {
  open: boolean;
  item: CustomSkillItem | null;
  onCancel: () => void;
  onUpdated: (item: CustomSkillItem) => void;
}

const SkillEditModal: React.FC<SkillEditModalProps> = (props) => {
  const { open, item, onCancel, onUpdated } = props;
  const i18n = useI18n();
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  useEffect(() => {
    if (!open || !item?.id) return;
    let cancelled = false;
    form.setFieldsValue({
      name: item.name || "",
      description: item.description || "",
    });
    (async () => {
      const resp = await $.get<
        Array<{ id?: string; name?: string; description?: string | null }>
      >("app/extension/listSkills");
      if (cancelled || !resp.isOk) return;
      const list = Array.isArray(resp.data) ? resp.data : [];
      const latest = list.find(
        (it) => String(it.id || "").trim() === String(item.id || "").trim(),
      );
      if (!latest) return;
      form.setFieldsValue({
        name: String(latest.name || "").trim(),
        description: String(latest.description || "").trim(),
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [form, item, open]);

  return (
    <Modal
      open={open}
      title={i18n.text("extensions.catalog.customSkills.edit.title")}
      okText={i18n.text("common.ok")}
      cancelText={i18n.text("common.cancel")}
      confirmLoading={saving}
      destroyOnClose={true}
      maskClosable={false}
      onCancel={() => {
        if (saving) return;
        onCancel();
        form.resetFields();
      }}
      onOk={async () => {
        if (!item || saving) return;
        await form.validateFields();
        const values = form.getFieldsValue(true) as {
          name?: string;
          description?: string;
        };
        const name = String(values.name || "").trim();
        const description = String(values.description || "").trim() || null;
        setSaving(true);
        try {
          const resp = await $.post<{
            id: string;
            name: string;
            description?: string | null;
          }>("app/extension/updateSkill", {
            id: item.id,
            name,
            description,
          });
          if (!resp.isOk) {
            message.error(resp.message || "error");
            return;
          }
          onUpdated({
            id: String(resp.data.id || "").trim(),
            name: String(resp.data.name || "").trim(),
            description: resp.data.description ?? null,
          });
          window.dispatchEvent(
            new CustomEvent("extension-skill-updated", {
              detail: {
                id: String(resp.data.id || "").trim(),
                name: String(resp.data.name || "").trim(),
                description: resp.data.description ?? null,
              },
            }),
          );
          message.success(
            i18n.text("extensions.catalog.customSkills.edit.success"),
          );
          onCancel();
          form.resetFields();
        } finally {
          setSaving(false);
        }
      }}
    >
      <Form form={form} layout="vertical">
        <Form.Item
          name="name"
          label={i18n.text("extensions.catalog.customSkills.field.name")}
          rules={[
            {
              required: true,
              message: i18n.text(
                "extensions.catalog.customSkills.field.name.required",
              ),
            },
          ]}
        >
          <Input
            placeholder={i18n.text(
              "extensions.catalog.customSkills.field.name.placeholder",
            )}
            maxLength={80}
            allowClear
          />
        </Form.Item>
        <Form.Item
          name="description"
          label={i18n.text("extensions.catalog.customSkills.field.description")}
        >
          <Input.TextArea
            placeholder={i18n.text(
              "extensions.catalog.customSkills.field.description.placeholder",
            )}
            autoSize={{ minRows: 3, maxRows: 8 }}
            maxLength={500}
            allowClear
          />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default SkillEditModal;
