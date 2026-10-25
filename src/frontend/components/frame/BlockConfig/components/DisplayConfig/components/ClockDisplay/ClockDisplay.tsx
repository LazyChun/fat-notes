import React from "react";
import classNames from "classnames";
import {
  Button,
  Checkbox,
  DatePicker,
  Input,
  InputNumber,
  Select,
  Switch,
  TimePicker,
} from "antd";
import dayjs from "dayjs";
import { CronSelector, FatForm } from "components";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import {
  formatClockSummary,
  normalizeClock,
  type ClockInput,
  type ClockIntervalUnit,
} from "@/components/blocks/Clock/schedule";
import {
  BlockName,
  DisplayCollapse,
  DisplayHighLight,
  PanelDisplay,
  RelateLabelDisplay,
} from "../Common";
import styles from "./ClockDisplay.less";

const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

const PRESETS: Array<{
  interval: number;
  intervalUnit: ClockIntervalUnit;
}> = [
  { interval: 10, intervalUnit: "second" },
  { interval: 30, intervalUnit: "second" },
  { interval: 1, intervalUnit: "minute" },
  { interval: 5, intervalUnit: "minute" },
  { interval: 30, intervalUnit: "minute" },
  { interval: 1, intervalUnit: "hour" },
];

const timeValue = (value?: string) => {
  const matched = /^(\d{2}):(\d{2})$/.exec(value || "");
  const hour = matched ? Number(matched[1]) : 9;
  const minute = matched ? Number(matched[2]) : 0;
  return dayjs().hour(hour).minute(minute).second(0).millisecond(0);
};

const onceValue = (value?: string) => {
  const matched = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(
    value || "",
  );
  if (!matched) return null;
  return dayjs(
    new Date(
      Number(matched[1]),
      Number(matched[2]) - 1,
      Number(matched[3]),
      Number(matched[4]),
      Number(matched[5]),
      Number(matched[6] || 0),
    ),
  );
};

