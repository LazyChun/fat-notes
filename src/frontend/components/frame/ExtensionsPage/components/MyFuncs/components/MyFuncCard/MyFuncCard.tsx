import React from "react";
import styles from "./MyFuncCard.less";
import {
  MyFuncCardFooter,
  MyFuncCardIcon,
  MyFuncCardTags,
} from "./components";
import { Space } from "antd";
import ExportDirField from "../../../ExportDirField/ExportDirField";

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
      </div>
      <div className={styles.cardDesc} title={item.description}>
        {item.description || "--"}
      </div>
      <MyFuncCardTags tagIds={item.tags} />
      <ExportDirField extensionType="func" extensionId={item.funcId} />
      <MyFuncCardFooter
        funcId={item.funcId}
        lastUpdatedTime={item.lastUpdatedTime}
        createTime={item.createTime}
      />
    </div>
  );
};

export default MyFuncCard;
