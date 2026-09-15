import React from "react";
import styles from "./CustomAppHeader.less";
import classnames from "classnames";
import { Icon, Tip, TimeSelector } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";
import { Button, message } from "antd";
import { useEffect, useMemo, useState } from "react";
import {
  AppIcon,
  EditPluginButton,
  EditPluginModal,
  PluginActiveSwitch,
} from "./components";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  fetchIcons,
  type IconItem,
} from "reducers/settings/componentConfSlice";
import { loadSinglePlugin } from "reducers/app/appSlice";
import * as AntIcons from "@ant-design/icons";
import { PublishButton } from "../../../";
import {
  fetchLatestExtensionVersionByExtensionId,
  setLatestExtensionVersion,
} from "reducers/extension/extensionVersionSlice";

const ICON_PREFIX = "[icon]";
const UNPUBLISHED_STATUSES = ["draft", "pending"];
const iconTypeValues = Object.values(IconType) as string[];

const antIconMap = AntIcons as unknown as Record<
  string,
  React.ComponentType<{ style?: React.CSSProperties }>
>;

const renderIconItem = (item: IconItem) => {
  if (item.icon) {
    return (
      <span
        style={{
          display: "inline-flex",
          width: 16,
          height: 16,
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        }}
        dangerouslySetInnerHTML={{ __html: item.icon }}
      />
    );
  }
  if (item.iconType === "builtin") {
    const C = antIconMap[item.name];
    if (!C) return null;
    return <C style={{ fontSize: 16 }} />;
  }
  return null;
};

const parseIconName = (raw?: string) => {
  const v = String(raw || "").trim();
  if (!v) return null;
  if (!v.startsWith(ICON_PREFIX)) return null;
  const iconName = v.slice(ICON_PREFIX.length).trim();
  return iconName ? iconName : null;
};

interface CustomAppHeaderProps {
  pluginId: string;
  title: string;
  description?: string | null;
  icon?: string | null;
  lastUpdatedTime?: string | null;
  startTime?: string;
  endTime?: string;
  relativeTime?: string;
  onUpdateTime: (
    relativeTime: string,
    startTime: string,
    endTime: string,
  ) => void;
  onAddBlock: () => void;
  onPluginUpdated?: (next: {
    name?: string;
    description?: string | null;
    icon?: string | null;
    lastUpdatedTime?: string;
  }) => void;
}

