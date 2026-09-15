import React from "react";
import { Switch } from "antd";
import { useI18n } from "hooks";
import { DisplayBox, DisplayHighLight } from "../../../../Common";
import { FatForm } from "components";

interface CardShowShadowProps {
  flowStyle: Block.FlowStyle;
  onUpdateCard: (newCard: Block.FlowCardStyle) => void;
}

// 展示阴影
const CardShowShadow = (props: CardShowShadowProps) => {
  const { flowStyle, onUpdateCard } = props;
  const card = flowStyle.card;
  const i18n = useI18n();
  const showShadow = card?.showShadow;
  const handleChange = (show: boolean) => {
    onUpdateCard({ ...card, showShadow: show });
  };
  return (
    <DisplayBox>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.flow.flowStyle.card.showShadow")}
          </DisplayHighLight>
        }
      >
        <Switch onChange={handleChange} checked={!!showShadow} />
      </FatForm.Item>
    </DisplayBox>
  );
};

export default CardShowShadow;
