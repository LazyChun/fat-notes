import { useEffect, useRef, type MutableRefObject } from "react";
import { message } from "antd";
import type { Univer, Workbook } from "@univerjs/core";
import { SheetsSelectionsService } from "@univerjs/sheets";
import { useI18n } from "hooks";
import store, { useAppDispatch } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { onUpdateBlock } from "reducers/board/boardSlice";
import { onLoadDatabases } from "reducers/frame/dbSlice";
import { onEditDsCol, onLoadDataSources } from "reducers/block/dsSlice";
import {
  EXCEL_DS_SELECTION_EVENT,
  EXCEL_DS_SELECTION_RESULT_EVENT,
  EXCEL_DS_SHEETS_EVENT,
  EXCEL_DS_SHEETS_RESULT_EVENT,
  EXCEL_DS_STATUS_EVENT,
  EXCEL_DS_SYNC_EVENT,
  defaultExcelSourceName,
  extractExcelSheets,
  listExcelSheetNames,
  overlayExcelColumnRoles,
  type ExcelDsSelection,
  type ExcelWorkbookSnapshot,
} from "@/utils/excelDataSource";

interface UseExcelDataSourceSyncParams {
  item: Block.Item;
  inConfig?: boolean;
  univerRef: MutableRefObject<Univer | null>;
  workbookRef: MutableRefObject<Workbook | null>;
  isWorkbookReady: boolean;
  writableRef: MutableRefObject<boolean>;
  syncAfterSaveRef: MutableRefObject<() => void>;
}

interface SyncResult {
  dbId?: string;
  dsId?: string;
  sqlite3Id?: string;
  name?: string;
  lastSyncAt?: string;
  truncated?: boolean;
  tables?: BlockOptions.ExcelDataSourceTable[];
}

const tails = new Map<string, Promise<void>>();
const hashes = new Map<string, string>();
const pendingCounts = new Map<string, number>();

const enqueue = (blockId: string, job: () => Promise<void>) => {
  const prev = tails.get(blockId) || Promise.resolve();
  const next = prev.then(job, job);
  const settled: Promise<void> = next.catch((): undefined => undefined);
  tails.set(blockId, settled);
  return next;
};

const structuralKey = (ds?: BlockOptions.ExcelDataSource) => {
  return JSON.stringify({
    dbId: ds?.dbId,
    dsId: ds?.dsId,
    sqlite3Id: ds?.sqlite3Id,
    syncedName: ds?.syncedName,
    tables: (ds?.tables || []).map((table) => ({
      sheetName: table.sheetName,
      dbTableId: table.dbTableId,
      dsTableId: table.dsTableId,
      columns: (table.columns || []).map((col) => ({
        name: col.name,
        columnName: col.columnName,
        dataType: col.dataType,
        colType: col.colType,
        unit: col.unit,
        precision: col.precision,
        dbColumnId: col.dbColumnId,
        dsColumnId: col.dsColumnId,
      })),
    })),
  });
};

const configKey = (ds?: BlockOptions.ExcelDataSource) => {
  return [
    ds?.enabled ? "1" : "0",
    ds?.mode || "file",
    ds?.name || "",
    ds?.sheet || "",
    ds?.headerRow || "",
    ds?.startRow || "",
    ds?.endRow || "",
    ds?.startCol || "",
    ds?.endCol || "",
  ].join("|");
};

const readDataSource = (item: Block.Item, inConfig?: boolean) => {
  if (inConfig) {
    const editing = store.getState().blockEdit.currentBlock;
    if (editing?.id === item.id) {
      return editing.options?.excel?.dataSource;
    }
  }
  return item.options?.excel?.dataSource;
};

