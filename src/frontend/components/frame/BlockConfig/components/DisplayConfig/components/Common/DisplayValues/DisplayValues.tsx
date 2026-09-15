import React from "react";
import styles from "./DisplayValues.less";
import { DisplayValue, AddDisplayValue } from "./components";
import { When } from "react-if";

interface DisplayValuesProps {
  displayValues: Block.DisplayValue[];
  addText: string;
  onAdd?: () => void;
  // 删除展示值
  onDelete: (id: string) => void;
  // 更新展示值
  onUpdateDisplayValue: (displayValue: Block.DisplayValue) => void;
  // 是否展示字体颜色
  showFontColor?: boolean;
  // 展示值placeholder  有时显示展示值
  showValuePlaceholder?: string;
  dataType?: string;
  colorType?: string;
  // 比较值单位
  compareValueUnit?: string;
  // 固定操作符
  staticOperator?: string;
  onInputBlur?: () => void;
}

// 展示值
const DisplayValues = (props: DisplayValuesProps) => {
  const {
    displayValues,
    addText,
    onAdd,
    onUpdateDisplayValue,
    showFontColor,
    showValuePlaceholder,
    onDelete,
    dataType = "number",
    colorType = "chart",
    compareValueUnit,
    staticOperator,
    onInputBlur,
  } = props;
  return (
    <div className={styles.container}>
      {displayValues.map((item, index) => {
        return (
          <DisplayValue
            key={item.id}
            colorType={colorType}
            deletable={index > 0}
            displayValue={item}
            dataType={dataType}
            staticOperator={staticOperator}
            onDelete={onDelete}
            onUpdateDisplayValue={onUpdateDisplayValue}
            showFontColor={showFontColor}
            showValuePlaceholder={showValuePlaceholder}
            compareValueUnit={compareValueUnit}
            onInputBlur={onInputBlur}
          />
        );
      })}
      <When condition={!!onAdd}>
        <AddDisplayValue text={addText} onAdd={onAdd} />
      </When>
    </div>
  );
};

export default DisplayValues;
