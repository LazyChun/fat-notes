import React from "react";
import { Button } from "antd";
import { useI18n } from "hooks";
import { CaretRightOutlined } from "@ant-design/icons";
import styles from "./RunButton.less";
import { Tip } from "components";

interface RunButtonProps {
  isVertical?: boolean;
  onRun?: () => void;
  loading?: boolean;
}

// 运行按钮
const RunButton = (props: RunButtonProps) => {
  const { isVertical, onRun, loading } = props;
  const i18n = useI18n();
  return isVertical ? (
    <Tip text={i18n.text("block.flow.zoom.run")}>
      <Button
        className={styles.container}
        type={"primary"}
        icon={<CaretRightOutlined />}
        onClick={onRun}
        loading={loading}
        disabled={loading}
      ></Button>{" "}
    </Tip>
  ) : (
    <Button
      className={styles.container}
      type={"primary"}
      icon={<CaretRightOutlined />}
      onClick={onRun}
      loading={loading}
      disabled={loading}
    >
      {i18n.text("block.flow.zoom.run")}
    </Button>
  );
};

export default RunButton;
