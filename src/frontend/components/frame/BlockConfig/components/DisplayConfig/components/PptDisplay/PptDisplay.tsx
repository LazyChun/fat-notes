import React, { useEffect, useRef, useState } from "react";
import classNames from "classnames";
import styles from "./PptDisplay.less";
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
import { Button, Input, Switch, message } from "antd";

const SUPPORTED_PPT_FILE_EXTENSIONS = ["json", "fatppt", "pptl", "pptx"];

const getFileExtension = (fileName: string) => {
  return fileName.split(".").pop()?.toLowerCase() || "";
};

const PptDisplay = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock,
  );
  const conf = currentBlock?.options?.ppt;
  const [darkModeChecked, setDarkModeChecked] = useState(!!conf?.darkMode);
  const updateDarkModeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setDarkModeChecked(!!conf?.darkMode);
  }, [conf?.darkMode]);

  useEffect(() => {
    return () => {
      if (updateDarkModeTimerRef.current) {
        window.clearTimeout(updateDarkModeTimerRef.current);
      }
    };
  }, []);

  const updateFilePath = (value?: string) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.ppt.filePath",
        value: value || undefined,
      }),
    );
  };

  const updateSelectedFile = (fileName: string, filePath?: string) => {
    const fileExt = getFileExtension(fileName);
    if (fileExt && !SUPPORTED_PPT_FILE_EXTENSIONS.includes(fileExt)) {
      message.warning(i18n.text("block.ppt.message.unsupportedFileType"));
      return;
    }
    if (filePath) {
      updateFilePath(filePath);
    }
    dispatch(
      onUpdateEditBlock({
        path: "options.ppt.fileType",
        value: fileExt || "json",
      }),
    );
    dispatch(
      onUpdateEditBlock({
        path: "options.ppt.content",
        value: undefined,
      }),
    );
  };

  const updateDarkMode = (darkMode: boolean) => {
    setDarkModeChecked(darkMode);
    if (updateDarkModeTimerRef.current) {
      window.clearTimeout(updateDarkModeTimerRef.current);
    }
    updateDarkModeTimerRef.current = window.setTimeout(() => {
      updateDarkModeTimerRef.current = null;
      dispatch(
        onUpdateEditBlock({
          path: "options.ppt.darkMode",
          value: darkMode,
        }),
      );
    }, 0);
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
                {i18n.text("block.ppt.config.filePath")}
              </DisplayHighLight>
            }
          >
            <div className={styles.filePathRow}>
              <Input
                allowClear={true}
                readOnly={true}
                value={conf?.filePath || ""}
                placeholder={i18n.text(
                  "block.ppt.config.filePath.placeholder",
                )}
              />
              <Button
                className={styles.selectFileBtn}
                onClick={() => {
                  void handleSelectFile();
                }}
              >
                {i18n.text("block.ppt.config.selectFile")}
              </Button>
            </div>
          </FatForm.Item>
          <FatForm.Item
            label={
              <DisplayHighLight>
                {i18n.text("block.ppt.config.darkMode")}
              </DisplayHighLight>
            }
          >
            <Switch
              checked={darkModeChecked}
              onChange={(checked) => updateDarkMode(checked)}
            />
          </FatForm.Item>
        </FatForm>
      </DisplayCollapse>
      <RelateLabelDisplay />
      <PanelDisplay />
    </div>
  );
};

export default PptDisplay;
