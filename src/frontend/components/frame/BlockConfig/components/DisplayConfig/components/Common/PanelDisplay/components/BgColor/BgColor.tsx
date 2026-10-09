import React from "react";
import classNames from "classnames";
import styles from "./BgColor.less";
import {
  DisplayBox,
  DisplayHighLight,
  useEditTargetUpdate,
  useEditTargetValue,
} from "../../../../Common";
import { Space } from "antd";
import { useI18n } from "hooks";
import { ColorSelector, FatForm } from "components";

const BgColor = () => {
  const i18n = useI18n();
  const update = useEditTargetUpdate();
  // 背景色
  const bgColor = useEditTargetValue((block) => block?.commonOptions?.bgColor);
  // 更新背景色
  const handleChangeBgColor = (color: string) => {
    update("commonOptions.bgColor", color);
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
