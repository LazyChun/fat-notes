import React, { useEffect } from "react";
import styles from "./QueryFormatsDisplay.less";
import { DisplayCollapse, DisplayHighLight } from "../../Common";
import { useI18n } from "hooks";
import { FatForm } from "components";
import {
  NumericalConversion,
  CustomPrecision,
  QueryFormat,
} from "./components";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";

// 查询展示
const QueryFormatsDisplay = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const queryFormats = useAppSelector(
    (state) => state.blockEdit.currentBlock.commonOptions?.queryFormats
  );
  const queries =
    useAppSelector(
      (state) => state.blockEdit.currentBlock.reqParams.queries
    ) || [];
  useEffect(() => {
    if (
      queries?.map((q) => q.id)?.join(",") !==
      queryFormats?.map((f) => f.queryId)?.join(",")
    ) {
      // 实时更新查询配置
      let newFormats: Block.QueryFormat[] = [];
      queries.forEach((query) => {
        const existedFormat = queryFormats?.find((f) => f.queryId === query.id);
        if (existedFormat) {
          newFormats.push(existedFormat);
        } else {
          newFormats.push({
            queryId: query.id,
            autoCarryOverOfUnits: true,
            enUnit: true,
          });
        }
      });
      dispatch(
        onUpdateEditBlock({
          path: "commonOptions.queryFormats",
          value: newFormats,
        })
      );
    }
  }, [
    $.toKey(
      queries.map((q) => q.id),
      queryFormats?.map((f) => f.queryId)
    ),
  ]);
  const hanldeUpdateQueryForamt = (
    queryId: string,
    key: string,
    value: string | boolean | number | Block.DimensionAlias[]
  ) => {
    const newFormats = queryFormats.map((f) => {
      if (f.queryId === queryId) {
        return { ...f, [key]: value };
      }
      return f;
    });
    dispatch(
      onUpdateEditBlock({
        path: "commonOptions.queryFormats",
        value: newFormats,
      })
    );
  };
  return (
    <DisplayCollapse
      defaultExpand={false}
      title={i18n.text("block.query.format")}
    >
      <FatForm>
        <CustomPrecision />
        <NumericalConversion />
        <FatForm.Item
          label={
            <DisplayHighLight>
              {i18n.text("block.query.formats")}
            </DisplayHighLight>
          }
        >
          <div className={styles.content}>
            {queryFormats?.map((qF) => {
              const query = queries.find((q) => q.id === qF.queryId);
              if (!query) {
                return null;
              }
              return (
                <QueryFormat
                  key={qF.queryId}
                  queryFormat={qF}
                  query={query}
                  onUpdateQueryFormat={hanldeUpdateQueryForamt}
                />
              );
            })}
          </div>
        </FatForm.Item>
      </FatForm>
    </DisplayCollapse>
  );
};

export default QueryFormatsDisplay;
