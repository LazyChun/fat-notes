from typing import Any, Dict, List, Optional, Set, TYPE_CHECKING, Union

from .base import BaseNodeExecutor
from ..core.models import NodeExecutionResult, ExecutionStatus
from ..context.execution_context import ExecutionContext
from d_types import DbInput, FilterInput
from services import dbService, dsService
from utils import arr, id as id_util

if TYPE_CHECKING:
    from c_types.Flow import DsUpdateNode, DsCondition, IfConditionItem


class DsUpdateExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "dsUpdate"

    async def execute(self, node: "DsUpdateNode", context: ExecutionContext) -> NodeExecutionResult:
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

            params = self._build_update_params(node, ds_col_map, scope, context)
            if not params:
                reasons: List[str] = []
                for col_update in getattr(node, "colsUpdate", None) or []:
                    ds_col_id = self._read(col_update, "dsColId", None)
                    raw_val = self._read(col_update, "value", None)
                    if not ds_col_id:
                        reasons.append("skip: missing dsColId")
                        continue
                    col = ds_col_map.get(str(ds_col_id))
                    if not col:
                        reasons.append(f"skip: dsColId {ds_col_id} not mapped")
                        continue
                    if bool(col.get("autoCreate")):
                        reasons.append(f"skip: autoCreate column {col.get('name') or col.get('tableColumnName')}")
                        continue
                    col_name = col.get("tableColumnName") or col.get("name")
                    if not col_name:
                        reasons.append(f"skip: empty col_name for dsColId {ds_col_id}")
                        continue
                    if raw_val is None or raw_val == "":
                        reasons.append(f"skip: empty value for {col_name}")
                        continue
                    resolved = self._resolve_operand(raw_val, scope, context)
                    if resolved is None or resolved == "":
                        reasons.append(f"skip: resolved empty for {col_name} from {raw_val}")
                        continue
                    reasons.append(f"unexpected: {col_name} should have been added")
                suffix = "; ".join(reasons) if reasons else "no colsUpdate items"
                raise ValueError(f"colsUpdate is empty ({suffix})")

            combine_logic = (getattr(node, "conditionsLogicOperation", None) or "and").lower()
            use_set_mode = self._needs_set_mode(combine_logic, conditions)

            ids_set: Set[int]
            if not use_set_mode:
                filter_items: List[FilterInput.FilterItem] = []
                for group in conditions:
                    raw_items = self._read(group, "items", []) or []
                    for it in raw_items:
                        filter_item = self._build_filter_item(it, ds_col_map, scope, context)
                        if filter_item is not None:
                            filter_items.append(filter_item)
                if not filter_items:
                    raise ValueError("condition items is empty")
                ids_set = self._query_ids(db_id, db_table_id, filter_items)
            else:
                group_sets: List[Set[int]] = []
                for group in conditions:
                    group_sets.append(self._eval_group_ids(db_id, db_table_id, group, ds_col_map, scope, context))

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

            updated_ids = sorted(ids_set)
            if updated_ids:
                for row_id in updated_ids:
                    resp = dbService.update_row(
                        DbInput.DbTableRowUpdate(id=int(row_id), dbTableId=db_table_id, dbId=db_id, params=params)
                    )
                    if not isinstance(resp, dict) or not resp.get("isOk", False):
                        raise RuntimeError(resp.get("message") if isinstance(resp, dict) else "update_row failed")

            output_list: List[Dict[str, Any]] = []
            for row_id in updated_ids:
                item: Dict[str, Any] = {"id": int(row_id)}
                item.update(params)
                output_list.append(item)

            outputs = {
                "outputList": output_list,
                "count": len(output_list),
            }
            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs=outputs,
                inputs=dict(inputs_by_name) if inputs_by_name else inputs,
            )
        except Exception as e:
            return self.handle_error(e, node, context, inputs)

    def _build_update_params(
        self,
        node: Any,
        col_map: Dict[str, Dict[str, Any]],
        scope: Dict[str, Any],
        context: ExecutionContext,
    ) -> Dict[str, Any]:
        params: Dict[str, Any] = {}
        for col_update in getattr(node, "colsUpdate", None) or []:
            ds_col_id = self._read(col_update, "dsColId", None)
            if not ds_col_id:
                continue

            col = col_map.get(str(ds_col_id))
            if not col:
                raise ValueError(f"DataSource column not found: {ds_col_id}")

            if bool(col.get("autoCreate")):
                continue

            col_name = col.get("tableColumnName") or col.get("name")
            if not col_name:
                continue

            raw_val = self._read(col_update, "value", None)
            if raw_val is None or raw_val == "":
                continue

            resolved = self._resolve_operand(raw_val, scope, context)
            if resolved is None or resolved == "":
                continue

            params[str(col_name)] = resolved

        return params

    def _needs_set_mode(self, combine_logic: str, conditions: List[Any]) -> bool:
        if (combine_logic or "and").lower() == "or":
            return True
        for group in conditions:
            logic = str(self._read(group, "logicOperation", "and") or "and").lower()
            if logic == "or":
                return True
        return False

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
                    pagination=pagination,
                    items=filter_items,
                    dbTableId=db_table_id,
                    dbId=db_id,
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
