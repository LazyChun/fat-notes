// Excel 工作表转数据源：从表格快照里抽出表头和数据行。
// 列名规则需要和后端 excelDataSource.to_sql_name 保持一致。

export const EXCEL_DS_ROW_LIMIT = 20000;

export const EXCEL_DS_SYNC_EVENT = "fat-excel-ds-sync";
export const EXCEL_DS_STATUS_EVENT = "fat-excel-ds-status";
export const EXCEL_DS_SHEETS_EVENT = "fat-excel-ds-sheets";
export const EXCEL_DS_SHEETS_RESULT_EVENT = "fat-excel-ds-sheets-result";
export const EXCEL_DS_SELECTION_EVENT = "fat-excel-ds-selection";
export const EXCEL_DS_SELECTION_RESULT_EVENT = "fat-excel-ds-selection-result";

const RESERVED_SQL = new Set([
  "ID",
  "P_INDEX",
  "SELECT",
  "FROM",
  "WHERE",
  "TABLE",
  "INDEX",
  "GROUP",
  "ORDER",
  "BY",
  "AND",
  "OR",
  "NOT",
  "NULL",
  "AS",
  "IN",
  "LIKE",
  "BETWEEN",
  "JOIN",
  "LIMIT",
  "OFFSET",
  "VALUES",
  "INSERT",
  "UPDATE",
  "DELETE",
  "CREATE",
  "DROP",
  "ALTER",
  "COLUMN",
  "SET",
  "INTO",
  "PRIMARY",
  "KEY",
  "AUTOINCREMENT",
]);

export interface ExcelSheetSnapshot {
  name?: string;
  cellData?: Record<string, Record<string, { v?: unknown } | null | undefined>>;
}

export interface ExcelWorkbookSnapshot {
  sheetOrder?: string[];
  sheets?: Record<string, ExcelSheetSnapshot | undefined>;
}

export interface ExcelSyncColumn {
  name: string;
  columnName: string;
  dataType: string;
  colType: string;
  unit?: string;
  precision?: number;
  // 用户明确设过。服务端遇到没标的列会保留原来的指标、时间
  explicit?: boolean;
}

export interface ExcelSyncSheet {
  sheetName: string;
  columns: ExcelSyncColumn[];
  rows: Record<string, string | number | boolean | null>[];
  dbTableId?: string;
  dsTableId?: string;
}

export interface ExcelSyncPayload {
  blockId?: string;
  boardId?: string;
  name: string;
  dbId?: string;
  dsId?: string;
  sqlite3Id?: string;
  truncated?: boolean;
  sheets: ExcelSyncSheet[];
  tables?: BlockOptions.ExcelDataSourceTable[];
}

export interface ExcelDsSelection {
  sheet: string;
  headerRow: number;
  startRow?: number;
  endRow?: number;
  startCol: number;
  endCol: number;
}

export const columnLabel = (index: number) => {
  let n = index;
  let label = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    label = String.fromCharCode(65 + rem) + label;
    n = Math.floor((n - 1) / 26);
  }
  return label;
};

export const parseColumnIndex = (input?: string | number | null) => {
  if (input === undefined || input === null || input === "") {
    return undefined;
  }
  if (typeof input === "number" && Number.isFinite(input) && input >= 1) {
    return Math.floor(input);
  }
  const text = String(input).trim();
  if (/^\d+$/.test(text)) {
    const value = Number(text);
    return value >= 1 ? value : undefined;
  }
  if (/^[A-Za-z]+$/.test(text)) {
    let n = 0;
    for (const ch of text.toUpperCase()) {
      n = n * 26 + (ch.charCodeAt(0) - 64);
    }
    return n >= 1 ? n : undefined;
  }
  return undefined;
};

export const toSqlName = (raw: string, fallback: string) => {
  const cleaned = String(raw || "")
    .trim()
    .replace(/[^\w\u4e00-\u9fff]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 64);
  let name = cleaned || fallback;
  if (/^\d/.test(name)) {
    name = `c_${name}`;
  }
  if (RESERVED_SQL.has(name.toUpperCase())) {
    name = `${name}_col`;
  }
  return name.slice(0, 64);
};

export const defaultExcelSourceName = (filePath?: string, title?: string) => {
  const fileName = String(filePath || "")
    .split(/[\\/]/)
    .pop();
  const base = String(fileName || "").replace(/\.[^.]+$/, "");
  return base || String(title || "").trim() || "Excel";
};

