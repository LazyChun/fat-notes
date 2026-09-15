import React from "react";
import styles from "./ColDisplayType.less";
import { Select } from "antd";
import { FatForm } from "components";
import { useI18n } from "hooks";
import { DisplayHighLight } from "../../../../../../../Common";
import { When } from "react-if";

interface ColDisplayTypeProps {
  col: BlockOptions.TableCol;
  onUpdateCol: (key: string, value: string | number) => void;
}

const ColDisplayType = (props: ColDisplayTypeProps) => {
  const i18n = useI18n();
  const { col, onUpdateCol } = props;
  return (
    <FatForm.Item
      label={
        <DisplayHighLight>
          {i18n.text("block.table.display.col.displayType")}
        </DisplayHighLight>
      }
    >
      <Select
        value={col.displayType}
        onSelect={(v) => onUpdateCol("displayType", v)}
      >
        <When condition={col.type === "system"}>
          <Select.Option value={"text"}>
            <DisplayHighLight>
              {i18n.text("block.table.display.col.displayType.text")}
            </DisplayHighLight>
          </Select.Option>
          <Select.Option value={"link"}>
            <DisplayHighLight>
              {i18n.text("block.table.display.col.displayType.link")}
            </DisplayHighLight>
          </Select.Option>
          <Select.Option value={"colorBg"}>
            <DisplayHighLight>
              {i18n.text("block.table.display.col.displayType.colorBg")}
            </DisplayHighLight>
          </Select.Option>
          <Select.Option value={"bar"}>
            <DisplayHighLight>
              {i18n.text("block.table.display.col.displayType.bar")}
            </DisplayHighLight>
          </Select.Option>
          <Select.Option value={"pie"}>
            <DisplayHighLight>
              {i18n.text("block.table.display.col.displayType.pie")}
            </DisplayHighLight>
          </Select.Option>
          <Select.Option value={"inputText"}>
            <DisplayHighLight>
              {i18n.text("block.table.display.col.displayType.inputText")}
            </DisplayHighLight>
          </Select.Option>
          <Select.Option value={"inputSelect"}>
            <DisplayHighLight>
              {i18n.text("block.table.display.col.displayType.inputSelect")}
            </DisplayHighLight>
          </Select.Option>
          <Select.Option value={"inputSwitch"}>
            <DisplayHighLight>
              {i18n.text("block.table.display.col.displayType.inputSwitch")}
            </DisplayHighLight>
          </Select.Option>
        </When>
        <When condition={col.type === "custom"}>
          <Select.Option value={"btnButton"}>
            <DisplayHighLight>
              {i18n.text(
                "block.table.display.col.displayType.custom.btnButton"
              )}
            </DisplayHighLight>
          </Select.Option>
          <Select.Option value={"btnDropdown"}>
            <DisplayHighLight>
              {i18n.text(
                "block.table.display.col.displayType.custom.btnSwitch"
              )}
            </DisplayHighLight>
          </Select.Option>
          <Select.Option value={"btnSwitch"}>
            <DisplayHighLight>
              {i18n.text(
                "block.table.display.col.displayType.custom.btnDropdown"
              )}
            </DisplayHighLight>
          </Select.Option>
        </When>
      </Select>
    </FatForm.Item>
  );
};

export default ColDisplayType;
