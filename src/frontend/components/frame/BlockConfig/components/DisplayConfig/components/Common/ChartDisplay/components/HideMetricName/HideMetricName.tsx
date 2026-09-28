import React, { Key, useMemo } from "react";
import styles from "./HideMetricName.less";
import { useI18n } from "hooks";
import { FatForm } from "components";
import { DisplayBox, DisplayHighLight } from "../../../../Common";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { Switch, Select, Space } from "antd";
import { When } from "react-if";
import { Tip } from "components";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { isArray } from "lodash";

const HIDE_KEYS = ["tooltip", "legend", "label"];

interface HideMetricNameProps {
  noLegend?: boolean;
}

// 隐藏指标名称
const HideMetricName = (props: HideMetricNameProps) => {
  const { noLegend } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const chartDisplay = useAppSelector(
    (state) => state.blockEdit.currentBlock.commonOptions.chartDisplay
  );
  const hKeys = useMemo(() => {
    const omitKeys: string[] = [];
    if (noLegend) {
      omitKeys.push("legend");
    }
    return HIDE_KEYS.filter((value) => !omitKeys.includes(value));
  }, []);
  // 修改隐藏状态
  const handleChangeHide = (v: boolean) => {
    dispatch(
      onUpdateEditBlock({
        path: "commonOptions.chartDisplay.hideMetric",
        value: v,
      })
    );

    if (v) {
      dispatch(
        onUpdateEditBlock({
          path: "commonOptions.chartDisplay.hideMetricFields",
          value: hKeys,
        })
      );
    }
  };

  // 选择隐藏值
  const handleSelectHideKeys = (keys: Key[]) => {
    if (isArray(keys) && keys.length === 0) {
      return;
    }
    dispatch(
      onUpdateEditBlock({
        path: "commonOptions.chartDisplay.hideMetricFields",
        value: keys,
      })
    );
  };

  return (
    <DisplayBox>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("common.display.hideMetric")}
          </DisplayHighLight>
        }
      >
        <Space>
          <Switch
            checked={chartDisplay?.hideMetric}
            onChange={(v) => handleChangeHide(v)}
          />
          <When condition={chartDisplay?.hideMetric}>
            <Select
              mode={"multiple"}
              onChange={(keys) => handleSelectHideKeys(keys)}
              value={chartDisplay?.hideMetricFields || []}
            >
              {hKeys.map((value) => {
                const name = i18n.text("common.display.hideMetric." + value);
                return (
                  <Select.Option key={value} value={value}>
                    <Tip
                      title={i18n.text("common.display.hideMetric.hint", {
                        name,
                      })}
                    >
                      <DisplayHighLight>{name}</DisplayHighLight>
                    </Tip>
                  </Select.Option>
                );
              })}
            </Select>
          </When>
        </Space>
      </FatForm.Item>
    </DisplayBox>
  );
};

export default HideMetricName;
