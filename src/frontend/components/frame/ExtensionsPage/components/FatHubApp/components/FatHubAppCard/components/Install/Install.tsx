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

interface FatHubAppItem {
  appId: string;
  appName: string;
  appDescription: string;
  downloadUrl?: string;
  fallbackDownloadUrl?: string;
  installable?: boolean;
  versionDownloadUrl?: string;
  versionId?: string;
  appVersion: string;
  version: string;
}

interface InstallProps {
  item: FatHubAppItem;
}

const Install: React.FC<InstallProps> = ({ item }) => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const extensionId = String(item.appId || "").trim();
  const operation = useAppSelector(
    (state) => state.extensionInstall.operatingByExtensionId[extensionId],
  );
  const operationLoading = !!operation;
  const installInfo = useAppSelector(
    (state) => state.extensionInstall.installInfoByExtensionId[extensionId],
  );

  const latestVersion = String(item.appVersion || item.version || "").trim();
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
        extensionTypes: ["app"],
        extensionId,
      }),
    ).unwrap();
  }, [dispatch, extensionId]);

  const handleInstall = React.useCallback(async () => {
    const downloadUrl = getDownloadUrl();
    if (!extensionId || !downloadUrl) {
      message.error(i18n.text("extensions.fatHub.apps.install.noDownloadUrl"));
      return;
    }
    try {
      await dispatch(
        installExtension({
          extensionName: String(item.appName || "").trim() || extensionId,
          extensionDescription: String(item.appDescription || "").trim(),
          extensionType: "app",
          extensionId,
          downloadUrl,
          fallbackDownloadUrl: String(item.fallbackDownloadUrl || "").trim(),
          versionId: String(item.versionId || "").trim(),
          version: latestVersion,
        }),
      ).unwrap();
      await refreshInstallInfo();
      message.success(i18n.text("extensions.fatHub.apps.install.success"));
    } catch (e) {
      const errorMessage =
        e instanceof Error
          ? e.message
          : i18n.text("extensions.fatHub.apps.install.failed");
      message.error(errorMessage);
    }
  }, [
    dispatch,
    extensionId,
    getDownloadUrl,
    i18n,
    item.appDescription,
    item.appName,
    item.versionId,
    latestVersion,
    refreshInstallInfo,
  ]);

  const handleUninstall = React.useCallback(async () => {
    if (!extensionId) return;
    try {
      await dispatch(
        uninstallExtension({
          extensionType: "app",
          extensionId,
        }),
      ).unwrap();
      await refreshInstallInfo();
      message.success(i18n.text("extensions.fatHub.apps.uninstall.success"));
    } catch (e) {
      const errorMessage =
        e instanceof Error
          ? e.message
          : i18n.text("extensions.fatHub.apps.uninstall.failed");
      message.error(errorMessage);
    }
  }, [dispatch, extensionId, i18n, refreshInstallInfo]);

  const handleUpdate = React.useCallback(async () => {
    const downloadUrl = getDownloadUrl();
    if (!extensionId || !downloadUrl) {
      message.error(i18n.text("extensions.fatHub.apps.install.noDownloadUrl"));
      return;
    }
    try {
      await dispatch(
        updateExtension({
          extensionName: String(item.appName || "").trim() || extensionId,
          extensionDescription: String(item.appDescription || "").trim(),
          extensionType: "app",
          extensionId,
          downloadUrl,
          fallbackDownloadUrl: String(item.fallbackDownloadUrl || "").trim(),
          versionId: String(item.versionId || "").trim(),
          version: latestVersion,
        }),
      ).unwrap();
      await refreshInstallInfo();
      message.success(i18n.text("extensions.fatHub.apps.update.success"));
    } catch (e) {
      const errorMessage =
        e instanceof Error
          ? e.message
          : i18n.text("extensions.fatHub.apps.update.failed");
      message.error(errorMessage);
    }
  }, [
    dispatch,
    extensionId,
    getDownloadUrl,
    i18n,
    item.appDescription,
    item.appName,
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
          extensionType: "app",
          extensionId,
          active: nextActive,
        }),
      ).unwrap();
      await refreshInstallInfo();
      message.success(
        i18n.text(
          nextActive
            ? "extensions.fatHub.apps.active.enable.success"
            : "extensions.fatHub.apps.active.disable.success",
        ),
      );
    } catch (e) {
      const errorMessage =
        e instanceof Error
          ? e.message
          : i18n.text("extensions.fatHub.apps.active.update.failed");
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
            {i18n.text("extensions.fatHub.apps.install.button")}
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
                {i18n.text("extensions.fatHub.apps.update.button")}
              </Button>
            ) : null}
            <Button
              size="small"
              loading={operation === "toggle"}
              disabled={operationLoading && operation !== "toggle"}
              onClick={handleToggleActive}
            >
              {isActive
                ? i18n.text("extensions.fatHub.apps.active.disable.button")
                : i18n.text("extensions.fatHub.apps.active.enable.button")}
            </Button>
            <Button
              danger
              size="small"
              loading={operation === "uninstall"}
              disabled={operationLoading && operation !== "uninstall"}
              onClick={handleUninstall}
            >
              {i18n.text("extensions.fatHub.apps.uninstall.button")}
            </Button>
          </>
        ) : null}
      </Space>
    </div>
  );
};

export default Install;
