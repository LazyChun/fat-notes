import React from "react";
import { useI18n } from "hooks";

const ModalTitle = () => {
  const i18n = useI18n();
  return (
    <div>
      <div>{i18n.text("action.modal.title")}</div>
    </div>
  );
};

export default ModalTitle;
