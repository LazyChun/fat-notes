import React, { useEffect } from "react";
import styles from "./Header.less";
import { Left, Right, Center } from "./components";
import classNames from "classnames";
import { syncWinStatus } from "reducers/frame/frameSlice";
import { useAppDispatch } from "reducers/store";

//组件头部 (拖拽移动/双击最大化/右键系统菜单由 WebView2 app-region 原生处理)
const Header = () => {
  const dispatch = useAppDispatch();

  // 原生窗口操作(任务栏图标/Aero Snap/双击拖拽区)后同步最大化状态到按钮图标
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const onResize = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        dispatch(syncWinStatus());
      }, 100);
    };
    window.addEventListener("resize", onResize);
    onResize();
    return () => {
      window.removeEventListener("resize", onResize);
      if (timer) clearTimeout(timer);
    };
  }, [dispatch]);

  return (
    <div className={classNames(styles.container)}>
      <Left></Left>
      <Center></Center>
      <Right></Right>
    </div>
  );
};

export default Header;
