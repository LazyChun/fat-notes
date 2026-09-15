import React, { useMemo } from "react";
import * as AntIcons from "@ant-design/icons";
import { Icon } from "components";
import { IconType } from "enums";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  fetchIcons,
  type IconItem,
} from "reducers/settings/componentConfSlice";

const ICON_PREFIX = "[icon]";
const antIconMap = AntIcons as unknown as Record<
  string,
  React.ComponentType<{ style?: React.CSSProperties }>
>;

interface PluginIconProps {
  icon?: string | null;
  fallbackChar?: string;
  size?: number;
}

const renderIconItem = (iconItem: IconItem, iconSize?: number) => {
  if (iconItem.icon) {
    return (
      <span
        style={{
          display: "inline-flex",
          width: iconSize || 20,
          height: iconSize || 20,
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        }}
        dangerouslySetInnerHTML={{ __html: iconItem.icon }}
      />
    );
  }
  if (iconItem.iconType === "builtin") {
    const C = antIconMap[iconItem.name];
    if (!C) return null;
    return <C style={{ fontSize: (iconSize || 20) * 0.8 }} />;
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

const PluginIcon: React.FC<PluginIconProps> = (props) => {
  const { icon, fallbackChar, size = 20 } = props;
  const dispatch = useAppDispatch();
  const { icons, didLoadIcons, loadingIcons } = useAppSelector(
    (state) => state.componentConf,
  );

  React.useEffect(() => {
    if (didLoadIcons || loadingIcons) return;
    dispatch(fetchIcons());
  }, [didLoadIcons, loadingIcons, dispatch]);

  const iconName = useMemo(() => parseIconName(icon), [icon]);

  const renderIcon = useMemo(() => {
    if (icon && icon.length === 1) {
      return <span style={{ fontSize: size * 0.8 }}>{icon}</span>;
    }

    if (iconName) {
      const hitByName = (icons || []).find((it) => it.name === iconName);
      if (hitByName) {
        return renderIconItem(hitByName, size);
      }
      const hitById = (icons || []).find((it) => it.id === iconName);
      if (hitById) {
        return renderIconItem(hitById, size);
      }
    }

    if (fallbackChar) {
      return <span style={{ fontSize: size * 0.8 }}>{fallbackChar}</span>;
    }
    return <Icon type={IconType.CODE} size={size} />;
  }, [icon, iconName, icons, fallbackChar, size]);

  return <>{renderIcon}</>;
};

export default PluginIcon;
