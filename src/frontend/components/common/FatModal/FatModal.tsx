import React from "react";
import classNames from "classnames";
import styles from "./FatModal.less";
import { Modal, ModalProps } from "antd";

interface FatModalProps extends ModalProps {}

const resolveMask = (
  mask: ModalProps["mask"],
  maskClosable: ModalProps["maskClosable"],
): ModalProps["mask"] => {
  if (mask === false) {
    return false;
  }
  if (typeof maskClosable !== "boolean") {
    return mask;
  }
  if (mask && typeof mask === "object") {
    return { ...mask, closable: maskClosable };
  }
  return { closable: maskClosable };
};

const FatModal = (props: FatModalProps) => {
  const { maskClosable, mask, destroyOnClose, destroyOnHidden, ...rest } =
    props;
  return (
    <Modal
      {...rest}
      mask={resolveMask(mask, maskClosable)}
      destroyOnHidden={destroyOnHidden ?? destroyOnClose}
      className={classNames(styles.container, props.className)}
      okButtonProps={{ size: "small", ...props.okButtonProps }}
      cancelButtonProps={{ size: "small", ...props.cancelButtonProps }}
    />
  );
};

export default FatModal;
