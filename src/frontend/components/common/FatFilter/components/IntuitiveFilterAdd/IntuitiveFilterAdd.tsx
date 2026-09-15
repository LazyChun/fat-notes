import React, { useMemo } from "react";
import classNames from "classnames";
import styles from "./IntuitiveFilterAdd.less";
import { Icon, IconButton } from "components";
import { IconType } from "enums";
import { basic } from "utils";
import { SizeType } from "antd/es/config-provider/SizeContext";

interface IntuitiveFilterAddProps {
  // 可重复选项
  repeatable?: boolean;
  // 过滤选项
  options: Filter.Option[];
  // 过滤值
  usedItems: Filter.Item[];
  onAdd?: (item: Filter.Item) => void;
  // 输入框大小
  inputSize: SizeType;
}

const IntuitiveFilterAdd = (props: IntuitiveFilterAddProps) => {
  const { onAdd, inputSize } = props;
  const hanldeAdd = () => {
    onAdd?.({ id: basic.uuid(), operator: "equal" });
  };
  const size = useMemo(() => {
    if (inputSize === "small") {
      return 24;
    }
    if (inputSize === "large") {
      return 40;
    }
    return 30;
  }, [inputSize]);
  return (
    <div className={classNames(styles.container)}>
      <IconButton
        onClick={() => hanldeAdd()}
        size={size}
        bgColor={"rgba(36, 41, 46, 0.08)"}
      >
        <Icon type={IconType.ADD} size={14}></Icon>
      </IconButton>
    </div>
  );
};

export default IntuitiveFilterAdd;
