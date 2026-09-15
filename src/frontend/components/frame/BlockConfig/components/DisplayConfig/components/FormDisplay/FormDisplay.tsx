import React from "react";
import classNames from "classnames";
import styles from "./FormDisplay.less";
import {
  DisplayCollapse,
  DisplayHighLight,
  PanelDisplay,
  RelateLabelDisplay,
  BlockName,
} from "../Common";
import { useI18n } from "hooks";
import { FatForm } from "components";
import { Select } from "antd";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { VarNameInput } from "../Common";

const FormDisplay = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock,
  );
  const formConf = currentBlock?.options?.form;

  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.form.config.basic")}>
        <FatForm style={{ marginTop: 16 }}>
          <BlockName />
          <VarNameInput baseKey={"form"} />
          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.form.config.labelAlign")}
              </DisplayHighLight>
            }
          >
            <Select
              style={{ width: 240 }}
              value={formConf?.labelAlign || "right"}
              options={[
                { value: "left", label: i18n.text("common.position.left") },
                { value: "right", label: i18n.text("common.position.right") },
              ]}
              onChange={(v) =>
                dispatch(
                  onUpdateEditBlock({
                    path: "options.form.labelAlign",
                    value: v,
                  }),
                )
              }
            />
          </FatForm.Item>
        </FatForm>
      </DisplayCollapse>
      <RelateLabelDisplay />
      <PanelDisplay />
    </div>
  );
};

export default FormDisplay;
