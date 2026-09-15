import React from "react";
import styles from "./AddButton.less";
import { Button } from "antd";
import { useI18n } from "hooks";
import { PlusOutlined } from "@ant-design/icons";
import classNames from "classnames";
import { Tip } from "components";

interface AddButtonProps {
  isBgDark: boolean;
  isVertical?: boolean;
  // 添加节点
  onAddNode?: (clickPos: UI.Position) => void;
}

const AddButton = (props: AddButtonProps) => {
  const { isBgDark, isVertical, onAddNode } = props;
  const i18n = useI18n();
  return isVertical ? (
    <Tip text={i18n.text("block.flow.zoom.addNode")}>
      <Button
        icon={<PlusOutlined />}
        className={classNames(styles.container, { [styles.dark]: isBgDark })}
        type={"primary"}
        ghost={true}
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
          onAddNode?.({ x: e.nativeEvent.x, y: e.nativeEvent.y });
        }}
      />
    </Tip>
  ) : (
    <Button
      icon={<PlusOutlined />}
      className={classNames(styles.container, { [styles.dark]: isBgDark })}
      type={"primary"}
      ghost={true}
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
        onAddNode?.({ x: e.nativeEvent.x, y: e.nativeEvent.y });
      }}
    >
      {i18n.text("block.flow.zoom.addNode")}
    </Button>
  );
};

export default AddButton;
