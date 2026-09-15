import React, { useMemo } from "react";
import styles from "./MyWorkFlowCard.less";
import { Tag } from "antd";
import { Icon } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";
import { useAppSelector } from "reducers/store";
import { color } from "utils";

interface MyWorkFlowCardProps {
  item: ExtensionState.MyWorkFlowItem;
  style?: React.CSSProperties;
  className?: string;
}

const getFlowTypeIcon = (flowType?: string) => {
  switch (flowType) {
    case "etlFlow":
      return IconType.DATABASE;
    case "screenFlow":
      return IconType.WINDOW;
    case "thinkFlow":
      return IconType.AI;
    default:
      return IconType.SCRIPT;
  }
};

const MyWorkFlowCard: React.FC<MyWorkFlowCardProps> = ({
  item,
  style,
  className,
}) => {
  const i18n = useI18n();
  const systemTags = useAppSelector((state) => state.systemData.tags);

  const flowTypeLabel = useMemo(() => {
    const type = String(item.flowType || "").trim();
    if (!type) {
      return "-";
    }
    return i18n.text(`block.flow.node.${type}.defaultName`) || type;
  }, [i18n, item.flowType]);

  return (
    <div
      className={`${styles.card} ${className || ""}`}
      style={style}
      title={item.name || item.id}
    >
      <div className={styles.cardHeader}>
        <div className={styles.cardIcon}>
          <Icon type={getFlowTypeIcon(item.flowType)} size={24} />
        </div>
        <div className={styles.cardTitle} title={item.name || item.id}>
          {item.name || item.id}
        </div>
      </div>
      <div className={styles.cardDesc} title={item.description}>
        {item.description || "--"}
      </div>
      <div className={styles.cardTags}>
        {item.tags?.map((tagId) => {
          const sysTag = systemTags.find((t) => t.id === tagId);
          const tagName = sysTag ? sysTag.name : "--";
          const bgColor =
            sysTag?.color?.trim() || "var(--fat-bg-color-hover, #f0f0f0)";
          let textColor: string | undefined = undefined;

          if (sysTag?.color?.trim()) {
            const isBgDark = !!color.isDarkColor(bgColor);
            const isBgTransparent = color.isTransparent(bgColor);
            textColor = isBgTransparent
              ? undefined
              : isBgDark
                ? "#ffffff"
                : "rgba(0,0,0,0.88)";
          }

          return (
            <Tag
              key={tagId}
              className={styles.tag}
              bordered={false}
              style={{
                backgroundColor: bgColor,
                color: textColor,
              }}
            >
              {tagName}
            </Tag>
          );
        })}
      </div>
      <div className={styles.cardFooter}>
        <span title={flowTypeLabel}>{flowTypeLabel}</span>
        <span title={item.version || ""}>
          {item.version ? `v${item.version}` : "-"}
        </span>
      </div>
    </div>
  );
};

export default MyWorkFlowCard;
