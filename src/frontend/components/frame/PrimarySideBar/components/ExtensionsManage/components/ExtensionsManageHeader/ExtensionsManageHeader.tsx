import React, { useState } from "react";
import styles from "./ExtensionsManageHeader.less";
import classnames from "classnames";
import { message } from "antd";
import { Tip, Icon } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";
import { useAppDispatch } from "reducers/store";
import {
  bumpCatalogRevision,
  setActiveCatalogKey,
} from "reducers/extension/extensionSlice";

const catalogKeyByType: Record<string, string> = {
  app: "fathub.plugins",
  func: "fathub.funcs",
  workFlow: "fathub.workflows",
  bespokePlugin: "fathub.bespokePlugins",
  skill: "fathub.skills",
  mcpTool: "fathub.mcpTool",
  mcpServer: "fathub.mcpServer",
  collection: "fathub.collections",
};

interface ImportLocalResult {
  extensionId?: string;
  extensionType?: string;
  name?: string;
  version?: string;
}

const ExtensionsManageHeader: React.FC = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const [importing, setImporting] = useState(false);

  const handleImport = async () => {
    if (importing) return;
    const picked = await $.get<{ path?: string }>("/selectZipFile/master");
    const zipPath = String(picked?.data?.path || "").trim();
    if (!picked?.isOk || !zipPath) return;
    setImporting(true);
    try {
      const resp = await $.post<ImportLocalResult>(
        "app/extension/importLocalPlugin",
        { zipPath },
      );
      if (!resp.isOk) {
        message.error(
          resp.message ||
            i18n.text("primarySidebar.extensionsManage.importLocal.failed"),
        );
        return;
      }
      const extensionType = String(resp.data?.extensionType || "").trim();
      const catalogKey = catalogKeyByType[extensionType];
      if (catalogKey) {
        dispatch(setActiveCatalogKey(catalogKey));
      }
      dispatch(bumpCatalogRevision({}));
      message.success(
        i18n.text("primarySidebar.extensionsManage.importLocal.success"),
      );
    } catch (e) {
      const errorMessage =
        e instanceof Error
          ? e.message
          : i18n.text("primarySidebar.extensionsManage.importLocal.failed");
      message.error(errorMessage);
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className={classnames(styles.container)}>
      <div className={styles.title}>
        {i18n.text("primarySidebar.extensionsManage.title")}
      </div>
      <div className={styles.actions}>
        <Tip
          type="tooltip"
          text={i18n.text("primarySidebar.extensionsManage.importLocal")}
        >
          <Icon
            button
            size={14}
            type={IconType.CLOUD_UPLOAD}
            disabled={importing}
            onClick={() => {
              void handleImport();
            }}
          />
        </Tip>
      </div>
    </div>
  );
};

export default ExtensionsManageHeader;
