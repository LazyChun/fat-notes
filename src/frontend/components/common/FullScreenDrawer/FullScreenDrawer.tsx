import React, { ReactNode, useEffect, useMemo } from "react";
import styles from "./FullScreenDrawer.less";
import classNames from "classnames";
import { createPortal } from "react-dom";

interface FullScreenDrawerProps {
  children: ReactNode;
  visible?: boolean;
}

const _FullScreenDrawer = (props: FullScreenDrawerProps) => {
  const { visible, children } = props;
  return visible ? (
    <div
      onClick={(e) => {
        //  e.stopPropagation();
        // e.preventDefault不能使用，否则会导致ant Radio无法触发事件
        // e.preventDefault();
      }}
      className={classNames(styles.container)}
    >
      {children}
    </div>
  ) : null;
};

// 全屏抽屉
const FullScreenDrawer = (props: FullScreenDrawerProps) => {
  const drawerid = useMemo(() => {
    return "drawr_" + Math.random().toString();
  }, []);
  const elementTorenderTo = useMemo(() => {
    const bodyElement = document.body;
    const element =
      document.getElementById(drawerid) || document.createElement("div");
    element.id = drawerid;
    bodyElement.appendChild(element);
    return element;
  }, []);

  useEffect(() => {
    return () => {
      const bodyElement = document.body;
      const ele = document.getElementById(drawerid);
      bodyElement.removeChild(ele);
    };
  }, []);

  return createPortal(<_FullScreenDrawer {...props} />, elementTorenderTo);
};

export default FullScreenDrawer;
