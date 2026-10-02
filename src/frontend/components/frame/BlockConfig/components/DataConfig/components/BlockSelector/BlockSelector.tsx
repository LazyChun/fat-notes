import React, { useMemo } from "react";
import { Select, Space } from "antd";
import { useI18n } from "hooks";
import { board } from "utils";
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
  // 含插件注册的卡片类型；插件 title 已本地化，内置类型按 i18n key 翻译
  const blockOptions = useMemo(() => {
    return board.getBlockTypes().map((item) => {
      return (
        <Select.Option key={item.type} value={item.type}>
          <Space>{board.getBlockTypeName(item.type, i18n.text)}</Space>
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
