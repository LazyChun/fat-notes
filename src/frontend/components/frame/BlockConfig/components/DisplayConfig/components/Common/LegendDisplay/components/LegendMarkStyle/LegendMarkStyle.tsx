import React from "react";
import { useI18n } from "hooks";
import styles from "./LegendMarkStyle.less";
import classNames from "classnames";
import { FatForm } from "components";
import { Space, Radio, Select } from "antd";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { DisplayBox, DisplayHighLight } from "../../../../Common";

// 图例标记点样式
const LegendMarkStyle = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  // 图例配置
  const legend = useAppSelector(
    (state) => state.blockEdit.currentBlock?.commonOptions?.legend
  );
  // 更新对齐方式
  const handleChangeMarkAlign = (align: string) => {
    dispatch(
      onUpdateEditBlock({
        path: "commonOptions.legend.markAlign",
        value: align,
      })
    );
  };
  // 更新对齐方式
  const handleChangeMarkStyle = (graph: string) => {
    dispatch(
      onUpdateEditBlock({
        path: "commonOptions.legend.markGraphType",
        value: graph,
      })
    );
  };
  return (
    <DisplayBox className={classNames(styles.container)}>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.config.legend.mark")}
          </DisplayHighLight>
        }
      >
        <Space>
          <Radio.Group
            onChange={(e) => handleChangeMarkAlign(e.target.value)}
            value={legend?.markAlign}
            className={styles.align}
          >
            <Radio.Button value={"left"}>
              <DisplayHighLight>
                {i18n.text("block.config.legend.mark.alignLeft")}
              </DisplayHighLight>
            </Radio.Button>
            <Radio.Button value={"right"}>
              <DisplayHighLight>
                {i18n.text("block.config.legend.mark.alignRight")}
              </DisplayHighLight>
            </Radio.Button>
            <Radio.Button value={"auto"}>
              <DisplayHighLight>
                {i18n.text("block.config.legend.mark.alignAuto")}
              </DisplayHighLight>
            </Radio.Button>
          </Radio.Group>
          <Select
            value={legend?.markGraphType}
            onSelect={(v) => handleChangeMarkStyle(v)}
            className={classNames(styles.graphTypeSelect)}
          >
            {[
              "dot",
              "circle",
              "square",
              "rectangle",
              "roundRectangle",
              "diamond",
              "triangle",
              "arrow",
              "emptySquare",
              "emptyRect",
              "emptyRoundRect",
              "emptyDiamond",
              "emptyArrow",
              "emptyTriangle",
              "none",
            ].map((value) => {
              return (
                <Select.Option key={value} value={value}>
                  <DisplayHighLight>
                    {i18n.text("block.config.legend.mark.graph." + value)}
                  </DisplayHighLight>
                </Select.Option>
              );
            })}
          </Select>
        </Space>
      </FatForm.Item>
    </DisplayBox>
  );
};

export default LegendMarkStyle;
