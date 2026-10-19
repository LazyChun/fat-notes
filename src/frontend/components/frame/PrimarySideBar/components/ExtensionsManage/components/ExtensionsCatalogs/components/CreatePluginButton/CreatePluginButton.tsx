import React from "react";
import styles from "./CreatePluginButton.less";
import { Tip, Icon } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";
import { Form, Input, Modal, message } from "antd";
import { useState } from "react";

export interface CustomPluginItem {
  id: string;
  name: string;
  description: string | null;
}

interface CreatePluginButtonProps {
  onCreated: (item: CustomPluginItem) => void;
}

const CreatePluginButton: React.FC<CreatePluginButtonProps> = (props) => {
  const { onCreated } = props;
  const i18n = useI18n();
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form] = Form.useForm();

  const stopMouseEvent = (e: unknown) => {
    if (!e || typeof e !== "object") return;
    const ev = e as {
      stopPropagation?: () => void;
      preventDefault?: () => void;
    };
    ev.stopPropagation?.();
    ev.preventDefault?.();
  };

  return (
    <>
      <span className={styles.trigger}>
        <Tip
          type="tooltip"
          text={i18n.text("extensions.catalog.customPlugins.add")}
        >
          <Icon
            button
            size={14}
            type={IconType.ADD}
            onClick={(e) => {
              stopMouseEvent(e);
              setOpen(true);
            }}
          />
        </Tip>
      </span>
      <Modal
        open={open}
        title={i18n.text("extensions.catalog.customPlugins.create.title")}
        okText={i18n.text("common.ok")}
        cancelText={i18n.text("common.cancel")}
        confirmLoading={creating}
        destroyOnHidden={true}
        mask={{ closable: false }}
        onCancel={() => {
          if (creating) return;
          setOpen(false);
          form.resetFields();
        }}
        onOk={async () => {
          if (creating) return;
          await form.validateFields();
          const values = form.getFieldsValue(true) as {
            name?: string;
            description?: string;
          };
          const name = String(values.name || "").trim();
          const description = String(values.description || "").trim() || undefined;
          setCreating(true);
          try {
            const resp = await $.post<{
              id: string;
              name: string;
              description?: string | null;
            }>("app/extension/createPlugin", { name, description });
            if (!resp.isOk) {
              message.error(resp.message || "error");
              return;
            }
            const item = resp.data;
            onCreated({
              id: String(item.id || "").trim(),
              name: String(item.name || "").trim(),
              description: item.description ?? null,
            });
            message.success(
              i18n.text("extensions.catalog.customPlugins.create.success"),
            );
            setOpen(false);
            form.resetFields();
          } finally {
            setCreating(false);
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
        </Form>
      </Modal>
    </>
  );
};

export default CreatePluginButton;

