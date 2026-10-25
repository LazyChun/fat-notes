import React, { useCallback, useEffect, useRef, useState } from "react";
import classNames from "classnames";
import { Button } from "antd";
import { BlockFrame } from "../";
import { useI18n, useTriggerBlockActions } from "hooks";
import { time } from "utils";
import styles from "./Clock.less";
import {
  clockIntervalMs,
  clockScheduleKey,
  formatClockSummary,
  nextFireAt,
  normalizeClock,
  previewFireAt,
  type ClockPlan,
  type ClockRunState,
} from "./schedule";

interface ClockProps {
  item: Block.Item;
  inConfig?: boolean;
}

type ClockStatus =
  | "running"
  | "paused"
  | "idle"
  | "disabled"
  | "preview"
  | "done"
  | "expired"
  | "invalid"
  | "unset"
  | "none";

interface RunRef extends ClockRunState {
  key: string;
}

const RING_RADIUS = 52;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

const pad = (value: number) => String(value).padStart(2, "0");

const formatWall = (ms: number) => {
  const date = new Date(ms);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
};

const formatDateTime = (ms: number) => {
  const date = new Date(ms);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${formatWall(ms)}`;
};

const samePlan = (left: ClockPlan | null, right: ClockPlan) => {
  return (
    !!left &&
    left.at === right.at &&
    left.done === right.done &&
    left.invalid === right.invalid &&
    left.expired === right.expired &&
    left.unset === right.unset &&
    left.none === right.none
  );
};

const Clock = (props: ClockProps) => {
  const { item, inConfig } = props;
  const i18n = useI18n();
  const conf = normalizeClock(item.options?.clock);
  const planKey = `${item.id}|${clockScheduleKey(conf)}`;
  const intervalMs = clockIntervalMs(conf);
  const [now, setNow] = useState(() => Date.now());
  const [runMode, setRunMode] = useState<"auto" | "on" | "off">("auto");
  const [finished, setFinished] = useState(false);
  const [live, setLive] = useState<ClockPlan | null>(null);
  const [firedCount, setFiredCount] = useState(0);
  const [lastAt, setLastAt] = useState(0);
  const runRef = useRef<RunRef>({
    key: "",
    startedAt: 0,
    lastFiredAt: 0,
    autoCount: 0,
  });
  const tickRef = useRef(0);
  const confRef = useRef(conf);
  const textRef = useRef(i18n.text);
  const handleTriggerRef = useRef<
    (trigger: string, event?: null, values?: Record<string, string>) => Promise<void>
  >(async () => undefined);
  const previewAnchorRef = useRef({ key: "", at: 0 });
  confRef.current = conf;
  textRef.current = i18n.text;
  if (previewAnchorRef.current.key !== planKey) {
    previewAnchorRef.current = { key: planKey, at: Date.now() };
  }

  const { handleTrigger } = useTriggerBlockActions({
    blockItem: item,
    inConfig,
  });
  handleTriggerRef.current = handleTrigger;

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    tickRef.current = 0;
    runRef.current = {
      key: planKey,
      startedAt: 0,
      lastFiredAt: 0,
      autoCount: 0,
    };
    setFiredCount(0);
    setLastAt(0);
    setFinished(false);
    setLive(null);
    setRunMode("auto");
  }, [planKey]);

  const fire = useCallback(async () => {
    const current = confRef.current;
    const index = tickRef.current + 1;
    tickRef.current = index;
    const at = Date.now();
    setFiredCount(index);
    setLastAt(at);
    try {
      await handleTriggerRef.current("onTick", undefined, {
        triggerDate: time.now(),
        tickIndex: String(index),
        payload: current.payload,
        schedule: formatClockSummary(current, textRef.current),
      });
    } catch {
      // 请求失败时事件 hook 已提示，定时器继续按计划走
    }
  }, []);

  const wantsRun =
    conf.enabled &&
    !inConfig &&
    !finished &&
    (runMode === "on" || (runMode === "auto" && conf.autoStart));
  const prospect = nextFireAt(conf, now, {
    startedAt: now,
    lastFiredAt: 0,
    autoCount: 0,
  });
  const blocked = !!(
    prospect.invalid ||
    prospect.unset ||
    prospect.expired ||
    prospect.none
  );
  const running = wantsRun && !blocked;

  useEffect(() => {
    if (!running) return;
    if (runRef.current.key !== planKey || !runRef.current.startedAt) {
      runRef.current = {
        key: planKey,
        startedAt: Date.now(),
        lastFiredAt: 0,
        autoCount: 0,
      };
    }
    let timer = 0;
    let stopped = false;
    const publish = (plan: ClockPlan) => {
      setLive((prev) => (samePlan(prev, plan) ? prev : plan));
    };
    const arm = () => {
      if (stopped) return;
      const plan = nextFireAt(confRef.current, Date.now(), runRef.current);
      publish(plan);
      if (plan.done) {
        setFinished(true);
        return;
      }
      if (plan.at == null) return;
      const target = plan.at;
      const wait = Math.min(Math.max(target - Date.now(), 0), 30_000);
      timer = window.setTimeout(() => {
        if (stopped) return;
        if (Date.now() + 200 >= target) {
          runRef.current.autoCount += 1;
          runRef.current.lastFiredAt = target;
          void fire();
        }
        arm();
      }, wait);
    };
    arm();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [fire, planKey, running]);

  const preview = previewFireAt(conf, now, previewAnchorRef.current.at);
  let remainMs: number | null = null;
  let captionKind: "remain" | "afterStart" | "nextSlot" | "" = "";
  if (!blocked && !finished && conf.enabled) {
    if (running) {
      const armed =
        live?.at ||
        nextFireAt(
          conf,
          now,
          runRef.current.startedAt
            ? runRef.current
            : { startedAt: now, lastFiredAt: 0, autoCount: 0 },
        ).at;
      if (armed) {
        remainMs = Math.max(0, armed - now);
        captionKind = "remain";
      }
    } else if (inConfig && preview.at) {
      remainMs = Math.max(0, preview.at - now);
      captionKind = "remain";
    } else if (conf.mode === "interval") {
      remainMs = intervalMs;
      captionKind = "afterStart";
    } else if (preview.at) {
      remainMs = Math.max(0, preview.at - now);
      captionKind = "nextSlot";
    }
  }
  const caption =
    captionKind === "remain"
      ? i18n.text("block.clock.remain")
      : captionKind
        ? i18n.text(`block.clock.remain.${captionKind}`)
        : "";

  let status: ClockStatus = "idle";
  if (!conf.enabled) {
    status = "disabled";
  } else if (prospect.invalid) {
    status = "invalid";
  } else if (prospect.unset) {
    status = "unset";
  } else if (finished) {
    status = "done";
  } else if (prospect.expired) {
    status = "expired";
  } else if (prospect.none) {
    status = "none";
  } else if (inConfig) {
    status = "preview";
  } else if (running) {
    status = "running";
  } else if (runMode === "off") {
    status = "paused";
  }

  const summary = formatClockSummary(conf, i18n.text);
  const remainText = (() => {
    if (remainMs == null) return "--:--:--";
    const total = Math.max(0, Math.ceil(remainMs / 1000));
    const days = Math.floor(total / 86_400);
    const hours = Math.floor((total % 86_400) / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    const clockText = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
    if (days > 0) {
      return i18n.text("block.clock.remain.days", { days, time: clockText });
    }
    return clockText;
  })();
  const ring =
    remainMs != null && conf.mode === "interval" && (running || inConfig)
      ? 1 - Math.min(1, Math.max(0, remainMs / intervalMs))
      : running || (inConfig && remainMs != null)
        ? 1
        : 0;
  const showAbsolute = remainMs != null && captionKind !== "afterStart";
  const absoluteAt = running && live?.at ? live.at : preview.at;
  const linked = (item.actions || []).some((action) => {
    return (
      !!action.enable &&
      !action.validError &&
      action.trigger === "onTick" &&
      ["relate", "linkTo", "switchScene"].includes(action.actionId)
    );
  });
  const canStart =
    conf.enabled &&
    !inConfig &&
    !running &&
    !prospect.invalid &&
    !prospect.unset &&
    !prospect.expired &&
    !prospect.none;

  const handleStart = (event: React.MouseEvent) => {
    event.stopPropagation();
    runRef.current = {
      key: planKey,
      startedAt: Date.now(),
      lastFiredAt: 0,
      autoCount: 0,
    };
    setFinished(false);
    setLive(null);
    setRunMode("on");
  };
  const handlePause = (event: React.MouseEvent) => {
    event.stopPropagation();
    setRunMode("off");
  };
  const handleNow = (event: React.MouseEvent) => {
    event.stopPropagation();
    if (inConfig) return;
    void fire();
  };

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container, styles[status])}>
        <div className={styles.header}>
          <span className={styles.status}>
            <i className={styles.dot} />
            {i18n.text(`block.clock.status.${status}`)}
          </span>
          <span className={styles.wall}>{formatWall(now)}</span>
        </div>
        <div className={styles.face}>
          <svg className={styles.ring} viewBox="0 0 120 120" aria-hidden>
            <circle className={styles.track} cx="60" cy="60" r={RING_RADIUS} />
            <circle
              className={styles.progress}
              cx="60"
              cy="60"
              r={RING_RADIUS}
              strokeDasharray={`${ring * RING_LENGTH} ${RING_LENGTH}`}
              transform="rotate(-90 60 60)"
            />
          </svg>
          <div className={styles.center}>
            <div className={styles.remain}>{remainText}</div>
            {caption ? <div className={styles.caption}>{caption}</div> : null}
          </div>
        </div>
        <div className={styles.summary} title={summary}>
          {summary}
        </div>
        {showAbsolute && absoluteAt ? (
          <div className={styles.meta}>
            {i18n.text("block.clock.next", { time: formatDateTime(absoluteAt) })}
          </div>
        ) : null}
        <div className={styles.meta}>
          <span>
            {lastAt
              ? i18n.text("block.clock.last", { time: formatDateTime(lastAt) })
              : i18n.text("block.clock.never")}
          </span>
          <span className={styles.sep}>·</span>
          <span>{i18n.text("block.clock.count", { count: firedCount })}</span>
        </div>
        <div
          className={styles.actions}
          onMouseDown={(event) => event.stopPropagation()}
        >
          {running ? (
            <Button size="small" onClick={handlePause}>
              {i18n.text("block.clock.action.pause")}
            </Button>
          ) : (
            <Button size="small" type="primary" disabled={!canStart} onClick={handleStart}>
              {i18n.text("block.clock.action.start")}
            </Button>
          )}
          <Button size="small" disabled={!!inConfig} onClick={handleNow}>
            {i18n.text("block.clock.action.now")}
          </Button>
        </div>
        {inConfig ? (
          <div className={styles.hint}>{i18n.text("block.clock.preview.hint")}</div>
        ) : null}
        {!linked ? (
          <div className={styles.linkHint}>{i18n.text("block.clock.link.empty")}</div>
        ) : null}
      </div>
    </BlockFrame>
  );
};

export default Clock;
