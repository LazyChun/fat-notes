import React from "react";
import styles from "./WinButton.less";
import classNames from "classnames";

interface WinButtonProps {
  children?: React.ReactNode;
  onClick?: () => void;
  // 是否是关闭按钮
  isClose?: boolean;
}

const WinButton = (props: WinButtonProps) => {
  const { children, onClick, isClose } = props;
  return (
    <div
      onClick={onClick}
      className={classNames(styles.container, { [styles.close]: isClose })}
    >
      {children}
    </div>
  );
};

export default WinButton;
