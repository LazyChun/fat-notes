import React from "react";
import classNames from "classnames";
import styles from "./BgColor.less";
import { DisplayBox, DisplayHighLight } from "../../../../Common";
import { Space } from "antd";
import { useI18n } from "hooks";
import { ColorSelector, FatForm } from "components";

interface BgColorProps {
  toolbarConf: Block.FlowToolbar;
  onUpdateToolbar: (newToolbar: Block.FlowToolbar) => void;
}

const BgColor = (props: BgColorProps) => {
  const { toolbarConf, onUpdateToolbar } = props;
  const i18n = useI18n();
  // 背景色
  const bgColor = String(toolbarConf?.bgColor || "#ffffff");
  // 更新背景色
  const handleChangeBgColor = (color: string) => {
    onUpdateToolbar({ ...toolbarConf, bgColor: color });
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
          />
        </Space>
      </FatForm.Item>
    </DisplayBox>
  );
};

export default BgColor;
