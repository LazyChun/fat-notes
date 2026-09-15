import React from "react";
import classNames from "classnames";
import styles from "./InstantFunc.less";
import { useI18n } from "hooks";
import { FatForm } from "components";
import { When } from "react-if";
import { FuncId } from "enums";
import { FuncSelect, OtherValueInput, FuncInput } from "../common";

interface InstantFuncProps {
  func: Block.DataFunction;
}

const InstantFunc = (props: InstantFuncProps) => {
  const { func } = props;
  // 国际化
  const i18n = useI18n();
  return (
    <div className={classNames(styles.container)}>
      <FatForm>
        <When condition={FuncId.HistogramQuantile.valueOf() === func.funcId}>
          <FuncInput
            defaultValue={"0.9"}
            funcItem={func}
            title={i18n.text("block.query.func.quantile")}
          />
        </When>
        <When condition={FuncId.Clamp.valueOf() === func.funcId}>
          <OtherValueInput
            title={i18n.text("block.query.func.max")}
            funcItem={func}
            valueKey={"max"}
            defaultValue={"1"}
          />
          <OtherValueInput
            title={i18n.text("block.query.func.min")}
            funcItem={func}
            valueKey={"min"}
            defaultValue={"1"}
          />
        </When>
        <When condition={FuncId.ClampMax.valueOf() === func.funcId}>
          <FuncInput
            defaultValue={"1"}
            funcItem={func}
            title={i18n.text("block.query.func.max")}
          />
        </When>
        <When condition={FuncId.ClampMin.valueOf() === func.funcId}>
          <FuncInput
            defaultValue={"1"}
            funcItem={func}
            title={i18n.text("block.query.func.min")}
          />
        </When>
        <When condition={FuncId.Quantile.valueOf() === func.funcId}>
          <FuncInput
            defaultValue={"0.9"}
            funcItem={func}
            title={i18n.text("block.query.func.quantile")}
          />
        </When>
        <When condition={FuncId.Round.valueOf() === func.funcId}>
          <FuncInput
            defaultValue={"1"}
            funcItem={func}
            title={i18n.text("block.query.func.nearest")}
          />
        </When>
        <When condition={FuncId.Vector.valueOf() === func.funcId}>
          <FuncInput
            defaultValue={"1"}
            funcItem={func}
            title={i18n.text("block.query.func.nearest")}
          />
        </When>
      </FatForm>
    </div>
  );
};

export default InstantFunc;
