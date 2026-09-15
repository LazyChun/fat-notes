import React, { useCallback, useEffect, useRef, useState } from "react";
import { Modal } from "antd";
import { Icon } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";
import { ScheduleRule } from "reducers/run/runSlice";
import styles from "./ScheduleRuleMenuItem.less";

interface ScheduleRuleMenuItemProps {
  rule: ScheduleRule;
  onEdit: (rule: ScheduleRule) => void;
  onDelete: (rule: ScheduleRule) => void;
}

const ScheduleRuleMenuItem: React.FC<ScheduleRuleMenuItemProps> = ({
  rule,
  onEdit,
  onDelete,
}) => {
  const i18n = useI18n();
  const [isHovered, setIsHovered] = useState(false);
  const [showActions, setShowActions] = useState(false);
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (hoverTimerRef.current) {
        clearTimeout(hoverTimerRef.current);
      }
    };
  }, []);

  const handleMouseEnter = useCallback(() => {
    setIsHovered(true);
    hoverTimerRef.current = setTimeout(() => {
      setShowActions(true);
    }, 2000);
  }, []);

  const handleMouseLeave = useCallback(() => {
    setIsHovered(false);
    setShowActions(false);
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  }, []);

  const handleEditClick = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation();
      onEdit(rule);
    },
    [rule, onEdit],
  );

  const handleDeleteClick = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation();
      Modal.confirm({
        title: i18n.text("run.confirm.delete"),
        onOk: () => {
          onDelete(rule);
        },
      });
    },
    [rule, onDelete, i18n],
  );

  return (
    <div
      className={styles["schedule-rule-menu-item"]}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <span className={styles["schedule-rule-text"]}>
        {rule.name}
        {isHovered && (
          <span className={styles["schedule-rule-cron"]}>
            {" "}
            ({rule.cron_expr})
          </span>
        )}
      </span>
      {showActions && (
        <span className={styles["schedule-rule-actions"]}>
          <Icon
            type={IconType.EDIT}
            size={14}
            button
            onClick={handleEditClick}
          />
          <Icon
            type={IconType.TRASH}
            size={14}
            button
            color="#ff4d4f"
            onClick={handleDeleteClick}
          />
        </span>
      )}
    </div>
  );
};

export default ScheduleRuleMenuItem;