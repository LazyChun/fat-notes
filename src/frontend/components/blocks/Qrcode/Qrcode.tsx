import React, { useEffect, useMemo, useState } from "react";
import classNames from "classnames";
import styles from "./Qrcode.less";
import { BlockFrame } from "../";
import { QRCode } from "antd";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { IconType } from "enums";
import lightIcons from "../../icons/light";
import { fetchIcons } from "reducers/settings/componentConfSlice";
import * as AntIcons from "@ant-design/icons";
import { renderToStaticMarkup } from "react-dom/server";

interface QrcodeProps {
  item: Block.Item;
  inConfig?: boolean;
}

interface IconResolve {
  url?: string;
  svg?: string;
}

const ICON_PREFIX = "[icon]";

const iconTypeValues = Object.values(IconType) as string[];

const antIconMap = AntIcons as unknown as Record<
  string,
  React.ComponentType<{ style?: React.CSSProperties }>
>;

const extractSvgMarkup = (html: string) => {
  const match = html.match(/<svg[\s\S]*?<\/svg>/);
  return match?.[0];
};

const parseIconName = (raw?: string) => {
  const v = String(raw || "").trim();
  if (!v) return null;
  if (!v.startsWith(ICON_PREFIX)) return null;
  const iconName = v.slice(ICON_PREFIX.length).trim();
  return iconName ? iconName : null;
};

const Qrcode = (props: QrcodeProps) => {
  const { item, inConfig } = props;
  const conf = item.options?.qrcode;
  const dispatch = useAppDispatch();
  const icons = useAppSelector((s) => s.componentConf.icons);
  const didLoadIcons = useAppSelector((s) => s.componentConf.didLoadIcons);
  const loadingIcons = useAppSelector((s) => s.componentConf.loadingIcons);
  const [svgObjectUrl, setSvgObjectUrl] = useState<string | undefined>(
    undefined,
  );

  useEffect(() => {
    if (didLoadIcons) return;
    if (loadingIcons) return;
    dispatch(fetchIcons());
  }, [didLoadIcons, dispatch, loadingIcons]);

  const iconResolve = useMemo<IconResolve>(() => {
    const raw = String(conf?.icon || "").trim();
    if (!raw) return { url: undefined, svg: undefined };
    if (raw.startsWith("<svg")) return { url: undefined, svg: raw };
    if (raw.startsWith("data:")) return { url: raw, svg: undefined };
    if (raw.startsWith("http")) return { url: raw, svg: undefined };

    const iconName = parseIconName(raw);
    if (!iconName) return { url: raw, svg: undefined };

    const hitByName = (icons || []).find((it) => it.name === iconName);
    if (hitByName?.icon) return { url: undefined, svg: hitByName.icon };
    if (hitByName?.iconType === "builtin") {
      const C = antIconMap[hitByName.name];
      if (C) {
        const html = renderToStaticMarkup(<C />);
        const svg = extractSvgMarkup(html);
        if (svg) return { url: undefined, svg };
      }
    }

    const hitById = (icons || []).find((it) => it.id === iconName);
    if (hitById?.icon) return { url: undefined, svg: hitById.icon };
    if (hitById?.iconType === "builtin") {
      const C = antIconMap[hitById.name];
      if (C) {
        const html = renderToStaticMarkup(<C />);
        const svg = extractSvgMarkup(html);
        if (svg) return { url: undefined, svg };
      }
    }

    if (iconTypeValues.includes(iconName)) {
      const k = iconName as keyof typeof lightIcons;
      return { url: lightIcons[k] as string | undefined, svg: undefined };
    }

    return { url: undefined, svg: undefined };
  }, [conf?.icon, icons]);

  useEffect(() => {
    if (!iconResolve.svg) {
      setSvgObjectUrl(undefined);
      return;
    }
    const blob = new Blob([iconResolve.svg], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    setSvgObjectUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [iconResolve.svg]);

  const iconUrl = iconResolve.url || svgObjectUrl;

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        <QRCode
          type={conf?.renderType || "canvas"}
          value={conf?.value || ""}
          size={conf?.size || 160}
          color={conf?.color || "#000000"}
          bgColor={conf?.backgroundColor || "#ffffff"}
          icon={iconUrl}
          iconSize={conf?.iconSize}
          bordered={false}
        />
      </div>
    </BlockFrame>
  );
};

export default Qrcode;
