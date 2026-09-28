import React from "react";
import { useI18n } from "hooks";
import classNames from "classnames";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { DisplayBox, DisplayHighLight } from "../../../../Common";
import styles from "./LegendPosition.less";
import { Form, Radio, Select } from "antd";
import { When } from "react-if";

const LEGEND_POSITION_KEYS = [
  "bottom",
  "right",
  "left",
  "top",
  "none",
  "bottomLeft",
  "bottomRight",
  "topLeft",
  "topRight",
];

interface LegendPositionProps {
  // 简单图例
  simpleLegend?: boolean;
}

const LegendPosition = (props: LegendPositionProps) => {
  const { simpleLegend } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  // 图例位置
  const position = useAppSelector(
    (state) =>
      state.blockEdit.currentBlock?.commonOptions?.legend?.position
  );
  // 更新背景色
  const handleChangePosition = (position: string) => {
    dispatch(
      onUpdateEditBlock({
        path: "commonOptions.legend.position",
        value: position,
      })
    );
  };
  return (
    <DisplayBox className={classNames(styles.container)}>
      <When condition={simpleLegend}>
        <Form.Item
          label={
            <DisplayHighLight>
              {i18n.text("block.config.legend.position")}
            </DisplayHighLight>
          }
          colon={false}
        >
          <Radio.Group
            onChange={(e) => handleChangePosition(e.target.value)}
            value={position}
          >
            <Radio.Button value={"bottom"}>
              <DisplayHighLight>
                {i18n.text("block.config.legend.position.bottom")}
              </DisplayHighLight>
            </Radio.Button>
            <Radio.Button value={"right"}>
              <DisplayHighLight>
                {i18n.text("block.config.legend.position.right")}
              </DisplayHighLight>
            </Radio.Button>
            <Radio.Button value={"hide"}>
              <DisplayHighLight>
                {i18n.text("block.config.legend.position.hide")}
              </DisplayHighLight>
            </Radio.Button>
          </Radio.Group>
        </Form.Item>
      </When>
      <When condition={!simpleLegend}>
        <Form.Item
          label={
            <DisplayHighLight>
              {i18n.text("block.config.legend.position")}
            </DisplayHighLight>
          }
          colon={false}
        >
          <Select
            placeholder={i18n.text("block.config.legend.position.placeholder")}
            value={position}
            onSelect={(v) => handleChangePosition(v)}
          >
            {LEGEND_POSITION_KEYS.map((item) => {
              return (
                <Select.Option key={item} value={item}>
                  <DisplayHighLight>
                    {i18n.text("block.config.legend.position." + item)}
                  </DisplayHighLight>
                </Select.Option>
              );
            })}
          </Select>
        </Form.Item>
      </When>
    </DisplayBox>
  );
};

export default LegendPosition;
