import React from "react";
import classNames from "classnames";
import styles from "./AggregationFunc.less";
import { FatForm } from "components";
import { When } from "react-if";
import { useI18n } from "hooks";
import {
  AddLabel,
  LabelSelector,
  FuncInput,
  OtherValueInput,
  LabelsType,
} from "../common";
import { FuncId } from "enums";
import { isEmpty } from "lodash";

interface AggregationFuncProps {
  func: Block.DataFunction;
}

// 聚合函数详情
const AggregationFunc = (props: AggregationFuncProps) => {
  const { func } = props;
  // 国际化
  const i18n = useI18n();
  return (
    <div className={classNames(styles.container)}>
      <FatForm
        style={{
          marginBottom:
            isEmpty(func.dimensions) &&
            ![
              FuncId.TopK.valueOf(),
              FuncId.BottomK.valueOf(),
              FuncId.Count.valueOf(),
            ].includes(func.funcId)
              ? 0
              : 8,
        }}
      >
        <When
          condition={[FuncId.TopK.valueOf(), FuncId.BottomK.valueOf()].includes(
            func.funcId
          )}
        >
          <FuncInput
            title={"K"}
            inputType={"number"}
            funcItem={func}
            defaultValue={"10"}
          />
          <OtherValueInput
            title={i18n.text("block.func.top.aggregate")}
            inputType={"select"}
            funcItem={func}
            valueKey={"kAggregate"}
            defaultValue={"VALUE"}
            options={[
              {
                label: i18n.text("block.func.top.aggregate.value"),
                value: "VALUE",
              },
              { label: "Sum", value: "SUM" },
              { label: "Avg", value: "AVG" },
              { label: "Min", value: "MIN" },
              { label: "Max", value: "MAX" },
              { label: "Count", value: "COUNT" },
            ]}
          />
        </When>
        <When condition={[FuncId.Count.valueOf()].includes(func.funcId)}>
          <FuncInput
            title={i18n.text("block.query.func.markValue")}
            funcItem={func}
            defaultValue={"count"}
          />
        </When>
        <div style={{ display: "none" }}>
          <LabelsType funcItem={func} defaultValue={"custom"} />
        </div>
        {func.dimensions?.map((label) => {
          return (
            <LabelSelector
              key={label.id}
              funcItemId={func.id}
              dimension={label}
            />
          );
        })}
      </FatForm>
      <AddLabel funcItemId={func.id} />
    </div>
  );
};

export default AggregationFunc;
