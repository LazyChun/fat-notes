import React, { useMemo } from "react";
import { DisplayCollapse, DisplayHighLight, DisplayValues } from "../../Common";
import { useI18n } from "hooks";
import { FatForm } from "components";
import { When } from "react-if";
import { Space, Select, Radio, Checkbox } from "antd";
import { useAppDispatch } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { GradientLine } from "./components";
import { color, basic } from "utils";
import styles from "./GradientColorsDisplay.less";

interface GradientColorsDisplayProps {
  blockType: string;
  gradientConf: {
    // 颜色范围类型 gradient-渐变 custom-自定义
    colorRangeType: "gradient" | "custom" | string;
    // 渐变颜色类型
    gradientType: string;
    // 渐变反转
    gradirentReverse: boolean;
    // 等级含义
    displayValues: Block.DisplayValue[];
  };
}

// 渐变颜色配置
const GradientColorsDisplay = (props: GradientColorsDisplayProps) => {
  const { blockType, gradientConf } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const allGradientTypes = useMemo(() => {
    return color.getGradientTypes();
  }, []);
  const displayValues = gradientConf?.displayValues || [];
  // 更新背景色
  const handleChangeRangeType = (rangeType: string) => {
    dispatch(
      onUpdateEditBlock({
        path: `options.${blockType.valueOf()}.colorRangeType`,
        value: rangeType,
      })
    );
  };
  // 更新翻转
  const handleChangeReverse = (reverse: boolean) => {
    dispatch(
      onUpdateEditBlock({
        path: `options.${blockType.valueOf()}.gradirentReverse`,
        value: reverse,
      })
    );
  };
  // 更新渐变类型
  const handleChangeGradientType = (type: string) => {
    dispatch(
      onUpdateEditBlock({
        path: `options.${blockType.valueOf()}.gradientType`,
        value: type,
      })
    );
  };

  // 添加自定义颜色
  const handleAddColor = () => {
    const newValue: Block.DisplayValue = {
      id: basic.uuid(),
      showValueType: "text",
      fontColor: "#172634",
      color: color.getNewDisplayValueColor(displayValues),
      operator: "largerThanEqual",
    };
    dispatch(
      onUpdateEditBlock({
        path: `options.${blockType.valueOf()}.displayValues`,
        value: displayValues.concat(newValue),
      })
    );
  };

  // 删除自定义颜色
  const handleDeleteColor = (id: string) => {
    const newValues = displayValues.filter((d) => d.id !== id);
    dispatch(
      onUpdateEditBlock({
        path: `options.${blockType.valueOf()}.displayValues`,
        value: newValues,
      })
    );
  };

  // 更新displayValue
  const handleUpdateDisplayValue = (value: Block.DisplayValue) => {
    const newDisplayValues = displayValues.map((item) => {
      if (item.id === value.id) {
        return value;
      }
      return item;
    });
    dispatch(
      onUpdateEditBlock({
        path: `options.${blockType.valueOf()}.displayValues`,
        value: newDisplayValues,
      })
    );
  };

  const handleInputBlur = () => {
    const sortedDValues = displayValues
      .filter((v) => v.compareValue)
      .sort((a, b) => Number(a.compareValue) - Number(b.compareValue));
    const newDisplayValues = displayValues.map((v) => {
      if (v.compareValue) {
        return { ...v, compareValue: sortedDValues.shift().compareValue };
      }
      return v;
    });

    dispatch(
      onUpdateEditBlock({
        path: `options.${blockType.valueOf()}.displayValues`,
        value: newDisplayValues,
      })
    );
  };

  return (
    <DisplayCollapse title={i18n.text("block.name.color")}>
      <FatForm>
        <FatForm.Item
          label={
            <DisplayHighLight>
              {i18n.text("common.color.gradient.range")}
            </DisplayHighLight>
          }
        >
          <Radio.Group
            value={gradientConf?.colorRangeType}
            onChange={(e) => handleChangeRangeType(e.target.value)}
          >
            <Radio value={"gradient"}>
              <DisplayHighLight>
                {i18n.text("common.color.gradient.range.auto")}
              </DisplayHighLight>
            </Radio>
            <Radio value={"custom"}>
              <DisplayHighLight>
                {i18n.text("common.color.gradient.range.custom")}
              </DisplayHighLight>
            </Radio>
          </Radio.Group>
        </FatForm.Item>
        <When condition={gradientConf?.colorRangeType === "gradient"}>
          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("common.color.gradient.range.theme")}
              </DisplayHighLight>
            }
          >
            <Space>
              <Select
                className={styles.gradientSelect}
                style={{ width: 160 }}
                value={gradientConf?.gradientType}
                onSelect={(v) => handleChangeGradientType(v)}
              >
                {allGradientTypes.map((type) => {
                  return (
                    <Select.Option key={type} value={type}>
                      <GradientLine
                        gradientType={type}
                        reverse={gradientConf?.gradirentReverse}
                      />
                    </Select.Option>
                  );
                })}
              </Select>
              <Checkbox
                checked={gradientConf?.gradirentReverse}
                onChange={(e) => {
                  handleChangeReverse(e.target.checked);
                }}
              >
                <DisplayHighLight>
                  {i18n.text("common.color.gradient.range.reverse")}
                </DisplayHighLight>
              </Checkbox>
            </Space>
          </FatForm.Item>
        </When>
        <When condition={gradientConf?.colorRangeType === "custom"}>
          <DisplayValues
            onAdd={handleAddColor}
            onDelete={handleDeleteColor}
            displayValues={displayValues}
            staticOperator={"largerThanEqual"}
            onUpdateDisplayValue={handleUpdateDisplayValue}
            addText={i18n.text("block.display.colors.add")}
            onInputBlur={handleInputBlur}
          />
        </When>
      </FatForm>
    </DisplayCollapse>
  );
};

export default GradientColorsDisplay;
