from typing import Any, Dict, List, Optional, Set, TYPE_CHECKING, Union

from .base import BaseNodeExecutor
from ..core.models import NodeExecutionResult, ExecutionStatus
from ..context.execution_context import ExecutionContext
from d_types import DbInput, FilterInput
from services import dbService, dsService
from utils import arr, id as id_util
from utils.db import FILTER_VALUES_SPLIT
from locales import t as i18n_t

if TYPE_CHECKING:
    from c_types.Flow import DsQueryNode, DsCondition, IfConditionItem, DsColSort, DsQueryCol


class DsQueryExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "dsQuery"

    async def execute(self, node: "DsQueryNode", context: ExecutionContext) -> NodeExecutionResult:
        inputs: Dict[str, Any] = {}
        try:
            inputs = self.prepare_inputs(node, context)
            inputs_by_name: Dict[str, Any] = {}
            for p in getattr(node, "inParams", None) or []:
                p_id = getattr(p, "id", None)
                p_name = getattr(p, "name", None)
                if not p_name:
                    continue
                if p_id is not None and p_id in inputs:
                    inputs_by_name[str(p_name)] = inputs[p_id]
                    continue
                if str(p_name) in inputs:
                    inputs_by_name[str(p_name)] = inputs[str(p_name)]

            ds_id = getattr(node, "dsId", None)
            ds_table_id = getattr(node, "dsTableId", None)
            if not ds_id or not ds_table_id:
                raise ValueError(i18n_t("errors.dsid_and_dstableid_are_required"))

            limit_raw = getattr(node, "limit", 100)
            try:
                limit = int(limit_raw)
            except Exception:
                raise ValueError(i18n_t("errors.limit_must_be_a_number"))
            if limit <= 0:
                outputs = {
                    "outputList": [],
                    "count": 0
                }
                return NodeExecutionResult(
                    status=ExecutionStatus.SUCCESS,
                    outputs=outputs,
                    inputs=inputs,
                )

            conditions: List[Union["DsCondition", dict]] = getattr(node, "conditions", None) or []
            combine_logic = (getattr(node, "conditionsLogicOperation", None) or "and").lower()

            sorts: List[Union["DsColSort", dict]] = getattr(node, "sorts", None) or []
            query_cols: List[Union["DsQueryCol", dict]] = getattr(node, "queryCols", None) or []

            # Resolve DataSource
            ds_items = dsService.get_ds_items() or []
            ds_item = arr.find(ds_items, lambda item: item.get("id") == ds_id)
            if not ds_item:
                raise ValueError(i18n_t("errors.datasource_not_found", detail=ds_id))
            
            db_id = ds_item.get("dbId")
            ds_tables = ds_item.get("tables") or []
            ds_table = arr.find(ds_tables, lambda t: t.get("id") == ds_table_id)
            if not ds_table:
                raise ValueError(i18n_t("errors.datasource_table_not_found", detail=ds_table_id))
            
            db_table_id = ds_table.get("dbTableId")

            # Resolve Database
            items = dbService.get_database_items() or []
            db_item = arr.find(items, lambda item: item.get("id") == db_id)
            if not db_item:
                raise ValueError(i18n_t("errors.database_not_found_2", detail=db_id))

            db_table = arr.find(db_item.get("tables") or [], lambda t: t.get("id") == db_table_id)
            if not db_table:
                raise ValueError(i18n_t("errors.database_table_not_found", detail=db_table_id))

            # Map DbColumns by ID
            db_col_by_id: Dict[str, Dict[str, Any]] = {}
            for col in db_table.get("columns") or []:
                col_id = col.get("id") if isinstance(col, dict) else None
                if col_id:
                    db_col_by_id[str(col_id)] = col
            
            # Map DsColumns to DbColumns
            ds_col_map: Dict[str, Dict[str, Any]] = {}
            for ds_col in ds_table.get("columns") or []:
                ds_c_id = ds_col.get("id")
                db_c_id = ds_col.get("dbColumnId")
                if ds_c_id and db_c_id:
                     db_col = db_col_by_id.get(str(db_c_id))
                     if db_col:
                          ds_col_map[str(ds_c_id)] = db_col

            primary_keyword = self._get_primary_keyword(db_table)

            sort_keyword: Optional[str] = None
            sort_order: Optional[str] = None
            if sorts:
                sort_keyword, sort_order = self._map_sort(sorts[0], ds_col_map)

            page = 1
            page_size = limit

            use_set_mode = self._needs_set_mode(combine_logic, conditions)

            count: int = 0
            rows: List[Dict[str, Any]] = []

            if not conditions:
                resp = self._query_rows(db_id, db_table_id, [], page, page_size, sort_keyword, sort_order)
                count, rows = self._unwrap_query_result(resp)
            elif not use_set_mode:
                filter_items: List[FilterInput.FilterItem] = []
                for group in conditions:
                    raw_items = self._read(group, "items", []) or []
                    for it in raw_items:
                        filter_item = self._build_filter_item(it, ds_col_map, inputs, context)
                        if filter_item is not None:
                            filter_items.append(filter_item)

                resp = self._query_rows(db_id, db_table_id, filter_items, page, page_size, sort_keyword, sort_order)
                count, rows = self._unwrap_query_result(resp)
            else:
                group_sets: List[Set[int]] = []
                for group in conditions:
                    group_sets.append(self._eval_group_ids(db_id, db_table_id, group, ds_col_map, inputs, context))

                if not group_sets:
                    count = 0
                    rows = []
                else:
                    ids_set: Set[int]
                    if combine_logic == "or":
                        ids_set = set()
                        for s in group_sets:
                            ids_set |= s
                    else:
                        ids_set = set(group_sets[0])
                        for s in group_sets[1:]:
                            ids_set &= s

                    count = len(ids_set)
                    if not ids_set:
                        rows = []
                    else:
                        ids_value = FILTER_VALUES_SPLIT.join([str(i) for i in sorted(ids_set)])
                        ids_filter = FilterInput.FilterItem(
                            id=id_util.new(),
                            keyword=str(primary_keyword),
                            value=ids_value,
                            operator="equal",
                        )
                        resp = self._query_rows(
                            db_id, db_table_id, [ids_filter], page, page_size, sort_keyword, sort_order
                        )
                        _, rows = self._unwrap_query_result(resp)

            if rows and len(sorts) > 1:
                rows = self._apply_secondary_sorts(rows, sorts[1:], ds_col_map)

            if rows and query_cols:
                rows = self._apply_query_cols(rows, query_cols, ds_col_map, primary_keyword)

            outputs = {
                "outputList": rows,
                "count": int(count)
            }
            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs=outputs,
                inputs=dict(inputs_by_name) if inputs_by_name else inputs,
            )
        except Exception as e:
            return self.handle_error(e, node, context, inputs)

    def _needs_set_mode(self, combine_logic: str, conditions: List[Any]) -> bool:
        if (combine_logic or "and").lower() == "or":
            return True
        for group in conditions:
            logic = str(self._read(group, "logicOperation", "and") or "and").lower()
            if logic == "or":
                return True
        return False

    def _query_rows(
        self,
        db_id: str,
        db_table_id: str,
        filter_items: List[FilterInput.FilterItem],
        page: int,
        page_size: int,
        sort_keyword: Optional[str],
        sort_order: Optional[str],
    ) -> Any:
        pagination = FilterInput.Pagination(pageSize=page_size, page=page, sort=sort_keyword, order=sort_order)
        return dbService.query_db_table_data(
            DbInput.DbTableFilter(
                pagination=pagination,
                items=filter_items,
                dbTableId=db_table_id,
                dbId=db_id,
            )
        )

    def _unwrap_query_result(self, resp: Any) -> tuple[int, List[Dict[str, Any]]]:
        if not isinstance(resp, dict) or not resp.get("isOk", False):
            raise RuntimeError(resp.get("message") if isinstance(resp, dict) else "query_db_table_data failed")
        data = resp.get("data") or {}
        count = data.get("count") or 0
        rows = data.get("items") or []
        if not isinstance(rows, list):
            rows = []
        out_rows: List[Dict[str, Any]] = []
        for r in rows:
            if isinstance(r, dict):
                out_rows.append(r)
        return int(count), out_rows

    def _eval_group_ids(
        self,
        db_id: str,
        db_table_id: str,
        group: Union["DsCondition", dict],
        col_map: Dict[str, Dict[str, Any]],
        scope: Dict[str, Any],
        context: ExecutionContext,
    ) -> Set[int]:
        logic = str(self._read(group, "logicOperation", "and") or "and").lower()
        raw_items: List[Union["IfConditionItem", dict]] = self._read(group, "items", []) or []
        filter_items: List[FilterInput.FilterItem] = []
        for it in raw_items:
            filter_item = self._build_filter_item(it, col_map, scope, context)
            if filter_item is not None:
                filter_items.append(filter_item)

        if not filter_items:
            raise ValueError(i18n_t("errors.condition_items_is_empty"))

        if logic == "or":
            ids_set: Set[int] = set()
            for filter_item in filter_items:
                ids_set |= self._query_ids(db_id, db_table_id, [filter_item])
            return ids_set

        return self._query_ids(db_id, db_table_id, filter_items)

    def _query_ids(
        self,
        db_id: str,
        db_table_id: str,
        filter_items: List[FilterInput.FilterItem],
    ) -> Set[int]:
        page = 1
        page_size = 200
        ids_set: Set[int] = set()

        while True:
            resp = self._query_rows(db_id, db_table_id, filter_items, page, page_size, None, None)
            _, rows = self._unwrap_query_result(resp)
            if not rows:
                break

            for row in rows:
                row_id = row.get("id")
                if row_id is None:
                    row_id = row.get("ID")
                if row_id is None:
                    continue
                try:
                    ids_set.add(int(row_id))
                except Exception:
                    continue

            if len(rows) < page_size:
                break
            page += 1

        return ids_set

    def _build_filter_item(
        self,
        item: Union["IfConditionItem", dict],
        col_map: Dict[str, Dict[str, Any]],
        scope: Dict[str, Any],
        context: ExecutionContext,
    ) -> Optional[FilterInput.FilterItem]:
        ds_col_id = self._read(item, "value", None)
        if ds_col_id is None or ds_col_id == "":
            return None

        compare_value = self._read(item, "compareValue", None)
        if compare_value is None or compare_value == "":
            return None

        col = col_map.get(str(ds_col_id))
        if not col:
            raise ValueError(i18n_t("errors.datasource_column_not_found", detail=ds_col_id))

        keyword = col.get("tableColumnName") or col.get("name")
        if not keyword:
            return None

        op = self._read(item, "operation", None) or "equal"
        operator = self._map_operator(str(op))

        resolved = self._resolve_operand(compare_value, scope, context)
        if resolved is None or resolved == "":
            return None

        return FilterInput.FilterItem(
            id=id_util.new(),
            keyword=str(keyword),
            value=str(resolved),
            operator=operator,
        )

    def _resolve_operand(self, raw: Any, scope: Dict[str, Any], context: ExecutionContext) -> Any:
        if raw is None:
            return None
        if not isinstance(raw, str):
            return raw

        text = raw.strip()
        if text.startswith("$") and not text.startswith("${") and len(text) > 1:
            key = text[1:]
            if key in scope:
                return scope[key]
            val = context.get_variable(key)
            if val is not None:
                return val

        return context.resolve_value(text)

    def _map_operator(self, op: str) -> str:
        op = op.strip()
        mapping = {
            "greater": "largerThan",
            "less": "lessThan",
            "greaterOrEqual": "largerThanEqual",
            "lessOrEqual": "lessThanEqual",
        }
        return mapping.get(op, op)

    def _read(self, obj: Any, key: str, default: Any = None) -> Any:
        if isinstance(obj, dict):
            return obj.get(key, default)
        return getattr(obj, key, default)

    def _map_sort(self, sort_item: Any, col_map: Dict[str, Dict[str, Any]]) -> tuple[Optional[str], Optional[str]]:
        ds_col_id = self._read(sort_item, "dsColId", None)
        if not ds_col_id:
            return None, None
        col = col_map.get(str(ds_col_id))
        if not col:
            raise ValueError(i18n_t("errors.datasource_column_not_found", detail=ds_col_id))
        keyword = col.get("tableColumnName") or col.get("name")
        if not keyword:
            return None, None
        order = (self._read(sort_item, "sort", None) or "asc").lower()
        if order not in ["asc", "desc"]:
            order = "asc"
        return str(keyword), order

    def _apply_secondary_sorts(
        self,
        rows: List[Dict[str, Any]],
        sorts: List[Any],
        col_map: Dict[str, Dict[str, Any]],
    ) -> List[Dict[str, Any]]:
        if not rows:
            return rows

        mapped: List[tuple[str, str]] = []
        for s in sorts:
            keyword, order = self._map_sort(s, col_map)
            if keyword:
                mapped.append((keyword, order or "asc"))

        if not mapped:
            return rows

        out = list(rows)
        for keyword, order in reversed(mapped):
            reverse = order == "desc"

            def key_func(r: Dict[str, Any]) -> tuple[int, Any]:
                v = self._get_row_value(r, keyword)
                return (1, None) if v is None else (0, v)

            out.sort(key=key_func, reverse=reverse)
        return out

    def _get_row_value(self, row: Dict[str, Any], keyword: str) -> Any:
        if keyword in row:
            return row.get(keyword)
        lower = keyword.lower()
        if lower in row:
            return row.get(lower)
        upper = keyword.upper()
        if upper in row:
            return row.get(upper)
        return None

    def _apply_query_cols(
        self,
        rows: List[Dict[str, Any]],
        query_cols: List[Any],
        col_map: Dict[str, Dict[str, Any]],
        primary_keyword: str,
    ) -> List[Dict[str, Any]]:
        keywords: List[str] = []
        seen: Set[str] = set()
        for qc in query_cols:
            ds_col_id = self._read(qc, "dsColId", None)
            if not ds_col_id:
                continue
            col = col_map.get(str(ds_col_id))
            if not col:
                raise ValueError(i18n_t("errors.datasource_column_not_found", detail=ds_col_id))
            keyword = col.get("tableColumnName") or col.get("name")
            if not keyword:
                continue
            k = str(keyword)
            if k not in seen:
                seen.add(k)
                keywords.append(k)

        if not keywords:
            return rows

        out: List[Dict[str, Any]] = []
        for row in rows:
            new_row: Dict[str, Any] = {}

            if "id" in row:
                new_row["id"] = row.get("id")
            if "ID" in row and "id" not in new_row:
                new_row["ID"] = row.get("ID")
            if primary_keyword in row and primary_keyword not in new_row:
                new_row[primary_keyword] = row.get(primary_keyword)

            for k in keywords:
                v = self._get_row_value(row, k)
                if v is not None or k in row:
                    new_row[k] = v

            out.append(new_row)
        return out

    def _get_primary_keyword(self, db_table: Dict[str, Any]) -> str:
        cols = db_table.get("columns") or []
        primary = arr.find(cols, lambda c: isinstance(c, dict) and c.get("primary") is True)
        if primary:
            keyword = primary.get("tableColumnName") or primary.get("name")
            if keyword:
                return str(keyword)
        for c in cols:
            if not isinstance(c, dict):
                continue
            name = c.get("tableColumnName") or c.get("name")
            if str(name).upper() == "ID":
                return str(name)
        return "id"
