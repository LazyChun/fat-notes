import React from "react";
import classNames from "classnames";
import styles from "./CodeDisplay.less";
import {
  DisplayCollapse,
  DisplayBox,
  DisplayHighLight,
  PanelDisplay,
  BlockName,
} from "../Common";
import { FatForm } from "components";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { Radio, Switch } from "antd";
import { getCodeBlockOutKeys } from "@/utils/codeReturn";

const CodeDisplay = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector((state) => state.blockEdit.currentBlock);
  const code = currentBlock?.options?.code;
  const showTerminal = code?.showTerminal !== false;
  const placement = code?.terminalPlacement === "right" ? "right" : "bottom";
  const theme = code?.theme === "light" ? "light" : "dark";
  const outKeys = getCodeBlockOutKeys(currentBlock);

  const patch = (value: Partial<BlockOptions.CodeCard>) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.code",
        value: {
          language: "javascript",
          showTerminal: true,
          terminalPlacement: "bottom",
          theme: "dark",
          ...code,
          ...value,
        },
      }),
    );
  };

  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.config.display.style")}>
        <FatForm style={{ marginTop: 16 }}>
          <BlockName />
          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.code.theme")}
                </DisplayHighLight>
              }
            >
              <Radio.Group
                value={theme}
                onChange={(event) =>
                  patch({
                    theme: event.target.value === "light" ? "light" : "dark",
                  })
                }
              >
                <Radio.Button value="dark">
                  {i18n.text("block.code.theme.dark")}
                </Radio.Button>
                <Radio.Button value="light">
                  {i18n.text("block.code.theme.light")}
                </Radio.Button>
              </Radio.Group>
            </FatForm.Item>
          </DisplayBox>
          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.code.terminal.show")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={showTerminal}
                onChange={(checked) => patch({ showTerminal: checked })}
              />
            </FatForm.Item>
          </DisplayBox>
          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.code.terminal.placement")}
                </DisplayHighLight>
              }
            >
              <Radio.Group
                value={placement}
                disabled={!showTerminal}
                onChange={(event) =>
                  patch({
                    terminalPlacement:
                      event.target.value === "right" ? "right" : "bottom",
                  })
                }
              >
                <Radio.Button value="right">
                  {i18n.text("block.code.terminal.placement.right")}
                </Radio.Button>
                <Radio.Button value="bottom">
                  {i18n.text("block.code.terminal.placement.bottom")}
                </Radio.Button>
              </Radio.Group>
            </FatForm.Item>
          </DisplayBox>
          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.code.outKeys")}
                </DisplayHighLight>
              }
            >
              <div className={styles.hint}>
                {outKeys.length
                  ? outKeys.join(", ")
                  : i18n.text("block.code.outKeys.empty")}
              </div>
            </FatForm.Item>
          </DisplayBox>
          <div className={styles.hint}>{i18n.text("block.code.hint")}</div>
        </FatForm>
      </DisplayCollapse>
      <PanelDisplay />
    </div>
  );
};

export default CodeDisplay;
