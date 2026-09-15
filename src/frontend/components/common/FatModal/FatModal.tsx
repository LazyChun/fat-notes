import React from "react";
import classNames from "classnames";
import styles from "./FatModal.less";
import { Modal, ModalProps } from "antd";

interface FatModalProps extends ModalProps {}

const FatModal = (props: FatModalProps) => {
  return (
    <Modal
      {...props}
      className={classNames(styles.container, props.className)}
      okButtonProps={{ size: "small", ...props.okButtonProps }}
      cancelButtonProps={{ size: "small", ...props.cancelButtonProps }}
    />
  );
};

export default FatModal;
