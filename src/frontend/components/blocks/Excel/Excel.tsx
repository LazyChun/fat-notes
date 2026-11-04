import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import classNames from "classnames";
import styles from "./Excel.less";
import { BlockFrame } from "../";
import { ChartEmpty } from "components";
import { message } from "antd";
import Xlsx from "xlsx-js-style";
import {
  LocaleType,
  mergeLocales,
  ThemeService,
  Univer,
  UniverInstanceType,
  type Workbook,
  type IWorkbookData,
  CellValueType,
  type ICellData,
} from "@univerjs/core";
import { defaultTheme } from "@univerjs/themes";
// @ts-ignore
import { UniverSheetsCorePreset } from "@univerjs/preset-sheets-core";
import { UniverSheetsZenEditorPlugin } from "@univerjs/sheets-zen-editor";
// @ts-ignore
import zhCN from "@univerjs/preset-sheets-core/locales/zh-CN";
// @ts-ignore
import enUS from "@univerjs/preset-sheets-core/locales/en-US";
// @ts-ignore
import zhCNZenEditor from "@univerjs/sheets-zen-editor/locale/zh-CN";
// @ts-ignore
import enUSZenEditor from "@univerjs/sheets-zen-editor/locale/en-US";
import "@univerjs/design/lib/index.css";
import { IZenZoneService } from "@univerjs/ui";
import "@univerjs/ui/lib/index.css";
import "@univerjs/docs-ui/lib/index.css";
import "@univerjs/sheets-ui/lib/index.css";
import "@univerjs/sheets-formula-ui/lib/index.css";
import "@univerjs/sheets-numfmt-ui/lib/index.css";
import "@univerjs/preset-sheets-core/lib/index.css";
import "@univerjs/sheets-zen-editor/lib/index.css";
import useExcelDataSourceSync from "./useExcelDataSourceSync";
import {
  OfficeExportCancelled,
  OfficeExportError,
  officeExportFileName,
  registerOfficeExporter,
  saveOfficePayload,
} from "@/utils/officeExport";

interface ExcelProps {
  item: Block.Item;
  inConfig?: boolean;
}

interface ExcelFileResp {
  base64: string;
  fileName?: string;
  filePath?: string;
}

type WorkbookSheets = NonNullable<IWorkbookData["sheets"]>;
type WorkbookSheet = WorkbookSheets[string];

const createDefaultWorkbookData = (
  widgetId: string,
  workbookName: string,
): Partial<IWorkbookData> => {
  const sheetId = `sheet_${widgetId}`;
  return {
    id: `excel_${widgetId}`,
    name: workbookName,
    appVersion: "0.18.0",
    locale: LocaleType.ZH_CN,
    styles: {},
    sheetOrder: [sheetId],
    sheets: {
      [sheetId]: {
        id: sheetId,
        name: "Sheet1",
        tabColor: "",
        hidden: 0,
        freeze: {
          xSplit: 0,
          ySplit: 0,
          startRow: 0,
          startColumn: 0,
        },
        rowCount: 200,
        columnCount: 26,
        zoomRatio: 1,
        scrollTop: 0,
        scrollLeft: 0,
        defaultColumnWidth: 93,
        defaultRowHeight: 27,
        mergeData: [],
        cellData: {},
        rowData: {},
        columnData: {},
        rowHeader: {
          width: 46,
        },
        columnHeader: {
          height: 20,
        },
        showGridlines: 1,
        rightToLeft: 0,
      },
    },
  };
};

const getWorkbookName = (filePath?: string) => {
  return (
    String(filePath || "")
      .split(/[\\/]/)
      .pop() || "Workbook"
  );
};

const toUint8Array = (base64: string) => {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
};

const toBase64 = (bytes: Uint8Array) => {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...Array.from(chunk));
  }
  return window.btoa(binary);
};

const isJsonWorkbookPath = (filePath?: string) => {
  return String(filePath || "")
    .trim()
    .toLowerCase()
    .endsWith(".json");
};

const getWorkbookSignature = (
  data?: Partial<IWorkbookData> | IWorkbookData,
) => {
  return JSON.stringify(data || {});
};

