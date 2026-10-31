import React, { useEffect, useState } from "react";
import { Button, Input, InputNumber, Radio, Select, Switch } from "antd";
import { message } from "antd";
import { useI18n } from "hooks";
import store, { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { onEditDsCol } from "reducers/block/dsSlice";
import { onUpdateBlock } from "reducers/board/boardSlice";
import { UnitSelector } from "components";
import {
  EXCEL_DS_ROW_LIMIT,
  EXCEL_DS_STATUS_EVENT,
  EXCEL_DS_SYNC_EVENT,
  columnLabel,
  defaultExcelSourceName,
  legalColumnRole,
  parseColumnIndex,
  requestExcelSelection,
  requestExcelSheets,
} from "@/utils/excelDataSource";
import styles from "./ExcelDataSourceConfig.less";

const ExcelDataSourceConfig = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector((state) => state.blockEdit.currentBlock);
  const excel = currentBlock?.options?.excel;
  const source = excel?.dataSource;
  const enabled = !!source?.enabled;
  const [syncing, setSyncing] = useState(false);
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [startColText, setStartColText] = useState("");
  const [endColText, setEndColText] = useState("");

  useEffect(() => {
    setStartColText(source?.startCol ? columnLabel(source.startCol) : "");
  }, [source?.startCol]);

  useEffect(() => {
    setEndColText(source?.endCol ? columnLabel(source.endCol) : "");
  }, [source?.endCol]);

  useEffect(() => {
    const onStatus = (event: Event) => {
      const detail = (event as CustomEvent).detail || {};
      if (detail.blockId !== currentBlock?.id) {
        return;
      }
      setSyncing(!!detail.syncing);
    };
    window.addEventListener(EXCEL_DS_STATUS_EVENT, onStatus);
    return () => window.removeEventListener(EXCEL_DS_STATUS_EVENT, onStatus);
  }, [currentBlock?.id]);

  useEffect(() => {
    if (!enabled || !currentBlock?.id) {
      return;
    }
    let disposed = false;
    void requestExcelSheets(currentBlock.id).then((names) => {
      if (!disposed) {
        setSheetNames(names);
      }
    });
    return () => {
      disposed = true;
    };
  }, [enabled, currentBlock?.id, excel?.filePath, excel?.content]);

  const patch = (partial: Partial<BlockOptions.ExcelDataSource>) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.excel.dataSource",
        value: {
          ...(source || {}),
          ...partial,
        },
      }),
    );
  };

  const commitColumn = (
    key: "startCol" | "endCol",
    text: string,
    setText: (value: string) => void,
  ) => {
    const trimmed = text.trim();
    if (!trimmed) {
      patch({ [key]: undefined });
      setText("");
      return;
    }
    const index = parseColumnIndex(trimmed);
    if (!index) {
      setText(source?.[key] ? columnLabel(source[key] as number) : "");
      return;
    }
    patch({ [key]: index });
    setText(columnLabel(index));
  };

  const useSelection = async () => {
    if (!currentBlock?.id) {
      return;
    }
    const selection = await requestExcelSelection(currentBlock.id);
    if (!selection) {
      message.warning(i18n.text("block.excel.ds.noSelection"));
      return;
    }
    patch({
      mode: "range",
      sheet: selection.sheet || undefined,
      headerRow: selection.headerRow,
      startRow: selection.startRow,
      endRow: selection.endRow,
      startCol: selection.startCol,
      endCol: selection.endCol,
    });
  };

  const syncNow = () => {
    if (!currentBlock?.id) {
      return;
    }
    window.dispatchEvent(
      new CustomEvent(EXCEL_DS_SYNC_EVENT, {
        detail: { blockId: currentBlock.id, manual: true },
      }),
    );
  };

  const dataTypeOptions = [
    { value: "string", label: i18n.text("common.dataType.string") },
    { value: "number", label: i18n.text("common.dataType.number") },
    { value: "date", label: i18n.text("common.dataType.date") },
    { value: "boolean", label: i18n.text("common.dataType.boolean") },
  ];

  const propertyOptions = (dataType?: string) => {
    return [
      ...(dataType === "number"
        ? [{ value: "metric", label: i18n.text("block.dbSource.tableColumn.metric") }]
        : []),
      {
        value: "dimension",
        label: i18n.text("block.dbSource.tableColumn.dimension"),
      },
      ...(dataType === "date"
        ? [{ value: "time", label: i18n.text("block.dbSource.tableColumn.time") }]
        : []),
    ];
  };

  const persistColumnRoles = async (
    columnRoles: BlockOptions.ExcelColumnRole[],
    tables?: BlockOptions.ExcelDataSourceTable[],
  ) => {
    const editing = store.getState().blockEdit.currentBlock;
    if (!editing?.id || editing.id === "new" || !editing.boardId) {
      return;
    }
    const saved = store
      .getState()
      .board.boards.find((board) => board.id === editing.boardId)
      ?.blocks.find((block) => block.id === editing.id);
    if (!saved?.options?.excel) {
      return;
    }
    const nextItem: Block.Item = {
      ...saved,
      options: {
        ...saved.options,
        excel: {
          ...saved.options.excel,
          dataSource: {
            ...(saved.options.excel.dataSource || {}),
            columnRoles,
            ...(tables ? { tables } : {}),
          },
        },
      },
    };
    const resp = await $.post<Block.Item>("app/block/editBlock", nextItem);
    if (resp.isOk && resp.data) {
      dispatch(onUpdateBlock(resp.data));
    }
  };

  const updateColumn = async (
    table: BlockOptions.ExcelDataSourceTable,
    col: BlockOptions.ExcelDataSourceColumn,
    change: {
      dataType?: string;
      colType?: string;
      unit?: string | null;
      precision?: number | null;
    },
  ) => {
    const dataType = change.dataType || col.dataType || "string";
    const colType = legalColumnRole(change.colType ?? col.colType, dataType);
    if ((colType === "metric" || colType === "time") && col.colType !== colType) {
      const other = (table.columns || []).find(
        (item) => item.colType === colType && item.name !== col.name,
      );
      if (other) {
        const confirmed = await $.confirm(
          i18n.text(
            colType === "metric"
              ? "block.dbSource.metricExisted.hint.title"
              : "block.dbSource.timeExisted.hint.title",
          ),
          i18n.text(
            colType === "metric"
              ? "block.dbSource.metricExisted.hint"
              : "block.dbSource.timeExisted.hint",
            { colName: other.name },
          ),
        );
        if (!confirmed) {
          return;
        }
      }
    }

    const current =
      store.getState().blockEdit.currentBlock?.options?.excel?.dataSource || {};
    const roles = [...(current.columnRoles || [])];
    const putRole = (columnName: string, partial: Partial<BlockOptions.ExcelColumnRole>) => {
      const index = roles.findIndex(
        (item) => item.sheetName === table.sheetName && item.columnName === columnName,
      );
      const prev = index >= 0 ? roles[index] : undefined;
      const next: BlockOptions.ExcelColumnRole = {
        sheetName: table.sheetName,
        columnName,
        colType: partial.colType ?? prev?.colType ?? "dimension",
        dataType: partial.dataType ?? prev?.dataType,
        unit: "unit" in partial ? partial.unit : prev?.unit,
        precision: "precision" in partial ? partial.precision : prev?.precision,
      };
      if (index >= 0) {
        roles[index] = next;
      } else {
        roles.push(next);
      }
      return next;
    };
    const edited = putRole(col.name, {
      colType,
      dataType,
      ...("unit" in change ? { unit: change.unit || undefined } : {}),
      ...("precision" in change ? { precision: change.precision ?? undefined } : {}),
    });
    if (colType === "metric" || colType === "time") {
      (table.columns || []).forEach((item) => {
        if (item.name !== col.name && item.colType === colType) {
          putRole(item.name, { colType: "dimension", dataType: item.dataType });
        }
      });
    }
    const tables = (current.tables || []).map((item) => {
      if (item.sheetName !== table.sheetName) {
        return item;
      }
      return {
        ...item,
        columns: (item.columns || []).map((itemCol) => {
          const role = roles.find(
            (entry) =>
              entry.sheetName === item.sheetName && entry.columnName === itemCol.name,
          );
          if (!role) {
            return itemCol;
          }
          const nextType = role.dataType || itemCol.dataType || "string";
          const nextRole = legalColumnRole(role.colType, nextType);
          return {
            ...itemCol,
            dataType: nextType,
            colType: nextRole,
            unit: nextRole === "metric" ? role.unit : undefined,
            precision: nextRole === "metric" ? role.precision : undefined,
          };
        }),
      };
    });
    dispatch(
      onUpdateEditBlock({
        path: "options.excel.dataSource",
        value: {
          ...current,
          columnRoles: roles,
          tables,
        },
      }),
    );
    void persistColumnRoles(roles, tables);

    const dataTypeChanged = dataType !== (col.dataType || "string");
    const blockId = store.getState().blockEdit.currentBlock?.id;
    if (dataTypeChanged || !current.dsId || !table.dsTableId || !col.dsColumnId) {
      if (blockId) {
        window.dispatchEvent(
          new CustomEvent(EXCEL_DS_SYNC_EVENT, {
            detail: { blockId, manual: false },
          }),
        );
      }
      return;
    }
    await dispatch(
      onEditDsCol({
        dsId: current.dsId,
        dsTableId: table.dsTableId,
        dsTableColId: col.dsColumnId,
        name: col.name,
        colType,
        unit: colType === "metric" ? edited.unit : undefined,
        precision: colType === "metric" ? edited.precision : undefined,
      }),
    );
  };

  const rowCount = (source?.tables || []).reduce(
    (sum, table) => sum + (table.rowCount || 0),
    0,
  );
  const errorText =
    source?.error === "empty"
      ? i18n.text("block.excel.ds.empty")
      : source?.error && source.error !== "empty"
        ? source.error
        : "";

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <span className={styles.title}>{i18n.text("block.excel.ds.title")}</span>
        <div className={styles.enable}>
          <span>{i18n.text("block.excel.ds.enabled")}</span>
          <Switch
            checked={enabled}
            onChange={(checked) =>
              patch({
                enabled: checked,
                mode: source?.mode || "file",
                headerRow: source?.headerRow || 1,
              })
            }
          />
        </div>
      </div>
      <p className={styles.hint}>{i18n.text("block.excel.ds.hint")}</p>
      {enabled && (
        <>
          <div className={styles.toolbar}>
            <label className={styles.field}>
              <span className={styles.label}>
                {i18n.text("block.excel.ds.name")}
              </span>
              <Input
                value={source?.name || ""}
                placeholder={defaultExcelSourceName(excel?.filePath, currentBlock?.title)}
                onChange={(event) => patch({ name: event.target.value })}
              />
            </label>
            <label className={styles.field}>
              <span className={styles.label}>
                {i18n.text("block.excel.ds.mode")}
              </span>
              <Radio.Group
                value={source?.mode === "range" ? "range" : "file"}
                onChange={(event) => patch({ mode: event.target.value })}
              >
                <Radio.Button value="file">
                  {i18n.text("block.excel.ds.mode.file")}
                </Radio.Button>
                <Radio.Button value="range">
                  {i18n.text("block.excel.ds.mode.range")}
                </Radio.Button>
              </Radio.Group>
            </label>
            <label className={styles.field}>
              <span className={styles.label}>
                {i18n.text("block.excel.ds.sheet")}
              </span>
              <Select
                style={{ width: 180 }}
                value={source?.sheet || ""}
                popupMatchSelectWidth={false}
                options={[
                  { value: "", label: i18n.text("block.excel.ds.sheet.all") },
                  ...sheetNames.map((name) => ({ value: name, label: name })),
                ]}
                onChange={(value) => patch({ sheet: value || undefined })}
              />
            </label>
            <label className={`${styles.field} ${styles.fieldNarrow}`}>
              <span className={styles.label}>
                {i18n.text("block.excel.ds.headerRow")}
              </span>
              <InputNumber
                min={1}
                precision={0}
                value={source?.headerRow || 1}
                onChange={(value) =>
                  patch({ headerRow: typeof value === "number" && value >= 1 ? value : 1 })
                }
              />
            </label>
            {source?.mode === "range" && (
              <>
                <label className={`${styles.field} ${styles.fieldNarrow}`}>
                  <span className={styles.label}>
                    {i18n.text("block.excel.ds.startRow")}
                  </span>
                  <InputNumber
                    min={1}
                    precision={0}
                    placeholder={i18n.text("block.excel.ds.auto")}
                    value={source?.startRow}
                    onChange={(value) =>
                      patch({
                        startRow: typeof value === "number" && value >= 1 ? value : undefined,
                      })
                    }
                  />
                </label>
                <label className={`${styles.field} ${styles.fieldNarrow}`}>
                  <span className={styles.label}>
                    {i18n.text("block.excel.ds.endRow")}
                  </span>
                  <InputNumber
                    min={1}
                    precision={0}
                    placeholder={i18n.text("block.excel.ds.auto")}
                    value={source?.endRow}
                    onChange={(value) =>
                      patch({
                        endRow: typeof value === "number" && value >= 1 ? value : undefined,
                      })
                    }
                  />
                </label>
                <label className={`${styles.field} ${styles.fieldNarrow}`}>
                  <span className={styles.label}>
                    {i18n.text("block.excel.ds.startCol")}
                  </span>
                  <Input
                    value={startColText}
                    placeholder="A"
                    onChange={(event) => setStartColText(event.target.value)}
                    onBlur={() =>
                      commitColumn("startCol", startColText, setStartColText)
                    }
                    onPressEnter={() =>
                      commitColumn("startCol", startColText, setStartColText)
                    }
                  />
                </label>
                <label className={`${styles.field} ${styles.fieldNarrow}`}>
                  <span className={styles.label}>
                    {i18n.text("block.excel.ds.endCol")}
                  </span>
                  <Input
                    value={endColText}
                    placeholder="Z"
                    onChange={(event) => setEndColText(event.target.value)}
                    onBlur={() => commitColumn("endCol", endColText, setEndColText)}
                    onPressEnter={() =>
                      commitColumn("endCol", endColText, setEndColText)
                    }
                  />
                </label>
              </>
            )}
            <div className={styles.actions}>
              {source?.mode === "range" && (
                <Button onClick={() => void useSelection()}>
                  {i18n.text("block.excel.ds.useSelection")}
                </Button>
              )}
              <Button type="primary" loading={syncing} onClick={syncNow}>
                {syncing
                  ? i18n.text("block.excel.ds.syncing")
                  : i18n.text("block.excel.ds.sync")}
              </Button>
            </div>
          </div>
          {source?.mode === "range" && (
            <p className={styles.rangeHint}>
              {i18n.text("block.excel.ds.rangeHint")}
            </p>
          )}
          <p className={styles.status}>
            {source?.lastSyncAt
              ? i18n.text("block.excel.ds.status.ok", {
                  time: source.lastSyncAt,
                  tables: String(source.tables?.length || 0),
                  rows: String(rowCount),
                })
              : i18n.text("block.excel.ds.status.never")}
            {source?.syncedName
              ? ` · ${i18n.text("block.excel.ds.syncedName")} ${source.syncedName}`
              : ""}
          </p>
          {source?.truncated && (
            <p className={styles.truncate}>
              {i18n.text("block.excel.ds.status.truncated", {
                limit: String(EXCEL_DS_ROW_LIMIT),
              })}
            </p>
          )}
          {!!errorText && <p className={styles.error}>{errorText}</p>}
          {!!source?.tables?.length && (
            <div className={styles.tables}>
              <p className={styles.hint}>{i18n.text("block.excel.ds.col.hint")}</p>
              {source.tables.map((table) => (
                <div className={styles.table} key={table.dsTableId || table.sheetName}>
                  <div className={styles.tableName}>
                    {table.sheetName}
                    {typeof table.rowCount === "number" ? ` (${table.rowCount})` : ""}
                  </div>
                  <div className={styles.colHead}>
                    <span>{i18n.text("block.dbSource.tableColumn.name")}</span>
                    <span>{i18n.text("block.dbSource.tableColumn.dataType")}</span>
                    <span>{i18n.text("block.dbSource.tableColumn.colType")}</span>
                    <span>{i18n.text("common.unit")}</span>
                    <span>{i18n.text("dbSource.precision")}</span>
                  </div>
                  {(table.columns || []).map((col) => {
                    const dataType = col.dataType || "string";
                    const colType = legalColumnRole(col.colType, dataType);
                    return (
                      <div className={styles.colRow} key={col.dsColumnId || col.name}>
                        <span className={styles.colName} title={col.name}>
                          {col.name}
                        </span>
                        <Select
                          size="small"
                          value={dataType}
                          popupMatchSelectWidth={false}
                          options={dataTypeOptions}
                          onChange={(value) => void updateColumn(table, col, { dataType: value })}
                        />
                        <Select
                          size="small"
                          value={colType}
                          popupMatchSelectWidth={false}
                          options={propertyOptions(dataType)}
                          onChange={(value) => void updateColumn(table, col, { colType: value })}
                        />
                        {colType === "metric" ? (
                          <UnitSelector
                            className={styles.unit}
                            placeholder={i18n.text("common.unit.placeholder")}
                            value={col.unit}
                            onSelect={(unitId) =>
                              void updateColumn(table, col, { unit: unitId || null })
                            }
                          />
                        ) : (
                          <span />
                        )}
                        {colType === "metric" ? (
                          <InputNumber
                            size="small"
                            min={0}
                            max={10}
                            precision={0}
                            placeholder={i18n.text("common.precision.placeholder")}
                            value={col.precision}
                            onChange={(value) =>
                              void updateColumn(table, col, {
                                precision: typeof value === "number" ? value : null,
                              })
                            }
                          />
                        ) : (
                          <span />
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default ExcelDataSourceConfig;
