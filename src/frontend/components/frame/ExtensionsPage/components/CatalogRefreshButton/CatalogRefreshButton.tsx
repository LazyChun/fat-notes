import React, { useRef, useState } from "react";
import { message } from "antd";
import { SyncOutlined } from "@ant-design/icons";
import { IconButton, Tip } from "components";
import { useI18n } from "hooks";
import styles from "./CatalogRefreshButton.less";

interface CatalogRefreshButtonProps {
  onRefreshed: () => void | Promise<void>;
}

const CatalogRefreshButton: React.FC<CatalogRefreshButtonProps> = ({
  onRefreshed,
}) => {
  const i18n = useI18n();
  const [refreshing, setRefreshing] = useState(false);
  const refreshingRef = useRef(false);

  const handleClick = async () => {
    if (refreshingRef.current) return;
    refreshingRef.current = true;
    setRefreshing(true);
    try {
      const resp = await $.post<{ refreshed?: boolean }>(
        "app/search/refreshQueries",
        { force: true },
      );
      if (!resp.isOk) {
        message.error(
          resp.message || i18n.text("extensions.fatHub.catalog.refresh.failed"),
        );
        return;
      }
      await onRefreshed();
      message.success(i18n.text("extensions.fatHub.catalog.refresh.success"));
    } catch {
      message.error(i18n.text("extensions.fatHub.catalog.refresh.failed"));
    } finally {
      refreshingRef.current = false;
      setRefreshing(false);
    }
  };

  return (
    <Tip text={i18n.text("extensions.fatHub.catalog.refresh")}>
      <span className={styles.refreshButton}>
        <IconButton
          type="icon"
          size={26}
          loading={refreshing}
          onClick={() => {
            void handleClick();
          }}
        >
          <SyncOutlined />
        </IconButton>
      </span>
    </Tip>
  );
};

export default CatalogRefreshButton;
