"""把 Excel 抽出的表写入 SQLite，并登记成图表可查询的数据源。

Excel 是数据来源。每次同步按工作表替换行数据；列名不变时保留原来的列 id，
已经绑到图表上的查询不会因为同步而失效。
"""
import re
import sqlite3
from typing import Any, Dict, List, Optional

from d_types import DbInput, Resp
from services import dbService, dsService
from services.dbService import sqliteService
from utils import fTime, id

ROW_LIMIT = 20000
# 与前端 toSqlName 一致：只保留字母、数字、下划线和常用汉字
_IDENT_RE = re.compile(r"[^0-9A-Za-z_\u4e00-\u9fff]+")
_RESERVED = {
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
}


def to_sql_name(raw: str, fallback: str) -> str:
    text = _IDENT_RE.sub("_", str(raw or "").strip())
    text = re.sub(r"_+", "_", text).strip("_")[:64]
    name = text or fallback
    if name[:1].isdigit():
        name = "c_" + name
    if name.upper() in _RESERVED:
        name = name + "_col"
    return name[:64]


def _find(items: Optional[List[Dict]], predicate):
    for item in items or []:
        if predicate(item):
            return item
    return None


def _unique_db_name(items: List[Dict], name: str, self_id: Optional[str]) -> str:
    base = (name or "").strip() or "Excel"
    owners = {item.get("name"): item.get("id") for item in items}
    candidate = base
    index = 2
    while True:
        owner = owners.get(candidate)
        if owner is None or owner == self_id:
            return candidate
        candidate = f"{base}_{index}"
        index += 1
        if index > 1000:
            return candidate


def _dedupe(name: str, used: set) -> str:
    candidate = name
    index = 2
    while candidate.lower() in used:
        candidate = f"{name}_{index}"
        index += 1
    used.add(candidate.lower())
    return candidate


def _coerce(value: Any, data_type: str):
    if value is None or value == "":
        return None
    if data_type == "number":
        if isinstance(value, bool):
            return int(value)
        try:
            number = float(value)
        except (TypeError, ValueError):
            return None
        if number.is_integer():
            return int(number)
        return number
    if data_type == "boolean":
        if isinstance(value, bool):
            return 1 if value else 0
        text = str(value).strip().lower()
        if text in ("1", "true", "yes", "是"):
            return 1
        if text in ("0", "false", "no", "否"):
            return 0
        return None
    return str(value)


def _sqlite_column_names(sqlite3_id: str, table_name: str) -> List[str]:
    conn = sqlite3.connect(sqliteService.get_sqlite3_path(sqlite3_id))
    with conn:
        cur = conn.cursor()
        cur.execute(f"PRAGMA table_info({table_name})")
        return [row[1] for row in cur.fetchall()]


def _replace_rows(sqlite3_id: str, table_name: str, columns: List[Dict], rows: List[Dict]):
    path = sqliteService.get_sqlite3_path(sqlite3_id)
    conn = sqlite3.connect(path)
    sql_names = [col["columnName"] for col in columns]
    with conn:
        cur = conn.cursor()
        cur.execute(f"DELETE FROM {table_name}")
        if not rows:
            return
        insert_names = ["P_INDEX"] + sql_names
        columns_sql = ", ".join(insert_names)
        placeholders = ", ".join(["?"] * len(insert_names))
        sql = f"INSERT INTO {table_name} ({columns_sql}) VALUES ({placeholders})"
        payload = []
        for index, row in enumerate(rows):
            values = [index + 1]
            for col in columns:
                values.append(_coerce(row.get(col["columnName"]), col["dataType"]))
            payload.append(tuple(values))
        cur.executemany(sql, payload)


def _find_ds(ds_items: List[Dict], ds_id: Optional[str], block_id: Optional[str]):
    if ds_id:
        found = _find(ds_items, lambda item: item.get("id") == ds_id)
        if found:
            return found
    if block_id and block_id != "new":
        return _find(ds_items, lambda item: item.get("excelBlockId") == block_id)
    return None


