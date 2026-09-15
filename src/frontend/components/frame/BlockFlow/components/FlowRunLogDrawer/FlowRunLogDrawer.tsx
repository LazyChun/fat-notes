import React from "react";
import { Drawer } from "antd";
import styles from "./FlowRunLogDrawer.less";
import { useI18n } from "hooks";
import { JsonSection, RunLogSummary } from "./components";
import { If, Then, Else } from "react-if";

export interface FlowRunLogDrawerProps {
  visible: boolean;
  onClose: () => void;
  runResult?: {
    status: "success" | "failed" | string;
    startTime?: number;
    endTime?: number;
    duration?: number;
    logId?: string;
    inputs?: any;
    outputs?: any;
    error?: any;
    nodeName?: string;
  };
}

const FlowRunLogDrawer: React.FC<FlowRunLogDrawerProps> = (props) => {
  const { visible, onClose, runResult } = props;
  const i18n = useI18n();

  const handleCopy = (text: string) => {
    if (!text) return;
    try {
      $.copy(text);
    } catch (e) {
      $.error(i18n.text("block.flow.runLogDrawer.copyFailed"));
    }
  };

  const renderJson = (data: any) => {
    try {
      return JSON.stringify(data, null, 2);
    } catch (e) {
      return String(data);
    }
  };

  return (
    <Drawer
      title={i18n.text("block.flow.runLogDrawer.title")}
      placement="right"
      onClose={onClose}
      open={visible}
      size={460}
      destroyOnHidden={true}
      zIndex={1001}
    >
      <div className={styles.container}>
        <RunLogSummary runResult={runResult} onCopyLogId={handleCopy} />

        <JsonSection
          title={i18n.text("block.flow.runLogDrawer.inputs")}
          content={renderJson(runResult?.inputs)}
          onCopy={() =>
            handleCopy(runResult?.error ?? renderJson(runResult?.inputs))
          }
        />
        <If condition={runResult?.status === "failed"}>
          <Then>
            <JsonSection
              title={i18n.text("block.flow.runLogDrawer.outputs")}
              content={runResult?.error ?? renderJson(runResult?.outputs)}
              onCopy={() =>
                handleCopy(runResult?.error ?? renderJson(runResult?.outputs))
              }
            >
              <div>{runResult?.error}</div>
            </JsonSection>
          </Then>
          <Else>
            <JsonSection
              title={i18n.text("block.flow.runLogDrawer.outputs")}
              content={runResult?.error ?? renderJson(runResult?.outputs)}
              onCopy={() =>
                handleCopy(runResult?.error ?? renderJson(runResult?.outputs))
              }
            />
          </Else>
        </If>
      </div>
    </Drawer>
  );
};

export default FlowRunLogDrawer;
