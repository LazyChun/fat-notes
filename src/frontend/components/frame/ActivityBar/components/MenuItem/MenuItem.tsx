import React, { useMemo, useState } from "react";
import styles from "./MenuItem.less";
import classnames from "classnames";
import { Icon, Tip } from "components";
import { IconType } from "enums";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onChatZoom } from "reducers/frame/frameSlice";
import {
  fetchIcons,
  type IconItem,
} from "reducers/settings/componentConfSlice";
import * as AntIcons from "@ant-design/icons";

const ICON_PREFIX = "[icon]";
const antIconMap = AntIcons as unknown as Record<
  string,
  React.ComponentType<{ style?: React.CSSProperties }>
>;
export interface MenuItemProps {
  title?: string;
  // 单项图标
  iconType?: IconType;
  iconUrl?: string;
  menuKey: string;
  // 选中菜单
  onSelect?: (mKey: string) => void;
  isButton?: boolean;
  isDark?: boolean;
  inLeft?: boolean;
  // 隐藏的菜单项列表
  hiddenMenus?: string[];
  // 切换菜单项显示/隐藏
  onToggleMenu?: (menuKey: string) => void;
  onContextMenu?: (
    e: React.MouseEvent,
    title?: string,
    menuKey?: string,
  ) => void;
}

// 菜单单项
const MenuItem = (props: MenuItemProps) => {
  const {
    iconType,
    iconUrl,
    menuKey,
    isButton,
    isDark = true,
    onSelect,
    inLeft,
    title,
    hiddenMenus = [],
    onToggleMenu,
    onContextMenu,
  } = props;
  const [showFallback, setShowFallback] = useState(false);
  const [hover, setHover] = useState(false);
  const activityMenuKey = useAppSelector(
    (state) => state.frame.activityMenuKey,
  );
  const dispatch = useAppDispatch();
  const { icons, didLoadIcons, loadingIcons } = useAppSelector(
    (state) => state.componentConf,
  );

  React.useEffect(() => {
    if (didLoadIcons || loadingIcons) return;
    dispatch(fetchIcons());
  }, [didLoadIcons, loadingIcons, dispatch]);
  // 当前menuItem是否是选中状态
  const isActive = useMemo(() => {
    if (isButton) {
      return false;
    }
    return activityMenuKey === menuKey;
  }, [activityMenuKey, menuKey, isButton]);

  // 图标主题
  const iconTheme = useMemo(() => {
    if (isDark) {
      return "dark";
    }
    return "light";
  }, [isDark]);

  const firstChar = useMemo(() => {
    return title?.charAt(0)?.toUpperCase() || "";
  }, [title]);

  // 选中菜单
  const handleSelect = () => {
    if (activityMenuKey !== menuKey) {
      onSelect?.(menuKey);
    } else {
      dispatch(onChatZoom(false));
    }
  };

  const renderIconItem = (
    item: IconItem,
    isActive: boolean,
    hover?: boolean,
  ) => {
    if (item.icon) {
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
          dangerouslySetInnerHTML={{ __html: item.icon }}
        />
      );
    }
    if (item.iconType === "builtin") {
      const C = antIconMap[item.name];
      let style: React.CSSProperties = {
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

  const parseIconName = (raw?: string) => {
    const v = String(raw || "").trim();
    if (!v) return null;
    if (!v.startsWith(ICON_PREFIX)) return null;
    const iconName = v.slice(ICON_PREFIX.length).trim();
    return iconName ? iconName : null;
  };

  const renderIcon = () => {
    const iconName = parseIconName(iconUrl);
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

    if (iconUrl && iconUrl.length === 1) {
      return (
        <div
          className={classnames(styles.textIcon, {
            [styles.active]: isActive,
          })}
        >
          {iconUrl}
        </div>
      );
    }

    if (iconUrl && !showFallback) {
      return (
        <img
          src={iconUrl}
          alt={title}
          style={{ width: 20, height: 20 }}
          onError={() => setShowFallback(true)}
        />
      );
    }
    if (iconUrl && showFallback) {
      return (
        <div
          className={classnames(styles.textIcon, {
            [styles.active]: isActive,
          })}
        >
          {firstChar}
        </div>
      );
    }
    if (iconType !== undefined) {
      return <Icon theme={iconTheme} type={iconType}></Icon>;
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
  };

  const menuContent = (
    <div
      className={classnames(styles.container, {
        [styles.activeLeft]: isActive && inLeft,
        [styles.activeRight]: isActive && !inLeft,
      })}
      onClick={handleSelect}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onContextMenu={(e) => onContextMenu?.(e, title, menuKey)}
    >
      <Tip
        type={"tooltip"}
        mouseEnterDelay={0.5}
        title={title}
        placement={"right"}
      >
        {renderIcon()}
      </Tip>
    </div>
  );

  return menuContent;
};

export default MenuItem;