const toCellData = (sheet: Xlsx.WorkSheet) => {
  const cellData: Record<number, Record<number, ICellData>> = {};
  const addresses = Object.keys(sheet).filter((key) => !key.startsWith("!"));
  for (const address of addresses) {
    const cell = sheet[address];
    if (!cell) continue;
    const point = Xlsx.utils.decode_cell(address);
    if (!cellData[point.r]) {
      cellData[point.r] = {};
    }
    const value = cell.v;
    const cellType = cell.t;
    if (
      typeof value === "string" ||
      typeof value === "number" ||
      typeof value === "boolean"
    ) {
      cellData[point.r][point.c] = {
        v: value,
        t:
          cellType === "n"
            ? CellValueType.NUMBER
            : cellType === "b"
              ? CellValueType.BOOLEAN
              : CellValueType.STRING,
        f: cell.f ? `=${cell.f}` : undefined,
      };
    } else if (value instanceof Date) {
      cellData[point.r][point.c] = {
        v: value.toISOString(),
        t: CellValueType.STRING,
        f: cell.f ? `=${cell.f}` : undefined,
      };
    } else if (value !== undefined && value !== null) {
      cellData[point.r][point.c] = {
        v: String(value),
        t: CellValueType.STRING,
        f: cell.f ? `=${cell.f}` : undefined,
      };
    } else if (cell.f) {
      cellData[point.r][point.c] = {
        f: `=${cell.f}`,
      };
    }
  }
  return cellData;
};

const getSheetBounds = (sheet: WorkbookSheet) => {
  let maxRow = 0;
  let maxColumn = 0;
  const rows = Object.entries(sheet.cellData || {});
  rows.forEach(([rowKey, rowCells]) => {
    const rowIndex = Number(rowKey);
    if (!Number.isFinite(rowIndex) || !rowCells) {
      return;
    }
    maxRow = Math.max(maxRow, rowIndex);
    Object.keys(rowCells).forEach((columnKey) => {
      const columnIndex = Number(columnKey);
      if (!Number.isFinite(columnIndex)) {
        return;
      }
      maxColumn = Math.max(maxColumn, columnIndex);
    });
  });
  (sheet.mergeData || []).forEach((merge) => {
    maxRow = Math.max(maxRow, Number(merge.endRow) || 0);
    maxColumn = Math.max(maxColumn, Number(merge.endColumn) || 0);
  });
  return { maxRow, maxColumn };
};

const isDateValue = (value: unknown): value is Date => {
  return value instanceof Date;
};

const isWritableXlsxCellValue = (
  value: unknown,
): value is string | number | boolean | Date => {
  return (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean" ||
    isDateValue(value)
  );
};

const toXlsxCell = (cellData?: ICellData) => {
  if (!cellData) {
    return null;
  }
  const cellValue = cellData.v;
  const formula = cellData.f ? String(cellData.f).replace(/^=/, "") : undefined;
  if (cellData.f) {
    if (!isWritableXlsxCellValue(cellValue)) {
      return {
        t: "s",
        v: "",
        f: formula,
      };
    }
  }
  if (!isWritableXlsxCellValue(cellValue)) {
    return null;
  }
  const nextCell: Xlsx.CellObject = {
    v: cellValue,
    t: "s",
  };
  if (formula) {
    nextCell.f = formula;
  }
  if (cellData.t === CellValueType.NUMBER || typeof cellValue === "number") {
    nextCell.t = "n";
  } else if (
    cellData.t === CellValueType.BOOLEAN ||
    typeof cellValue === "boolean"
  ) {
    nextCell.t = "b";
  } else {
    nextCell.t = "s";
  }
  return nextCell;
};

