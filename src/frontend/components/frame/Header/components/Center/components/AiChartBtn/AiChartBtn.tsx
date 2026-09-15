import React from "react";
import styles from "./AiChartBtn.less";
import { Dropdown } from "antd";
import { IconType } from "enums";
import { Icon } from "components";
import classNames from "classnames";
import { CommentOutlined } from "@ant-design/icons";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onLayoutShow } from "reducers/frame/frameSlice";

const AiChartBtn = () => {
  const dispatch = useAppDispatch();
  const layoutShowSecondarySidebar = useAppSelector(
    (state) => state.frame.layoutShowSecondarySidebar,
  );

  const handleToggleSidebar = () => {
    dispatch(
      onLayoutShow({
        key: "secondarySidebar",
        value: !layoutShowSecondarySidebar,
      }),
    );
  };

  return (
    <div
      className={styles.container}
      onDoubleClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
      }}
    >
      <div className={styles.btnGroup}>
        <div
          className={classNames(styles.btn, styles.leftBtn)}
          onClick={handleToggleSidebar}
        >
          <CommentOutlined />
        </div>
        <Dropdown menu={{ items: [] }} trigger={["click"]}>
          <div className={classNames(styles.btn, styles.rightBtn)}>
            <Icon size={14} type={IconType.CHEVRON_DOWN} />
          </div>
        </Dropdown>
      </div>
    </div>
  );
};

export default AiChartBtn;
