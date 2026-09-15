import React from "react";
import classNames from "classnames";
import styles from "./PdfDisplay.less";
import {
  DisplayCollapse,
  DisplayHighLight,
  PanelDisplay,
  RelateLabelDisplay,
  BlockName,
} from "../Common";
import { FatForm } from "components";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { Button, Input } from "antd";

const PdfDisplay = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock,
  );
  const conf = currentBlock?.options?.pdf;

  const updateFilePath = (value?: string) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.pdf.filePath",
        value: value || undefined,
      }),
    );
  };

  const updateSelectedFile = (fileName: string, filePath?: string) => {
    if (filePath) {
      updateFilePath(filePath);
    }
  };

  const handleSelectFile = async () => {
    const winUid = "master";
    try {
      const result = await $.get<{ path?: string }>(`/selectFile/${winUid}`);
      if (result.isOk && result.data?.path) {
        const filePath = result.data.path;
        const fileName = filePath.split(/[\\/]/).pop() || filePath;
        updateSelectedFile(fileName, filePath);
      }
    } catch (error) {}
  };

  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.input.config.basic")}>
        <FatForm style={{ marginTop: 16 }}>
          <BlockName />
          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.pdf.config.filePath") || "文件路径"}
              </DisplayHighLight>
            }
          >
            <div className={styles.filePathRow}>
              <Input
                allowClear={true}
                value={conf?.filePath || ""}
                onChange={(e) => updateFilePath(e.target.value)}
                placeholder={i18n.text(
                  "block.pdf.config.filePath.placeholder"
                ) || "请选择PDF文件路径"}
              />
              <Button
                className={styles.selectFileBtn}
                onClick={() => {
                  void handleSelectFile();
                }}
              >
                {i18n.text("block.pdf.config.selectFile") || "选择文件"}
              </Button>
            </div>
          </FatForm.Item>
        </FatForm>
      </DisplayCollapse>
      <RelateLabelDisplay />
      <PanelDisplay />
    </div>
  );
};

export default PdfDisplay;
