import React from "react";
import styles from "./DsQueryLimit.less";
import { InputNumber } from "antd";
import { useI18n } from "hooks";
import { FlowCollapse } from "../../../base";

interface DsQueryLimitProps {
  node: LogicFlow.DsQueryNode;
}

const DsQueryLimit = (props: DsQueryLimitProps) => {
  const { node } = props;
  const i18n = useI18n();
  return (
    <FlowCollapse
      defaultExpand={false}
      title={i18n.text("block.flow.node.dsQuery.limit")}
    >
      <InputNumber
        size={"small"}
        className={styles.limitInput}
        value={node.limit}
        placeholder={i18n.text("block.flow.node.dsQuery.limit.placeholder")}
      />
    </FlowCollapse>
  );
};

export default DsQueryLimit;
