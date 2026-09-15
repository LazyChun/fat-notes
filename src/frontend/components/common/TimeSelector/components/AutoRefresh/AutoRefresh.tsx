import React, { useEffect } from "react";
import classNames from "classnames";
import styles from "./AutoRefresh.less";
import { Select } from "antd";
import { useI18n } from "hooks";
import { useSafeState } from "ahooks";

interface AutoRefreshProps {
  onRefresh: () => void;
}

// 自动刷新组件
const AutoRefresh = (props: AutoRefreshProps) => {
  const { onRefresh } = props;
  const i18n = useI18n();
  const [intervalSeconds, setIntervalSeconds] = useSafeState(-1);
  const hanldeSelect = (value: number) => {
    setIntervalSeconds(value);
  };
  useEffect(() => {
    if (intervalSeconds === -1) {
      return;
    }
    const timer = setInterval(() => {
      onRefresh();
    }, intervalSeconds * 1000);
    return () => {
      clearInterval(timer);
    };
  }, [intervalSeconds]);
  return (
    <Select
      value={intervalSeconds}
      onSelect={(v) => hanldeSelect(v)}
      className={classNames(styles.container)}
    >
      <Select.Option value={-1}>{i18n.text("time.refresh.no")}</Select.Option>
      <Select.Option value={1}>
        {i18n.text("time.refresh.second", { time: "1" })}
      </Select.Option>
      <Select.Option value={3}>
        {i18n.text("time.refresh.second", { time: "3" })}
      </Select.Option>
      <Select.Option value={5}>
        {i18n.text("time.refresh.second", { time: "5" })}
      </Select.Option>
      <Select.Option value={10}>
        {i18n.text("time.refresh.second", { time: "10" })}
      </Select.Option>
      <Select.Option value={15}>
        {i18n.text("time.refresh.second", { time: "15" })}
      </Select.Option>
      <Select.Option value={30}>
        {i18n.text("time.refresh.second", { time: "30" })}
      </Select.Option>
      <Select.Option value={1 * 60}>
        {i18n.text("time.refresh.minute", { time: "1" })}
      </Select.Option>
      <Select.Option value={3 * 60}>
        {i18n.text("time.refresh.minute", { time: "3" })}
      </Select.Option>
      <Select.Option value={5 * 60}>
        {i18n.text("time.refresh.minute", { time: "5" })}
      </Select.Option>
      <Select.Option value={15 * 60}>
        {i18n.text("time.refresh.minute", { time: "15" })}
      </Select.Option>
      <Select.Option value={30 * 60}>
        {i18n.text("time.refresh.minute", { time: "30" })}
      </Select.Option>
      <Select.Option value={1 * 60 * 60}>
        {i18n.text("time.refresh.hour", { time: "1" })}
      </Select.Option>
      <Select.Option value={2 * 60 * 60}>
        {i18n.text("time.refresh.hour", { time: "2" })}
      </Select.Option>
      <Select.Option value={4 * 60 * 60}>
        {i18n.text("time.refresh.hour", { time: "4" })}
      </Select.Option>
      <Select.Option value={12 * 60 * 60}>
        {i18n.text("time.refresh.hour", { time: "12" })}
      </Select.Option>
      <Select.Option value={24 * 60 * 60}>
        {i18n.text("time.refresh.hour", { time: "24" })}
      </Select.Option>
    </Select>
  );
};

export default AutoRefresh;
