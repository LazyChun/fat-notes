import React, { useMemo } from "react";
import { Select, Space } from "antd";
import { BlockType } from "enums";
import { useI18n } from "hooks";
import { valuesIn } from "lodash";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onSwitchBlockType } from "reducers/block/blockEditSlice";
import classNames from "classnames";
import styles from "./BlockSelector.less";

// 组件切换
const BlockSelector = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock
  );
  const blockOptions = useMemo(() => {
    return valuesIn(BlockType).map((wType) => {
      return (
        <Select.Option key={wType} value={wType}>
          <Space>{i18n.text("block.name." + wType)}</Space>
        </Select.Option>
      );
    });
  }, [i18n.locale]);

  // 切换类型
  const handleChangeType = (type: string) => {
    dispatch(onSwitchBlockType(type));
  };

  return (
    <Select
      showSearch={true}
      className={classNames(styles.container)}
      onSelect={(v) => handleChangeType(v)}
      value={currentBlock.type}
    >
      {blockOptions}
    </Select>
  );
};

export default BlockSelector;
