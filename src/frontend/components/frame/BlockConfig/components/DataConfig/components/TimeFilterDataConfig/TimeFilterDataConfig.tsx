import React from "react";
import { TimeSelector } from "components";
import { useI18n, useTime } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import styles from "./TimeFilterDataConfig.less";

const TimeFilterDataConfig = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const conf = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.timeFilter,
  );
  const { relativeTime, startTime, endTime } = useTime({
    relativeTime: conf?.relativeTime,
    startTime: conf?.startTime,
    endTime: conf?.endTime,
  });

  return (
    <div className={styles.container}>
      <div className={styles.label}>
        {i18n.text("block.timeFilter.config.default")}
      </div>
      <TimeSelector
        startTime={startTime}
        endTime={endTime}
        relativeTime={relativeTime}
        autoRefresh={!!conf?.showAutoRefresh}
        showRefresh={!!conf?.showManualRefresh}
        onUpdateTime={(nextRelative, nextStart, nextEnd) => {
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
        }}
      />
      <p className={styles.hint}>{i18n.text("block.timeFilter.config.hint")}</p>
    </div>
  );
};

export default TimeFilterDataConfig;
