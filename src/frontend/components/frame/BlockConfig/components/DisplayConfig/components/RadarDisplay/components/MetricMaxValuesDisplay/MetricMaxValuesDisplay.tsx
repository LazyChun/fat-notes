import React, { useEffect } from "react";
import styles from "./MetricMaxValuesDisplay.less";
import { DisplayCollapse, DisplayHighLight } from "../../../Common";
import { useI18n, useQueryUnit } from "hooks";
import { FatForm } from "components";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { MetricMaxValue } from "./components";

const MetricMaxValuesDisplay = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const queryFormats =
    useAppSelector(
      (state) => state.blockEdit.currentBlock.commonOptions?.queryFormats
    ) || [];
  const queries =
    useAppSelector(
      (state) => state.blockEdit.currentBlock.reqParams.queries
    ) || [];
  const maxValues =
    useAppSelector(
      (state) => state.blockEdit.currentBlock?.options?.radar?.maxValues
    ) || [];

  const { getQueryUnit, getQueryUnitGroup } = useQueryUnit({ queryFormats });

  const handleUpdateQueryMaxValue = (
    queryId: string,
    key: string,
    value: string | boolean | number
  ) => {
    const newMaxValues = maxValues.map((f) => {
      if (f.queryId === queryId) {
        return { ...f, [key]: value };
      }
      return f;
    });
    dispatch(
      onUpdateEditBlock({
        path: "options.radar.maxValues",
        value: newMaxValues,
      })
    );
  };

  useEffect(() => {
    if (
      queries?.map((q) => q.id)?.join(",") !==
      maxValues?.map((f) => f.queryId)?.join(",")
    ) {
      // 实时更新最大值配置
      const newMaxValues: BlockOptions.MetricMaxValue[] = [];
      queries.forEach((query) => {
        const existedMaxValue = maxValues.find((v) => v.queryId === query.id);
        if (existedMaxValue) {
          newMaxValues.push(existedMaxValue);
        } else {
          newMaxValues.push({
            queryId: query.id,
          });
        }
      });
      dispatch(
        onUpdateEditBlock({
          path: "options.radar.maxValues",
          value: newMaxValues,
        })
      );
    }
  }, [maxValues, queries.map((q) => q.id)]);

  return (
    <DisplayCollapse title={i18n.text("common.metricMaxValues.title")}>
      <FatForm>
        <div className={styles.content}>
          {maxValues.map((item) => {
            const query = queries.find((q) => q.id === item.queryId);
            const unit = getQueryUnit(query);
            const units = getQueryUnitGroup(query);
            const queryFormat = queryFormats.find(
              (f) => f.queryId === query.id
            );
            return (
              <MetricMaxValue
                key={item.queryId}
                item={item}
                query={query}
                units={units}
                defaultUnit={unit}
                enUnit={queryFormat.enUnit}
                onUpdateMaxValue={(key, value) =>
                  handleUpdateQueryMaxValue(item.queryId, key, value)
                }
              />
            );
          })}
        </div>
      </FatForm>
    </DisplayCollapse>
  );
};

export default MetricMaxValuesDisplay;