const readCell = (cell?: { v?: unknown } | null) => {
  const value = cell?.v;
  if (value === undefined || value === null || value === "") {
    return null;
  }
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value;
  }
  return null;
};

const isBlank = (value: unknown) => {
  return value === null || value === undefined || value === "";
};

const isBooleanValue = (value: unknown) => {
  if (typeof value === "boolean") {
    return true;
  }
  const text = String(value).trim().toLowerCase();
  return ["true", "false", "yes", "no", "是", "否"].includes(text);
};

const isNumberValue = (value: unknown) => {
  if (typeof value === "boolean") {
    return false;
  }
  if (typeof value === "number") {
    return Number.isFinite(value);
  }
  const text = String(value).trim();
  return text !== "" && /^-?\d+(\.\d+)?$/.test(text);
};

const isDateValue = (value: unknown) => {
  if (typeof value === "number" || typeof value === "boolean") {
    return false;
  }
  return /^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(String(value).trim());
};

const inferDataType = (values: unknown[]) => {
  const present = values.filter((value) => !isBlank(value));
  if (!present.length) {
    return "string";
  }
  if (present.every(isBooleanValue)) {
    return "boolean";
  }
  if (present.every(isNumberValue)) {
    return "number";
  }
  if (present.every(isDateValue)) {
    return "date";
  }
  return "string";
};

const coerceValue = (value: unknown, dataType: string) => {
  if (isBlank(value)) {
    return null;
  }
  if (dataType === "number") {
    const num = typeof value === "number" ? value : Number(value);
    return Number.isFinite(num) ? num : null;
  }
  if (dataType === "boolean") {
    if (typeof value === "boolean") {
      return value ? 1 : 0;
    }
    const text = String(value).trim().toLowerCase();
    if (["1", "true", "yes", "是"].includes(text)) {
      return 1;
    }
    if (["0", "false", "no", "否"].includes(text)) {
      return 0;
    }
    return null;
  }
  return String(value);
};

const dedupeName = (name: string, used: Set<string>) => {
  let next = name;
  let index = 2;
  while (used.has(next.toLowerCase())) {
    next = `${name}_${index}`;
    index += 1;
  }
  used.add(next.toLowerCase());
  return next;
};

const sheetList = (workbook: ExcelWorkbookSnapshot) => {
  const sheets = workbook.sheets || {};
  const order =
    workbook.sheetOrder?.filter((id) => !!sheets[id]) || Object.keys(sheets);
  return order
    .map((id) => sheets[id])
    .filter((sheet): sheet is ExcelSheetSnapshot => !!sheet);
};

export const listExcelSheetNames = (workbook: ExcelWorkbookSnapshot) => {
  return sheetList(workbook)
    .map((sheet) => String(sheet.name || "").trim())
    .filter((name) => !!name);
};

const positive = (value?: number) => {
  return typeof value === "number" && value >= 1 ? Math.floor(value) : undefined;
};

const DATA_TYPES = new Set(["number", "string", "date", "boolean"]);

export const legalColumnRole = (colType: string | undefined, dataType?: string) => {
  if (colType === "metric" && dataType === "number") {
    return "metric";
  }
  if (colType === "time" && dataType === "date") {
    return "time";
  }
  return "dimension";
};

const applyInferredColumnRoles = (columns: ExcelSyncColumn[]) => {
  const hasDate = columns.some((col) => col.dataType === "date");
  let timeAssigned = false;
  let metricAssigned = false;
  columns.forEach((col) => {
    if (col.dataType === "date" && !timeAssigned) {
      col.colType = "time";
      timeAssigned = true;
      return;
    }
    if (col.dataType === "number" && hasDate && !metricAssigned) {
      col.colType = "metric";
      metricAssigned = true;
    }
  });
};

const roleOf = (
  roles: BlockOptions.ExcelColumnRole[] | undefined,
  sheetName: string,
  columnName: string,
) => {
  return (roles || []).find(
    (role) => role.sheetName === sheetName && role.columnName === columnName,
  );
};

const keepOneMetricAndTime = (
  columns: ExcelSyncColumn[],
  explicit: (column: ExcelSyncColumn, kind: "metric" | "time") => boolean,
) => {
  const pick = (kind: "metric" | "time") =>
    columns.find((col) => col.colType === kind && explicit(col, kind)) ||
    columns.find((col) => col.colType === kind);
  const metric = pick("metric");
  const time = pick("time");
  columns.forEach((col) => {
    if (col.colType === "metric" && col !== metric) {
      col.colType = "dimension";
    }
    if (col.colType === "time" && col !== time) {
      col.colType = "dimension";
    }
    if (col.colType !== "metric") {
      delete col.unit;
      delete col.precision;
    }
  });
};

