import React, { useEffect, useMemo } from "react";
import classNames from "classnames";
import styles from "./Rate.less";
import { BlockFrame } from "../";
import { Icon, FatForm, BlockForm } from "components";
import { Rate as AntRate } from "antd";
import { IconType } from "enums";
import * as AntIcons from "@ant-design/icons";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  fetchIcons,
  type IconItem,
} from "reducers/settings/componentConfSlice";
import { useTriggerBlockActions } from "hooks";
import { time } from "utils";
import dayjs from "dayjs";

interface RateProps {
  item: Block.Item;
  inConfig?: boolean;
}

const renderCharacter = (raw?: string) => {
  const v = String(raw || "").trim();
  if (!v) return undefined;
  const iconPrefix = "[icon]";
  if (v.startsWith(iconPrefix)) {
    const iconName = v.slice(iconPrefix.length).trim();
    if (!iconName) return undefined;
    return { iconName };
  }
  return v;
};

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

const VAR_NAME_REGEX = /^[A-Za-z_][A-Za-z0-9_]*$/;

type CSSVarKey = `--${string}`;
type CSSVarsStyle = React.CSSProperties & { [K in CSSVarKey]?: string };

interface RateRenderProps {
  rateOptions: BlockOptions.Rate | undefined;
  disabled: boolean;
  character: React.ReactNode;
  style: CSSVarsStyle;
  className?: string;
  value?: number;
  onChange?: (value: number) => void;
  onBlur?: () => void;
  onTrigger?: (trigger: string, value: unknown) => void;
}

const RateRender = (props: RateRenderProps) => {
  const {
    rateOptions,
    disabled,
    character,
    style,
    className,
    value,
    onChange,
    onBlur,
    onTrigger,
  } = props;

  const allowHalf = !!rateOptions?.allowHalf;
  const countRaw = Number(rateOptions?.count ?? 5);
  const count = Number.isFinite(countRaw) && countRaw > 0 ? countRaw : 5;

  return (
    <div className={classNames(styles.rate, className)}>
      <AntRate
        allowHalf={allowHalf}
        count={count}
        tooltips={rateOptions?.tooltips}
        character={character as never}
        disabled={disabled}
        style={style}
        value={value}
        onChange={(val) => {
          onChange?.(val);
          onTrigger?.("onChange", val);
        }}
        onHoverChange={(val) => {
          onTrigger?.("onHoverChange", val);
        }}
        onBlur={onBlur}
      />
    </div>
  );
};

const Rate = (props: RateProps) => {
  const { item, inConfig } = props;

  const rateOptions = item.options?.rate;

  const dispatch = useAppDispatch();
  const { icons, didLoadIcons, loadingIcons } = useAppSelector(
    (s) => s.componentConf,
  );

  useEffect(() => {
    if (didLoadIcons) return;
    if (loadingIcons) return;
    dispatch(fetchIcons());
  }, [didLoadIcons, dispatch, loadingIcons]);

  const character = useMemo(() => {
    const res = renderCharacter(rateOptions?.character);
    if (!res) return undefined;
    if (typeof res === "string") return res;
    const hitByName = (icons || []).find((it) => it.name === res.iconName);
    if (hitByName) return renderIconItem(hitByName);
    const hitById = (icons || []).find((it) => it.id === res.iconName);
    if (hitById) return renderIconItem(hitById);
    if (iconTypeValues.includes(res.iconName)) {
      return <Icon type={res.iconName as IconType} size={14} />;
    }
    return undefined;
  }, [icons, rateOptions?.character]);

  const varName = useMemo(() => {
    const raw = String(rateOptions?.varName || "").trim();
    if (!raw) return "inputValue";
    if (!VAR_NAME_REGEX.test(raw)) return "inputValue";
    return raw;
  }, [rateOptions?.varName]);

  const { handleTrigger } = useTriggerBlockActions({
    blockItem: item,
    inConfig,
    dimValues: {
      varName,
      value: "",
      triggerDate: dayjs().format(time.TIME_FORMAT),
    },
  });

  const formItemInitialValue = useMemo(() => {
    const d = rateOptions?.defaultValue;
    if (typeof d !== "number") return undefined;
    if (!Number.isFinite(d)) return undefined;
    return d;
  }, [rateOptions?.defaultValue]);

  const style = useMemo(() => {
    const size = rateOptions?.size || "middle";
    const fontSize =
      size === "small"
        ? 14
        : size === "large"
          ? 28
          : size === "middle"
            ? 20
            : 20;
    const next: CSSVarsStyle = {
      fontSize,
    };
    const activeColor = String(rateOptions?.activeColor || "").trim();
    const inactiveColor = String(rateOptions?.inactiveColor || "").trim();
    if (activeColor) next["--fat-rate-active-color"] = activeColor;
    if (inactiveColor) next["--fat-rate-inactive-color"] = inactiveColor;
    return next;
  }, [
    rateOptions?.activeColor,
    rateOptions?.inactiveColor,
    rateOptions?.size,
  ]);

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        <BlockForm>
          <FatForm.Item
            name={varName}
            label={rateOptions?.formItemLabel}
            initialValue={formItemInitialValue}
          >
            <RateRender
              rateOptions={rateOptions}
              disabled={!!rateOptions?.disabled}
              character={character}
              style={style}
              onTrigger={(trigger: string, nextValue: unknown) => {
                handleTrigger(trigger, undefined, {
                  varName,
                  value:
                    nextValue == null ? "" : String(Number(nextValue) || 0),
                  triggerDate: dayjs().format(time.TIME_FORMAT),
                });
              }}
            />
          </FatForm.Item>
        </BlockForm>
      </div>
    </BlockFrame>
  );
};

export default Rate;
