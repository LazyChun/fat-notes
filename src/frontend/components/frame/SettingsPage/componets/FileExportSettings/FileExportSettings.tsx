import React from "react";
import { Checkbox, message } from "antd";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  fetchFileExport,
  saveFileExport,
  type FileExportConfig,
} from "reducers/settings/settingsSlice";
import styles from "./FileExportSettings.less";

const getErrorMessage = (err: unknown, fallback: string) => {
  if (err instanceof Error && err.message) {
    return err.message;
  }
  if (typeof err === "string" && err) {
    return err;
  }
  return fallback;
};

// 基础设置里的文件导出：PDF 与图片，默认都不勾选
const FileExportSettings = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const config = useAppSelector(
    (state) =>
      state.settings.fileExport ?? {
        pdfEnabled: false,
        imageEnabled: false,
      },
  );

  const persist = async (next: FileExportConfig) => {
    try {
      await dispatch(saveFileExport(next)).unwrap();
      return true;
    } catch (error) {
      message.error(getErrorMessage(error, i18n.text("common.save.failed")));
      dispatch(fetchFileExport());
      return false;
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.section}>
        <div className={styles.title}>
          {i18n.text("settings.basic.fileExport.title")}
        </div>
        <div className={styles.desc}>
          {i18n.text("settings.basic.fileExport.desc")}
        </div>
      </div>
      <div className={styles.item}>
        <Checkbox
          checked={config.pdfEnabled}
          onChange={(event) => {
            persist({ ...config, pdfEnabled: event.target.checked });
          }}
        >
          <span className={styles.checkLabel}>
            {i18n.text("settings.basic.fileExport.pdf")}
          </span>
        </Checkbox>
        <div className={styles.itemDesc}>
          {i18n.text("settings.basic.fileExport.pdf.desc")}
        </div>
      </div>
      <div className={styles.item}>
        <Checkbox
          checked={config.imageEnabled}
          onChange={(event) => {
            persist({ ...config, imageEnabled: event.target.checked });
          }}
        >
          <span className={styles.checkLabel}>
            {i18n.text("settings.basic.fileExport.image")}
          </span>
        </Checkbox>
        <div className={styles.itemDesc}>
          {i18n.text("settings.basic.fileExport.image.desc")}
        </div>
      </div>
    </div>
  );
};

export default FileExportSettings;
