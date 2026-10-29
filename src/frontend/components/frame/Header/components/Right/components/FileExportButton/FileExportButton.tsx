import React, { useRef } from "react";
import classNames from "classnames";
import { Radio, message } from "antd";
import { useSafeState } from "ahooks";
import { FatModal, Icon, Tip } from "components";
import { IconType } from "enums";
import { useI18n } from "hooks";
import { useAppSelector } from "reducers/store";
import { pageScreenshot } from "utils";
import { selectActiveBoardId } from "@/components/frame/BigScreen/activeBoard";
import styles from "./FileExportButton.less";

type ExportKind = "image" | "pdf";

// 右上角导出：只勾选一种格式时直接导出，两种都勾选时先选择格式
const FileExportButton = () => {
  const i18n = useI18n();
  const pdfEnabled = useAppSelector(
    (state) => state.settings.fileExport?.pdfEnabled === true,
  );
  const imageEnabled = useAppSelector(
    (state) => state.settings.fileExport?.imageEnabled === true,
  );
  const panelId = useAppSelector((state) => {
    const panels = state.workFrame.splitPanels || [];
    const panel =
      panels.find((item) => item.id === state.workFrame.activePanelId) ||
      panels[0];
    return panel?.id || "";
  });
  const boardId = useAppSelector(selectActiveBoardId);
  const pageName = useAppSelector((state) => {
    const id = selectActiveBoardId(state);
    if (!id) return "";
    return state.book.pageInfos.find((info) => info.id === id)?.name || "";
  });
  const [chooserOpen, setChooserOpen] = useSafeState(false);
  const [exportKind, setExportKind] = useSafeState<ExportKind | "">("");
  const [exporting, setExporting] = useSafeState(false);
  const exportingRef = useRef(false);

  const exportBoard = async (kind: ExportKind) => {
    if (exportingRef.current) return;
    if (!boardId || !panelId) {
      message.warning(i18n.text("settings.basic.fileExport.empty"));
      return;
    }
    exportingRef.current = true;
    setExporting(true);
    const closeLoading = message.loading(
      i18n.text("settings.basic.fileExport.exporting"),
      0,
    );
    try {
      const blob = await pageScreenshot.captureFilePage(
        panelId,
        pageScreenshot.EXPORT_CAPTURE_SCALE,
      );
      const format = kind === "pdf" ? "pdf" : "png";
      await pageScreenshot.saveExport(
        blob,
        pageScreenshot.toExportFileName(pageName, format),
        format,
      );
    } catch (error) {
      const detail = error instanceof Error ? error.message : "";
      message.error(
        detail === "empty"
          ? i18n.text("settings.basic.fileExport.emptyPage")
          : detail && detail !== "failed"
            ? detail
            : i18n.text("settings.basic.fileExport.failed"),
      );
    } finally {
      closeLoading();
      exportingRef.current = false;
      setExporting(false);
    }
  };

  if (!pdfEnabled && !imageEnabled) {
    return null;
  }

  const onClick = (event: React.MouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (exportingRef.current) return;
    if (pdfEnabled && imageEnabled) {
      setExportKind("");
      setChooserOpen(true);
      return;
    }
    void exportBoard(pdfEnabled ? "pdf" : "image");
  };

  const onChoose = (event: { target: { value?: ExportKind } }) => {
    const value = event.target.value;
    if (value === "pdf" || value === "image") {
      setExportKind(value);
    }
  };

  return (
    <>
      <Tip
        placement="bottom"
        hideArrow
        noTipWhen={chooserOpen}
        text={i18n.text("settings.basic.fileExport.button")}
      >
        <div
          className={classNames(styles.container, {
            [styles.busy]: exporting,
          })}
          onClick={onClick}
        >
          <Icon size={16} type={IconType.EXPORT} />
        </div>
      </Tip>
      <FatModal
        open={chooserOpen}
        title={i18n.text("settings.basic.fileExport.choose.title")}
        okText={i18n.text("settings.basic.fileExport.choose.ok")}
        cancelText={i18n.text("common.cancel")}
        okButtonProps={{ disabled: !exportKind || exporting }}
        confirmLoading={exporting}
        width={400}
        destroyOnHidden
        onCancel={() => {
          if (exporting) return;
          setChooserOpen(false);
        }}
        onOk={() => {
          if (!exportKind) return;
          const kind = exportKind;
          setChooserOpen(false);
          void exportBoard(kind);
        }}
      >
        <div className={styles.chooseHint}>
          {i18n.text("settings.basic.fileExport.choose.hint")}
        </div>
        <Radio.Group value={exportKind} onChange={onChoose}>
          <div className={styles.choice}>
            <Radio value="pdf">
              {i18n.text("settings.basic.fileExport.pdf")}
            </Radio>
          </div>
          <div className={styles.choice}>
            <Radio value="image">
              {i18n.text("settings.basic.fileExport.image")}
            </Radio>
          </div>
        </Radio.Group>
      </FatModal>
    </>
  );
};

export default FileExportButton;
