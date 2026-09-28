from typing import Any, Dict, TYPE_CHECKING

from .base import BaseNodeExecutor
from ..core.models import NodeExecutionResult, ExecutionStatus
from ..context.execution_context import ExecutionContext
from d_types import DbInput
from services import dbService, dsService
from utils import arr
from locales import t as i18n_t

if TYPE_CHECKING:
    from c_types.Flow import DsAddNode


class DsAddExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "dsAdd"

    async def execute(self, node: "DsAddNode", context: ExecutionContext) -> NodeExecutionResult:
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
            ds_col_name_by_id: Dict[str, str] = {}
            for ds_col in ds_table.get("columns") or []:
                ds_c_id = ds_col.get("id")
                db_c_id = ds_col.get("dbColumnId")
                ds_c_name = ds_col.get("name")
                if ds_c_id and db_c_id:
                     db_col = db_col_by_id.get(str(db_c_id))
                     if db_col:
                          ds_col_map[str(ds_c_id)] = db_col
                if ds_c_id and ds_c_name:
                    ds_col_name_by_id[str(ds_c_id)] = str(ds_c_name)

            row: Dict[str, Any] = {}
            for col_update in getattr(node, "colsUpdate", None) or []:
                ds_col_id = self._read(col_update, "dsColId")
                if not ds_col_id:
                    continue

                col = ds_col_map.get(str(ds_col_id))
                if not col:
                    raise ValueError(i18n_t("errors.datasource_column_not_found", detail=ds_col_id))

                if bool(col.get("autoCreate")):
                    continue

                col_name = col.get("tableColumnName") or col.get("name")
                if not col_name:
                    continue

                raw_val = self._read(col_update, "value")
                if raw_val is None or raw_val == "":
                    ds_col_name = ds_col_name_by_id.get(str(ds_col_id))
                    candidates = [ds_col_name, str(col_name)]
                    filled = False
                    for cand in candidates:
                        if not cand:
                            continue
                        if cand in inputs:
                            v = inputs.get(cand)
                            if v is None:
                                continue
                            if isinstance(v, str) and v == "":
                                continue
                            row[str(col_name)] = v
                            filled = True
                            break
                    if not filled:
                        continue

                resolved = self._resolve_operand(raw_val, inputs, context)
                if resolved is None:
                    continue
                if isinstance(resolved, str) and resolved == "":
                    continue
                row[str(col_name)] = resolved

            if not row:
                raise ValueError(i18n_t("errors.colsupdate_is_empty"))

            resp = dbService.add_rows(
                DbInput.DbTableRowsAdd(
                    dbTableId=db_table_id,
                    dbId=db_id,
                    newItems=[row],
                    targetRowId=None,
                    insertType=None,
                )
            )
            if not isinstance(resp, dict) or not resp.get("isOk", False):
                raise RuntimeError(resp.get("message") if isinstance(resp, dict) else "add_rows failed")

            resp_data = resp.get("data")
            inserted_ids = []
            if isinstance(resp_data, dict):
                inserted_ids = resp_data.get("ids", [])

            output_list = []
            
            # Construct output item from the inserted row
            out_item = row.copy()
            
            # Add ID if available
            if isinstance(inserted_ids, list) and len(inserted_ids) > 0:
                out_item["id"] = inserted_ids[0]
            
            output_list.append(out_item)

            outputs = {
                "outputList": output_list,
                "rowNum": 1
            }
            
            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs=outputs,
                inputs=dict(inputs_by_name) if inputs_by_name else inputs,
            )
        except Exception as e:
            return self.handle_error(e, node, context, inputs)

    def _read(self, obj: Any, key: str, default: Any = None) -> Any:
        if isinstance(obj, dict):
            return obj.get(key, default)
        return getattr(obj, key, default)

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
