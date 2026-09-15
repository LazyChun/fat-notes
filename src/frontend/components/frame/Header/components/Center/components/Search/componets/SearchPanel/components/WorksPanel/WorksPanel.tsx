import React from "react";
import styles from "./WorksPanel.less";
import { useI18n } from "hooks";

interface WorkActionItem {
  key: string;
  icon: React.ReactNode;
  title: string;
  desc: string;
  onClick: () => void;
}

interface WorksPanelProps {
  actions: WorkActionItem[];
}

const WorksPanel: React.FC<WorksPanelProps> = (props) => {
  const { actions } = props;
  const i18n = useI18n();
  return (
    <div className={styles.container}>
      <div className={styles.title}>
        {i18n.text("common.globalSearch.quick.title")}
      </div>
      <div className={styles.actions}>
        {actions.map((action) => (
          <button
            key={action.key}
            type="button"
            className={styles.actionCard}
            onClick={action.onClick}
          >
            <span className={styles.actionIcon}>{action.icon}</span>
            <span className={styles.actionText}>
              <span className={styles.actionTitle}>{action.title}</span>
              <span className={styles.actionDesc}>{action.desc}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};

export default WorksPanel;
