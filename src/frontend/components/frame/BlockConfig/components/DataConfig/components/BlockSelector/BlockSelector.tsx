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
  // 含插件注册的卡片类型；插件类型的 name 已是本地化文本，i18n.text 缺失翻译时返回原值
  const blockOptions = useMemo(() => {
    return board.getBlockTypes().map((item) => {
      return (
        <Select.Option key={item.type} value={item.type}>
          <Space>{i18n.text(item.name)}</Space>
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
