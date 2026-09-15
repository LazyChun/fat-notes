import React, { useContext } from "react";
import classNames from "classnames";
import styles from "./MinStep.less";
import { useI18n } from "hooks";
import { QueryContext } from "../../../query";
import { InputNumber, Select, Space } from "antd";
import { Tip } from "components";
import { InfoCircleOutlined } from "@ant-design/icons";

const MinStep = () => {
  const i18n = useI18n();
  const { query, updateQuery } = useContext(QueryContext);
  const interval = query.dataConfig?.interval;
  const intervalUnit = query.dataConfig?.intervalUnit;
  const handleUnit = (unit: string) => {
    updateQuery({
      ...query,
      dataConfig: { ...query.dataConfig, intervalUnit: unit },
    });
  };
  const hanldeInterval = (value: number) => {
    updateQuery({
      ...query,
      dataConfig: { ...query.dataConfig, interval: value },
    });
  };
  return (
    <div className={classNames(styles.container)}>
      <Space size={4}>
        {i18n.text("query.options.minStep")}
        <Tip text={i18n.text("query.options.minStep.hint")}>
          <InfoCircleOutlined />
        </Tip>
      </Space>
      <Space.Compact>
        <InputNumber
          style={{ width: 90 }}
          value={interval}
          onChange={(v) => hanldeInterval(v)}
          controls={false}
          placeholder={"15"}
        />
        <Select
          style={{ width: 50 }}
          onSelect={(v) => handleUnit(v)}
          placeholder={"s"}
          value={intervalUnit}
        >
          <Select.Option value={"ms"}>ms</Select.Option>
          <Select.Option value={"s"}>s</Select.Option>
          <Select.Option value={"m"}>m</Select.Option>
          <Select.Option value={"w"}>w</Select.Option>
          <Select.Option value={"M"}>M</Select.Option>
          <Select.Option value={"y"}>y</Select.Option>
        </Select>
      </Space.Compact>
    </div>
  );
};

export default MinStep;