const toXlsxWorkbookBytes = (
  workbookData: Partial<IWorkbookData> | IWorkbookData,
) => {
  const workbook = Xlsx.utils.book_new();
  const sheetOrder = workbookData.sheetOrder || [];
  const sheets = (workbookData.sheets || {}) as WorkbookSheets;
  const resolvedSheetOrder = sheetOrder.length
    ? sheetOrder
    : Object.keys(sheets);
  resolvedSheetOrder.forEach((sheetId, index) => {
    const sheet = sheets[sheetId];
    if (!sheet) {
      return;
    }
    const worksheet: Xlsx.WorkSheet = {};
    Object.entries(sheet.cellData || {}).forEach(([rowKey, rowCells]) => {
      const rowIndex = Number(rowKey);
      if (!Number.isFinite(rowIndex) || !rowCells) {
        return;
      }
      Object.entries(rowCells).forEach(([columnKey, cell]) => {
        const columnIndex = Number(columnKey);
        if (!Number.isFinite(columnIndex)) {
          return;
        }
        const nextCell = toXlsxCell(cell);
        if (!nextCell) {
          return;
        }
        const address = Xlsx.utils.encode_cell({
          r: rowIndex,
          c: columnIndex,
        });
        worksheet[address] = nextCell;
      });
    });
    const mergeData = sheet.mergeData || [];
    if (mergeData.length) {
      worksheet["!merges"] = mergeData.map((merge) => ({
        s: {
          r: Number(merge.startRow) || 0,
          c: Number(merge.startColumn) || 0,
        },
        e: {
          r: Number(merge.endRow) || 0,
          c: Number(merge.endColumn) || 0,
        },
      }));
    }
    const { maxRow, maxColumn } = getSheetBounds(sheet);
    worksheet["!ref"] = Xlsx.utils.encode_range({
      s: { r: 0, c: 0 },
      e: { r: maxRow, c: maxColumn },
    });
    Xlsx.utils.book_append_sheet(
      workbook,
      worksheet,
      sheet.name || `Sheet${index + 1}`,
    );
  });
  if (!workbook.SheetNames.length) {
    Xlsx.utils.book_append_sheet(workbook, { "!ref": "A1:A1" }, "Sheet1");
  }
  const workbookBytes = Xlsx.write(workbook, {
    bookType: "xlsx",
    type: "array",
  });
  return new Uint8Array(workbookBytes as ArrayBuffer);
};

const isTargetInsideWorkbook = (
  target: EventTarget | null,
  wrapper: HTMLDivElement | null,
  popupRootId: string,
) => {
  if (!wrapper || !(target instanceof Node)) {
    return false;
  }
  if (wrapper.contains(target)) {
    return true;
  }
  const popupRoot = document.getElementById(popupRootId);
  return !!popupRoot?.contains(target);
};

const toWorkbookDataFromXlsx = (
  widgetId: string,
  workbookName: string,
  bytes: Uint8Array,
) => {
  const workbook = Xlsx.read(bytes, { type: "array", cellDates: true });
  const sheetOrder: string[] = [];
  const sheets: Partial<IWorkbookData["sheets"]> = {};
  workbook.SheetNames.forEach((sheetName, index) => {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) return;
    const sheetId = `sheet_${widgetId}_${index}`;
    const range = Xlsx.utils.decode_range(sheet["!ref"] || "A1:A1");
    const rowCount = Math.max(range.e.r + 1, 200);
    const columnCount = Math.max(range.e.c + 1, 26);
    const mergeData = (sheet["!merges"] || []).map((item) => {
      return {
        startRow: item.s.r,
        startColumn: item.s.c,
        endRow: item.e.r,
        endColumn: item.e.c,
      };
    });
    sheetOrder.push(sheetId);
    sheets[sheetId] = {
      id: sheetId,
      name: sheetName || `Sheet${index + 1}`,
      tabColor: "",
      hidden: 0,
      freeze: {
        xSplit: 0,
        ySplit: 0,
        startRow: 0,
        startColumn: 0,
      },
      rowCount,
      columnCount,
      zoomRatio: 1,
      scrollTop: 0,
      scrollLeft: 0,
      defaultColumnWidth: 93,
      defaultRowHeight: 27,
      mergeData,
      cellData: toCellData(sheet),
      rowData: {},
      columnData: {},
      rowHeader: {
        width: 46,
      },
      columnHeader: {
        height: 20,
      },
      showGridlines: 1,
      rightToLeft: 0,
    };
  });
  if (!sheetOrder.length) {
    return createDefaultWorkbookData(widgetId, workbookName);
  }
  return {
    id: `excel_${widgetId}`,
    name: workbookName,
    appVersion: "0.18.0",
    locale: LocaleType.ZH_CN,
    styles: {},
    sheetOrder,
    sheets,
  } as Partial<IWorkbookData>;
};

