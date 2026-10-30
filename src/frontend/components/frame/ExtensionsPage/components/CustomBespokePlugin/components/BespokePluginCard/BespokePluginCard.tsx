import React, { useEffect, useState } from "react";
import styles from "./BespokePluginCard.less";
import classnames from "classnames";
import { Button, Modal, Switch, Tag, Tooltip, message } from "antd";
import {
  CopyOutlined,
  DeleteOutlined,
  EditOutlined,
  FolderOpenOutlined,
  HolderOutlined,
  ReloadOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useI18n } from "hooks";
import { useAppDispatch } from "reducers/store";
import {
  loadActiveBespokePlugins,
  refreshBespokePlugin,
  toggleBespokePluginActive,
} from "reducers/extension/bespokePluginSlice";
import requests from "@/utils/requests";
import EditPluginModal from "../EditPluginModal/EditPluginModal";
import { PluginIcon } from "./components";
import ExportDirField from "../../../ExportDirField/ExportDirField";

export interface BespokePluginItem {
  id: string;
  name: string;
  code?: string | null;
  minVersion?: string | null;
  description?: string | null;
  icon?: string | null;
  githubUrl?: string | null;
  giteeUrl?: string | null;
  version?: string;
  active?: boolean;
  source?: "local" | "remote";
  lastBuildTime?: string | null;
  lastUpdatedTime?: string | null;
  devMode?: boolean;
  devPath?: string | null;
  /** True when a built artifact exists in the built-plugin index. */
  isBuilt?: boolean;
}

interface BespokePluginCardProps {
  item: BespokePluginItem;
  style?: React.CSSProperties;
  className?: string;
  onChanged: () => void | Promise<void>;
}

