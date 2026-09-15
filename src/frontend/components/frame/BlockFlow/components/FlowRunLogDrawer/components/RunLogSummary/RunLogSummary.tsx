import React from "react";
import styles from "./RunLogSummary.less";
import { Tag } from "antd";
import {
  CheckCircleFilled,
  CloseCircleFilled,
  CopyOutlined,
  EyeOutlined,
  SyncOutlined,
} from "@ant-design/icons";
import { useI18n } from "hooks";

interface RunLogSummaryProps {
  runResult?: {
    status: "success" | "failed" | string;
    duration?: number;
    logId?: string;
    nodeName?: string;
  };
  onCopyLogId?: (text: string) => void;
}

const RunLogSummary = (props: RunLogSummaryProps) => {
  const { runResult, onCopyLogId } = props;
  const i18n = useI18n();
  const isSuccess = runResult?.status === "success";
  const isRunning = runResult?.status === "running";
  const nodeName =
    runResult?.nodeName || i18n.text("block.flow.runLogDrawer.nodeFallback");
  const duration = runResult?.duration || 0;
  const logId = runResult?.logId || "-";

  return (
    <div className={styles.summary}>
      <div className={styles.nodeInfo}>
        <span>{nodeName}</span>
        {isSuccess ? (
          <Tag color="success" icon={<CheckCircleFilled />}>
            {i18n.text("block.flow.runLogDrawer.status.success")}
          </Tag>
        ) : isRunning ? (
          <Tag color="processing" icon={<SyncOutlined spin />}>
            {i18n.text("block.flow.runLogDrawer.status.running")}
          </Tag>
        ) : (
          <Tag color="error" icon={<CloseCircleFilled />}>
            {i18n.text("block.flow.runLogDrawer.status.failed")}
          </Tag>
        )}
        <EyeOutlined />
      </div>
      <div className={styles.metaInfo}>
        <div className={styles.row}>
          <span>
            {i18n.text("block.flow.runLogDrawer.duration", {
              ms: String(duration),
            })}
          </span>
        </div>
        <div className={styles.row}>
          <span>
            {i18n.text("block.flow.runLogDrawer.logId")}: {logId}
          </span>
          <CopyOutlined
            style={{ cursor: "pointer" }}
            onClick={() => onCopyLogId?.(runResult?.logId || "")}
          />
        </div>
      </div>
    </div>
  );
};

export default RunLogSummary;
