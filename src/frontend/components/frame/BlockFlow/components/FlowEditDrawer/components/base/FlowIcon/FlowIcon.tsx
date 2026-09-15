import React, { useMemo } from "react";
import { Icon } from "components";
import { IconType } from "enums";
import styles from "./FlowIcon.less";
import { flow } from "utils";
import { When } from "react-if";

interface FlowIconProps {
  nodeType?: string;
}

const FlowIcon = (props: FlowIconProps) => {
  const { nodeType } = props;
  const nodeTypeItem = useMemo(() => {
    const allTypes = flow.getSysNodeTypes();
    return allTypes.find((item) => item.type === nodeType);
  }, [nodeType]);
  return (
    <When condition={!!nodeTypeItem}>
      <div
        className={styles.container}
        style={{ background: nodeTypeItem?.color }}
      >
        <Icon size={16} theme={nodeTypeItem?.theme} type={IconType.CODE} />
      </div>
    </When>
  );
};

export default FlowIcon;
