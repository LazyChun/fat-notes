/*
 * K线图查询项映射配置：将查询项映射到开盘/收盘/最低/最高4个角色
 */
import React from "react";
import { Select, Space } from "antd";
import { useI18n } from "hooks";
import { FatForm } from "components";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import {
  DisplayCollapse,
  DisplayBox,
  DisplayHighLight,
} from "../../../Common";
import styles from "./CandlestickQueryMapping.less";

type RoleKey = "openQueryId" | "closeQueryId" | "lowQueryId" | "highQueryId";

interface RoleItem {
  key: RoleKey;
  labelKey: string;
}

const ROLES: RoleItem[] = [
  { key: "openQueryId", labelKey: "block.candlestick.display.mapping.open" },
  { key: "closeQueryId", labelKey: "block.candlestick.display.mapping.close" },
  { key: "lowQueryId", labelKey: "block.candlestick.display.mapping.low" },
  { key: "highQueryId", labelKey: "block.candlestick.display.mapping.high" },
];

// K线图查询映射配置
const CandlestickQueryMapping = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const queries =
    useAppSelector(
      (state) => state.blockEdit.currentBlock?.reqParams?.queries
    ) || [];
  const candlestick = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.candlestick
  );

  const handleChange = (key: RoleKey, value: string) => {
    dispatch(
      onUpdateEditBlock({
        path: `options.candlestick.${key}`,
        value,
      })
    );
  };

  return (
    <DisplayCollapse
      title={i18n.text("block.candlestick.display.mapping.title")}
    >
      <FatForm>
        <div className={styles.content}>
          {ROLES.map((role) => (
            <DisplayBox key={role.key}>
              <FatForm.Item
                label={
                  <DisplayHighLight>
                    {i18n.text(role.labelKey)}
                  </DisplayHighLight>
                }
              >
                <Select
                  value={candlestick?.[role.key]}
                  onSelect={(v: string) => handleChange(role.key, v)}
                  placeholder={i18n.text(
                    "block.candlestick.display.mapping.placeholder"
                  )}
                  allowClear
                  onClear={() => handleChange(role.key, "")}
                >
                  {queries.map((query) => (
                    <Select.Option key={query.id} value={query.id}>
                      <Space>
                        <div className={styles.label}>{query.refId}</div>
                      </Space>
                    </Select.Option>
                  ))}
                </Select>
              </FatForm.Item>
            </DisplayBox>
          ))}
        </div>
      </FatForm>
    </DisplayCollapse>
  );
};

export default CandlestickQueryMapping;