const applyStoredColumnRoles = (
  sheetName: string,
  columns: ExcelSyncColumn[],
  roles?: BlockOptions.ExcelColumnRole[],
) => {
  columns.forEach((col) => {
    const role = roleOf(roles, sheetName, col.name);
    if (!role) {
      return;
    }
    if (role.dataType && DATA_TYPES.has(role.dataType)) {
      col.dataType = role.dataType;
    }
    col.colType = legalColumnRole(role.colType || col.colType, col.dataType);
    col.explicit = true;
    if (col.colType === "metric") {
      if (role.unit) {
        col.unit = role.unit;
      }
      if (typeof role.precision === "number") {
        col.precision = role.precision;
      }
    }
  });
  keepOneMetricAndTime(columns, (col, kind) => {
    return !!col.explicit && roleOf(roles, sheetName, col.name)?.colType === kind;
  });
};

export const overlayExcelColumnRoles = (
  tables: BlockOptions.ExcelDataSourceTable[] | undefined,
  roles: BlockOptions.ExcelColumnRole[] | undefined,
) => {
  if (!tables?.length || !roles?.length) {
    return tables;
  }
  return tables.map((table) => {
    const columns: ExcelSyncColumn[] = (table.columns || []).map((col) => {
      const dataType = col.dataType || "string";
      return {
        name: col.name,
        columnName: col.columnName || col.name,
        dataType,
        colType: legalColumnRole(col.colType, dataType),
        unit: col.unit,
        precision: col.precision,
      };
    });
    applyStoredColumnRoles(table.sheetName, columns, roles);
    return {
      ...table,
      columns: (table.columns || []).map((col, index) => {
        const next = columns[index];
        return {
          ...col,
          dataType: next.dataType,
          colType: next.colType,
          unit: next.unit,
          precision: next.precision,
        };
      }),
    };
  });
};

const buildSheet = (
  sheet: ExcelSheetSnapshot,
  config: BlockOptions.ExcelDataSource,
  previous?: BlockOptions.ExcelDataSourceTable,
) => {
  const cellData = sheet.cellData || {};
  const ranged = config.mode === "range";
  const headerRow = positive(config.headerRow) || 1;
  const headerIndex = headerRow - 1;
  let maxRow = headerIndex;
  let minCol = Number.POSITIVE_INFINITY;
  let maxCol = -1;
  Object.entries(cellData).forEach(([rowKey, rowCells]) => {
    const rowIndex = Number(rowKey);
    if (!Number.isFinite(rowIndex) || !rowCells) {
      return;
    }
    maxRow = Math.max(maxRow, rowIndex);
    Object.keys(rowCells).forEach((colKey) => {
      const colIndex = Number(colKey);
      if (!Number.isFinite(colIndex)) {
        return;
      }
      minCol = Math.min(minCol, colIndex);
      maxCol = Math.max(maxCol, colIndex);
    });
  });
  if (maxCol < 0) {
    return null;
  }
  const startCol =
    ((ranged ? positive(config.startCol) : undefined) || minCol + 1) - 1;
  const endCol =
    ((ranged ? positive(config.endCol) : undefined) || maxCol + 1) - 1;
  const dataStart = Math.max(
    headerRow + 1,
    (ranged ? positive(config.startRow) : undefined) || headerRow + 1,
  );
  const dataEnd = (ranged ? positive(config.endRow) : undefined) || maxRow + 1;
  if (endCol < startCol || dataEnd < headerRow) {
    return null;
  }

  const usedDisplay = new Set<string>(["id"]);
  const usedSql = new Set<string>(["id", "p_index"]);
  const draft: {
    colIndex: number;
    name: string;
    columnName: string;
    values: unknown[];
  }[] = [];
  for (let col = startCol; col <= endCol; col += 1) {
    const headerValue = readCell(cellData[headerIndex]?.[col]);
    const values: unknown[] = [];
    for (let row = dataStart - 1; row <= dataEnd - 1; row += 1) {
      values.push(readCell(cellData[row]?.[col]));
    }
    const hasValue = values.some((value) => !isBlank(value));
    if (isBlank(headerValue) && !hasValue) {
      continue;
    }
    const fallback = columnLabel(col + 1);
    const display = dedupeName(
      isBlank(headerValue) ? fallback : String(headerValue).trim(),
      usedDisplay,
    );
    const columnName = dedupeName(toSqlName(display, fallback), usedSql);
    draft.push({ colIndex: col, name: display, columnName, values });
  }
  if (!draft.length) {
    return null;
  }

  const columns: ExcelSyncColumn[] = draft.map((col) => ({
    name: col.name,
    columnName: col.columnName,
    dataType: inferDataType(col.values),
    colType: "dimension",
  }));
  const sheetName = String(sheet.name || "Sheet");
  applyInferredColumnRoles(columns);
  applyStoredColumnRoles(sheetName, columns, config.columnRoles);

  const rows: Record<string, string | number | boolean | null>[] = [];
  let truncated = false;
  const rowCount = Math.max(0, dataEnd - dataStart + 1);
  for (let offset = 0; offset < rowCount; offset += 1) {
    const record: Record<string, string | number | boolean | null> = {};
    let hasValue = false;
    draft.forEach((col, index) => {
      const value = coerceValue(col.values[offset], columns[index].dataType);
      record[col.columnName] = value;
      if (value !== null) {
        hasValue = true;
      }
    });
    if (!hasValue) {
      continue;
    }
    if (rows.length >= EXCEL_DS_ROW_LIMIT) {
      truncated = true;
      break;
    }
    rows.push(record);
  }

  return {
    sheet: {
      sheetName,
      columns,
      rows,
      dbTableId: previous?.dbTableId,
      dsTableId: previous?.dsTableId,
    } as ExcelSyncSheet,
    truncated,
  };
};