def _normalize_columns(raw_columns: List[Dict]) -> List[Dict]:
    used_display = {"id"}
    used_sql = {"id", "p_index"}
    columns = []
    for index, raw in enumerate(raw_columns or []):
        display = str((raw or {}).get("name") or "").strip() or f"C{index + 1}"
        display = _dedupe(display, used_display)
        column_name = str((raw or {}).get("columnName") or "").strip()
        column_name = _dedupe(
            to_sql_name(column_name or display, f"C{index + 1}"),
            used_sql,
        )
        data_type = (raw or {}).get("dataType")
        if data_type not in ("number", "string", "boolean", "date"):
            data_type = "string"
        col_type = (raw or {}).get("colType")
        if col_type not in ("dimension", "metric", "time"):
            col_type = "dimension"
        if col_type == "metric" and data_type != "number":
            col_type = "dimension"
        if col_type == "time" and data_type != "date":
            col_type = "dimension"
        column = {
            "name": display,
            "columnName": column_name,
            "dataType": data_type,
            "colType": col_type,
            "explicit": bool((raw or {}).get("explicit")),
        }
        if col_type == "metric":
            unit = str((raw or {}).get("unit") or "").strip()
            if unit:
                column["unit"] = unit
            precision = (raw or {}).get("precision")
            if precision is not None and precision != "":
                try:
                    column["precision"] = int(precision)
                except (TypeError, ValueError):
                    pass
        columns.append(column)
    _keep_one_role(columns)
    return columns


def _keep_one_role(columns: List[Dict]):
    def pick(kind: str):
        explicit = _find(
            columns,
            lambda col, target=kind: col.get("colType") == target and col.get("explicit")
            and (
                (target == "metric" and col.get("dataType") == "number")
                or (target == "time" and col.get("dataType") == "date")
            ),
        )
        if explicit:
            return explicit
        return _find(columns, lambda col, target=kind: col.get("colType") == target)

    metric = pick("metric")
    time_col = pick("time")
    for col in columns:
        if col.get("colType") == "metric" and col is not metric:
            col["colType"] = "dimension"
        if col.get("colType") == "time" and col is not time_col:
            col["colType"] = "dimension"
        if col.get("colType") != "metric":
            col.pop("unit", None)
            col.pop("precision", None)


def _ensure_database(db_items: List[Dict], db_id: Optional[str], sqlite3_id: Optional[str], name: str):
    db_item = _find(db_items, lambda item: item.get("id") == db_id) if db_id else None
    if db_item:
        db_item["name"] = _unique_db_name(db_items, name, db_item.get("id"))
        db_item["enable"] = True
        db_item["dbType"] = "fatsql"
        if not db_item.get("sqlite3Id"):
            db_item["sqlite3Id"] = sqlite3_id or id.new()
        if db_item.get("tables") is None:
            db_item["tables"] = []
        return db_item
    created = {
        "id": id.new(),
        "dbType": "fatsql",
        "name": _unique_db_name(db_items, name, None),
        "enable": True,
        "sqlite3Id": sqlite3_id or id.new(),
        "tables": [],
    }
    db_items.append(created)
    return created


def _sync_table(db_item: Dict, sheet: Dict, columns: List[Dict]):
    sqlite3_id = db_item["sqlite3Id"]
    tables = list(db_item.get("tables") or [])
    db_table_id = sheet.get("dbTableId")
    db_table = _find(tables, lambda item: item.get("id") == db_table_id) if db_table_id else None
    base_name = to_sql_name(str(sheet.get("sheetName") or "sheet"), "sheet")
    used_names = {
        str(item.get("tableName") or "").lower()
        for item in tables
        if not db_table or item.get("id") != db_table.get("id")
    }
    table_name = _dedupe(base_name, used_names)
    if not db_table:
        db_table = _find(tables, lambda item: item.get("tableName") == table_name)
    if not db_table:
        sqliteService.create_sqlite_db_table(sqlite3_id, table_name)
        db_table = {
            "id": id.new(),
            "tableName": table_name,
            "columns": [{
                "id": id.new(),
                "name": "ID",
                "dataType": "number",
                "autoCreate": True,
                "required": True,
                "primary": True,
            }],
        }
        tables.append(db_table)
    else:
        old_name = db_table.get("tableName")
        if old_name and old_name != table_name:
            sqliteService.update_sqlite_db_table_name(sqlite3_id, old_name, table_name)
        db_table["tableName"] = table_name
        sqliteService.create_sqlite_db_table(sqlite3_id, table_name)
    db_item["tables"] = tables

    meta_columns = list(db_table.get("columns") or [])
    id_column = _find(meta_columns, lambda col: str(col.get("name") or "").upper() == "ID")
    if not id_column:
        id_column = {
            "id": id.new(),
            "name": "ID",
            "dataType": "number",
            "autoCreate": True,
            "required": True,
            "primary": True,
        }
        meta_columns.insert(0, id_column)

    live_names = set(_sqlite_column_names(sqlite3_id, db_table["tableName"]))
    for col in columns:
        column_name = col["columnName"]
        existed = _find(meta_columns, lambda item, name=column_name: item.get("name") == name)
        if not existed:
            col_id = id.new()
            if column_name not in live_names:
                sqliteService.add_sqlite_db_table_col(
                    sqlite3_id,
                    db_table["tableName"],
                    DbInput.DbCol(
                        id=col_id,
                        dbId=db_item["id"],
                        dbTableId=db_table["id"],
                        name=column_name,
                        dataType=col["dataType"],
                        required=False,
                        autoCreate=False,
                    ),
                )
                live_names.add(column_name)
            meta_columns.append({
                "id": col_id,
                "name": column_name,
                "dataType": col["dataType"],
                "autoCreate": False,
                "required": False,
            })
            col["dbColumnId"] = col_id
        else:
            existed["dataType"] = col["dataType"]
            col["dbColumnId"] = existed.get("id")

    desired_names = {col["columnName"] for col in columns}
    kept_columns = []
    for meta in meta_columns:
        meta_name = str(meta.get("name") or "")
        if meta_name.upper() in ("ID", "P_INDEX") or meta_name in desired_names:
            kept_columns.append(meta)
            continue
        if meta_name in live_names:
            sqliteService.delete_sqlite_db_table_col(
                sqlite3_id,
                db_table["tableName"],
                meta_name,
            )
    db_table["columns"] = kept_columns

    rows = sheet.get("rows") or []
    if len(rows) > ROW_LIMIT:
        rows = rows[:ROW_LIMIT]
    _replace_rows(sqlite3_id, db_table["tableName"], columns, rows)
    return db_table, len(rows)


