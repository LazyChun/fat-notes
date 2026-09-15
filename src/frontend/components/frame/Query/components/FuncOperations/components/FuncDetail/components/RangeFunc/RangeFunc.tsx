import React from "react";
import classNames from "classnames";
import styles from "./RangeFunc.less";
import {
  FuncSelect,
  OtherValueInput,
  AddLabel,
  LabelSelector,
  LabelsType,
} from "../common";
import { useI18n } from "hooks";
import { FatForm } from "components";
import { When } from "react-if";
import { FuncId } from "enums";

interface RangeFuncProps {
  func: Block.DataFunction;
}

// range函数
const RangeFunc = (props: RangeFuncProps) => {
  const { func } = props;
  // 国际化
  const i18n = useI18n();
  return (
    <div className={classNames(styles.container)}>
      <FatForm>
        <FuncSelect
          title={i18n.text("block.query.func.timeRange")}
          funcItem={func}
          defaultValue="interval"
          options={[
            {
              label: i18n.text("block.query.func.defaultInterval"),
              value: "interval",
            },
            { label: "1m", value: "1m" },
            { label: "5m", value: "5m" },
            { label: "10m", value: "10m" },
            { label: "1h", value: "1h" },
            { label: "24h", value: "24h" },
          ]}
        />
        <When condition={FuncId.HoltWinters.valueOf() === func.funcId}>
          <OtherValueInput
            valueKey={"range"}
            title={i18n.text("block.query.func.smooth")}
            funcItem={func}
          />
          <OtherValueInput
            valueKey={"trend"}
            title={i18n.text("block.query.func.trend")}
            funcItem={func}
          />
        </When>
        <When condition={FuncId.PredictLinear.valueOf() === func.funcId}>
          <OtherValueInput
            valueKey={"predict"}
            title={i18n.text("block.query.func.predict")}
            funcItem={func}
            unit={"s"}
          />
        </When>
        <When condition={FuncId.QuantileOverTime.valueOf() === func.funcId}>
          <OtherValueInput
            valueKey={"quantile"}
            funcItem={func}
            title={i18n.text("block.query.func.quantile")}
          />
        </When>
        <LabelsType funcItem={func} defaultValue={"none"} />
        <When condition={func.dimensionsType === "custom"}>
          {func.dimensions?.map((label) => {
            return (
              <LabelSelector
                key={label.id}
                funcItemId={func.id}
                dimension={label}
              />
            );
          })}
        </When>
      </FatForm>
      <When condition={func.dimensionsType === "custom"}>
        <AddLabel funcItemId={func.id} />
      </When>
    </div>
  );
};

export default RangeFunc;
