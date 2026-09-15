import React from "react";
import classNames from "classnames";
import styles from "./BinaryFunc.less";
import { useI18n } from "hooks";
import { FatForm } from "components";
import { When } from "react-if";
import { FuncId } from "enums";
import { FuncInput, FuncSwitch } from "../common";
interface BinaryFuncProps {
  func: Block.DataFunction;
}

// 二元函数
const BinaryFunc = (props: BinaryFuncProps) => {
  const { func } = props;
  // 国际化
  const i18n = useI18n();
  return (
    <div className={classNames(styles.container)}>
      <FatForm>
        <FuncInput
          defaultValue={"2"}
          funcItem={func}
          title={i18n.text("block.query.func.value")}
        />
        <When
          condition={[
            FuncId.EqualTo.valueOf(),
            FuncId.NotEqualTo.valueOf(),
            FuncId.GreaterOrEqual.valueOf(),
            FuncId.GreaterThan.valueOf(),
            FuncId.LessOrEqual.valueOf(),
            FuncId.LessThan.valueOf(),
          ].includes(func.funcId)}
        >
          <FuncSwitch
            valueKey={"bool"}
            funcItem={func}
            hintText={i18n.text("block.query.func.bool.hint")}
            title={i18n.text("block.query.func.bool")}
          />
        </When>
      </FatForm>
    </div>
  );
};

export default BinaryFunc;
