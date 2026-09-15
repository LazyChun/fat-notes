import React, { useState, useMemo, useEffect, CSSProperties } from "react";
import styles from "./PluginItem.less";
import classnames from "classnames";
import { Tip } from "components";
import * as AntIcons from "@ant-design/icons";
import {
  fetchIcons,
  type IconItem,
} from "reducers/settings/componentConfSlice";
import { useAppDispatch, useAppSelector } from "reducers/store";

const ICON_PREFIX = "[icon]";
const antIconMap = AntIcons as unknown as Record<
  string,
  React.ComponentType<{ style?: React.CSSProperties }>
>;

interface PluginItemProps {
  id: string;
  title: string;
  icon?: string | null;
  primarySidebarViewId?: string;
  onClick?: () => void;
  onSelectMenu: (menuKey: string) => void;
  inLeft?: boolean;
  onContextMenu?: (
    e: React.MouseEvent,
    title?: string,
    menuKey?: string,
  ) => void;
}

const renderIconItem = (
  iconItem: IconItem,
  isActive: boolean,
  hover?: boolean,
) => {
  if (iconItem.icon) {
    return (
      <span
        style={{
          display: "inline-flex",
          width: 20,
          height: 20,
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        }}
        className={classnames(styles.iconSvg, {
          [styles.active]: isActive,
        })}
        dangerouslySetInnerHTML={{ __html: iconItem.icon }}
      />
    );
  }
  if (iconItem.iconType === "builtin") {
    const C = antIconMap[iconItem.name];
    let style: CSSProperties = {
      fontSize: 20,
      color: "#c5c5c5",
    };
    if (isActive) {
      style.color = "white";
    }
    if (hover) {
      style.color = "white";
    }
    if (!C) return null;
    return <C style={style} />;
  }
  return null;
};

const parseIconName = (raw?: string | null) => {
  const v = String(raw || "").trim();
  if (!v) return null;
  if (!v.startsWith(ICON_PREFIX)) return null;
  const iconName = v.slice(ICON_PREFIX.length).trim();
  return iconName ? iconName : null;
};

const PluginItem: React.FC<PluginItemProps> = (props) => {
  const {
    id,
    title,
    icon,
    primarySidebarViewId,
    onClick,
    onSelectMenu,
    inLeft,
    onContextMenu,
  } = props;
  const [showFallback, setShowFallback] = useState(false);
  const [hover, setHover] = useState(false);
  const firstChar = title?.charAt(0)?.toUpperCase() || "";
  const dispatch = useAppDispatch();
  const { icons, didLoadIcons, loadingIcons } = useAppSelector(
    (state) => state.componentConf,
  );

  useEffect(() => {
    if (didLoadIcons || loadingIcons) return;
    dispatch(fetchIcons());
  }, [didLoadIcons, loadingIcons, dispatch]);

  const activityMenuKey = useAppSelector(
    (state) => state.frame.activityMenuKey,
  );

  const isActive = useMemo(() => {
    return activityMenuKey === `bespoke:${id}`;
  }, [activityMenuKey, id]);

  const iconName = useMemo(() => parseIconName(icon), [icon]);

  const renderIcon = useMemo(() => {
    if (icon && icon.length === 1) {
      return (
        <span
          className={classnames(styles.textIcon, {
            [styles.active]: isActive,
          })}
        >
          {icon}
        </span>
      );
    }

    if (iconName) {
      const hitByName = (icons || []).find((it) => it.name === iconName);
      if (hitByName) {
        return renderIconItem(hitByName, isActive, hover);
      }
      const hitById = (icons || []).find((it) => it.id === iconName);
      if (hitById) {
        return renderIconItem(hitById, isActive, hover);
      }
    }

    if (icon && !showFallback) {
      return (
        <img
          src={icon}
          alt={title}
          style={{ width: 20, height: 20 }}
          onError={() => setShowFallback(true)}
        />
      );
    }

    return (
      <div
        className={classnames(styles.textIcon, {
          [styles.active]: isActive,
        })}
      >
        {firstChar}
      </div>
    );
  }, [icon, iconName, icons, firstChar, isActive, showFallback, title, hover]);

  const handleClick = () => {
    onSelectMenu(`bespoke:${id}`);
    onClick?.();
  };

  return (
    <div
      className={classnames(styles.pluginItem, {
        [styles.activeLeft]: isActive && inLeft,
        [styles.activeRight]: isActive && !inLeft,
      })}
      onClick={handleClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onContextMenu={(e) => onContextMenu?.(e, title, `bespoke:${id}`)}
      key={id}
    >
      <Tip
        type={"tooltip"}
        mouseEnterDelay={0.5}
        title={title}
        placement={"right"}
      >
        {renderIcon}
      </Tip>
    </div>
  );
};

export default PluginItem;
