import React from "react";
import classNames from "classnames";
import styles from "./TerminalDisplay.less";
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
import { Button, Input, InputNumber, Radio, Switch, Tooltip } from "antd";
import { FolderOpenOutlined } from "@ant-design/icons";
import { getWindowUid } from "@/utils/windowUid";
import { TERMINAL_OUT_KEYS } from "@/utils/terminalCommand";

const TerminalDisplay = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector((state) => state.blockEdit.currentBlock);
  const terminal = currentBlock?.options?.terminal;
  const showTerminal = terminal?.showTerminal !== false;
  const placement =
    terminal?.terminalPlacement === "right" ? "right" : "bottom";
  const theme = terminal?.theme === "light" ? "light" : "dark";

  const patch = (value: Partial<BlockOptions.TerminalCard>) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.terminal",
        value: {
          shell: "powershell",
          showTerminal: true,
          terminalPlacement: "bottom",
          theme: "dark",
          timeout: 60,
          cwd: "",
          ...terminal,
          ...value,
        },
      }),
    );
  };

  const handlePickFolder = async () => {
    try {
      const result = await $.get<{ path?: string }>(
        `/selectFolder/${getWindowUid()}`,
      );
      const path = result.data?.path;
      if (!result.isOk || !path) return;
      patch({ cwd: path });
    } catch (error) {
      console.error("选择文件夹失败:", error);
    }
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
                  {i18n.text("block.terminal.theme")}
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
                  {i18n.text("block.terminal.theme.dark")}
                </Radio.Button>
                <Radio.Button value="light">
                  {i18n.text("block.terminal.theme.light")}
                </Radio.Button>
              </Radio.Group>
            </FatForm.Item>
          </DisplayBox>
          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.terminal.output.show")}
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
                  {i18n.text("block.terminal.output.placement")}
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
                  {i18n.text("block.terminal.output.placement.right")}
                </Radio.Button>
                <Radio.Button value="bottom">
                  {i18n.text("block.terminal.output.placement.bottom")}
                </Radio.Button>
              </Radio.Group>
            </FatForm.Item>
          </DisplayBox>
          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.terminal.cwd")}
                </DisplayHighLight>
              }
            >
              <div className={styles.cwdRow}>
                <Input
                  value={terminal?.cwd || ""}
                  placeholder={i18n.text("block.terminal.cwd.placeholder")}
                  onChange={(event) => patch({ cwd: event.target.value })}
                />
                <Tooltip title={i18n.text("block.terminal.cwd.pick")}>
                  <Button
                    icon={<FolderOpenOutlined />}
                    onClick={(event) => {
                      event.stopPropagation();
                      void handlePickFolder();
                    }}
                  />
                </Tooltip>
              </div>
            </FatForm.Item>
          </DisplayBox>
          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.terminal.timeout")}
                </DisplayHighLight>
              }
            >
              <InputNumber
                min={1}
                max={600}
                value={terminal?.timeout || 60}
                onChange={(value) =>
                  patch({ timeout: typeof value === "number" ? value : 60 })
                }
              />
            </FatForm.Item>
          </DisplayBox>
          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.terminal.outKeys")}
                </DisplayHighLight>
              }
            >
              <div className={styles.hint}>{TERMINAL_OUT_KEYS.join(", ")}</div>
            </FatForm.Item>
          </DisplayBox>
          <div className={styles.hint}>{i18n.text("block.terminal.hint")}</div>
        </FatForm>
      </DisplayCollapse>
      <PanelDisplay />
    </div>
  );
};

export default TerminalDisplay;
