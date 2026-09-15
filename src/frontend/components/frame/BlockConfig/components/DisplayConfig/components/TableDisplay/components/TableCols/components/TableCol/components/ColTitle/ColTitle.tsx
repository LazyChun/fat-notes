import React from "react";
import styles from "./ColTitle.less";
import { DragOutlined } from "@ant-design/icons";
import { Space } from "antd";
import { Icon } from "components";
import { IconType } from "enums";

interface ColTitleProps {
  col: BlockOptions.TableCol;
  expand: boolean;
  onExpand: (expand: boolean) => void;
}

// 列配置标题
const ColTitle = (props: ColTitleProps) => {
  const { col, expand, onExpand } = props;
  return (
    <div className={styles.container}>
      <Space>
        <div>
          <Icon
            button
            onClick={() => onExpand(!expand)}
            type={expand ? IconType.CHEVRON_DOWN : IconType.CHEVRON_RIGHT}
          />
        </div>
        <div>{col.colName}</div>
      </Space>
      <DragOutlined />
    </div>
  );
};

export default ColTitle;
