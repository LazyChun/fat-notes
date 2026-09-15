import React from "react";
import { Button, Modal } from "antd";
import { useI18n } from "hooks";
import styles from "./RejectedReasonModal.less";

interface RejectedReasonModalProps {
  open: boolean;
  rejectReason?: string;
  onCancel: () => void;
  onRepublish: () => void;
}

const RejectedReasonModal: React.FC<RejectedReasonModalProps> = (props) => {
  const { open, rejectReason, onCancel, onRepublish } = props;
  const i18n = useI18n();
  const reasonText =
    String(rejectReason || "").trim() ||
    i18n.text("extensions.publishButton.rejected.modal.emptyReason");

  return (
    <Modal
      open={open}
      title={i18n.text("extensions.publishButton.rejected.modal.title")}
      destroyOnClose={true}
      maskClosable={false}
      onCancel={onCancel}
      footer={[
        <Button key="cancel" onClick={onCancel}>
          {i18n.text("common.cancel")}
        </Button>,
        <Button key="republish" type="primary" onClick={onRepublish}>
          {i18n.text("extensions.publishButton.rejected.modal.republish")}
        </Button>,
      ]}
    >
      <div style={{ marginTop: 16 }} className={styles.reasonLabel}>
        {i18n.text("extensions.publishButton.rejected.modal.reason")}
      </div>
      <div className={styles.reasonContent}>{reasonText}</div>
    </Modal>
  );
};

export default RejectedReasonModal;
