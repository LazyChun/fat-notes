import React from "react";
import classNames from "classnames";
import styles from "./BgColor.less";
import { DisplayBox, DisplayHighLight } from "../../../../Common";
import { Space } from "antd";
import { useI18n } from "hooks";
import { ColorSelector, FatForm } from "components";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";

const BgColor = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  // 背景色
  const bgColor = useAppSelector(
    (state) => state.blockEdit.currentBlock?.commonOptions?.bgColor
  );
  // 更新背景色
  const handleChangeBgColor = (color: string) => {
    dispatch(
      onUpdateEditBlock({ path: "commonOptions.bgColor", value: color })
    );
  };
  return (
    <DisplayBox className={classNames(styles.container)}>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.config.display.panel.backgroundColor")}
          </DisplayHighLight>
        }
      >
        <Space>
          <ColorSelector
            value={bgColor}
            onSelect={handleChangeBgColor}
            type={"textBg"}
            recommend="panel.bg"
          />
        </Space>
      </FatForm.Item>
    </DisplayBox>
  );
};

export default BgColor;
