import React from "react";
import styles from "./FatHubMcp.less";
import classnames from "classnames";
import { Tabs } from "antd";
import { useI18n } from "hooks";
import FatHubMcpTool from "../FatHubMcpTool/FatHubMcpTool";
import FatHubMcpServer from "../FatHubMcpServer/FatHubMcpServer";

const FatHubMcp: React.FC = () => {
  const i18n = useI18n();

  return (
    <div className={classnames(styles.container)}>
      <Tabs
        className={styles.tabs}
        items={[
          {
            key: "mcpTool",
            label: i18n.text("extensions.catalog.fatHub.mcpTools"),
            children: <FatHubMcpTool />,
          },
          {
            key: "mcpServer",
            label: i18n.text("extensions.catalog.fatHub.mcpServers"),
            children: <FatHubMcpServer />,
          },
        ]}
      />
    </div>
  );
};

export default FatHubMcp;
