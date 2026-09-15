import React from "react";
import { useI18n } from "hooks";
import { FatForm } from "components";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { When } from "react-if";
import { Select, Space } from "antd";
import { DisplayHighLight } from "../../../Common";
import styles from "./HeatGraphType.less";

// 热力图卡片配置
const HeatGraphType = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const graphType = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.heat?.graphType
  );
  // 日历热力图方向
  const calendarOrient = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.heat?.calendarOrient
  );
  const handleChange = (v: string) => {
    dispatch(
      onUpdateEditBlock({ path: "options.heat.graphType", value: v })
    );
  };
  // 修改日历方向
  const hanldeChangeOrient = (v: string) => {
    dispatch(
      onUpdateEditBlock({ path: "options.heat.calendarOrient", value: v })
    );
  };

  return (
    <FatForm.Item
      label={
        <DisplayHighLight>
          {i18n.text("block.ratio.display.graphType.title")}
        </DisplayHighLight>
      }
    >
      <Space.Compact className={styles.container}>
        <Select
          className={styles.graphTypeSelect}
          value={graphType}
          onSelect={(v) => handleChange(v)}
        >
          <Select.Option value={"basic"}>
            <DisplayHighLight>
              {i18n.text("block.heat.display.graphType.basic")}
            </DisplayHighLight>
          </Select.Option>
          <Select.Option value={"calendar"}>
            <DisplayHighLight>
              {i18n.text("block.heat.display.graphType.calendar")}
            </DisplayHighLight>
          </Select.Option>
        </Select>
        <When condition={graphType === "calendar"}>
          <Select
            className={styles.calendarOrientSelect}
            value={calendarOrient}
            onSelect={(v) => hanldeChangeOrient(v)}
          >
            <Select.Option value={"horizontal"}>
              <DisplayHighLight>
                {i18n.text("block.heat.display.graphType.calendar.horizontal")}
              </DisplayHighLight>
            </Select.Option>
            <Select.Option value={"vertical"}>
              <DisplayHighLight>
                {i18n.text("block.heat.display.graphType.calendar.vertical")}
              </DisplayHighLight>
            </Select.Option>
          </Select>
        </When>
      </Space.Compact>
    </FatForm.Item>
  );
};

export default HeatGraphType;
