import React, { useMemo } from "react";
import styles from "./DisplayValue.less";
import { useI18n } from "hooks";
import { ColorSelector, IconButton, Tip } from "components";
import { Input, Dropdown } from "antd";
import { Else, If, Then, When } from "react-if";
import { MinusCircleOutlined } from "@ant-design/icons";
import { color, filter } from "utils";
import classNames from "classnames";

interface DisplayValueProps {
  displayValue: Block.DisplayValue;
  onUpdateDisplayValue: (displayValue: Block.DisplayValue) => void;
  // 是否展示字体颜色
  showFontColor?: boolean;
  // 展示值placeholder  有时显示展示值
  showValuePlaceholder?: string;
  deletable?: boolean;
  onDelete: (id: string) => void;
  dataType: string;
  colorType: string;
  // 比较值
  compareValueUnit?: string;
  // 固定操作符
  staticOperator?: string;
  onInputBlur?: () => void;
}

// 展示值
const DisplayValue = (props: DisplayValueProps) => {
  const {
    displayValue,
    showValuePlaceholder,
    showFontColor,
    deletable,
    onDelete,
    onUpdateDisplayValue,
    dataType,
    colorType,
    compareValueUnit,
    staticOperator,
    onInputBlur,
  } = props;
  const i18n = useI18n();
  const handleUpdate = (key: keyof Block.DisplayValue, value: string) => {
    const newDisplayValue = { ...displayValue, [key]: value };
    onUpdateDisplayValue(newDisplayValue);
  };

  const operatorValue = displayValue.operator;
  const compareOperators = useMemo(() => {
    if (dataType === "number") {
      return [
        "largerThanEqual",
        "lessThanEqual",
        "equal",
        "notEqual",
        "largerThan",
        "lessThan",
      ].map((value) => ({
        value,
        label: filter.getSignByType(value),
      }));
    } else if (dataType === "string") {
      return ["equal", "notEqual", "contain", "notContain"].map((value) => ({
        value,
        label: filter.getSignByType(value),
      }));
    }
    return ["equal", "notEqual"].map((value) => ({
      value,
      label: filter.getSignByType(value),
    }));
  }, [dataType]);
  return (
    <div className={styles.container}>
      <ColorSelector
        value={displayValue?.color}
        colors={color.getColors(colorType)}
        onSelect={(value) => handleUpdate("color", value)}
      />
      <If condition={displayValue?.operator === "default"}>
        <Then>
          <div className={styles.defaultColor}>
            {i18n.text("common.displayValue.default")}
          </div>
        </Then>
        <Else>
          <Input
            value={displayValue?.compareValue}
            placeholder={i18n.text(
              "block.display.colors.compareValue.placeholder"
            )}
            onBlur={onInputBlur}
            prefix={
              <Dropdown
                trigger={["click"]}
                disabled={!!staticOperator}
                //overlayClassName={classNames(styles.overlay)}
                menu={{
                  items: compareOperators.map((item) => {
                    return {
                      label: (
                        <Tip
                          placement={"left"}
                          text={i18n.text("filter.operator." + item.value)}
                        >
                          <div>{item.label}</div>
                        </Tip>
                      ),
                      key: item.value,
                      onClick: () => handleUpdate("operator", item.value),
                    };
                  }),
                }}
              >
                <Tip
                  noTipWhen={!!staticOperator}
                  text={i18n.text("common.filter.operator.tip")}
                >
                  <div
                    className={classNames({
                      [styles.operator]: !staticOperator,
                    })}
                  >
                    {filter.getSignByType(operatorValue) || "="}
                  </div>
                </Tip>
              </Dropdown>
            }
            className={styles.compareInput}
            suffix={compareValueUnit}
            onChange={(e) => handleUpdate("compareValue", e.target.value)}
          />
        </Else>
      </If>

      <When condition={showValuePlaceholder}>
        <Input
          value={displayValue?.showValue}
          onChange={(e) => handleUpdate("showValue", e.target.value)}
          placeholder={showValuePlaceholder}
        />
      </When>
      <When condition={showFontColor}>
        <ColorSelector
          type={"text"}
          colors={color.getColors("text")}
          onSelect={(color) => handleUpdate("fontColor", color)}
          value={displayValue?.fontColor}
        />
      </When>
      <div className={styles.delWrap}>
        <When condition={deletable}>
          <IconButton
            type={"icon"}
            size={24}
            onClick={() => onDelete(displayValue.id)}
          >
            <MinusCircleOutlined />
          </IconButton>
        </When>
        <When condition={!deletable}>
          <div style={{ visibility: "hidden" }}>
            <IconButton type={"icon"} size={24}>
              <MinusCircleOutlined />
            </IconButton>
          </div>
        </When>
      </div>
    </div>
  );
};

export default DisplayValue;