def _sync_ds_table(ds_item: Dict, sheet: Dict, db_table: Dict, columns: List[Dict], row_count: int):
    ds_tables = list(ds_item.get("tables") or [])
    ds_table = None
    if sheet.get("dsTableId"):
        ds_table = _find(ds_tables, lambda item: item.get("id") == sheet.get("dsTableId"))
    if not ds_table:
        ds_table = _find(ds_tables, lambda item: item.get("dbTableId") == db_table.get("id"))
    if not ds_table:
        ds_table = {
            "id": id.new(),
            "name": sheet.get("sheetName") or db_table.get("tableName"),
            "dbTableId": db_table.get("id"),
            "privateDbTable": True,
            "columns": [],
        }
        ds_tables.append(ds_table)
    ds_table["name"] = sheet.get("sheetName") or ds_table.get("name")
    ds_table["dbTableId"] = db_table.get("id")
    ds_table["privateDbTable"] = True

    db_columns = db_table.get("columns") or []
    id_db_col = _find(db_columns, lambda col: str(col.get("name") or "").upper() == "ID")
    old_ds_cols = ds_table.get("columns") or []
    next_cols = []
    result_columns = []
    if id_db_col:
        old_id = _find(old_ds_cols, lambda col: col.get("dbColumnId") == id_db_col.get("id"))
        next_cols.append({
            "id": old_id.get("id") if old_id else id.new(),
            "name": "ID",
            "dbColumnId": id_db_col.get("id"),
            "colType": "dimension",
        })
    for col in columns:
        db_column_id = col.get("dbColumnId")
        old = _find(old_ds_cols, lambda item, target=db_column_id: item.get("dbColumnId") == target)
        if not old:
            display_name = col["name"]
            old = _find(
                old_ds_cols,
                lambda item, target=display_name: item.get("name") == target and item.get("name") != "ID",
            )
        ds_col_id = old.get("id") if old else id.new()
        col_type = col["colType"]
        unit = col.get("unit")
        precision = col.get("precision")
        # 用户没在这次同步里改过的列，沿用数据源上已经设好的指标、时间和单位
        if old and not col.get("explicit"):
            old_type = old.get("colType")
            if old_type in ("dimension", "metric", "time"):
                col_type = old_type
            if col_type == "metric" and col["dataType"] != "number":
                col_type = "dimension"
            if col_type == "time" and col["dataType"] != "date":
                col_type = "dimension"
            unit = old.get("unit") if col_type == "metric" else None
            precision = old.get("precision") if col_type == "metric" else None
        col["colType"] = col_type
        if unit:
            col["unit"] = unit
        else:
            col.pop("unit", None)
        if precision is not None and col_type == "metric":
            col["precision"] = precision
        else:
            col.pop("precision", None)
        col["_dsColId"] = ds_col_id
    _keep_one_role(columns)
    for col in columns:
        db_column_id = col.get("dbColumnId")
        ds_col_id = col.get("_dsColId")
        ds_col = {
            "id": ds_col_id,
            "name": col["name"],
            "dbColumnId": db_column_id,
            "colType": col["colType"],
        }
        if col.get("unit"):
            ds_col["unit"] = col["unit"]
        if col.get("precision") is not None:
            ds_col["precision"] = col["precision"]
        next_cols.append(ds_col)
        result_columns.append({
            "name": col["name"],
            "columnName": col["columnName"],
            "dataType": col["dataType"],
            "colType": col["colType"],
            "unit": col.get("unit"),
            "precision": col.get("precision"),
            "dbColumnId": db_column_id,
            "dsColumnId": ds_col_id,
        })
    ds_table["columns"] = next_cols
    ds_item["tables"] = ds_tables
    return {
        "sheetName": sheet.get("sheetName"),
        "tableName": ds_table.get("name"),
        "dbTableId": db_table.get("id"),
        "dsTableId": ds_table.get("id"),
        "rowCount": row_count,
        "columns": result_columns,
    }


