import React, { useContext, useEffect, useRef } from "react";
import classNames from "classnames";
import dayjs from "dayjs";
import styles from "./TimeFilter.less";
import { BlockFrame } from "../";
import { TimeSelector } from "components";
import { useTime, useTriggerBlockActions } from "hooks";
import { useAppDispatch } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { TimeContext } from "contexts";
import { block as blockUtil, time } from "utils";

interface TimeFilterProps {
  item: Block.Item;
  inConfig?: boolean;
}

const TimeFilter = (props: TimeFilterProps) => {
  const { item, inConfig } = props;
  const dispatch = useAppDispatch();
  const conf = item.options?.timeFilter;
  const { refreshTime: boardRefreshTime } = useContext(TimeContext);
  const { relativeTime, startTime, endTime, onUpdateTime } = useTime({
    relativeTime: conf?.relativeTime,
    startTime: conf?.startTime,
    endTime: conf?.endTime,
  });
  const { handleTrigger } = useTriggerBlockActions({
    blockItem: item,
    inConfig,
  });
  const handleTriggerRef = useRef(handleTrigger);
  handleTriggerRef.current = handleTrigger;
  const publishedRef = useRef("");
  const relativeRef = useRef(relativeTime);
  relativeRef.current = relativeTime;
  const startRef = useRef(startTime);
  startRef.current = startTime;
  const endRef = useRef(endTime);
  endRef.current = endTime;
  const onUpdateRef = useRef(onUpdateTime);
  onUpdateRef.current = onUpdateTime;

  const handleUpdateTime = (
    nextRelative: string,
    nextStart: string,
    nextEnd: string,
  ) => {
    if (inConfig) {
      dispatch(
        onUpdateEditBlock({
          path: "options.timeFilter",
          value: {
            ...conf,
            relativeTime: nextRelative || "",
            startTime: nextStart,
            endTime: nextEnd,
          },
        }),
      );
      return;
    }
    onUpdateTime(nextRelative, nextStart, nextEnd);
  };

  useEffect(() => {
    if (inConfig || !startTime || !endTime) {
      return;
    }
    const signature = [
      relativeTime || "",
      startTime,
      endTime,
      (item.actions || [])
        .map(
          (action) =>
            `${action.id}:${action.enable}:${action.trigger}:${(action.relate?.linkLineIds || []).join(",")}`,
        )
        .join("|"),
    ].join("\n");
    if (publishedRef.current === signature) {
      return;
    }
    publishedRef.current = signature;
    handleTriggerRef.current("onChange", undefined, {
      triggerDate: dayjs().format(time.TIME_FORMAT),
      [blockUtil.TIME_QUERY_START]: startTime,
      [blockUtil.TIME_QUERY_END]: endTime,
      [blockUtil.TIME_QUERY_RELATIVE]: relativeTime || "",
    });
  }, [endTime, inConfig, item.actions, relativeTime, startTime]);

  useEffect(() => {
    if (inConfig) {
      return;
    }
    const relative = relativeRef.current;
    if (!relative) {
      return;
    }
    const range = time.parseShortcutValue(relative);
    if (!range) {
      return;
    }
    if (range[0] === startRef.current && range[1] === endRef.current) {
      return;
    }
    onUpdateRef.current(relative, range[0], range[1]);
  }, [boardRefreshTime, inConfig]);

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        <TimeSelector
          startTime={startTime}
          endTime={endTime}
          relativeTime={relativeTime}
          autoRefresh={!!conf?.showAutoRefresh}
          showRefresh={!!conf?.showManualRefresh}
          onUpdateTime={handleUpdateTime}
        />
      </div>
    </BlockFrame>
  );
};

export default TimeFilter;
