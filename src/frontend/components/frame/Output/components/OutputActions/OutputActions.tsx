/*
 * OutputActions — right-hand toolbar for the Output tab.
 *
 * Mirrors VSCode's OUTPUT header: a free-text filter, a channel dropdown,
 * a log-level selector, and a "clear output" button.
 */
import React, { useMemo } from "react";
import { Input, Select, Tooltip } from "antd";
import {
  ClearOutlined,
  FilterOutlined,
  SettingOutlined,
} from "@ant-design/icons";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  onClearOutputChannel,
  onSetActiveOutputChannel,
  onSetOutputFilter,
  onSetOutputLevel,
  OutputLogLevel,
} from "reducers/frame/outputSlice";
import { useI18n } from "hooks";
import styles from "./OutputActions.less";

const LEVEL_OPTIONS: Array<{ label: string; value: OutputLogLevel }> = [
  { label: "Trace", value: "trace" },
  { label: "Debug", value: "debug" },
  { label: "Info", value: "info" },
  { label: "Warning", value: "warning" },
  { label: "Error", value: "error" },
];

const OutputActions: React.FC = () => {
  const dispatch = useAppDispatch();
  const i18n = useI18n();
  const channels = useAppSelector((state) => state.output.channels);
  const channelOrder = useAppSelector((state) => state.output.channelOrder);
  const activeChannelId = useAppSelector(
    (state) => state.output.activeChannelId,
  );
  const filter = useAppSelector((state) => state.output.filter);
  const minLevel = useAppSelector((state) => state.output.minLevel);

  const channelOptions = useMemo(
    () =>
      channelOrder
        .map((id) => channels[id])
        .filter((c): c is NonNullable<typeof c> => !!c)
        .map((c) => ({ label: c.name, value: c.id })),
    [channelOrder, channels],
  );

  const handleClear = () => {
    if (activeChannelId) dispatch(onClearOutputChannel(activeChannelId));
  };

  return (
    <div className={styles.container}>
      <Input
        size="small"
        allowClear
        prefix={<FilterOutlined />}
        placeholder={i18n.text("panel.output.filter")}
        className={styles.filter}
        value={filter}
        onChange={(e) => dispatch(onSetOutputFilter(e.target.value))}
      />
      <Select
        size="small"
        className={styles.channel}
        value={activeChannelId}
        onChange={(v: string) => dispatch(onSetActiveOutputChannel(v))}
        options={channelOptions}
        popupMatchSelectWidth={false}
      />
      <Tooltip title={i18n.text("panel.output.level")}>
        <Select
          size="small"
          className={styles.level}
          value={minLevel}
          onChange={(v: OutputLogLevel) => dispatch(onSetOutputLevel(v))}
          options={LEVEL_OPTIONS}
          suffixIcon={<SettingOutlined />}
          popupMatchSelectWidth={false}
        />
      </Tooltip>
      <Tooltip title={i18n.text("panel.output.clear")}>
        <button
          type="button"
          className={styles.actionBtn}
          onClick={handleClear}
        >
          <ClearOutlined />
        </button>
      </Tooltip>
    </div>
  );
};

export default OutputActions;
