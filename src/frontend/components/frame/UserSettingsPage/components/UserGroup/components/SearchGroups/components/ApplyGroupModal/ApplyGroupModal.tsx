import React from "react";
import { Input, Modal } from "antd";
import { useI18n } from "hooks";
import styles from "./ApplyGroupModal.less";

interface ApplyGroupModalProps {
  open: boolean;
  submitting: boolean;
  message: string;
  onMessageChange: (message: string) => void;
  onOk: () => void;
  onCancel: () => void;
}

const ApplyGroupModal: React.FC<ApplyGroupModalProps> = (props) => {
  const { open, submitting, message, onMessageChange, onOk, onCancel } = props;
  const i18n = useI18n();

  return (
    <Modal
      open={open}
      title={i18n.text("user.group.apply.modal.title")}
      okText={i18n.text("user.group.apply.modal.ok")}
      cancelText={i18n.text("common.cancel")}
      confirmLoading={submitting}
      onOk={onOk}
      onCancel={onCancel}
    >
      <Input.TextArea
        className={styles.message}
        rows={4}
        value={message}
        onChange={(e) => onMessageChange(e.target.value)}
        placeholder={i18n.text("user.group.apply.modal.message.placeholder")}
      />
    </Modal>
  );
};

export default ApplyGroupModal;

