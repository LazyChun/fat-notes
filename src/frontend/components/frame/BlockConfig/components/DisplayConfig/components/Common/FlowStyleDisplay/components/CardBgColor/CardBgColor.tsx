import React from "react";
import classNames from "classnames";
import styles from "./CardBgColor.less";
import { DisplayBox, DisplayHighLight } from "../../../../Common";
import { Space } from "antd";
import { useI18n } from "hooks";
import { ColorSelector, FatForm } from "components";

interface CardBgColorProps {
  flowStyle: Block.FlowStyle;
  onUpdateCard: (newCard: Block.FlowCardStyle) => void;
}

const CardBgColor = (props: CardBgColorProps) => {
  const { flowStyle, onUpdateCard } = props;
  const card = flowStyle.card;
  const i18n = useI18n();
  // 背景色
  const bgColor = String(card?.bgColor || "#ffffff");
  // 更新背景色
  const handleChangeCardBgColor = (color: string) => {
    onUpdateCard({ ...card, bgColor: color });
  };

  return (
    <DisplayBox className={classNames(styles.container)}>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.flow.flowStyle.card.bgColor")}
          </DisplayHighLight>
        }
      >
        <Space>
          <ColorSelector
            value={bgColor}
            onSelect={handleChangeCardBgColor}
            type={"textBg"}
          />
        </Space>
      </FatForm.Item>
    </DisplayBox>
  );
};

export default CardBgColor;
