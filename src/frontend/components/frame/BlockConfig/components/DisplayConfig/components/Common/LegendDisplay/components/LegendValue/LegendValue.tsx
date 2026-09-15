import React, { useMemo } from "react";
import { useI18n } from "hooks";
import classNames from "classnames";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { DisplayBox, DisplayHighLight } from "../../../../Common";
import styles from "./LegendValue.less";
import { Form, Select } from "antd";

const LegendValue = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  // 背景色
  const displayValues = useAppSelector(
    (state) =>
      state.blockEdit.currentBlock?.commonOptions?.legend?.displayValue
  );
  // 更新背景色
  const handleChangeValues = (values: string[]) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.base.legend.displayValues",
        value: values,
      })
    );
  };

  const options = useMemo(() => {
    return ["first", "last", "avg", "min", "max", "sum"].map((key) => {
      return {
        label: (
          <DisplayHighLight>
            {i18n.text("block.config.legend.value." + key)}
          </DisplayHighLight>
        ),
        value: key,
      };
    });
  }, [i18n.locale]);

  return (
    <DisplayBox className={classNames(styles.container)}>
      <Form.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.config.legend.value")}
          </DisplayHighLight>
        }
        colon={false}
      >
        <Select
          options={options}
          mode={"multiple"}
          value={displayValues}
          onChange={(value) => handleChangeValues(value)}
          placeholder={i18n.text("block.config.legend.value.placeholder")}
        />
      </Form.Item>
    </DisplayBox>
  );
};

export default LegendValue;
