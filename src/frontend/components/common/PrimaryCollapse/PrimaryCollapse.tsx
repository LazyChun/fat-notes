import React from "react";
import { Collapse } from "antd";
import type { CollapseProps } from "antd";
import classNames from "classnames";
import styles from "./PrimaryCollapse.less";

interface PrimaryCollapseProps extends CollapseProps {}

// 主栏目折叠面板
const PrimaryCollapse = (props: PrimaryCollapseProps) => {
  const { items } = props;
  return (
    <div className={classNames(styles.container)}>
      <Collapse {...props} bordered={false}></Collapse>
    </div>
  );
};

export default PrimaryCollapse;
