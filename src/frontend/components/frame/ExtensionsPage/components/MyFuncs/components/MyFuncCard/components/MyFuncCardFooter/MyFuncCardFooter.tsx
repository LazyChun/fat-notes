import React from "react";
import styles from "../../MyFuncCard.less";
import { useI18n } from "hooks";

interface MyFuncCardFooterProps {
  funcId?: string;
  remoteLatestVersion?: ExtensionState.FuncVersionResponse;
  lastUpdatedTime?: string;
  createTime?: string;
}

const MyFuncCardFooter: React.FC<MyFuncCardFooterProps> = (props) => {
  const { funcId, remoteLatestVersion, lastUpdatedTime, createTime } = props;
  const i18n = useI18n();

  const itemFuncId = String(funcId || "").trim();
  const remoteFuncId = String(
    remoteLatestVersion?.func_id || remoteLatestVersion?.funcId || "",
  ).trim();
  const remoteVersion = String(
    remoteLatestVersion?.semVer ||
      remoteLatestVersion?.sem_ver ||
      remoteLatestVersion?.version ||
      "",
  ).trim();
  const showVersion =
    !!remoteLatestVersion &&
    !!remoteVersion &&
    !!itemFuncId &&
    (!remoteFuncId || remoteFuncId === itemFuncId);

  return (
    <div className={styles.cardFooter}>
      <span>
        {i18n.text("extensions.myFuncs.lastUpdatedTime")}:{" "}
        {lastUpdatedTime || createTime || "-"}
      </span>
      {showVersion ? (
        <span>
          {i18n.text("extensions.myFuncs.version")}: {remoteVersion}
        </span>
      ) : null}
    </div>
  );
};

export default MyFuncCardFooter;
