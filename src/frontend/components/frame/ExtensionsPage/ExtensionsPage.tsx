import React, { useEffect } from "react";
import styles from "./ExtensionsPage.less";
import classnames from "classnames";
import { useAppSelector, useAppDispatch } from "reducers/store";
import {
  MyFuncs,
  MyWorkFlows,
  CustomApp,
  CustomSkill,
  CustomMcpTool,
  CustomMcpServer,
  FatHubSkill,
  FatHubApp,
  FatHubFunc,
  FatHubWorkFlow,
  FatHubBespokePlugin,
  FatHubMcpTool,
  FatHubMcpServer,
  CustomBespokePlugin,
  FatHubCollection,
  MyCollection,
} from "./components";
import { fetchSystemDataConf } from "reducers/settings/systemDataSlice";

const ExtensionsPage: React.FC = () => {
  const dispatch = useAppDispatch();
  const activeCatalogKey = useAppSelector(
    (state) => state.extension.activeCatalogKey,
  );
  const catalogRevision = useAppSelector(
    (state) => state.extension.catalogRevision,
  );
  const didLoad = useAppSelector((state) => state.systemData.didLoad);

  useEffect(() => {
    if (!didLoad) {
      dispatch(fetchSystemDataConf());
    }
  }, [didLoad, dispatch]);

  return (
    <div key={catalogRevision} className={classnames(styles.container)}>
      {activeCatalogKey === "myFuncs" && <MyFuncs />}
      {activeCatalogKey === "myWorkflows" && <MyWorkFlows />}
      {String(activeCatalogKey || "").startsWith("customPlugins.") && (
        <CustomApp />
      )}
      {String(activeCatalogKey || "").startsWith("customSkills.") && (
        <CustomSkill />
      )}
      {String(activeCatalogKey || "").startsWith("customMcpTools.") && (
        <CustomMcpTool />
      )}
      {String(activeCatalogKey || "").startsWith("customMcpServers.") && (
        <CustomMcpServer />
      )}
      {activeCatalogKey === "fathub.plugins" && <FatHubApp />}
      {activeCatalogKey === "fathub.funcs" && <FatHubFunc />}
      {activeCatalogKey === "fathub.workflows" && <FatHubWorkFlow />}
      {activeCatalogKey === "fathub.bespokePlugins" && <FatHubBespokePlugin />}
      {activeCatalogKey === "fathub.skills" && <FatHubSkill />}
      {activeCatalogKey === "fathub.mcpTool" && <FatHubMcpTool />}
      {activeCatalogKey === "fathub.mcpServer" && <FatHubMcpServer />}
      {activeCatalogKey === "fathub.collections" && <FatHubCollection />}
      {String(activeCatalogKey || "").startsWith("myCollections.") && (
        <MyCollection />
      )}
      {activeCatalogKey === "customBespokePlugins" && <CustomBespokePlugin />}
      {/* Other components will be added here based on activeCatalogKey */}
    </div>
  );
};

export default ExtensionsPage;
