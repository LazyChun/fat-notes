from typing import Any, Dict, List, Optional, Set, TYPE_CHECKING, Union

from .base import BaseNodeExecutor
from ..core.models import NodeExecutionResult, ExecutionStatus
from ..context.execution_context import ExecutionContext
from d_types import DbInput, FilterInput
from services import dbService, dsService
from utils import arr, id as id_util
from utils.db import FILTER_VALUES_SPLIT

if TYPE_CHECKING:
    from c_types.Flow import DsRemoveNode, DsCondition, IfConditionItem


class DsDeleteExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "dsDelete"

    async def execute(self, node: "DsRemoveNode", context: ExecutionContext) -> NodeExecutionResult:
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

            scope = {**inputs, **inputs_by_name}

            ds_id = getattr(node, "dsId", None)
            ds_table_id = getattr(node, "dsTableId", None)
            if not ds_id or not ds_table_id:
                raise ValueError("dsId and dsTableId are required")

            conditions: List[Union["DsCondition", dict]] = getattr(node, "conditions", None) or []
            if not conditions:
                raise ValueError("conditions is empty")

            # Resolve DataSource
            ds_items = dsService.get_ds_items() or []
            ds_item = arr.find(ds_items, lambda item: item.get("id") == ds_id)
            if not ds_item:
                raise ValueError(f"DataSource not found: {ds_id}")
            
            db_id = ds_item.get("dbId")
            ds_tables = ds_item.get("tables") or []
            ds_table = arr.find(ds_tables, lambda t: t.get("id") == ds_table_id)
            if not ds_table:
                raise ValueError(f"DataSource table not found: {ds_table_id}")
            
            db_table_id = ds_table.get("dbTableId")

            # Resolve Database
            items = dbService.get_database_items() or []
            db_item = arr.find(items, lambda item: item.get("id") == db_id)
            if not db_item:
                raise ValueError(f"Database not found: {db_id}")

            db_table = arr.find(db_item.get("tables") or [], lambda t: t.get("id") == db_table_id)
            if not db_table:
                raise ValueError(f"Database table not found: {db_table_id}")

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

            group_sets: List[Set[int]] = []
            for group in conditions:
                group_sets.append(self._eval_group_ids(db_id, db_table_id, group, ds_col_map, scope, context))

            combine_logic = (getattr(node, "conditionsLogicOperation", None) or "and").lower()
            ids_set: Set[int]
            if not group_sets:
                ids_set = set()
            elif combine_logic == "or":
                ids_set = set()
                for s in group_sets:
                    ids_set |= s
            else:
                ids_set = set(group_sets[0])
                for s in group_sets[1:]:
                    ids_set &= s

            deleted_ids = sorted(ids_set)
            primary_keyword = self._get_primary_keyword(db_table)
            deleted_rows: List[Dict[str, Any]] = []
            if deleted_ids:
                deleted_rows = self._query_rows_by_ids(db_id, db_table_id, primary_keyword, deleted_ids)
            if deleted_ids:
                resp = dbService.delete_rows(
                    DbInput.DbTableRowsDelete(dbTableId=db_table_id, dbId=db_id, ids=deleted_ids)
                )
                if not isinstance(resp, dict) or not resp.get("isOk", False):
                    raise RuntimeError(resp.get("message") if isinstance(resp, dict) else "delete_rows failed")

            outputs = {
                "outputList": deleted_rows,
                "count": len(deleted_ids),
            }
            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs=outputs,
                inputs=dict(inputs_by_name) if inputs_by_name else inputs,
            )
        except Exception as e:
            return self.handle_error(e, node, context, inputs)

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
            raise ValueError("condition items is empty")

        if logic == "or":
            ids_set: Set[int] = set()
            for filter_item in filter_items:
                ids_set |= self._query_ids(db_id, db_table_id, [filter_item])
            return ids_set

        return self._query_ids(db_id, db_table_id, filter_items)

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
            raise ValueError(f"DataSource column not found: {ds_col_id}")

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

    def _read(self, obj: Any, key: str, default: Any = None) -> Any:
        if isinstance(obj, dict):
            return obj.get(key, default)
        return getattr(obj, key, default)

    def _map_operator(self, op: str) -> str:
        op = op.strip()
        mapping = {
            "greater": "largerThan",
            "less": "lessThan",
            "greaterOrEqual": "largerThanEqual",
            "lessOrEqual": "lessThanEqual",
        }
        return mapping.get(op, op)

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
            pagination = FilterInput.Pagination(pageSize=page_size, page=page)
            resp = dbService.query_db_table_data(
                DbInput.DbTableFilter(
                    pagination=pagination, items=filter_items, dbTableId=db_table_id, dbId=db_id
                )
            )
            if not isinstance(resp, dict) or not resp.get("isOk", False):
                raise RuntimeError(resp.get("message") if isinstance(resp, dict) else "query_db_table_data failed")

            data = resp.get("data") or {}
            rows = data.get("items") or []
            if not rows:
                break

            for row in rows:
                if not isinstance(row, dict):
                    continue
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

    def _query_rows_by_ids(
        self,
        db_id: str,
        db_table_id: str,
        primary_keyword: str,
        ids: List[int],
    ) -> List[Dict[str, Any]]:
        if not ids:
            return []

        ids_value = FILTER_VALUES_SPLIT.join([str(i) for i in ids])
        ids_filter = FilterInput.FilterItem(
            id=id_util.new(),
            keyword=str(primary_keyword),
            value=ids_value,
            operator="equal",
        )

        page = 1
        page_size = 200
        out_rows: List[Dict[str, Any]] = []

        while True:
            pagination = FilterInput.Pagination(pageSize=page_size, page=page)
            resp = dbService.query_db_table_data(
                DbInput.DbTableFilter(
                    pagination=pagination,
                    items=[ids_filter],
                    dbTableId=db_table_id,
                    dbId=db_id,
                )
            )
            if not isinstance(resp, dict) or not resp.get("isOk", False):
                raise RuntimeError(resp.get("message") if isinstance(resp, dict) else "query_db_table_data failed")

            data = resp.get("data") or {}
            rows = data.get("items") or []
            if not isinstance(rows, list) or not rows:
                break

            for r in rows:
                if isinstance(r, dict):
                    out_rows.append(r)

            if len(rows) < page_size:
                break
            page += 1

        return out_rows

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