export const extractExcelSheets = (
  workbook: ExcelWorkbookSnapshot,
  config: BlockOptions.ExcelDataSource,
) => {
  const selected = String(config.sheet || "").trim();
  const previous = config.tables || [];
  const sheets: ExcelSyncSheet[] = [];
  let truncated = false;
  sheetList(workbook).forEach((sheet) => {
    const sheetName = String(sheet.name || "").trim();
    if (selected && sheetName !== selected) {
      return;
    }
    const built = buildSheet(
      sheet,
      config,
      previous.find((table) => table.sheetName === sheetName),
    );
    if (!built) {
      return;
    }
    sheets.push(built.sheet);
    truncated = truncated || built.truncated;
  });
  return { sheets, truncated };
};

export const requestExcelSheets = (blockId: string) => {
  const requestId = `${blockId}-${Date.now()}-${Math.random()}`;
  return new Promise<string[]>((resolve) => {
    const finish = (sheets: string[]) => {
      window.clearTimeout(timer);
      window.removeEventListener(EXCEL_DS_SHEETS_RESULT_EVENT, onResult);
      resolve(sheets);
    };
    const onResult = (event: Event) => {
      const detail = (event as CustomEvent).detail || {};
      if (detail.requestId !== requestId) {
        return;
      }
      finish(Array.isArray(detail.sheets) ? detail.sheets : []);
    };
    const timer = window.setTimeout(() => finish([]), 1200);
    window.addEventListener(EXCEL_DS_SHEETS_RESULT_EVENT, onResult);
    window.dispatchEvent(
      new CustomEvent(EXCEL_DS_SHEETS_EVENT, {
        detail: { blockId, requestId },
      }),
    );
  });
};

export const requestExcelSelection = (blockId: string) => {
  const requestId = `${blockId}-${Date.now()}-${Math.random()}`;
  return new Promise<ExcelDsSelection | null>((resolve) => {
    const finish = (selection: ExcelDsSelection | null) => {
      window.clearTimeout(timer);
      window.removeEventListener(EXCEL_DS_SELECTION_RESULT_EVENT, onResult);
      resolve(selection);
    };
    const onResult = (event: Event) => {
      const detail = (event as CustomEvent).detail || {};
      if (detail.requestId !== requestId) {
        return;
      }
      finish(detail.selection || null);
    };
    const timer = window.setTimeout(() => finish(null), 1200);
    window.addEventListener(EXCEL_DS_SELECTION_RESULT_EVENT, onResult);
    window.dispatchEvent(
      new CustomEvent(EXCEL_DS_SELECTION_EVENT, {
        detail: { blockId, requestId },
      }),
    );
  });
};
