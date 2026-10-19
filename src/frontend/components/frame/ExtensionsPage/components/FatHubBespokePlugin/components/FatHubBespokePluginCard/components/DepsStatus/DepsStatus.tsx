import React from "react";
import styles from "./DepsStatus.less";
import { Button, Space, Tooltip, message } from "antd";
import { InfoCircleOutlined, ReloadOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import requests from "@/utils/requests";

interface DepsStatusData {
  applicable?: boolean;
  status?: "n/a" | "pending" | "installing" | "installed" | "failed";
  error?: string;
  pipCommand?: string;
}

interface DepsStatusProps {
  extensionId: string;
  /** Only fetch when the extension package itself is installed. */
  enabled: boolean;
}

const DepsStatus: React.FC<DepsStatusProps> = ({ extensionId, enabled }) => {
  const i18n = useI18n();
  const [deps, setDeps] = React.useState<DepsStatusData | null>(null);
  const [retrying, setRetrying] = React.useState(false);
  const pollTimerRef = React.useRef<number | null>(null);

  const clearPoll = React.useCallback(() => {
    if (pollTimerRef.current != null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const fetchStatus = React.useCallback(async () => {
    const id = String(extensionId || "").trim();
    if (!id || !enabled) {
      setDeps(null);
      return null;
    }
    try {
      const resp = await requests.get<DepsStatusData>(
        `app/pluginBackend/depsStatus/${encodeURIComponent(id)}`,
      );
      if (!resp.isOk) {
        return null;
      }
      const data = resp.data || null;
      setDeps(data);
      return data;
    } catch {
      return null;
    }
  }, [enabled, extensionId]);

  const startPolling = React.useCallback(() => {
    clearPoll();
    pollTimerRef.current = window.setInterval(() => {
      void fetchStatus().then((data) => {
        if (!data || data.status !== "installing") {
          clearPoll();
          if (data?.status === "installed") {
            message.success(
              i18n.text("extensions.fatHub.bespokePlugins.deps.retry.success"),
            );
          } else if (data?.status === "failed") {
            message.error(
              data.error ||
                i18n.text("extensions.fatHub.bespokePlugins.deps.retry.failed"),
            );
          }
          setRetrying(false);
        }
      });
    }, 2500);
  }, [clearPoll, fetchStatus, i18n]);

  React.useEffect(() => {
    void fetchStatus().then((data) => {
      if (data?.status === "installing") {
        setRetrying(true);
        startPolling();
      }
    });
    return clearPoll;
  }, [clearPoll, fetchStatus, startPolling]);

  const handleRetry = React.useCallback(async () => {
    const id = String(extensionId || "").trim();
    if (!id) return;
    setRetrying(true);
    try {
      const resp = await requests.post<DepsStatusData>(
        "app/pluginBackend/retryDeps",
        { pluginId: id },
      );
      if (!resp.isOk) {
        message.error(
          resp.message ||
            i18n.text("extensions.fatHub.bespokePlugins.deps.retry.failed"),
        );
        setRetrying(false);
        return;
      }
      setDeps(resp.data || { status: "installing", applicable: true });
      message.info(
        i18n.text("extensions.fatHub.bespokePlugins.deps.retry.started"),
      );
      startPolling();
    } catch (e) {
      const errorMessage =
        e instanceof Error
          ? e.message
          : i18n.text("extensions.fatHub.bespokePlugins.deps.retry.failed");
      message.error(errorMessage);
      setRetrying(false);
    }
  }, [extensionId, i18n, startPolling]);

  const handleCopyPip = React.useCallback(async () => {
    const cmd = String(deps?.pipCommand || "").trim();
    if (!cmd) {
      message.warning(
        i18n.text("extensions.fatHub.bespokePlugins.deps.copyPip.empty"),
      );
      return;
    }
    try {
      await navigator.clipboard.writeText(cmd);
      message.success(
        i18n.text("extensions.fatHub.bespokePlugins.deps.copyPip.success"),
      );
    } catch {
      message.error(i18n.text("common.copy.failed"));
    }
  }, [deps?.pipCommand, i18n]);

  const status = deps?.status;
  const show =
    enabled &&
    !!deps?.applicable &&
    (status === "failed" || status === "installing");

  if (!show) return null;

  const errorText =
    String(deps?.error || "").trim() ||
    i18n.text("extensions.fatHub.bespokePlugins.deps.failed");
  const installing = status === "installing" || retrying;

  return (
    <div className={styles.depsRow}>
      <Space size={6} wrap>
        <span className={styles.failedLabel}>
          {installing
            ? i18n.text("extensions.fatHub.bespokePlugins.deps.installing")
            : i18n.text("extensions.fatHub.bespokePlugins.deps.failed")}
        </span>
        {!installing ? (
          <Tooltip title={errorText}>
            <InfoCircleOutlined className={styles.infoIcon} />
          </Tooltip>
        ) : null}
        <Button
          size="small"
          icon={<ReloadOutlined />}
          loading={installing}
          onClick={handleRetry}
        >
          {i18n.text("extensions.fatHub.bespokePlugins.deps.retry")}
        </Button>
        <Button size="small" onClick={handleCopyPip} disabled={installing}>
          {i18n.text("extensions.fatHub.bespokePlugins.deps.copyPip")}
        </Button>
      </Space>
    </div>
  );
};

export default DepsStatus;