def _drop_removed_tables(db_item: Dict, ds_item: Dict, kept_ds_ids: set):
    ds_tables = ds_item.get("tables") or []
    removed = [table for table in ds_tables if table.get("id") not in kept_ds_ids]
    db_tables = list(db_item.get("tables") or [])
    removed_db_ids = set()
    for table in removed:
        db_table_id = table.get("dbTableId")
        db_table = _find(db_tables, lambda item, target=db_table_id: item.get("id") == target)
        if db_table and db_table.get("tableName"):
            sqliteService.delete_sqlite_db_table(db_item["sqlite3Id"], db_table["tableName"])
        if db_table_id:
            removed_db_ids.add(db_table_id)
    db_item["tables"] = [table for table in db_tables if table.get("id") not in removed_db_ids]
    ds_item["tables"] = [table for table in ds_tables if table.get("id") in kept_ds_ids]


def sync_excel_data_source(body: Dict):
    try:
        sheets = body.get("sheets") or []
        if not isinstance(sheets, list) or not sheets:
            return Resp.fail("errors.excel_data_source_no_table")
        prepared = []
        for sheet in sheets:
            if not isinstance(sheet, dict):
                continue
            columns = _normalize_columns(sheet.get("columns") or [])
            if not columns:
                continue
            rows = sheet.get("rows") if isinstance(sheet.get("rows"), list) else []
            prepared.append({
                "sheetName": str(sheet.get("sheetName") or "Sheet").strip() or "Sheet",
                "columns": columns,
                "rows": rows[:ROW_LIMIT],
                "dbTableId": sheet.get("dbTableId"),
                "dsTableId": sheet.get("dsTableId"),
                "truncated": len(rows) > ROW_LIMIT,
            })
        if not prepared:
            return Resp.fail("errors.excel_data_source_no_table")

        name = str(body.get("name") or "").strip() or "Excel"
        block_id = str(body.get("blockId") or "").strip()
        board_id = str(body.get("boardId") or "").strip()
        db_items = dbService.get_database_items()
        ds_items = dsService.get_ds_items()
        ds_item = _find_ds(ds_items, body.get("dsId"), block_id)
        db_id = ds_item.get("dbId") if ds_item else body.get("dbId")
        sqlite3_id = body.get("sqlite3Id")
        if ds_item and db_id:
            existed_db = _find(db_items, lambda item: item.get("id") == db_id)
            if existed_db and existed_db.get("sqlite3Id"):
                sqlite3_id = existed_db.get("sqlite3Id")
        db_item = _ensure_database(db_items, db_id, sqlite3_id, name)
        if not ds_item:
            ds_item = {
                "id": id.new(),
                "name": db_item["name"],
                "dbId": db_item["id"],
                "pagePrivate": False,
                "tables": [],
            }
            ds_items.append(ds_item)
        ds_item["name"] = db_item["name"]
        ds_item["dbId"] = db_item["id"]
        ds_item["pagePrivate"] = False
        if block_id:
            ds_item["excelBlockId"] = block_id
        block_path = [part for part in [board_id, block_id] if part]
        if block_path:
            ds_item["blockPath"] = block_path

        results = []
        kept_ds_ids = set()
        truncated = bool(body.get("truncated"))
        for sheet in prepared:
            db_table, row_count = _sync_table(db_item, sheet, sheet["columns"])
            synced = _sync_ds_table(ds_item, sheet, db_table, sheet["columns"], row_count)
            results.append(synced)
            kept_ds_ids.add(synced.get("dsTableId"))
            truncated = truncated or sheet["truncated"]

        if any(table.get("id") not in kept_ds_ids for table in (ds_item.get("tables") or [])):
            _drop_removed_tables(db_item, ds_item, kept_ds_ids)

        dbService.save_data_items(db_items)
        dsService.save_ds_items(ds_items)
        try:
            dbService.drop_db_pool(db_item["id"])
        except Exception:
            pass
        return Resp.ok({
            "dbId": db_item["id"],
            "dsId": ds_item["id"],
            "sqlite3Id": db_item.get("sqlite3Id"),
            "name": db_item.get("name"),
            "lastSyncAt": fTime.now(),
            "truncated": truncated,
            "tables": results,
        })
    except Exception as error:
        import traceback
        traceback.print_exc()
        return Resp.fail("errors.excel_data_source_sync_failed", detail=str(error))
