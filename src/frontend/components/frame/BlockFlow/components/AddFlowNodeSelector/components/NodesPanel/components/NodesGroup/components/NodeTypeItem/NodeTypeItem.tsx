import React from "react";
import styles from "./NodeTypeItem.less";
import { useI18n } from "hooks";
import { Icon, HighLightText } from "components";
import { color } from "utils";
import { Space } from "antd";

interface NodeTypeItemProps {
  nodeType: Block.FlowTypeItem;
  searchValue?: string;
  // 添加节点到流程图
  onAddNodeToFlow?: (type: string) => void;
}

const NodeTypeItem = (props: NodeTypeItemProps) => {
  const { nodeType, searchValue, onAddNodeToFlow } = props;
  const i18n = useI18n();
  // 根据节点背景色亮度选择图标颜色，保证图标清晰可见
  const isDarkBg = !!color.isDarkColor(color.colorToHex(nodeType.color));
  const iconColor = isDarkBg ? "#FFFFFF" : "#424242";
  return (
    <div
      className={styles.container}
      onClick={() => onAddNodeToFlow?.(nodeType.type)}
    >
      <Space size={8}>
        <div className={styles.iconWrap} style={{ background: nodeType.color }}>
          <Icon
            size={16}
            color={iconColor}
            theme={nodeType.theme}
            type={nodeType.iconType}
          />
        </div>

        <HighLightText searchText={searchValue}>
          {i18n.text(`block.flow.node.${nodeType.type}.defaultName`)}
        </HighLightText>
      </Space>
    </div>
  );
};

export default NodeTypeItem;
