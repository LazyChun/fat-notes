import React from "react";
import { Button, Tooltip } from "antd";
import { useI18n } from "hooks";
import styles from "./CannotInstallButton.less";

interface CannotInstallButtonProps {
  reasons: string[];
}

const CannotInstallButton: React.FC<CannotInstallButtonProps> = ({ reasons }) => {
  const i18n = useI18n();
  const lines = reasons.map((reason) => String(reason || "").trim()).filter(Boolean);
  const title =
    lines.length <= 1 ? (
      lines[0] || i18n.text("extensions.fatHub.install.notCompatible")
    ) : (
      <div className={styles.reasons}>
        {lines.map((reason) => (
          <div key={reason}>{reason}</div>
        ))}
      </div>
    );

  return (
    <Tooltip title={title}>
      <span className={styles.wrap}>
        <Button size="small" disabled>
          {i18n.text("extensions.fatHub.install.cannotInstall")}
        </Button>
      </span>
    </Tooltip>
  );
};

export default CannotInstallButton;
