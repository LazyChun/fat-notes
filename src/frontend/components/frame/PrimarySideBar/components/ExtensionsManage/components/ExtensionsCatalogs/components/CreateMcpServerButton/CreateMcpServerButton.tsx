import React from "react";
import styles from "./CreateMcpServerButton.less";
import { Tip, Icon } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";
import { Form, Input, Modal, message } from "antd";
import { useCallback, useState } from "react";

export interface CustomMcpServerItem {
  id: string;
  name: string;
  description: string | null;
}

interface CreateMcpServerButtonProps {
  onCreated: (item: CustomMcpServerItem) => void;
}

const CreateMcpServerButton: React.FC<CreateMcpServerButtonProps> = (props) => {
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

  const validateEnglishName = useCallback(
    (_: unknown, value: string) => {
      const name = String(value || "").trim();
      if (!name) {
        return Promise.reject(
          new Error(
            i18n.text(
              "extensions.catalog.customMcpServers.field.name.required",
            ),
          ),
        );
      }
      if (!/^[A-Za-z]+$/.test(name)) {
        return Promise.reject(
          new Error(
            i18n.text(
              "extensions.catalog.customMcpServers.field.name.englishOnly",
            ),
          ),
        );
      }
      return Promise.resolve();
    },
    [i18n],
  );

  return (
    <>
      <span className={styles.trigger}>
        <Tip
          type="tooltip"
          text={i18n.text("extensions.catalog.customMcpServers.add")}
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
        title={i18n.text("extensions.catalog.customMcpServers.create.title")}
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
          const description = String(values.description || "").trim();
          setCreating(true);
          try {
            const resp = await $.post<{
              id?: string;
              name?: string;
              description?: string | null;
            }>("app/extension/createMcpServer", {
              name,
              description,
            });
            if (!resp.isOk) {
              message.error(resp.message || "error");
              return;
            }
            const item = {
              id: String(resp.data?.id || "").trim(),
              name: String(resp.data?.name || "").trim(),
              description: resp.data?.description ?? null,
            };
            if (!item.id || !item.name) {
              message.error("error");
              return;
            }
            onCreated(item);
            message.success(
              i18n.text("extensions.catalog.customMcpServers.create.success"),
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
            label={i18n.text("extensions.catalog.customMcpServers.field.name")}
            rules={[{ validator: validateEnglishName }]}
          >
            <Input
              maxLength={80}
              allowClear
              placeholder={i18n.text(
                "extensions.catalog.customMcpServers.field.name.placeholder",
              )}
            />
          </Form.Item>
          <Form.Item
            name="description"
            label={i18n.text(
              "extensions.catalog.customMcpServers.field.description",
            )}
          >
            <Input.TextArea
              autoSize={{ minRows: 3, maxRows: 8 }}
              maxLength={500}
              allowClear
              placeholder={i18n.text(
                "extensions.catalog.customMcpServers.field.description.placeholder",
              )}
            />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
};

export default CreateMcpServerButton;
