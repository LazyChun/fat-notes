import React from "react";
import styles from "./PublishBtn.less";
import { Button, Popover, Space } from "antd";
import { CloudUploadOutlined, SyncOutlined } from "@ant-design/icons";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { useI18n } from "hooks";
import { onActiveMenu } from "reducers/frame/frameSlice";
import { ActiveMenuType } from "enums";

interface PublishBtnProps {
  item: ExtensionState.MyFuncItem;
  onPublish?: (item: ExtensionState.MyFuncItem) => void;
}

const PublishBtn: React.FC<PublishBtnProps> = ({ item, onPublish }) => {
  const dispatch = useAppDispatch();
  const i18n = useI18n();
  const isLoggedIn = useAppSelector((state) => state.auth.isLoggedIn);
  const disabled = !isLoggedIn;

  const handleAction = (e: React.MouseEvent<HTMLElement>) => {
    e.stopPropagation();
    if (disabled) return;
    onPublish?.(item);
  };

  const handleLoginNow = (e: React.MouseEvent<HTMLElement>) => {
    e.stopPropagation();
    dispatch(onActiveMenu(ActiveMenuType.USER));
  };

  const remote = item.remoteLatestVersion;
  const itemFuncId = String(item.funcId || "").trim();
  const remoteFuncId = String(remote?.func_id || remote?.funcId || "").trim();
  const isUpdate =
    !!remote && !!itemFuncId && (!remoteFuncId || remoteFuncId === itemFuncId);

  const btn = (
    <Button
      size="small"
      type="text"
      icon={isUpdate ? <SyncOutlined /> : <CloudUploadOutlined />}
      disabled={disabled}
      onClick={handleAction}
    >
      {i18n.text(
        isUpdate ? "extensions.myFuncs.update" : "extensions.myFuncs.publish",
      )}
    </Button>
  );

  if (!disabled) {
    return btn;
  }

  return (
    <Popover
      trigger="hover"
      placement="bottomRight"
      content={
        <Space orientation="vertical" size={8} className={styles.popContent}>
          <div>{i18n.text("extensions.myFuncs.publish.notLogin")}</div>
          <Button size="small" type="primary" onClick={handleLoginNow}>
            {i18n.text("extensions.myFuncs.publish.loginNow")}
          </Button>
        </Space>
      }
    >
      <span className={styles.trigger}>{btn}</span>
    </Popover>
  );
};

export default PublishBtn;
