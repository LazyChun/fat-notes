import React, { useEffect } from "react";
import { Button, Form, Input, Modal, Select, Space, Switch } from "antd";
import { FolderOpenOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import type { SkillItem } from "reducers/settings/aiSlice";

interface AiSkillModalProps {
  open: boolean;
  item: SkillItem | null;
  onCancel: () => void;
  onSubmit: (item: SkillItem) => void;
}

const AiSkillModal = (props: AiSkillModalProps) => {
  const { open, item, onCancel, onSubmit } = props;
  const i18n = useI18n();
  const [form] = Form.useForm();

  const isEdit = !!item;

  const title = isEdit
    ? i18n.text("ai.settings.edit.skill")
    : i18n.text("ai.settings.add.skill");

  useEffect(() => {
    if (!open) return;
    const skill = item || null;
    form.setFieldsValue({
      id: skill?.id,
      name: skill?.name || "",
      description: skill?.description || "",
      tags: skill?.tags || [],
      langs: skill?.langs || [],
      enable: skill?.enable ?? true,
      skillPath: skill?.skillPath || "",
    });
  }, [form, item, open]);

  const handleSelectFolder = async () => {
    const winUid = "master";
    try {
      const result = await $.get<{ path?: string }>(`/selectFolder/${winUid}`);
      if (result.isOk && result.data?.path) {
        form.setFieldsValue({ skillPath: result.data.path });
      }
    } catch (error) {
      console.error("选择文件夹失败:", error);
    }
  };

  return (
    <Modal
      open={open}
      title={title}
      okText={i18n.text("common.ok")}
      cancelText={i18n.text("common.cancel")}
      onCancel={onCancel}
      onOk={async () => {
        const values = await form.validateFields();
        const payload: SkillItem = {
          id: isEdit ? (values.id as string) : "new",
          name: values.name as string,
          description: (values.description as string) || undefined,
          tags: (values.tags as string[]) || undefined,
          langs: (values.langs as string[]) || undefined,
          enable: values.enable !== undefined ? !!values.enable : true,
          skillPath: (values.skillPath as string) || undefined,
        };
        onSubmit(payload);
      }}
      destroyOnClose={true}
      maskClosable={false}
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
          name="description"
          label={i18n.text("ai.mcp.field.description")}
        >
          <Input.TextArea
            autoSize={{ minRows: 2, maxRows: 6 }}
            placeholder={i18n.text("ai.mcp.field.description.placeholder")}
            allowClear={true}
          />
        </Form.Item>

        <Form.Item name="tags" label={i18n.text("ai.kb.form.tags")}>
          <Select
            mode="tags"
            tokenSeparators={[",", " "]}
            placeholder={i18n.text("ai.kb.form.tags.placeholder")}
            options={[]}
          />
        </Form.Item>

        <Form.Item
          name="langs"
          label={i18n.text("ai.settings.form.langs")}
          tooltip={i18n.text("ai.settings.form.langs.hint")}
        >
          <Select
            mode="tags"
            tokenSeparators={[",", " "]}
            placeholder={i18n.text("ai.settings.form.langs.placeholder")}
            options={[]}
          />
        </Form.Item>

        <Form.Item
          name="enable"
          label={i18n.text("ai.mcp.field.enable")}
          valuePropName="checked"
        >
          <Switch
            checkedChildren={i18n.text("common.bool.open")}
            unCheckedChildren={i18n.text("common.bool.close")}
          />
        </Form.Item>

        <Form.Item label={i18n.text("ai.skill.field.skillPath")}>
          <Space.Compact style={{ width: "100%" }}>
            <Form.Item name="skillPath" noStyle={true}>
              <Input
                placeholder={i18n.text("ai.skill.field.skillPath.placeholder")}
                allowClear={true}
              />
            </Form.Item>
            <Button icon={<FolderOpenOutlined />} onClick={handleSelectFolder}>
              {i18n.text("ai.skill.field.skillPath.select")}
            </Button>
          </Space.Compact>
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default AiSkillModal;