const CustomAppHeader: React.FC<CustomAppHeaderProps> = (props) => {
  const {
    pluginId,
    title,
    description,
    icon,
    lastUpdatedTime,
    startTime,
    endTime,
    relativeTime,
    onUpdateTime,
    onAddBlock,
    onPluginUpdated,
  } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { icons, didLoadIcons, loadingIcons } = useAppSelector(
    (s) => s.componentConf,
  );
  const [editOpen, setEditOpen] = useState(false);
  const [building, setBuilding] = useState(false);
  const [isBuilt, setIsBuilt] = useState(false);
  const isLoggedIn = useAppSelector((state) => state.auth.isLoggedIn);
  const latestVersion = useAppSelector((state) => {
    const currentPluginId = String(pluginId || "").trim();
    if (!currentPluginId) return null;
    return state.extensionVersion.latestVersionByExtensionId[currentPluginId];
  });

  useEffect(() => {
    if (didLoadIcons) return;
    if (loadingIcons) return;
    dispatch(fetchIcons());
  }, [didLoadIcons, dispatch, loadingIcons]);

  const fallbackText = useMemo(() => {
    const first = Array.from(String(title || "").trim())[0];
    return first ? first : "?";
  }, [title]);

  const iconRaw = useMemo(() => String(icon || "").trim(), [icon]);
  const iconName = useMemo(() => parseIconName(iconRaw), [iconRaw]);

  const iconNode = useMemo(() => {
    const rawLower = iconRaw.toLowerCase();
    if (rawLower.startsWith("<svg")) {
      return <span dangerouslySetInnerHTML={{ __html: iconRaw }} />;
    }
    if (!iconName) return null;

    const list = Array.isArray(icons) ? icons : [];
    const hitByName = list.find((it) => it.name === iconName);
    if (hitByName) return renderIconItem(hitByName);
    const hitById = list.find((it) => it.id === iconName);
    if (hitById) return renderIconItem(hitById);
    if (iconTypeValues.includes(iconName)) {
      return <Icon type={iconName as IconType} size={16} />;
    }
    return null;
  }, [iconName, iconRaw, icons]);

  const latestStatus = String(latestVersion?.status || "").toLowerCase();
  const isLatestUnpublished = UNPUBLISHED_STATUSES.includes(latestStatus);
  const hasPublishedVersion = !!latestVersion && !isLatestUnpublished;

  const fetchBuildStatus = async () => {
    if (!pluginId) {
      setIsBuilt(false);
      return;
    }
    try {
      const resp = await $.get<{ isBuilt: boolean }>(
        `app/extension/getPluginBuildStatus/${pluginId}`,
      );
      if (!resp.isOk || !resp.data) {
        setIsBuilt(false);
        return;
      }
      setIsBuilt(!!resp.data.isBuilt);
    } catch (e) {
      setIsBuilt(false);
    }
  };

  useEffect(() => {
    void fetchBuildStatus();
  }, [pluginId]);

  useEffect(() => {
    if (!pluginId) return;
    if (!isLoggedIn) {
      dispatch(
        setLatestExtensionVersion({
          extensionId: pluginId,
          latestVersion: null,
        }),
      );
      return;
    }
    void dispatch(
      fetchLatestExtensionVersionByExtensionId({
        extensionId: pluginId,
        type: "app",
      }),
    );
  }, [dispatch, isLoggedIn, pluginId]);

  useEffect(() => {
    const onPluginBuilt = (evt: Event) => {
      const detail = (evt as CustomEvent<{ pluginId?: string }>).detail;
      if (String(detail?.pluginId || "") !== String(pluginId || "")) return;
      void fetchBuildStatus();
    };
    window.addEventListener("plugin-built", onPluginBuilt);
    return () => {
      window.removeEventListener("plugin-built", onPluginBuilt);
    };
  }, [pluginId]);

  const handleBuild = async () => {
    if (building) return;
    setBuilding(true);
    try {
      const resp = await $.post<{ success: boolean; active: boolean }>(
        "app/extension/buildPlugin",
        {
          pluginId: pluginId,
        },
      );
      if (!resp.isOk) {
        message.error(resp.message || "构建失败");
        return;
      }
      message.success("构建成功");
      // 触发一个自定义事件通知开关组件更新状态
      window.dispatchEvent(
        new CustomEvent("plugin-built", { detail: { pluginId } }),
      );
      // If plugin is already enabled, reload it to apply the new build
      if (resp.data?.active) {
        dispatch(loadSinglePlugin(pluginId));
      }
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : "构建失败";
      message.error(errorMessage);
    } finally {
      setBuilding(false);
    }
  };

  return (
    <>
      <div className={classnames(styles.header)}>
        <div className={styles.left}>
          <AppIcon iconNode={iconNode} fallbackText={fallbackText} />
          <div className={styles.title}>{title}</div>
          {lastUpdatedTime ? (
            <div className={styles.meta}>{lastUpdatedTime}</div>
          ) : null}
          <EditPluginButton onClick={() => setEditOpen(true)} />
        </div>
        <div className={styles.right}>
          <PluginActiveSwitch pluginId={pluginId} />
          {isLoggedIn && isBuilt ? (
            isLatestUnpublished ? (
              <Button type="primary" size="small" disabled={true}>
                {i18n.text("extensions.catalog.customPlugins.status.pending")}
              </Button>
            ) : (
              <PublishButton
                type="primary"
                size="small"
                extensionId={pluginId}
                extensionName={title}
                extensionDescription={description}
                extensionIcon={icon}
                lastExtensionVersion={latestVersion || undefined}
                initialVersion={String(
                  latestVersion?.version || "1.0.0",
                ).trim()}
                initialValues={{
                  type: "app",
                  visibility: "public",
                  status: "pending",
                  release_type: hasPublishedVersion ? "patch" : "minor",
                }}
                onSuccess={() => {
                  if (latestVersion) {
                    dispatch(
                      setLatestExtensionVersion({
                        extensionId: pluginId,
                        latestVersion: { ...latestVersion, status: "pending" },
                      }),
                    );
                  }
                  void dispatch(
                    fetchLatestExtensionVersionByExtensionId({
                      extensionId: pluginId,
                      type: "app",
                    }),
                  );
                }}
              />
            )
          ) : null}
          <Tip placement={"bottom"} hideArrow text={"构建应用"}>
            <Icon
              onClick={handleBuild}
              size={16}
              button
              type={IconType.TOOLS}
              className={building ? "animate-spin" : ""}
            />
          </Tip>
          <TimeSelector
            showRefresh={true}
            startTime={startTime}
            endTime={endTime}
            relativeTime={relativeTime}
            onUpdateTime={onUpdateTime}
          />
          <Tip
            placement={"bottom"}
            hideArrow
            text={i18n.text("workbench.tabs.addBlock.hit")}
          >
            <Icon onClick={onAddBlock} size={16} button type={IconType.ADD} />
          </Tip>
        </div>
      </div>
      <EditPluginModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        pluginId={pluginId}
        title={title}
        description={description}
        icon={icon}
        onPluginUpdated={onPluginUpdated}
      />
    </>
  );
};

export default CustomAppHeader;
