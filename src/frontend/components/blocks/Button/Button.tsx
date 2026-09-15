/*
 * @Author: zhangchun
 * @Date: 2026-09-15 22:58:34
 * @Last Modified by:   zhangchun
 * @Last Modified time: 2026-09-15 22:58:34
 */
import React from "react";
import classNames from "classnames";
import styles from "./Button.less";
import { BlockFrame } from "../";
import { Icon, BlockForm } from "components";
import { Button as AntButton, type ButtonProps as AntButtonProps } from "antd";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  fetchIcons,
  type IconItem,
} from "reducers/settings/componentConfSlice";
import { IconType } from "enums";
import * as AntIcons from "@ant-design/icons";
import { time } from "utils";
import dayjs from "dayjs";
import { useTriggerBlockActions } from "hooks";

interface ButtonWidgetProps {
  item: Block.Item;
  inConfig?: boolean;
}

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
    if (!C) return undefined;
    return <C style={{ fontSize: 14 }} />;
  }
  return undefined;
};

const parseIconName = (raw?: string) => {
  const v = String(raw || "").trim();
  if (!v) return undefined;
  const iconPrefix = "[icon]";
  if (v.startsWith(iconPrefix)) {
    const iconName = v.slice(iconPrefix.length).trim();
    if (!iconName) return undefined;
    return iconName;
  }
  return v;
};

const ButtonWidget = (props: ButtonWidgetProps) => {
  const { item, inConfig } = props;
  const dispatch = useAppDispatch();
  const { didLoadIcons, loadingIcons, icons } = useAppSelector((state) => {
    return {
      didLoadIcons: state.componentConf.didLoadIcons,
      loadingIcons: state.componentConf.loadingIcons,
      icons: state.componentConf.icons,
    };
  });

  React.useEffect(() => {
    if (didLoadIcons) return;
    if (loadingIcons) return;
    dispatch(fetchIcons());
  }, [didLoadIcons, dispatch, loadingIcons]);

  const buttonProperty = item.options?.button;

  const iconNode = React.useMemo(() => {
    const iconName = parseIconName(buttonProperty?.icon);
    if (!iconName) return undefined;
    const hitByName = (icons || []).find((it) => it.name === iconName);
    if (hitByName) return renderIconItem(hitByName);
    const hitById = (icons || []).find((it) => it.id === iconName);
    if (hitById) return renderIconItem(hitById);
    if (iconTypeValues.includes(iconName)) {
      return <Icon type={iconName as IconType} size={14} />;
    }
    return undefined;
  }, [buttonProperty?.icon, icons]);

  const loading = React.useMemo<AntButtonProps["loading"]>(() => {
    const raw = buttonProperty?.loading;
    if (raw == null) return undefined;
    if (typeof raw === "boolean") return raw;

    const delay = typeof raw.delay === "number" ? raw.delay : undefined;
    const loadingIconName = parseIconName(raw.icon);
    const loadingIconNode = loadingIconName
      ? (() => {
          const hitByName = (icons || []).find(
            (it) => it.name === loadingIconName,
          );
          if (hitByName) return renderIconItem(hitByName);
          const hitById = (icons || []).find((it) => it.id === loadingIconName);
          if (hitById) return renderIconItem(hitById);
          if (iconTypeValues.includes(loadingIconName)) {
            return <Icon type={loadingIconName as IconType} size={14} />;
          }
          return undefined;
        })()
      : undefined;

    if (delay == null && !loadingIconNode) return true;
    return {
      ...(delay == null ? {} : { delay }),
      ...(loadingIconNode ? { icon: loadingIconNode } : {}),
    } as unknown as AntButtonProps["loading"];
  }, [buttonProperty?.loading, icons]);
  const text = buttonProperty?.text || "Button";
  const varName = React.useMemo(() => {
    const raw = String(buttonProperty?.varName || "").trim();
    return raw || "button";
  }, [buttonProperty?.varName]);
  const { handleTrigger } = useTriggerBlockActions({
    blockItem: item,
    dimValues: {
      text,
      varName,
      triggerDate: dayjs().format(time.TIME_FORMAT),
    },
    inConfig,
  });

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        <BlockForm>
          <AntButton
            color={buttonProperty.color as AntButtonProps["color"]}
            variant={buttonProperty.variant as AntButtonProps["variant"]}
            type={buttonProperty?.buttonType}
            size={buttonProperty?.size as AntButtonProps["size"]}
            shape={buttonProperty?.shape as AntButtonProps["shape"]}
            danger={buttonProperty?.danger}
            disabled={buttonProperty?.disabled}
            ghost={buttonProperty?.ghost}
            block={buttonProperty?.block}
            autoInsertSpace={buttonProperty?.autoInsertSpace}
            htmlType={buttonProperty?.htmlType as AntButtonProps["htmlType"]}
            icon={iconNode}
            iconPosition={
              buttonProperty?.iconPlacement as AntButtonProps["iconPosition"]
            }
            loading={loading}
            onClick={(e) => handleTrigger("onClick", e)}
            onDoubleClick={(e) => handleTrigger("onDbClick", e)}
          >
            {text}
          </AntButton>
        </BlockForm>
      </div>
    </BlockFrame>
  );
};

export default ButtonWidget;
