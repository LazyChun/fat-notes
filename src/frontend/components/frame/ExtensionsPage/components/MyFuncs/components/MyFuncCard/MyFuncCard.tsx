import React from "react";
import styles from "./MyFuncCard.less";
import {
  MyFuncCardFooter,
  MyFuncCardIcon,
  MyFuncCardTags,
  PublishBtn,
} from "./components";
import { Space } from "antd";

interface MyFuncCardProps {
  item: ExtensionState.MyFuncItem;
  style?: React.CSSProperties;
  className?: string;
}

const MyFuncCard: React.FC<MyFuncCardProps> = ({ item, style, className }) => {
  return (
    <div
      className={`${styles.card} ${className || ""}`}
      style={style}
      title={item.funcName || item.funcId}
    >
      <div className={styles.cardHeader}>
        <Space>
          <MyFuncCardIcon item={item} />
          <div
            className={styles.cardTitle}
            title={item.funcName || item.funcId}
          >
            {item.funcName || item.funcId}
          </div>
        </Space>
        <PublishBtn item={item} />
      </div>
      <div className={styles.cardDesc} title={item.description}>
        {item.description || "--"}
      </div>
      <MyFuncCardTags tagIds={item.tags} />
      <MyFuncCardFooter
        funcId={item.funcId}
        remoteLatestVersion={item.remoteLatestVersion}
        lastUpdatedTime={item.lastUpdatedTime}
        createTime={item.createTime}
      />
    </div>
  );
};

export default MyFuncCard;
