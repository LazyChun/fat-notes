import React, { useEffect, useMemo } from "react";
import { Form, Input, Modal, Select, Tag } from "antd";
import type { CustomTagProps } from "@rc-component/select/lib/BaseSelect";
import { useI18n } from "hooks";
import type {
  SystemMemberItem,
  SystemTagItem,
} from "reducers/settings/systemDataSlice";
import { color } from "utils";

interface SystemMemberModalProps {
  open: boolean;
  item: SystemMemberItem | null;
  tags: SystemTagItem[];
  onCancel: () => void;
  onSubmit: (item: SystemMemberItem) => void;
}

const SystemMemberModal = (props: SystemMemberModalProps) => {
  const { open, item, tags, onCancel, onSubmit } = props;
  const i18n = useI18n();
  const [form] = Form.useForm();

  const isEdit = !!item;
  const title = isEdit
    ? i18n.text("systemData.members.edit")
    : i18n.text("systemData.members.add");

  const tagsMap = useMemo(() => {
    const map = new Map<string, SystemTagItem>();
    tags.forEach((t) => map.set(t.id, t));
    return map;
  }, [tags]);

  useEffect(() => {
    if (!open) return;
    const model = item || null;
    form.setFieldsValue({
      id: model?.id,
      name: model?.name || "",
      phone: model?.phone || "",
      email: model?.email || "",
      tagIds: model?.tagIds || [],
    });
  }, [form, item, open]);

  const renderColoredTag = (
    tag: SystemTagItem,
    opts?: { closable?: boolean; onClose?: () => void },
  ) => {
    const bgColor = tag.color?.trim() || "#1677ff";
    const isBgDark = !!color.isDarkColor(bgColor);
    const isBgTransparent = color.isTransparent(bgColor);
    const textColor = isBgTransparent
      ? undefined
      : isBgDark
        ? "#ffffff"
        : "rgba(0,0,0,0.88)";
    return (
      <Tag
        closable={!!opts?.closable}
        onClose={opts?.onClose}
        style={{
          backgroundColor: bgColor,
          borderColor: bgColor,
          color: textColor,
          marginInlineEnd: 0,
        }}
      >
        {tag.name}
      </Tag>
    );
  };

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
          phone?: string;
          email?: string;
          tagIds?: string[];
        };
        const payload: SystemMemberItem = {
          id: isEdit ? (values.id as string) : "new",
          name: (values.name || "").trim(),
          phone: (values.phone || "").trim() || undefined,
          email: (values.email || "").trim() || undefined,
          tagIds: (values.tagIds || []).filter((id) => typeof id === "string"),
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
          label={i18n.text("systemData.members.field.name")}
          rules={[
            {
              required: true,
              message: i18n.text("systemData.members.field.name.required"),
            },
          ]}
        >
          <Input
            placeholder={i18n.text("systemData.members.field.name.placeholder")}
            allowClear={true}
          />
        </Form.Item>

        <Form.Item
          name="phone"
          label={i18n.text("systemData.members.field.phone")}
        >
          <Input
            placeholder={i18n.text("systemData.members.field.phone.placeholder")}
            allowClear={true}
          />
        </Form.Item>

        <Form.Item
          name="email"
          label={i18n.text("systemData.members.field.email")}
          rules={[
            {
              type: "email",
              message: i18n.text("systemData.members.field.email.invalid"),
            },
          ]}
        >
          <Input
            placeholder={i18n.text("systemData.members.field.email.placeholder")}
            allowClear={true}
          />
        </Form.Item>

        <Form.Item
          name="tagIds"
          label={i18n.text("systemData.members.field.tags")}
        >
          <Select
            mode="multiple"
            allowClear={true}
            placeholder={i18n.text("systemData.members.field.tags.placeholder")}
            options={tags.map((t) => ({
              value: t.id,
              label: t.name,
            }))}
            tagRender={(tagProps: CustomTagProps) => {
              const id = String(tagProps.value || "");
              const tag = tagsMap.get(id);
              const closable =
                typeof tagProps.closable === "boolean" ? tagProps.closable : true;
              const onClose =
                typeof tagProps.onClose === "function"
                  ? (tagProps.onClose as () => void)
                  : undefined;
              return (
                <span
                  onMouseDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  style={{ display: "inline-flex" }}
                >
                  {tag ? (
                    renderColoredTag(tag, { closable, onClose })
                  ) : (
                    <Tag closable={closable} onClose={onClose}>
                      {tagProps.label}
                    </Tag>
                  )}
                </span>
              );
            }}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default SystemMemberModal;
