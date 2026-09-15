import React from "react";
import { FatForm } from "components";
import {
  DisplayCollapse,
  BoxPadding,
  BoxBordersRadius,
  BoxBordersWidth,
} from "../../Common";
import { useI18n } from "hooks";
import {
  LineRouteType,
  LineStyle,
  LineHoverStyle,
  FromDotStyle,
  ToDotStyle,
  CardBgColor,
  CardShowShadow,
} from "./components";
import styles from "./FlowStyleDisplay.less";

interface FlowStyleDisplayProps {
  flowStyleConf: Block.FlowStyle;
  onUpdateFlowStyle: (newStyle: Block.FlowStyle) => void;
  flowStylePath: string;
}

// Flow图样式配置
const FlowStyleDisplay = (props: FlowStyleDisplayProps) => {
  const { flowStyleConf, onUpdateFlowStyle, flowStylePath } = props;
  const i18n = useI18n();
  const cardStylePath = flowStylePath + ".card";
  // 更新线样式
  const handleUpdateLine = (newLine: Block.FlowLineStyle) => {
    onUpdateFlowStyle({ ...flowStyleConf, line: newLine });
  };
  // 更新卡片样式
  const handleUpdateCard = (newCard: Block.FlowCardStyle) => {
    onUpdateFlowStyle({ ...flowStyleConf, card: newCard });
  };
  return (
    <DisplayCollapse
      title={i18n.text("block.flow.flowStyle.title")}
      defaultExpand={false}
    >
      <FatForm className={styles.container}>
        <LineRouteType
          flowStyleConf={flowStyleConf}
          onUpdateFlowLine={handleUpdateLine}
        />
        <LineStyle
          flowStyleConf={flowStyleConf}
          onUpdateFlowLine={handleUpdateLine}
        />
        <LineHoverStyle
          flowStyleConf={flowStyleConf}
          onUpdateFlowLine={handleUpdateLine}
        />
        <FromDotStyle
          flowStyleConf={flowStyleConf}
          onUpdateFlowLine={handleUpdateLine}
        />
        <ToDotStyle
          flowStyleConf={flowStyleConf}
          onUpdateFlowLine={handleUpdateLine}
        />
        <CardBgColor
          flowStyle={flowStyleConf}
          onUpdateCard={handleUpdateCard}
        />
        <CardShowShadow
          flowStyle={flowStyleConf}
          onUpdateCard={handleUpdateCard}
        />
        <BoxBordersRadius
          title={i18n.text("block.flow.flowStyle.card.radius")}
          radiusPath={cardStylePath + ".radius"}
        />
        <BoxBordersWidth
          title={i18n.text("block.flow.flowStyle.card.border")}
          borderPath={cardStylePath + ".border"}
        />
        <BoxPadding
          title={i18n.text("block.flow.flowStyle.card.padding")}
          paddingPath={cardStylePath + ".padding"}
        />
      </FatForm>
    </DisplayCollapse>
  );
};

export default FlowStyleDisplay;
