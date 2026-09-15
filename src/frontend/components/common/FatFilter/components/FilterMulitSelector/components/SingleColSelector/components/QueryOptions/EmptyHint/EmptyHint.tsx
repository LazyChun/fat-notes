/**
 * 下拉为空时的占位：加载中显示转圈，否则显示空文案
 *
 * @author AgentCode
 * @date 2026-09-12
 */
import React from "react";
import { Spin } from "antd";
import styles from "./EmptyHint.less";
import { useI18n } from "hooks";

interface EmptyHintProps {
  loading?: boolean;
}

const EmptyHint = (props: EmptyHintProps) => {
  const { loading } = props;
  const i18n = useI18n();
  return (
    <div className={styles.container}>
      <Spin spinning={!!loading} />
      {!loading ? i18n.text("common.data.empty.now") : null}
    </div>
  );
};

export default EmptyHint;