const Excel = (props: ExcelProps) => {
  const { item, inConfig } = props;
  const excelConf = item.options?.excel;
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const univerRef = useRef<Univer | null>(null);
  const themeServiceRef = useRef<ThemeService | null>(null);
  const workbookRef = useRef<Workbook | null>(null);
  const lastSavedSignatureRef = useRef("");
  const savingSignatureRef = useRef("");
  const blurSaveTimerRef = useRef<number | null>(null);
  const isWorkbookFocusedRef = useRef(false);
  // 源文件读成功后才允许写回，避免用初始空表覆盖粘贴来的 xlsx
  const writableSourceRef = useRef(false);
  const acceptSaveRef = useRef(false);
  const syncAfterSaveRef = useRef<() => void>(() => {});
  const exportOfficeRef = useRef<() => Promise<string>>(async () => "");
  const popupRootId = useMemo(
    () => `univer-popup-portal-${item.id}`,
    [item.id],
  );
  const workbookName = useMemo(() => {
    return getWorkbookName(excelConf?.filePath);
  }, [excelConf?.filePath]);
  const isDarkMode = !!excelConf?.darkMode;
  const sourceKey = `${String(excelConf?.filePath || "")}\n${String(excelConf?.content || "")}`;
  const sourceKeyRef = useRef(sourceKey);
  if (sourceKeyRef.current !== sourceKey) {
    sourceKeyRef.current = sourceKey;
    acceptSaveRef.current = false;
  }
  const [workbookData, setWorkbookData] = useState<Partial<IWorkbookData>>(() =>
    createDefaultWorkbookData(item.id, workbookName),
  );
  const [isWorkbookReady, setIsWorkbookReady] = useState(false);
  useExcelDataSourceSync({
    item,
    inConfig,
    univerRef,
    workbookRef,
    isWorkbookReady,
    writableRef: writableSourceRef,
    syncAfterSaveRef,
  });

  const setLoadedWorkbookData = useCallback(
    (nextWorkbookData: Partial<IWorkbookData>, writable: boolean) => {
      lastSavedSignatureRef.current = getWorkbookSignature(nextWorkbookData);
      savingSignatureRef.current = "";
      writableSourceRef.current = writable;
      acceptSaveRef.current = false;
      setWorkbookData(nextWorkbookData);
    },
    [],
  );

  const saveWorkbookToSource = useCallback(async () => {
    const filePath = String(excelConf?.filePath || "").trim();
    if (!filePath || !acceptSaveRef.current) {
      return false;
    }
    const workbook = workbookRef.current;
    if (!workbook) {
      return false;
    }
    const activeElement = document.activeElement;
    if (
      activeElement instanceof HTMLElement &&
      isTargetInsideWorkbook(activeElement, wrapperRef.current, popupRootId)
    ) {
      activeElement.blur();
    }
    await new Promise<void>((resolve) => {
      window.setTimeout(resolve, 0);
    });
    const snapshot = workbook.save();
    const nextSignature = getWorkbookSignature(snapshot);
    if (
      !nextSignature ||
      nextSignature === lastSavedSignatureRef.current ||
      nextSignature === savingSignatureRef.current
    ) {
      return false;
    }
    const fileBytes = isJsonWorkbookPath(filePath)
      ? new TextEncoder().encode(JSON.stringify(snapshot))
      : toXlsxWorkbookBytes(snapshot);
    savingSignatureRef.current = nextSignature;
    try {
      const resp = await $.post<ExcelFileResp>("app/block/saveExcelFile", {
        filePath,
        base64: toBase64(fileBytes),
      });
      if (resp.isOk) {
        lastSavedSignatureRef.current = nextSignature;
        syncAfterSaveRef.current();
        return true;
      }
      message.error(resp.message || "保存失败");
    } catch (error) {
      console.error("保存Excel文件失败", error);
      message.error("保存失败");
    } finally {
      if (savingSignatureRef.current === nextSignature) {
        savingSignatureRef.current = "";
      }
    }
    return false;
  }, [excelConf?.filePath, popupRootId]);

  const scheduleSaveWorkbookToSource = useCallback(() => {
    if (blurSaveTimerRef.current) {
      window.clearTimeout(blurSaveTimerRef.current);
    }
    blurSaveTimerRef.current = window.setTimeout(() => {
      blurSaveTimerRef.current = null;
      void saveWorkbookToSource();
    }, 0);
  }, [saveWorkbookToSource]);

  useEffect(() => {
    let isDisposed = false;
    const loadWorkbookData = async () => {
      const content = String(excelConf?.content || "").trim();
      if (content) {
        try {
          const jsonData = JSON.parse(content) as Partial<IWorkbookData>;
          if (!isDisposed) {
            setLoadedWorkbookData(jsonData, true);
          }
          return;
        } catch (error) {}
      }
      const filePath = String(excelConf?.filePath || "").trim();
      if (filePath) {
        try {
          const resp = await $.post<ExcelFileResp>("app/block/readExcelFile", {
            filePath,
          });
          const base64 = String(resp.data?.base64 || "");
          if (resp.isOk && base64) {
            const lowerPath = filePath.toLowerCase();
            if (lowerPath.endsWith(".json")) {
              const text = new TextDecoder().decode(toUint8Array(base64));
              const parsed = JSON.parse(text) as Partial<IWorkbookData>;
              if (!isDisposed) {
                setLoadedWorkbookData(parsed, true);
              }
            } else {
              const nextWorkbookData = toWorkbookDataFromXlsx(
                item.id,
                workbookName,
                toUint8Array(base64),
              );
              if (!isDisposed) {
                setLoadedWorkbookData(nextWorkbookData, true);
              }
            }
            return;
          }
        } catch (error) {
          console.error("读取Excel文件失败", error);
        }
      }
      if (!isDisposed) {
        setLoadedWorkbookData(
          createDefaultWorkbookData(item.id, workbookName),
          false,
        );
      }
    };
    loadWorkbookData();
    return () => {
      isDisposed = true;
    };
  }, [
    excelConf?.content,
    excelConf?.filePath,
    item.id,
    setLoadedWorkbookData,
    workbookName,
  ]);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) {
      return;
    }
    const handlePointerDown = (event: PointerEvent) => {
      if (isTargetInsideWorkbook(event.target, wrapper, popupRootId)) {
        isWorkbookFocusedRef.current = true;
        return;
      }
      if (!isWorkbookFocusedRef.current) {
        return;
      }
      isWorkbookFocusedRef.current = false;
      scheduleSaveWorkbookToSource();
    };
    const handleFocusIn = (event: FocusEvent) => {
      if (isTargetInsideWorkbook(event.target, wrapper, popupRootId)) {
        isWorkbookFocusedRef.current = true;
        return;
      }
      if (!isWorkbookFocusedRef.current) {
        return;
      }
      isWorkbookFocusedRef.current = false;
      scheduleSaveWorkbookToSource();
    };
    const handleWindowBlur = () => {
      if (!isWorkbookFocusedRef.current) {
        return;
      }
      isWorkbookFocusedRef.current = false;
      scheduleSaveWorkbookToSource();
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        !(event.ctrlKey || event.metaKey) ||
        event.key.toLowerCase() !== "s"
      ) {
        return;
      }
      if (!String(excelConf?.filePath || "").trim()) {
        return;
      }
      const hasWorkbookFocus =
        isWorkbookFocusedRef.current ||
        isTargetInsideWorkbook(document.activeElement, wrapper, popupRootId);
      if (!hasWorkbookFocus) {
        return;
      }
      isWorkbookFocusedRef.current = true;
      event.preventDefault();
      event.stopPropagation();
      void saveWorkbookToSource();
    };
    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("focusin", handleFocusIn, true);
    window.addEventListener("blur", handleWindowBlur);
    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("focusin", handleFocusIn, true);
      window.removeEventListener("blur", handleWindowBlur);
      window.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [
    excelConf?.filePath,
    popupRootId,
    saveWorkbookToSource,
    scheduleSaveWorkbookToSource,
  ]);

  useEffect(() => {
    return () => {
      if (blurSaveTimerRef.current) {
        window.clearTimeout(blurSaveTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const themeService = themeServiceRef.current;
    if (!themeService) {
      return;
    }
    themeService.setDarkMode(isDarkMode);
  }, [isDarkMode]);

  useLayoutEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    let rafId = 0;
    let nextRafId = 0;
    let stabilizeTimer = 0;
    const bodyChildrenBeforeInit = new Set(Array.from(document.body.children));
    const hiddenFloatingRoots = new Map<HTMLElement, string | null>();

    const hideFloatingRoot = (element: HTMLElement) => {
      if (wrapper.contains(element)) return;
      if (bodyChildrenBeforeInit.has(element)) return;
      if (hiddenFloatingRoots.has(element)) return;
      hiddenFloatingRoots.set(element, element.style.visibility || null);
      element.style.visibility = "hidden";
    };

    const restoreFloatingRoots = () => {
      hiddenFloatingRoots.forEach((visibility, element) => {
        if (visibility) {
          element.style.visibility = visibility;
        } else {
          element.style.removeProperty("visibility");
        }
      });
      hiddenFloatingRoots.clear();
    };

    const syncNewFloatingRoots = () => {
      Array.from(document.body.children).forEach((child) => {
        if (!(child instanceof HTMLElement)) return;
        hideFloatingRoot(child);
      });
    };

    const observer = new MutationObserver(() => {
      syncNewFloatingRoots();
    });

    observer.observe(document.body, { childList: true });

    setIsWorkbookReady(false);

    const container = document.createElement("div");
    container.className = styles.sheetContainer;
    wrapper.appendChild(container);

    const univer = new Univer({
      theme: defaultTheme,
      darkMode: isDarkMode,
      locale: LocaleType.ZH_CN,
      locales: {
        [LocaleType.ZH_CN]: mergeLocales(zhCN, zhCNZenEditor),
        [LocaleType.EN_US]: mergeLocales(enUS, enUSZenEditor),
      },
    });
    univerRef.current = univer;
    const themeService = univer.__getInjector().get(ThemeService);
    themeService.setDarkMode(isDarkMode);
    themeServiceRef.current = themeService;

    const corePreset = UniverSheetsCorePreset({
      container,
      header: true,
      toolbar: true,
      footer: true,
      disableAutoFocus: true,
      popupRootId,
      docs: {
        hasScroll: false,
      },
    });
    corePreset.plugins.forEach((plugin: any) => {
      if (Array.isArray(plugin)) {
        univer.registerPlugin(plugin[0], plugin[1]);
      } else {
        univer.registerPlugin(plugin);
      }
    });

    univer.registerPlugin(UniverSheetsZenEditorPlugin);
    const zenZoneService = univer.__getInjector().get(IZenZoneService);
    zenZoneService.hide();

    const mountedSignature = getWorkbookSignature(workbookData);
    const workbook = univer.createUnit<Partial<IWorkbookData>, Workbook>(
      UniverInstanceType.UNIVER_SHEET,
      workbookData,
    );
    workbookRef.current = workbook;
    acceptSaveRef.current =
      writableSourceRef.current &&
      mountedSignature === lastSavedSignatureRef.current;
    syncNewFloatingRoots();

    rafId = window.requestAnimationFrame(() => {
      nextRafId = window.requestAnimationFrame(() => {
        stabilizeTimer = window.setTimeout(() => {
          observer.disconnect();
          restoreFloatingRoots();
          zenZoneService.show();
          setIsWorkbookReady(true);
        }, 120);
      });
    });
    return () => {
      observer.disconnect();
      restoreFloatingRoots();
      zenZoneService.show();
      window.cancelAnimationFrame(rafId);
      window.cancelAnimationFrame(nextRafId);
      window.clearTimeout(stabilizeTimer);
      setIsWorkbookReady(false);
      isWorkbookFocusedRef.current = false;
      acceptSaveRef.current = false;
      workbookRef.current = null;
      themeServiceRef.current = null;
      if (univerRef.current) {
        const univer = univerRef.current;
        univerRef.current = null;
        setTimeout(() => {
          try {
            univer.dispose();
          } catch (e) {
            console.error("Univer dispose error", e);
          }
          if (wrapper && wrapper.contains(container)) {
            wrapper.removeChild(container);
          }
        }, 0);
      } else {
        if (wrapper && wrapper.contains(container)) {
          wrapper.removeChild(container);
        }
      }
    };
  }, [popupRootId, workbookData]);

  exportOfficeRef.current = async () => {
    const activeElement = document.activeElement;
    if (
      activeElement instanceof HTMLElement &&
      isTargetInsideWorkbook(activeElement, wrapperRef.current, popupRootId)
    ) {
      activeElement.blur();
    }
    await new Promise<void>((resolve) => {
      window.setTimeout(resolve, 0);
    });
    const live = workbookRef.current?.save?.();
    const snapshot = live || workbookData;
    try {
      const bytes = toXlsxWorkbookBytes(snapshot);
      if (!bytes?.length) {
        throw new OfficeExportError("empty");
      }
      return await saveOfficePayload({
        filename: officeExportFileName(
          item.title || item.defaultTitle,
          excelConf?.filePath,
          "Excel",
          "xlsx",
        ),
        format: "xlsx",
        bytes,
        encoding: "binary",
      });
    } catch (error) {
      if (
        error instanceof OfficeExportError ||
        error instanceof OfficeExportCancelled
      ) {
        throw error;
      }
      console.error("导出Excel失败", error);
      throw new OfficeExportError("failed");
    }
  };

  useEffect(() => {
    return registerOfficeExporter(
      item.id,
      () => exportOfficeRef.current(),
      inConfig,
    );
  }, [inConfig, item.id]);

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        <ChartEmpty empty={false} loading={false}>
          <div
            style={{
              width: "100%",
              height: "100%",
              position: "relative",
              visibility: isWorkbookReady ? "visible" : "hidden",
            }}
            ref={wrapperRef}
          />
        </ChartEmpty>
      </div>
    </BlockFrame>
  );
};

export default Excel;
