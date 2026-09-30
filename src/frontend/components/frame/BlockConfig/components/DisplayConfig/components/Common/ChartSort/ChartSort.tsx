import React from "react";
import { FatForm } from "components";
import { DisplayBox, DisplayHighLight } from "../";
import { useI18n } from "hooks";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { Select } from "antd";

const ChartSort = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const chartSort = useAppSelector(
    (state) => state.blockEdit.currentBlock.commonOptions?.chartSort
  );
  // 更新图表排序
  const handleChangeSort = (sort: string) => {
    dispatch(
      onUpdateEditBlock({
        path: "commonOptions.chartSort",
        value: sort,
      })
    );
  };
  return (
    <DisplayBox>
      <FatForm.Item
        label={
          <DisplayHighLight>{i18n.text("common.sort.title")}</DisplayHighLight>
        }
      >
        <Select value={chartSort || "desc"} onSelect={handleChangeSort}>
          {["desc", "asc", "none"].map((sort) => {
            return (
              <Select.Option key={sort} value={sort}>
                <DisplayHighLight>
                  {i18n.text("common.sort." + sort)}
                </DisplayHighLight>
              </Select.Option>
            );
          })}
        </Select>
      </FatForm.Item>
    </DisplayBox>
  );
};

export default ChartSort;
