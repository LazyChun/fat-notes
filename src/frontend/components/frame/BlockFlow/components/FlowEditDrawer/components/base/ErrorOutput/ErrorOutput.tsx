import React, { useMemo } from "react";
import { Space, Tree } from "antd";
import { IconType } from "enums";
import { Icon } from "components";
import styles from "./ErrorOutput.less";

const ErrorOutput = () => {
  const treeData = useMemo(() => {
    return [
      {
        key: "errorBody",
        title: (
          <Space>
            <div>errorBody</div>
            <div className={styles.tag}>Object</div>
          </Space>
        ),
        children: [
          {
            key: "errorMessage",
            title: (
              <Space>
                <div>errorMessage</div>
                <div className={styles.tag}>String</div>
              </Space>
            ),
          },
          {
            key: "errorCode",
            title: (
              <Space>
                <div>errorCode</div>
                <div className={styles.tag}>String</div>
              </Space>
            ),
          },
        ],
      },
      {
        key: "isSuccess",
        title: (
          <Space>
            <div>isSuccess</div>
            <div className={styles.tag}>Boolean</div>
          </Space>
        ),
      },
    ];
  }, []);
  return (
    <Tree
      showLine
      treeData={treeData}
      defaultExpandAll
      className={styles.errorOutput}
      switcherIcon={(item) => {
        return item.expanded ? (
          <Icon size={16} type={IconType.CHEVRON_DOWN} />
        ) : (
          <Icon size={16} type={IconType.CHEVRON_RIGHT} />
        );
      }}
    ></Tree>
  );
};

export default ErrorOutput;
