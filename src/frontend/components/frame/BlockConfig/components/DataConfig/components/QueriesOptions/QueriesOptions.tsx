import React, { useContext, useMemo } from "react";
import classNames from "classnames";
import styles from "./QueriesOptions.less";
import { Popover, Input, InputNumber, Space, Select } from "antd";
import { Tip, FatForm, IconButton } from "components";
import { useI18n } from "hooks";
import { InfoCircleOutlined, SettingOutlined } from "@ant-design/icons";
import { time } from "utils";
import { TimeContext } from "contexts";

interface QueriesOptionsProps {
  item: Block.Item;
  onUpdateConfig: (item: Block.Item) => void;
}

// 查询全局选项
const QueriesOptions = (props: QueriesOptionsProps) => {
  const { item, onUpdateConfig } = props;
  const i18n = useI18n();
  const interval = item.reqParams?.interval;
  const maxDataLimit = item.reqParams?.maxDataLimit;
  const intervalUnit = item.reqParams?.intervalUnit;
  const { startTime, endTime } = useContext(TimeContext);
  const handleUnit = (unit: string) => {
    onUpdateConfig({
      ...item,
      reqParams: { ...item.reqParams, intervalUnit: unit },
    });
  };
  const handleInterval = (interval: number) => {
    onUpdateConfig({
      ...item,
      reqParams: { ...item.reqParams, interval },
    });
  };
  const handleMaxPoints = (maxPoints: number) => {
    onUpdateConfig({
      ...item,
      reqParams: { ...item.reqParams, maxDataLimit: maxPoints },
    });
  };

  // 默认间隔
  const intervalValue = useMemo(() => {
    return time.getInterval(
      interval || 15,
      intervalUnit || "s",
      startTime,
      endTime
    );
  }, [startTime, endTime, interval, intervalUnit]);
  return (
    <div className={classNames(styles.container)}>
      <Popover
        trigger={["click"]}
        content={
          <div>
            <FatForm>
              <FatForm.Item
                label={
                  <Space>
                    {i18n.text("query.maxPoints.label")}
                    <Tip text={i18n.text("query.maxPoints.label.hint")}>
                      <InfoCircleOutlined />
                    </Tip>
                  </Space>
                }
              >
                <InputNumber
                  style={{ width: 120 }}
                  value={maxDataLimit}
                  onChange={(v) => handleMaxPoints(v)}
                  placeholder={"2000"}
                  controls={false}
                />
              </FatForm.Item>
              <FatForm.Item
                label={
                  <Space>
                    {i18n.text("query.minInterval.label")}
                    <Tip text={i18n.text("query.minInterval.label.hint")}>
                      <InfoCircleOutlined />
                    </Tip>
                  </Space>
                }
              >
                <Space.Compact>
                  <InputNumber
                    style={{ width: 70 }}
                    value={interval}
                    onChange={(v) => handleInterval(v)}
                    controls={false}
                    placeholder={"15"}
                  />
                  <Select
                    style={{ width: 50 }}
                    placeholder={"s"}
                    onSelect={(v) => handleUnit(v)}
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
              </FatForm.Item>
              <FatForm.Item
                label={
                  <Space>
                    {i18n.text("query.interval.label")}
                    <Tip text={i18n.text("query.interval.label.hint")}>
                      <InfoCircleOutlined />
                    </Tip>
                  </Space>
                }
              >
                <Input style={{ width: 120 }} value={intervalValue} disabled />
              </FatForm.Item>
            </FatForm>
          </div>
        }
      >
        <span>
          <IconButton size={24} type={"icon"}>
            <SettingOutlined />
          </IconButton>
        </span>
      </Popover>
      <div>
        {i18n.text("query.maxPoints.label")}={maxDataLimit || 2000},
        {i18n.text("query.interval.label")}={interval || 15}
        {intervalUnit || "s"}
      </div>
    </div>
  );
};

export default QueriesOptions;
