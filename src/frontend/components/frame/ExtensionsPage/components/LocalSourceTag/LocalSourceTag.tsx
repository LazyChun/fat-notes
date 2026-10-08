import React, { useState } from "react";
import { Button, Popconfirm, Tag, message } from "antd";
import { useI18n } from "hooks";
import { useAppDispatch } from "reducers/store";
import { bumpCatalogRevision } from "reducers/extension/extensionSlice";
import styles from "./LocalSourceTag.less";

interface LocalSourceTagProps {
  catalogSource?: string;
  extensionId: string;
}

const LocalSourceTag: React.FC<LocalSourceTagProps> = (props) => {
  const { catalogSource, extensionId } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const [removing, setRemoving] = useState(false);

  if (catalogSource !== "local") {
    return null;
  }

  const handleRemove = async () => {
    const id = String(extensionId || "").trim();
    if (!id || removing) return;
    setRemoving(true);
    try {
      const resp = await $.post<{ success?: boolean }>(
        "app/extension/removeLocalPlugin",
        { extensionId: id },
      );
      if (!resp.isOk) {
        message.error(
          resp.message || i18n.text("extensions.fatHub.localSource.remove.failed"),
        );
        return;
      }
      message.success(i18n.text("extensions.fatHub.localSource.remove.success"));
      dispatch(bumpCatalogRevision({}));
    } catch (e) {
      const errorMessage =
        e instanceof Error
          ? e.message
          : i18n.text("extensions.fatHub.localSource.remove.failed");
      message.error(errorMessage);
    } finally {
      setRemoving(false);
    }
  };

  return (
    <span className={styles.mark}>
      <Tag className={styles.tag}>
        {i18n.text("extensions.fatHub.localSource")}
      </Tag>
      <Popconfirm
        title={i18n.text("extensions.fatHub.localSource.remove.confirm")}
        okText={i18n.text("common.ok")}
        cancelText={i18n.text("common.cancel")}
        onConfirm={handleRemove}
      >
        <Button type="link" size="small" danger loading={removing}>
          {i18n.text("extensions.fatHub.localSource.remove")}
        </Button>
      </Popconfirm>
    </span>
  );
};

export default LocalSourceTag;