const useExcelDataSourceSync = (params: UseExcelDataSourceSyncParams) => {
  const {
    item,
    inConfig,
    univerRef,
    workbookRef,
    isWorkbookReady,
    writableRef,
    syncAfterSaveRef,
  } = params;
  const dispatch = useAppDispatch();
  const i18n = useI18n();
  const itemRef = useRef(item);
  itemRef.current = item;
  const readyRef = useRef(isWorkbookReady);
  readyRef.current = isWorkbookReady;
  const runSyncRef = useRef<(manual: boolean) => Promise<void>>(async () => undefined);

  const emitStatus = (delta: number) => {
    const blockId = itemRef.current.id;
    const next = Math.max(0, (pendingCounts.get(blockId) || 0) + delta);
    pendingCounts.set(blockId, next);
    window.dispatchEvent(
      new CustomEvent(EXCEL_DS_STATUS_EVENT, {
        detail: { blockId, syncing: next > 0 },
      }),
    );
  };

  const applyPatch = async (patch: Partial<BlockOptions.ExcelDataSource>) => {
    const currentItem = itemRef.current;
    if (inConfig) {
      const editing = store.getState().blockEdit.currentBlock;
      if (!editing || editing.id !== currentItem.id) {
        return;
      }
      const current = editing.options?.excel?.dataSource || {};
      dispatch(
        onUpdateEditBlock({
          path: "options.excel.dataSource",
          value: { ...current, ...patch },
        }),
      );
      return;
    }
    const current = currentItem.options?.excel?.dataSource || {};
    const nextSource = { ...current, ...patch };
    if (structuralKey(current) === structuralKey(nextSource)) {
      return;
    }
    const nextItem: Block.Item = {
      ...currentItem,
      options: {
        ...currentItem.options,
        excel: {
          ...currentItem.options?.excel,
          storageType: currentItem.options?.excel?.storageType || "file",
          fileType: currentItem.options?.excel?.fileType || "xlsx",
          dataSource: nextSource,
        },
      },
    };
    const resp = await $.post<Block.Item>("app/block/editBlock", nextItem);
    if (resp.isOk && resp.data) {
      dispatch(onUpdateBlock(resp.data));
    }
  };

  const runSync = async (manual: boolean) => {
    const currentItem = itemRef.current;
    const blockId = currentItem.id;
    if (!blockId) {
      return;
    }
    if (!inConfig) {
      const editingId = store.getState().blockEdit.currentBlock?.id;
      if (editingId && editingId === blockId) {
        return;
      }
    }
    const source = readDataSource(currentItem, inConfig);
    if (!source?.enabled || !workbookRef.current) {
      return;
    }
    const snapshot = workbookRef.current.save() as unknown as ExcelWorkbookSnapshot;
    const extracted = extractExcelSheets(snapshot, source);
    if (!extracted.sheets.length) {
      // 文件还没读进来时先别把空表当成一次失败同步
      if (!manual && !writableRef.current) {
        return;
      }
      await applyPatch({ error: "empty", truncated: false });
      if (manual) {
        message.warning(i18n.text("block.excel.ds.empty"));
      }
      return;
    }
    emitStatus(1);
    try {
      await enqueue(blockId, async () => {
        const latestItem = itemRef.current;
        const latest = readDataSource(latestItem, inConfig);
        if (!latest?.enabled || !workbookRef.current) {
          return;
        }
        const latestSnapshot = workbookRef.current.save() as unknown as ExcelWorkbookSnapshot;
        const latestExtracted = extractExcelSheets(latestSnapshot, latest);
        if (!latestExtracted.sheets.length) {
          return;
        }
        const requestPayload = {
          blockId,
          boardId: latestItem.boardId,
          name:
            String(latest.name || "").trim() ||
            defaultExcelSourceName(
              latestItem.options?.excel?.filePath,
              latestItem.title,
            ),
          dbId: latest.dbId,
          dsId: latest.dsId,
          sqlite3Id: latest.sqlite3Id,
          truncated: latestExtracted.truncated,
          sheets: latestExtracted.sheets,
        };
        const hash = JSON.stringify(requestPayload);
        if (!manual && hashes.get(blockId) === hash) {
          return;
        }
        let resp: { isOk: boolean; message?: string; data?: SyncResult };
        try {
          resp = await $.post<SyncResult>(
            "app/block/syncExcelDataSource",
            requestPayload,
          );
        } catch {
          if (manual) {
            message.error(i18n.text("block.excel.ds.syncFail"));
          }
          return;
        }
        if (!resp.isOk || !resp.data) {
          await applyPatch({ error: resp.message || "sync" });
          if (manual) {
            message.error(resp.message || i18n.text("block.excel.ds.syncFail"));
          }
          return;
        }
        hashes.set(blockId, hash);
        const after = readDataSource(itemRef.current, inConfig);
        const tables =
          overlayExcelColumnRoles(resp.data.tables || [], after?.columnRoles) ||
          resp.data.tables ||
          [];
        await applyPatch({
          dbId: resp.data.dbId,
          dsId: resp.data.dsId,
          sqlite3Id: resp.data.sqlite3Id,
          syncedName: resp.data.name,
          lastSyncAt: resp.data.lastSyncAt,
          truncated: !!resp.data.truncated,
          tables,
          error: undefined,
        });
        const dsId = after?.dsId || resp.data.dsId;
        if (dsId) {
          for (const table of tables) {
            if (!table.dsTableId) {
              continue;
            }
            const returned = (resp.data.tables || []).find(
              (item) => item.sheetName === table.sheetName,
            );
            for (const col of table.columns || []) {
              if (!col.dsColumnId) {
                continue;
              }
              const raw = (returned?.columns || []).find((item) => item.name === col.name);
              const unchanged =
                !!raw &&
                (raw.colType || "dimension") === (col.colType || "dimension") &&
                (raw.unit || undefined) === (col.unit || undefined) &&
                (raw.precision ?? undefined) === (col.precision ?? undefined);
              if (unchanged) {
                continue;
              }
              await dispatch(
                onEditDsCol({
                  dsId,
                  dsTableId: table.dsTableId,
                  dsTableColId: col.dsColumnId,
                  name: col.name,
                  colType: col.colType || "dimension",
                  unit: col.colType === "metric" ? col.unit : undefined,
                  precision: col.colType === "metric" ? col.precision : undefined,
                }),
              );
            }
          }
        }
        dispatch(onLoadDatabases());
        dispatch(onLoadDataSources());
        if (manual) {
          message.success(i18n.text("block.excel.ds.syncOk"));
        }
      });
    } finally {
      emitStatus(-1);
    }
  };
  runSyncRef.current = runSync;

  useEffect(() => {
    syncAfterSaveRef.current = () => {
      void runSyncRef.current(false);
    };
  });

  useEffect(() => {
    if (!inConfig || !isWorkbookReady || !item.options?.excel?.dataSource?.enabled) {
      return;
    }
    const timer = window.setTimeout(() => {
      void runSyncRef.current(false);
    }, 800);
    return () => window.clearTimeout(timer);
  }, [
    inConfig,
    isWorkbookReady,
    item.id,
    configKey(item.options?.excel?.dataSource),
  ]);

  useEffect(() => {
    if (!inConfig) {
      return;
    }
    const onSync = (event: Event) => {
      const detail = (event as CustomEvent).detail || {};
      if (detail.blockId !== itemRef.current.id) {
        return;
      }
      void runSyncRef.current(!!detail.manual);
    };
    const onSheets = (event: Event) => {
      const detail = (event as CustomEvent).detail || {};
      if (detail.blockId !== itemRef.current.id || !workbookRef.current) {
        return;
      }
      const snapshot = workbookRef.current.save() as unknown as ExcelWorkbookSnapshot;
      window.dispatchEvent(
        new CustomEvent(EXCEL_DS_SHEETS_RESULT_EVENT, {
          detail: {
            blockId: detail.blockId,
            requestId: detail.requestId,
            sheets: listExcelSheetNames(snapshot),
          },
        }),
      );
    };
    const onSelection = (event: Event) => {
      const detail = (event as CustomEvent).detail || {};
      if (detail.blockId !== itemRef.current.id) {
        return;
      }
      let selection: ExcelDsSelection | null = null;
      try {
        const univer = univerRef.current;
        const workbook = workbookRef.current;
        if (univer && workbook) {
          const service = univer.__getInjector().get(SheetsSelectionsService);
          const last = service.getCurrentLastSelection();
          const range = last?.range;
          if (range) {
            const sheetId = service.currentSelectionParam?.sheetId;
            const sheet = sheetId
              ? workbook.getSheetBySheetId(sheetId)
              : workbook.getActiveSheet();
            const sheetName =
              sheet && typeof (sheet as { getName?: () => string }).getName === "function"
                ? (sheet as { getName: () => string }).getName()
                : "";
            const headerRow = Number(range.startRow) + 1;
            const endRow = Number(range.endRow) + 1;
            const multipleRows = endRow > headerRow;
            selection = {
              sheet: sheetName,
              headerRow,
              startRow: multipleRows ? headerRow + 1 : undefined,
              endRow: multipleRows ? endRow : undefined,
              startCol: Number(range.startColumn) + 1,
              endCol: Number(range.endColumn) + 1,
            };
          }
        }
      } catch (error) {
        selection = null;
      }
      window.dispatchEvent(
        new CustomEvent(EXCEL_DS_SELECTION_RESULT_EVENT, {
          detail: {
            blockId: detail.blockId,
            requestId: detail.requestId,
            selection,
          },
        }),
      );
    };
    window.addEventListener(EXCEL_DS_SYNC_EVENT, onSync);
    window.addEventListener(EXCEL_DS_SHEETS_EVENT, onSheets);
    window.addEventListener(EXCEL_DS_SELECTION_EVENT, onSelection);
    return () => {
      window.removeEventListener(EXCEL_DS_SYNC_EVENT, onSync);
      window.removeEventListener(EXCEL_DS_SHEETS_EVENT, onSheets);
      window.removeEventListener(EXCEL_DS_SELECTION_EVENT, onSelection);
    };
  }, [inConfig, item.id, univerRef, workbookRef]);
};

export default useExcelDataSourceSync;
