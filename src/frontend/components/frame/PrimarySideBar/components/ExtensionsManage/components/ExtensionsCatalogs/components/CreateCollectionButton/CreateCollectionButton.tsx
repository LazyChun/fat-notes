import React, { useState } from "react";
import styles from "./CreateCollectionButton.less";
import { Tip, Icon } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";
import { Form, Input, Modal, message } from "antd";

export interface CustomCollectionItem {
  id: string;
  name: string;
  description: string | null;
}

interface CreateCollectionButtonProps {
  onCreated: (item: CustomCollectionItem) => void;
}

const CreateCollectionButton: React.FC<CreateCollectionButtonProps> = (
  props,
) => {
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
          text={i18n.text("extensions.catalog.myCollections.add")}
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
        title={i18n.text("extensions.catalog.myCollections.create.title")}
        okText={i18n.text("common.ok")}
        cancelText={i18n.text("common.cancel")}
        confirmLoading={creating}
        destroyOnClose={true}
        maskClosable={false}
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
            const resp = await $.post<CustomCollectionItem>(
              "app/extension/createCollection",
              {
                name,
                description,
                items: [],
              },
            );
            if (!resp.isOk || !resp.data?.id) {
              message.error(resp.message || "error");
              return;
            }
            message.success(
              i18n.text("extensions.catalog.myCollections.create.success"),
            );
            onCreated({
              id: String(resp.data.id),
              name: String(resp.data.name || name),
              description: resp.data.description ?? description,
            });
            setOpen(false);
            form.resetFields();
          } finally {
            setCreating(false);
          }
        }}
      >
        <Form form={form} layout="vertical" preserve={false}>
          <Form.Item
            name="name"
            label={i18n.text("extensions.catalog.myCollections.field.name")}
            rules={[
              {
                required: true,
                message: i18n.text(
                  "extensions.catalog.myCollections.field.name.required",
                ),
              },
            ]}
          >
            <Input
              maxLength={80}
              placeholder={i18n.text(
                "extensions.catalog.myCollections.field.name.placeholder",
              )}
            />
          </Form.Item>
          <Form.Item
            name="description"
            label={i18n.text(
              "extensions.catalog.myCollections.field.description",
            )}
          >
            <Input.TextArea
              maxLength={2000}
              rows={3}
              placeholder={i18n.text(
                "extensions.catalog.myCollections.field.description.placeholder",
              )}
            />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
};

export default CreateCollectionButton;
