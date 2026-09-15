import React from "react";
import { DisplayValue } from "../";
import { useI18n } from "hooks";

interface TrueValueProps {
  condition: Block.ExpressionCondition;
}

const TrueValue = (props: TrueValueProps) => {
  const { condition } = props;
  const i18n = useI18n();
  return (
    <DisplayValue
      condition={condition}
      valueKey={"trueValue"}
      placeholder={i18n.text(
        "block.query.expression.type.conditions.trueValuePlaceholder"
      )}
      hintText={i18n.text(
        "block.query.expression.type.conditions.trueValueHint"
      )}
    />
  );
};

export default TrueValue;
