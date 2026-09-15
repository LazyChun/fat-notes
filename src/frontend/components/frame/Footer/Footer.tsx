/*
 * @Author: zhangchun
 * @Date: 2026-09-14 12:20:33
 * @Last Modified by:   zhangchun
 * @Last Modified time: 2026-09-14 12:20:33
 */
import React, { useMemo } from "react";
import styles from "./Footer.less";
import classname from "classnames";
import { useAppSelector } from "reducers/store";
import PluginBlockBox from "../../plugin/PluginBlockBox/PluginBlockBox";
import { FooterSlot } from "components";

// 底部状态栏
const Footer = () => {
  const layoutShowStatusBar = useAppSelector(
    (state) => state.frame.layoutShowStatusBar,
  );
  const activeApps = useAppSelector((state) => state.app.activeApps);

  // Collect all status bar widgets from active plugins
  const statusBarBlocks = useMemo(() => {
    return activeApps.flatMap((app) => app.statusBarBlocks || []);
  }, [activeApps]);

  return layoutShowStatusBar ? (
    <div className={classname(styles.container)}>
      <FooterSlot align="left" />
      {statusBarBlocks.length > 0 && (
        <div className={styles.pluginStatusBar}>
          <PluginBlockBox
            blocks={statusBarBlocks}
            boardId="statusBar"
            minHeight={24}
            className={styles.statusBarBlocks}
          />
        </div>
      )}
      <FooterSlot align="right" />
    </div>
  ) : null;
};

export default Footer;
