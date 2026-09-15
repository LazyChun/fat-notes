import React, { useEffect, useState } from "react";
import { Form, Input, Modal, Select, message } from "antd";
import { requests } from "utils";
import { useI18n } from "hooks";
import { Group } from "../../../../types";
import styles from "./EditGroupModal.less";

interface EditGroupModalProps {
  open: boolean;
  group: Group | null;
  onCancel: () => void;
  onUpdated: () => void;
}

const EditGroupModal: React.FC<EditGroupModalProps> = (props) => {
  const { open, group, onCancel, onUpdated } = props;
  const i18n = useI18n();
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    form.setFieldsValue({
      name: group?.name || "",
      description: group?.description || "",
      join_type: group?.join_type || "apply",
    });
  }, [open, group?.id]);

  const handleOk = async () => {
    if (!group?.id) return;
    const values = await form.validateFields();
    setSubmitting(true);
    try {
      const res = await requests.put<Group>(`/app/server/groups/${group.id}`, {
        name: values.name as string,
        description: (values.description as string) || "",
        join_type: values.join_type as Group["join_type"],
      });
      if (res.code === 200) {
        message.success(i18n.text("user.group.edit.success"));
        onCancel();
        onUpdated();
        return;
      }
      message.error(res.message || i18n.text("user.group.edit.error"));
    } catch (error) {
      message.error(i18n.text("user.group.error.network"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      className={styles["edit-group-modal"]}
      open={open}
      title={i18n.text("user.group.edit.title")}
      okText={i18n.text("common.ok")}
      cancelText={i18n.text("common.cancel")}
      onCancel={onCancel}
      onOk={handleOk}
      confirmLoading={submitting}
      okButtonProps={{ disabled: !group?.id }}
      destroyOnClose
      maskClosable={false}
    >
      <Form form={form} style={{ marginTop: 12 }} layout="vertical">
        <Form.Item
          name="name"
          label={i18n.text("user.group.create.form.name")}
          rules={[
            {
              required: true,
              message: i18n.text("user.group.create.form.name.required"),
            },
          ]}
        >
          <Input
            placeholder={i18n.text("user.group.create.form.name.placeholder")}
          />
        </Form.Item>

        <Form.Item
          name="join_type"
          label={i18n.text("user.group.create.form.joinType")}
          rules={[
            {
              required: true,
              message: i18n.text("user.group.create.form.joinType.required"),
            },
          ]}
        >
          <Select
            options={[
              {
                value: "apply",
                label: i18n.text("user.group.joinType.apply"),
              },
              {
                value: "free",
                label: i18n.text("user.group.joinType.free"),
              },
            ]}
          />
        </Form.Item>

        <Form.Item
          name="description"
          label={i18n.text("user.group.create.form.description")}
        >
          <Input.TextArea
            placeholder={i18n.text(
              "user.group.create.form.description.placeholder",
            )}
            rows={4}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default EditGroupModal;
