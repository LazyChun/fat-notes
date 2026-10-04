/*
 * @Author: zhangchun
 * @Date: 2026-09-15 12:39:36
 * @Last Modified by: zhangchun
 * @Last Modified time: 2026-09-15 13:45:20
 */
import React, { useMemo } from "react";
import classNames from "classnames";
import styles from "./ColorSelector.less";
import { ColorPicker, ColorPickerProps, Row, Col, Divider, Button } from "antd";
import { Icon, IconButton, Tip } from "components";
import { IconType } from "enums";
import { isEmpty } from "lodash";
import { color } from "utils";
import { useI18n } from "hooks";
import { Case, Default, Switch, When } from "react-if";
import { FontColorsOutlined } from "@ant-design/icons";
import { useAppSelector } from "reducers/store";

interface ColorSelectorProps {
  value?: string;
  type?: "text" | "textBg";
  colors?: string[];
  /** 颜色项 id，使用该项在基础设置中保存的推荐色；未配置时仍按 type 使用内置色板 */
  recommend?: string;
  onSelect?: (color?: string) => void;
  allowClear?: boolean;
  hintText?: string;
  buttonType?: "border" | "icon";
  size?: number;
}

// 颜色选择器
const ColorSelector = (props: ColorSelectorProps) => {
  const {
    value,
    type,
    colors,
    recommend,
    onSelect,
    allowClear,
    hintText: hText,
    buttonType = "border",
    size,
  } = props;
  const i18n = useI18n();
  const recommendColors = useAppSelector(
    (state) => state.settings.recommendColors,
  );
  const customPanelRender: ColorPickerProps["panelRender"] = (
    _,
    { components: { Presets, Picker } },
  ) => {
    return (
      <Row
        className={styles.colorPicker}
        justify={"space-between"}
        wrap={false}
      >
        <Col span={12}>
          <Presets />
          <When condition={allowClear}>
            <Button
              style={{ width: "100%" }}
              type={"primary"}
              onClick={() => onSelect?.(undefined)}
            >
              {i18n.text("common.colorPicker.delete")}
            </Button>
          </When>
        </Col>
        <Divider orientation="vertical" style={{ height: "auto" }} />
        <Col flex="auto">
          <Picker />
        </Col>
      </Row>
    );
  };

  const presets = useMemo(() => {
    const label = i18n.text("common.colorSelector.title");
    if (!isEmpty(colors) && colors) {
      return [{ label: label, colors }];
    }
    if (
      recommend &&
      Object.prototype.hasOwnProperty.call(recommendColors, recommend)
    ) {
      return [{ label: label, colors: recommendColors[recommend] || [] }];
    }
    if (type === "text") {
      return [{ label: label, colors: color.getColors("text") }];
    }
    if (type === "textBg") {
      return [{ label: label, colors: color.getColors("textBg") }];
    }
    return [{ label: label, colors: color.getColors("chart") }];
  }, [type, recommend, $.toKey(colors), $.toKey(recommendColors), i18n.locale]);
  // 提示文字
  const hintText = useMemo(() => {
    if (hText) {
      return hText;
    }
    if (type === "text") {
      return i18n.text("common.font.color.hint");
    }
    return i18n.text("common.bg.color.hint");
  }, [type, i18n.locale, hText]);
  return (
    <div
      className={classNames(styles.container, {
        [styles.dark]: color.isDarkColor(value),
        [styles.transparent]: color.isTransparent(value),
      })}
    >
      <ColorPicker
        presets={presets}
        styles={{ popupOverlayInner: { width: 520, borderRadius: 0 } }}
        onChange={(color) => onSelect?.(color.toHexString())}
        value={value}
        panelRender={customPanelRender}
      >
        <span>
          <Tip text={hintText}>
            <IconButton
              type={buttonType}
              size={size}
              bgColor={buttonType === "border" ? value : undefined}
            >
              <span className={styles.iconContent}>
                <Switch>
                  <Case condition={type === "text"}>
                    <FontColorsOutlined />
                  </Case>
                  <Default>
                    <Icon type={IconType.COLOR} />
                  </Default>
                </Switch>
                <span
                  className={styles.colorLine}
                  style={{
                    backgroundColor: value || "transparent",
                  }}
                />
              </span>
            </IconButton>
          </Tip>
        </span>
      </ColorPicker>
    </div>
  );
};

export default ColorSelector;
