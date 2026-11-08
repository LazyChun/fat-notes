import React from "react";
import styles from "./Install.less";
import { Button, Space, message } from "antd";
import CannotInstallButton from "@/components/frame/ExtensionsPage/components/CannotInstallButton/CannotInstallButton";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  getInstallInfo,
  installExtension,
  toggleExtensionActive,
  uninstallExtension,
  updateExtension,
} from "reducers/extension/extensionInstallSlice";

interface FatHubMcpServerItem {
  mcpServerId: string;
  mcpServerName: string;
  mcpServerDescription: string;
  downloadUrl?: string;
  fallbackDownloadUrl?: string;
  installable?: boolean;
  versionDownloadUrl?: string;
  versionId?: string;
  mcpServerVersion: string;
  version: string;
}

interface InstallProps {
  item: FatHubMcpServerItem;
}

const Install: React.FC<InstallProps> = ({ item }) => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const extensionId = String(item.mcpServerId || "").trim();
  const operation = useAppSelector(
    (state) => state.extensionInstall.operatingByExtensionId[extensionId],
  );
  const operationLoading = !!operation;
  const installInfo = useAppSelector(
    (state) => state.extensionInstall.installInfoByExtensionId[extensionId],
  );

  const latestVersion = String(item.mcpServerVersion || item.version || "").trim();
  const installedVersion = String(installInfo?.version || "").trim();
  const isInstalled = !!installInfo;
  const isActive = isInstalled ? installInfo.active !== false : false;
  const canUpdate =
    isInstalled &&
    !!latestVersion &&
    !!installedVersion &&
    installedVersion !== latestVersion;
  const installable = item.installable !== false;

  const getDownloadUrl = React.useCallback(() => {
    return String(item.downloadUrl || item.versionDownloadUrl || "").trim();
  }, [item.downloadUrl, item.versionDownloadUrl]);

  const refreshInstallInfo = React.useCallback(async () => {
    if (!extensionId) return;
    await dispatch(
      getInstallInfo({
        extensionTypes: ["mcpServer"],
        extensionId,
      }),
    ).unwrap();
  }, [dispatch, extensionId]);

  const handleInstall = React.useCallback(async () => {
    const downloadUrl = getDownloadUrl();
    if (!extensionId || !downloadUrl) {
      message.error(
        i18n.text("extensions.fatHub.mcpServers.install.noDownloadUrl"),
      );
      return;
    }
    try {
      await dispatch(
        installExtension({
          extensionName: String(item.mcpServerName || "").trim() || extensionId,
          extensionDescription: String(item.mcpServerDescription || "").trim(),
          extensionType: "mcpServer",
          extensionId,
          downloadUrl,
          fallbackDownloadUrl: String(item.fallbackDownloadUrl || "").trim(),
          versionId: String(item.versionId || "").trim(),
          version: latestVersion,
        }),
      ).unwrap();
      await refreshInstallInfo();
      message.success(i18n.text("extensions.fatHub.mcpServers.install.success"));
    } catch (e) {
      const errorMessage =
        e instanceof Error
          ? e.message
          : i18n.text("extensions.fatHub.mcpServers.install.failed");
      message.error(errorMessage);
    }
  }, [
    dispatch,
    extensionId,
    getDownloadUrl,
    i18n,
    item.mcpServerDescription,
    item.mcpServerName,
    item.versionId,
    latestVersion,
    refreshInstallInfo,
  ]);

  const handleUninstall = React.useCallback(async () => {
    if (!extensionId) return;
    try {
      await dispatch(
        uninstallExtension({
          extensionType: "mcpServer",
          extensionId,
        }),
      ).unwrap();
      await refreshInstallInfo();
      message.success(i18n.text("extensions.fatHub.mcpServers.uninstall.success"));
    } catch (e) {
      const errorMessage =
        e instanceof Error
          ? e.message
          : i18n.text("extensions.fatHub.mcpServers.uninstall.failed");
      message.error(errorMessage);
    }
  }, [dispatch, extensionId, i18n, refreshInstallInfo]);

  const handleUpdate = React.useCallback(async () => {
    const downloadUrl = getDownloadUrl();
    if (!extensionId || !downloadUrl) {
      message.error(
        i18n.text("extensions.fatHub.mcpServers.install.noDownloadUrl"),
      );
      return;
    }
    try {
      await dispatch(
        updateExtension({
          extensionName: String(item.mcpServerName || "").trim() || extensionId,
          extensionDescription: String(item.mcpServerDescription || "").trim(),
          extensionType: "mcpServer",
          extensionId,
          downloadUrl,
          fallbackDownloadUrl: String(item.fallbackDownloadUrl || "").trim(),
          versionId: String(item.versionId || "").trim(),
          version: latestVersion,
        }),
      ).unwrap();
      await refreshInstallInfo();
      message.success(i18n.text("extensions.fatHub.mcpServers.update.success"));
    } catch (e) {
      const errorMessage =
        e instanceof Error
          ? e.message
          : i18n.text("extensions.fatHub.mcpServers.update.failed");
      message.error(errorMessage);
    }
  }, [
    dispatch,
    extensionId,
    getDownloadUrl,
    i18n,
    item.mcpServerDescription,
    item.mcpServerName,
    item.versionId,
    latestVersion,
    refreshInstallInfo,
  ]);

  const handleToggleActive = React.useCallback(async () => {
    if (!extensionId || !isInstalled) return;
    const nextActive = !isActive;
    try {
      await dispatch(
        toggleExtensionActive({
          extensionType: "mcpServer",
          extensionId,
          active: nextActive,
        }),
      ).unwrap();
      await refreshInstallInfo();
      message.success(
        i18n.text(
          nextActive
            ? "extensions.fatHub.mcpServers.active.enable.success"
            : "extensions.fatHub.mcpServers.active.disable.success",
        ),
      );
    } catch (e) {
      const errorMessage =
        e instanceof Error
          ? e.message
          : i18n.text("extensions.fatHub.mcpServers.active.update.failed");
      message.error(errorMessage);
    }
  }, [dispatch, extensionId, i18n, isActive, isInstalled, refreshInstallInfo]);

  return (
    <div className={styles.actions}>
      <Space size={6} wrap>
        {!installable ? (
          <CannotInstallButton
            reasons={[i18n.text("extensions.fatHub.install.notCompatible")]}
          />
        ) : null}
        {!isInstalled && installable ? (
          <Button
            type="primary"
            size="small"
            loading={operationLoading}
            onClick={handleInstall}
          >
            {i18n.text("extensions.fatHub.mcpServers.install.button")}
          </Button>
        ) : isInstalled ? (
          <>
            {canUpdate && installable ? (
              <Button
                type="primary"
                size="small"
                loading={operation === "update"}
                disabled={operationLoading && operation !== "update"}
                onClick={handleUpdate}
              >
                {i18n.text("extensions.fatHub.mcpServers.update.button")}
              </Button>
            ) : null}
            <Button
              size="small"
              loading={operation === "toggle"}
              disabled={operationLoading && operation !== "toggle"}
              onClick={handleToggleActive}
            >
              {isActive
                ? i18n.text("extensions.fatHub.mcpServers.active.disable.button")
                : i18n.text("extensions.fatHub.mcpServers.active.enable.button")}
            </Button>
            <Button
              danger
              size="small"
              loading={operation === "uninstall"}
              disabled={operationLoading && operation !== "uninstall"}
              onClick={handleUninstall}
            >
              {i18n.text("extensions.fatHub.mcpServers.uninstall.button")}
            </Button>
          </>
        ) : null}
      </Space>
    </div>
  );
};

export default Install;
