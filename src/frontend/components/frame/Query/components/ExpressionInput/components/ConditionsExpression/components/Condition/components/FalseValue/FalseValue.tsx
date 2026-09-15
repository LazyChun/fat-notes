import React from "react";
import { DisplayValue } from "../";
import { useI18n } from "hooks";

interface FalseValueProps {
  condition: Block.ExpressionCondition;
}

const FalseValue = (props: FalseValueProps) => {
  const { condition } = props;
  const i18n = useI18n();
  return (
    <DisplayValue
      condition={condition}
      valueKey={"falseValue"}
      placeholder={i18n.text(
        "block.query.expression.type.conditions.falseValuePlaceholder"
      )}
      hintText={i18n.text(
        "block.query.expression.type.conditions.falseValueHint"
      )}
    />
  );
};

export default FalseValue;
