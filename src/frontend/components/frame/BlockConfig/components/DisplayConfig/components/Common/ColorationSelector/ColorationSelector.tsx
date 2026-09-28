import React, { useEffect, useMemo } from "react";
import { Select, Space } from "antd";
import { FatForm } from "components";
import { DisplayBox, DisplayHighLight } from "../";
import { useI18n } from "hooks";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { head } from "lodash";
import styles from "./ColorationSelector.less";
import { useDbs } from "hooks";

const ColorationSelector = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const queries = useAppSelector(
    (state) => state.blockEdit.currentBlock.reqParams.queries
  );
  const coloration = useAppSelector(
    (state) => state.blockEdit.currentBlock.commonOptions?.coloration
  );
  const query = useMemo(() => {
    return queries.find((q) => q.id === coloration);
  }, [queries, coloration]);
  const { dsItems } = useDbs();
  const dsItem = dsItems?.find((item) => item.id === query?.dbSource);
  const metricName = useMemo(() => {
    if (!query) {
      return "";
    }
    if (query.type === "query") {
      const dsTable = dsItem?.tables?.find(
        (t) => t.id === query.dataConfig?.dsTableId
      );
      return dsTable?.name;
    }
    return query.expressionConfig?.mathValue;
  }, [dsItem, query]);

  // 更新染色项
  const handleChangeColoration = (coloration: string) => {
    dispatch(
      onUpdateEditBlock({
        path: "commonOptions.coloration",
        value: coloration,
      })
    );
  };
  useEffect(() => {
    if (!queries.find((q) => q.id === coloration)) {
      handleChangeColoration(head(queries)?.id);
    }
  }, [coloration, queries]);
  return (
    <DisplayBox>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.honey.display.coloration.title")}
          </DisplayHighLight>
        }
      >
        <Select value={coloration} onSelect={handleChangeColoration}>
          {queries.map((query) => {
            return (
              <Select.Option key={query.id} value={query.id}>
                <Space>
                  <div className={styles.label}>{query.refId}</div>
                  <DisplayHighLight>{metricName || "--"}</DisplayHighLight>
                </Space>
              </Select.Option>
            );
          })}
        </Select>
      </FatForm.Item>
    </DisplayBox>
  );
};

export default ColorationSelector;
