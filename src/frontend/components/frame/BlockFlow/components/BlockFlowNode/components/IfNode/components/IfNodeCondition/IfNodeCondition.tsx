import React from "react";
import styles from "./IfNodeCondition.less";

interface IfNodeConditionProps {
  condition: LogicFlow.IfCondition;
  label: string;
}

const IfNodeCondition = (props: IfNodeConditionProps) => {
  const { condition, label } = props;
  const items = condition?.items || [];

  const opText = (op: string) => {
    switch (op) {
      case "equal":
        return "=";
      case "notEqual":
        return "≠";
      case "greater":
        return ">";
      case "less":
        return "<";
      case "greaterOrEqual":
        return "≥";
      case "lessOrEqual":
        return "≤";
      case "contain":
        return "包含";
      case "notContain":
        return "不包含";
      default:
        return op || "=";
    }
  };

  const logicText = (logicOperation: string) => {
    return String(logicOperation).toLowerCase() === "or" ? "或" : "且";
  };

  const renderVal = (val?: string) => {
    const t = String(val || "").trim();
    return t || "未设置";
  };

  return (
    <div className={styles.container}>
      <div className={styles.branchLabel}>{label}</div>
      <div className={styles.items}>
        {items.map((it, idx) => (
          <React.Fragment key={it.id}>
            <div className={styles.itemRow}>
              <div className={styles.valueBox}>{renderVal(it.value)}</div>
              <div className={styles.op}>{opText(it.operation)}</div>
              <div className={styles.valueBox}>
                {renderVal(it.compareValue)}
              </div>
            </div>
            {idx < items.length - 1 ? (
              <div className={styles.logicOp}>
                <span className={styles.logicOpText}>
                  {logicText(condition.logicOperation)}
                </span>
              </div>
            ) : null}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
};

export default IfNodeCondition;