const BespokePluginCard: React.FC<BespokePluginCardProps> = (props) => {
  const { item, style, className, onChanged } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();

  const [building, setBuilding] = useState(false);
  const [devMode, setDevMode] = useState<boolean>(!!item.devMode);
  const [devPath, setDevPath] = useState<string>(String(item.devPath || ""));
  const [devSaving, setDevSaving] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  useEffect(() => {
    setDevMode(!!item.devMode);
    setDevPath(String(item.devPath || ""));
  }, [item.devMode, item.devPath]);

  const title = item.name || item.id;
  const firstChar = (title || "?").trim().charAt(0).toUpperCase() || "?";
  const description = item.description || "--";
  const version = String(item.version || "").trim();
  const source = item.source || "local";
  const built = item.isBuilt === true;
  const updatedAt = String(item.lastUpdatedTime || "").trim();
  const builtAt = String(item.lastBuildTime || "").trim();
  const showBuildTime = built && !!builtAt && (!updatedAt || builtAt >= updatedAt);
  const displayTime = showBuildTime ? builtAt : updatedAt || "-";
  const timeLabel = showBuildTime
    ? i18n.text("bespokePlugin.lastBuildTime")
    : i18n.text("bespokePlugin.lastUpdatedTime");

  const handleBuild = async (e: React.MouseEvent<HTMLElement>) => {
    e.stopPropagation();
    setBuilding(true);
    try {
      const resp = await requests.post<{ active?: boolean }>(
        "app/bespokePlugin/buildBespokePlugin",
        { pluginId: item.id },
      );
      if (!resp.isOk) {
        message.error(resp.message || i18n.text("bespokePlugin.build.failed"));
        return;
      }
      message.success(i18n.text("bespokePlugin.build.success"));
      // Notify other listeners (mirrors CustomApp's `plugin-built` event).
      window.dispatchEvent(
        new CustomEvent("plugin-built", { detail: { pluginId: item.id } }),
      );
      // Re-sync the active plugin list so the loader picks up the new bundle.
      await dispatch(loadActiveBespokePlugins());
      // Reload the card list before clearing the button spinner, so the
      // built version replaces "未构建" in the same turn as the success toast.
      await onChanged();
    } catch (err) {
      // requests.post lets axios rejections (HTTP 4xx/5xx, network errors)
      // propagate; without this catch the failure would be swallowed silently.
      const axiosErr = err as {
        response?: { data?: { detail?: string } };
        message?: string;
      };
      const detail =
        axiosErr?.response?.data?.detail ||
        axiosErr?.message ||
        i18n.text("bespokePlugin.build.failed");
      message.error(detail);
    } finally {
      setBuilding(false);
    }
  };

  const handleToggle = async (checked: boolean) => {
    // When enabling the active state while dev-mode is on, automatically
    // turn dev-mode off so the two states stay mutually exclusive.
    if (checked && devMode) {
      const ok = await persistDev(false, devPath);
      if (!ok) return;
    }
    await dispatch(
      toggleBespokePluginActive({ pluginId: item.id, active: checked }),
    );
    onChanged();
  };

  const handleDelete = (e: React.MouseEvent<HTMLElement>) => {
    e.stopPropagation();
    Modal.confirm({
      title: i18n.text("bespokePlugin.delete.confirm.title"),
      content: i18n.text("bespokePlugin.delete.confirm.content"),
      okText: i18n.text("common.ok"),
      cancelText: i18n.text("common.cancel"),
      onOk: async () => {
        const resp = await requests.post<unknown>(
          "app/bespokePlugin/deleteBespokePlugin",
          { id: item.id },
        );
        if (!resp.isOk) {
          message.error(
            resp.message || i18n.text("bespokePlugin.delete.failed"),
          );
          return;
        }
        message.success(i18n.text("bespokePlugin.delete.success"));
        await dispatch(loadActiveBespokePlugins());
        onChanged();
      },
    });
  };

  const persistDev = async (nextMode: boolean, nextPath: string) => {
    setDevSaving(true);
    try {
      const resp = await requests.post<{ devMode?: boolean; devPath?: string }>(
        "app/bespokePlugin/updateBespokePluginDev",
        {
          pluginId: item.id,
          devMode: nextMode,
          devPath: nextPath,
        },
      );
      if (!resp.isOk) {
        message.error(
          resp.message || i18n.text("bespokePlugin.devPath.invalid"),
        );
        return false;
      }
      setDevMode(!!resp.data?.devMode);
      setDevPath(String(resp.data?.devPath || ""));
      // Re-sync the active plugin list so the loader remounts using the new
      // dev entryUrl (or unmounts when dev mode was turned off).
      await dispatch(loadActiveBespokePlugins());
      onChanged();
      return true;
    } finally {
      setDevSaving(false);
    }
  };

  const handleSelectDevFolder = async (e: React.MouseEvent<HTMLElement>) => {
    e.stopPropagation();
    try {
      const result = await $.get<{ path?: string }>(`/selectFolder/master`);
      if (!result.isOk || !result.data?.path) return;
      await persistDev(devMode, result.data.path);
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error("selectFolder failed:", error);
    }
  };

  const handleToggleDevMode = async (checked: boolean) => {
    if (checked && !devPath) {
      message.warning(i18n.text("bespokePlugin.devPath.invalid"));
      return;
    }
    // When enabling dev-mode while the plugin is active, turn the active
    // state off so the two states stay mutually exclusive.
    if (checked && item.active) {
      try {
        await dispatch(
          toggleBespokePluginActive({ pluginId: item.id, active: false }),
        ).unwrap();
      } catch {
        // ignore — the dev-mode persistence below will still try to apply.
      }
    }
    await persistDev(checked, devPath);
  };

  const handleReloadDev = async (e: React.MouseEvent<HTMLElement>) => {
    e.stopPropagation();
    await dispatch(refreshBespokePlugin(item.id));
    message.success(i18n.text("bespokePlugin.reload.success"));
  };

  const handleEdit = (e: React.MouseEvent<HTMLElement>) => {
    e.stopPropagation();
    setEditOpen(true);
  };

  const handleCopyId = (e: React.MouseEvent<HTMLElement>) => {
    e.stopPropagation();
    if (!item.id) return;
    navigator.clipboard
      .writeText(item.id)
      .then(() => {
        message.success(i18n.text("common.copy.success"));
      })
      .catch(() => {
        message.error(i18n.text("common.copy.failed"));
      });
  };

  const handleEditSuccess = () => {
    setEditOpen(false);
    onChanged();
  };

  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });

  const sortableStyle: React.CSSProperties = {
    ...style,
    transform: CSS.Translate.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      className={classnames(styles.card, className, {
        [styles.dragging]: isDragging,
      })}
      style={sortableStyle}
      title={title}
    >
      <div className={styles.cardHeader}>
        <div className={styles.headerLeft}>
          <div className={styles.cardIcon}>
            <PluginIcon icon={item.icon} fallbackChar={firstChar} />
          </div>
          <div className={styles.titleWrap}>
            <div className={styles.cardTitle} title={title}>
              {title}
            </div>
            <div className={styles.cardSubtitle} title={item.id}>
              <span className={styles.idText}>{item.id}</span>
              <Tooltip title={i18n.text("common.copy")}>
                <CopyOutlined
                  className={styles.copyIcon}
                  onClick={handleCopyId}
                />
              </Tooltip>
            </div>
          </div>
        </div>
        <Tooltip title={i18n.text("bespokePlugin.action.drag")}>
          <span
            ref={setActivatorNodeRef}
            className={styles.dragHandle}
            {...attributes}
            {...listeners}
            onPointerDown={(e) => {
              e.stopPropagation();
              listeners?.onPointerDown?.(e);
            }}
            onKeyDown={(e) => {
              e.stopPropagation();
              listeners?.onKeyDown?.(e);
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <HolderOutlined />
          </span>
        </Tooltip>
      </div>

      <div className={styles.cardDesc} title={item.description || ""}>
        {description}
      </div>

      {source === "local" ? (
        <div className={styles.devRow} onClick={(e) => e.stopPropagation()}>
          <div className={styles.devRowHeader}>
            <span className={styles.devLabel}>
              {i18n.text("bespokePlugin.field.devMode")}
            </span>
            <Switch
              size="small"
              checked={devMode}
              loading={devSaving}
              onChange={handleToggleDevMode}
            />
          </div>
          <div className={styles.devPathWrap}>
            <Tooltip
              title={devPath || i18n.text("bespokePlugin.field.devPath")}
            >
              <span className={styles.devPath}>
                {devPath || i18n.text("bespokePlugin.field.devPath")}
              </span>
            </Tooltip>
            <Tooltip title={i18n.text("bespokePlugin.action.selectFolder")}>
              <Button
                size="small"
                type="text"
                icon={<FolderOpenOutlined />}
                onClick={handleSelectDevFolder}
                loading={devSaving}
              />
            </Tooltip>
          </div>
        </div>
      ) : null}

      <ExportDirField extensionType="bespokePlugin" extensionId={item.id} />

      <div className={styles.cardMeta}>
        <Tag color={source === "local" ? "blue" : "green"}>
          {i18n.text(
            source === "local"
              ? "bespokePlugin.source.local"
              : "bespokePlugin.source.remote",
          )}
        </Tag>
        {devMode ? (
          <Tag color="orange">{i18n.text("bespokePlugin.tag.dev")}</Tag>
        ) : null}
        {built ? (
          version ? (
            <Tag>
              {i18n.text("bespokePlugin.version")}: {version}
            </Tag>
          ) : (
            <Tag color="success">{i18n.text("bespokePlugin.built")}</Tag>
          )
        ) : (
          <Tag color="default">{i18n.text("bespokePlugin.notBuilt")}</Tag>
        )}
      </div>

      <div className={styles.cardFooter}>
        <span className={styles.time}>
          {timeLabel}: {displayTime}
        </span>
        <div className={styles.actions} onClick={(e) => e.stopPropagation()}>
          <Tooltip title={i18n.text("bespokePlugin.column.active")}>
            <Switch
              size="small"
              checked={!!item.active}
              onChange={handleToggle}
            />
          </Tooltip>
          {devMode ? (
            <Tooltip title={i18n.text("bespokePlugin.action.reload")}>
              <Button
                size="small"
                icon={<ReloadOutlined />}
                onClick={handleReloadDev}
              />
            </Tooltip>
          ) : null}
          <Tooltip title={i18n.text("bespokePlugin.action.build.hint")}>
            <Button
              size="small"
              icon={<ThunderboltOutlined />}
              loading={building}
              onClick={handleBuild}
            >
              {i18n.text("bespokePlugin.action.build")}
            </Button>
          </Tooltip>
          <Tooltip title={i18n.text("bespokePlugin.action.edit")}>
            <Button size="small" icon={<EditOutlined />} onClick={handleEdit} />
          </Tooltip>
          <Tooltip title={i18n.text("bespokePlugin.action.delete")}>
            <Button
              size="small"
              danger
              icon={<DeleteOutlined />}
              onClick={handleDelete}
            />
          </Tooltip>
        </div>
      </div>
      <EditPluginModal
        open={editOpen}
        item={{
          id: item.id,
          name: item.name,
          code: item.code,
          minVersion: item.minVersion,
          description: item.description,
          icon: item.icon,
          githubUrl: item.githubUrl,
          giteeUrl: item.giteeUrl,
        }}
        onCancel={() => setEditOpen(false)}
        onSuccess={handleEditSuccess}
      />
    </div>
  );
};

export default BespokePluginCard;
