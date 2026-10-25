import React, { useEffect, useState } from "react";
import styles from "./ExportDirField.less";
import classNames from "classnames";
import { Button, Tooltip, message } from "antd";
import { FolderOpenOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";

export type ExtensionExportType =
  | "app"
  | "skill"
  | "mcpTool"
  | "mcpServer"
  | "func"
  | "workFlow"
  | "bespokePlugin"
  | "collection";

interface ExportDirFieldProps {
  extensionType: ExtensionExportType;
  extensionId: string;
  variant?: "inline" | "bar";
  className?: string;
}

const ExportDirField: React.FC<ExportDirFieldProps> = (props) => {
  const { extensionType, extensionId, variant = "inline", className } = props;
  const i18n = useI18n();
  const [exportDir, setExportDir] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const extId = String(extensionId || "").trim();
    if (!extId) {
      setExportDir("");
      return;
    }
    let cancelled = false;
    (async () => {
      const resp = await $.get<{ exportDir?: string }>(
        "app/extension/getExportDir",
        {
          extensionType,
          extensionId: extId,
        },
      );
      if (cancelled || !resp.isOk) return;
      setExportDir(String(resp.data?.exportDir || ""));
    })();
    return () => {
      cancelled = true;
    };
  }, [extensionId, extensionType]);

  const handleSelect = async (event: React.MouseEvent<HTMLElement>) => {
    event.stopPropagation();
    const extId = String(extensionId || "").trim();
    if (!extId) return;
    setSaving(true);
    try {
      const picked = await $.get<{ path?: string }>(`/selectFolder/master`);
      if (!picked.isOk || !picked.data?.path) return;
      const nextDir = String(picked.data.path);
      const resp = await $.post<{ exportDir?: string }>(
        "app/extension/updateExportDir",
        {
          extensionType,
          extensionId: extId,
          exportDir: nextDir,
        },
      );
      if (!resp.isOk) {
        message.error(resp.message || i18n.text("extensions.exportDir.saveFailed"));
        return;
      }
      setExportDir(String(resp.data?.exportDir || nextDir));
      message.success(i18n.text("extensions.exportDir.saved"));
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : i18n.text("extensions.exportDir.saveFailed");
      message.error(errorMessage);
    } finally {
      setSaving(false);
    }
  };

  const placeholder = i18n.text("extensions.exportDir.placeholder");
  const shown = exportDir || placeholder;

  return (
    <div
      className={classNames(
        variant === "bar" ? styles.bar : styles.inline,
        className,
      )}
      onClick={(event) => event.stopPropagation()}
      onMouseDown={(event) => event.stopPropagation()}
    >
      <Tooltip title={i18n.text("extensions.exportDir.hint")}>
        <span className={styles.label}>
          {i18n.text("extensions.exportDir.label")}
        </span>
      </Tooltip>
      <Tooltip title={shown}>
        <span className={exportDir ? styles.path : styles.placeholder}>
          {shown}
        </span>
      </Tooltip>
      <Tooltip title={i18n.text("extensions.exportDir.select")}>
        <Button
          size="small"
          type="text"
          icon={<FolderOpenOutlined />}
          loading={saving}
          onClick={(event) => void handleSelect(event)}
        />
      </Tooltip>
    </div>
  );
};

export default ExportDirField;