const ClockDisplay = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const clock = useAppSelector((state) => state.blockEdit.currentBlock?.options?.clock);
  const conf = normalizeClock(clock);

  const update = (patch: Partial<ClockInput>) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.clock",
        value: {
          ...conf,
          ...patch,
        },
      }),
    );
  };

  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.clock.config.basic")}>
        <FatForm style={{ marginTop: 16 }}>
          <BlockName />
          <FatForm.Item
            colon={false}
            label={
              <DisplayHighLight>{i18n.text("block.clock.config.enabled")}</DisplayHighLight>
            }
          >
            <Switch
              size="small"
              checked={conf.enabled}
              onChange={(checked) => update({ enabled: checked })}
            />
          </FatForm.Item>
          <FatForm.Item
            colon={false}
            label={
              <DisplayHighLight>{i18n.text("block.clock.config.autoStart")}</DisplayHighLight>
            }
          >
            <Switch
              size="small"
              checked={conf.autoStart}
              onChange={(checked) => update({ autoStart: checked })}
            />
          </FatForm.Item>
          <FatForm.Item
            colon={false}
            label={
              <DisplayHighLight>{i18n.text("block.clock.config.maxRuns")}</DisplayHighLight>
            }
          >
            <InputNumber
              min={0}
              max={1000000}
              precision={0}
              value={conf.maxRuns}
              onChange={(value) => update({ maxRuns: Number(value) || 0 })}
            />
          </FatForm.Item>
          <div className={styles.help}>{i18n.text("block.clock.config.maxRuns.help")}</div>
          <FatForm.Item
            colon={false}
            label={
              <DisplayHighLight>{i18n.text("block.clock.config.payload")}</DisplayHighLight>
            }
          >
            <Input
              value={conf.payload}
              placeholder={i18n.text("block.clock.config.payload.placeholder")}
              onChange={(event) => update({ payload: event.target.value })}
            />
          </FatForm.Item>
        </FatForm>
      </DisplayCollapse>
      <DisplayCollapse title={i18n.text("block.clock.config.schedule")}>
        <FatForm style={{ marginTop: 16 }}>
          <p className={styles.help}>{i18n.text("block.clock.config.hint")}</p>
          <FatForm.Item
            colon={false}
            label={<DisplayHighLight>{i18n.text("block.clock.config.mode")}</DisplayHighLight>}
          >
            <Select
              style={{ width: 240 }}
              value={conf.mode}
              options={[
                { value: "interval", label: i18n.text("block.clock.config.mode.interval") },
                { value: "cron", label: i18n.text("block.clock.config.mode.cron") },
                { value: "daily", label: i18n.text("block.clock.config.mode.daily") },
                { value: "once", label: i18n.text("block.clock.config.mode.once") },
              ]}
              onChange={(value) => update({ mode: value })}
            />
          </FatForm.Item>
          {conf.mode === "interval" ? (
            <>
              <FatForm.Item
                colon={false}
                label={
                  <DisplayHighLight>{i18n.text("block.clock.config.interval")}</DisplayHighLight>
                }
              >
                <div className={styles.interval}>
                  <InputNumber
                    min={1}
                    max={100000}
                    precision={0}
                    value={conf.interval}
                    onChange={(value) => update({ interval: Number(value) || 1 })}
                  />
                  <Select
                    style={{ width: 96 }}
                    value={conf.intervalUnit}
                    options={["second", "minute", "hour"].map((unit) => ({
                      value: unit,
                      label: i18n.text(`block.clock.unit.${unit}`),
                    }))}
                    onChange={(value) => update({ intervalUnit: value })}
                  />
                </div>
              </FatForm.Item>
              <div className={styles.presets}>
                {PRESETS.map((preset) => {
                  const active =
                    conf.interval === preset.interval &&
                    conf.intervalUnit === preset.intervalUnit;
                  return (
                    <Button
                      key={`${preset.interval}-${preset.intervalUnit}`}
                      size="small"
                      type={active ? "primary" : "default"}
                      onClick={() => update(preset)}
                    >
                      {formatClockSummary(
                        { mode: "interval", ...preset },
                        i18n.text,
                      )}
                    </Button>
                  );
                })}
              </div>
            </>
          ) : null}
          {conf.mode === "cron" ? (
            <>
              <FatForm.Item
                colon={false}
                label={
                  <DisplayHighLight>{i18n.text("block.clock.config.cron")}</DisplayHighLight>
                }
              >
                <div className={styles.cronWrap}>
                  <CronSelector
                    value={conf.cron}
                    showTextInput
                    inputPostion="top"
                    onChange={(value) => {
                      if (value === conf.cron) return;
                      update({ cron: value });
                    }}
                  />
                </div>
              </FatForm.Item>
              <div className={styles.help}>{i18n.text("block.clock.config.cron.help")}</div>
            </>
          ) : null}
          {conf.mode === "daily" ? (
            <>
              <FatForm.Item
                colon={false}
                label={
                  <DisplayHighLight>{i18n.text("block.clock.config.time")}</DisplayHighLight>
                }
              >
                <TimePicker
                  format="HH:mm"
                  needConfirm={false}
                  value={timeValue(conf.time)}
                  onChange={(value) =>
                    update({ time: value ? value.format("HH:mm") : "09:00" })
                  }
                />
              </FatForm.Item>
              <FatForm.Item
                colon={false}
                label={
                  <DisplayHighLight>
                    {i18n.text("block.clock.config.weekdays")}
                  </DisplayHighLight>
                }
              >
                <Checkbox.Group
                  className={styles.weekdays}
                  value={conf.weekdays}
                  options={WEEK_ORDER.map((day) => ({
                    value: day,
                    label: i18n.text(`block.clock.weekday.short.${day}`),
                  }))}
                  onChange={(values) =>
                    update({
                      weekdays: values
                        .map((item) => Number(item))
                        .filter((item) => item >= 0 && item <= 6),
                    })
                  }
                />
              </FatForm.Item>
              <div className={styles.help}>{i18n.text("block.clock.config.weekdays.help")}</div>
            </>
          ) : null}
          {conf.mode === "once" ? (
            <FatForm.Item
              colon={false}
              label={
                <DisplayHighLight>{i18n.text("block.clock.config.onceAt")}</DisplayHighLight>
              }
            >
              <DatePicker
                showTime
                needConfirm={false}
                format="YYYY-MM-DD HH:mm:ss"
                value={onceValue(conf.onceAt)}
                onChange={(value) =>
                  update({
                    onceAt: value ? value.format("YYYY-MM-DD HH:mm:ss") : "",
                  })
                }
              />
            </FatForm.Item>
          ) : null}
        </FatForm>
      </DisplayCollapse>
      <RelateLabelDisplay />
      <PanelDisplay />
    </div>
  );
};

export default ClockDisplay;
