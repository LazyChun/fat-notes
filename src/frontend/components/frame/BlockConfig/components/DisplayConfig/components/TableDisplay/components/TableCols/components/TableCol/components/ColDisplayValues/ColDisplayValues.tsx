import React from "react";
import styles from "./ColDisplayValues.less";
import { DisplayValues } from "../../../../../../../Common";
import { useI18n } from "hooks";
import { basic } from "utils";

interface ColDisplayValuesProps {
  col: BlockOptions.TableCol;
  onUpdateCol: (
    key: string,
    value: string | number | Block.DisplayValue[]
  ) => void;
}

// 映射值
const ColDisplayValues = (props: ColDisplayValuesProps) => {
  const { col, onUpdateCol } = props;
  const i18n = useI18n();
  // 更新displayValue
  const handleUpdateDisplayValue = (value: Block.DisplayValue) => {
    const newDisplayValues = col.displayValues.map((item) => {
      if (item.id === value.id) {
        return value;
      }
      return item;
    });
    onUpdateCol("displayValues", newDisplayValues);
  };
  // 添加展示列
  const handleAdd = () => {
    const newDisplayValue: Block.DisplayValue = {
      id: basic.uuid(),
      showValueType: "text",
      fontColor: "black",
      color: "yellow",
      operator: "larger",
    };
    const displayValues = col?.displayValues || [];
    onUpdateCol("displayValues", displayValues.concat(newDisplayValue));
  };
  // 删除展示列
  const handleDelete = (id: string) => {
    const displayValues = col?.displayValues || [];
    const filterDisplayValues = displayValues.filter((d) => d.id !== id);
    onUpdateCol("displayValues", filterDisplayValues);
  };
  return (
    <div className={styles.container}>
      <DisplayValues
        onDelete={handleDelete}
        displayValues={col.displayValues}
        onUpdateDisplayValue={handleUpdateDisplayValue}
        addText={i18n.text("block.table.display.col.displayValue.add")}
        onAdd={handleAdd}
      />
    </div>
  );
};

export default ColDisplayValues;
