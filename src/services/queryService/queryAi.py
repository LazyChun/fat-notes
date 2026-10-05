"""用自然语言生成查询配置。

模型只负责按当前数据源结构起草 JSON，真正写回查询项之前会在这里
把表、列、函数和操作符收成查询面板能直接使用的配置。
"""
from __future__ import annotations

import json
import re
from typing import Any, Dict, List, Optional, Tuple

from pydantic import BaseModel, Field

from d_types import Resp
from locales import t as i18n_t
from utils.db import FILTER_VALUES_SPLIT

# 与前端 enums/func.ts 的 FUNC_TYPES 保持一致，避免生成面板无法展示的函数
FUNC_CATALOG: Dict[str, List[str]] = {
    "aggregate": ["sum", "avg", "min", "max", "count", "topk", "bottomk"],
    "range": [
        "changes",
        "rate",
        "delta",
        "quantile_over_time",
        "avg_over_time",
        "sum_over_time",
        "min_over_time",
        "max_over_time",
        "count_over_time",
        "first_over_time",
        "last_over_time",
    ],
    "instant": [
        "ln",
        "ceil",
        "clamp",
        "clamp_max",
        "clamp_min",
        "deg",
        "exp",
        "floor",
        "log10",
        "log2",
        "rad",
        "round",
        "scalar",
        "sgn",
        "sort",
        "sort_desc",
        "sqrt",
    ],
    "binary": [
        "__addition",
        "__subtraction",
        "__multiply_by",
        "__divide_by",
        "__modulo",
        "__exponent",
        "__equal_to",
        "__not_equal_to",
        "__greater_than",
        "__less_than",
        "__greater_or_equal",
        "__less_or_equal",
    ],
    "trigonometric": [
        "acos",
        "acosh",
        "asin",
        "asinh",
        "atan",
        "atanh",
        "cos",
        "cosh",
        "sin",
        "sinh",
        "tan",
        "tanh",
    ],
}

RANGE_VALUES = {"interval", "1m", "5m", "10m", "1h", "24h"}
VALUE_AGGS = {"none", "count", "sum", "avg", "min", "max"}
QUERY_TYPES = {"range", "instant"}
INTERVAL_UNITS = {"ms", "s", "m", "w", "M", "y"}
AGGREGATIONS = {
    "avg",
    "min",
    "max",
    "sum",
    "count",
    "first",
    "last",
    "median",
    "diff",
    "diffAbs",
    "percentDiff",
    "percentDiffAbs",
    "countNonNull",
    "maxDiff",
    "percentMaxDiff",
}
CONDITION_OPERATORS = {
    "largerThan",
    "lessThan",
    "equal",
    "notEqual",
    "largerThanEqual",
    "lessThanEqual",
    "empty",
}
K_AGGREGATES = {"VALUE", "SUM", "AVG", "MIN", "MAX", "COUNT"}

OPERATORS_BY_TYPE: Dict[str, List[str]] = {
    "number": [
        "equal",
        "largerThan",
        "lessThan",
        "contain",
        "notContain",
        "notEqual",
        "largerThanEqual",
        "lessThanEqual",
        "between",
    ],
    "string": ["equal", "contain", "notContain", "notEqual"],
    "date": [
        "equal",
        "largerThan",
        "lessThan",
        "notEqual",
        "largerThanEqual",
        "lessThanEqual",
        "between",
    ],
    "boolean": ["equal"],
    "entity": ["equal", "notEqual"],
    "tags": ["equal", "notEqual"],
}

OPERATOR_ALIASES = {
    "=": "equal",
    "==": "equal",
    "eq": "equal",
    "!=": "notEqual",
    "<>": "notEqual",
    "≠": "notEqual",
    ">": "largerThan",
    "<": "lessThan",
    ">=": "largerThanEqual",
    "<=": "lessThanEqual",
    "like": "contain",
    "contains": "contain",
    "notlike": "notContain",
    "notcontains": "notContain",
}


class SchemaColumn(BaseModel):
    id: str
    name: str = ""
    dbColumnName: str = ""
    colType: Optional[str] = None
    dataType: Optional[str] = None


class SchemaTable(BaseModel):
    id: str
    name: str = ""
    columns: List[SchemaColumn] = Field(default_factory=list)


class SiblingQuery(BaseModel):
    id: str
    refId: str


class GenerateQueryInput(BaseModel):
    prompt: str
    modelId: Optional[str] = None
    # metric | table | expression
    mode: str
    currentDsTableId: Optional[str] = None
    tables: List[SchemaTable] = Field(default_factory=list)
    siblings: List[SiblingQuery] = Field(default_factory=list)
    current: Optional[Dict[str, Any]] = None


def parse_model_json(text: str) -> Optional[Dict[str, Any]]:
    """从模型回复里取出 JSON 对象。允许被 markdown 代码块包住。"""
    raw = (text or "").strip()
    if not raw:
        return None
    fenced = re.search(r"```(?:json)?\s*([\s\S]*?)```", raw, re.IGNORECASE)
    if fenced:
        raw = fenced.group(1).strip()
    try:
        data = json.loads(raw)
        if isinstance(data, dict):
            return data
    except Exception:
        pass
    start = raw.find("{")
    end = raw.rfind("}")
    if start < 0 or end <= start:
        return None
    try:
        data = json.loads(raw[start : end + 1])
    except Exception:
        return None
    return data if isinstance(data, dict) else None


def _norm(value: Any) -> str:
    return re.sub(r"\s+", "", str(value or "")).strip().lower()


def _as_list(value: Any) -> List[Any]:
    if value is None:
        return []
    if isinstance(value, list):
        return value
    if isinstance(value, str) and value.strip():
        return [value]
    return []


def _warn(warnings: List[str], key: str, detail: str) -> None:
    text = str(detail or "").strip()
    if not text:
        return
    warnings.append(i18n_t(key, detail=text))


class _ColumnIndex:
    def __init__(self, table: SchemaTable):
        self.table = table
        self.columns = list(table.columns or [])

    def find(self, token: Any) -> Optional[SchemaColumn]:
        key = _norm(token)
        if not key:
            return None
        for col in self.columns:
            if _norm(col.id) == key:
                return col
        for col in self.columns:
            if _norm(col.name) == key or _norm(col.dbColumnName) == key:
                return col
        hits = [
            col
            for col in self.columns
            if key in _norm(col.name) or key in _norm(col.dbColumnName)
        ]
        if len(hits) == 1:
            return hits[0]
        return None


def _find_table(
    tables: List[SchemaTable],
    token: Any,
    current_id: Optional[str],
) -> Optional[SchemaTable]:
    key = _norm(token)
    if key:
        for table in tables:
            if _norm(table.id) == key:
                return table
        for table in tables:
            if _norm(table.name) == key:
                return table
        hits = [table for table in tables if key in _norm(table.name)]
        if len(hits) == 1:
            return hits[0]
        # 模型点了表名但没有对上，不再猜另一张表
        return None
    current = _norm(current_id)
    if current:
        for table in tables:
            if _norm(table.id) == current:
                return table
    if len(tables) == 1:
        return tables[0]
    return None


def _normalize_operator(raw: Any, data_type: Optional[str], warnings: List[str], label: str) -> str:
    text = str(raw or "").strip()
    op = OPERATOR_ALIASES.get(text, OPERATOR_ALIASES.get(_norm(text), text))
    op = OPERATOR_ALIASES.get(_norm(op), op)
    allowed = OPERATORS_BY_TYPE.get(data_type or "", OPERATORS_BY_TYPE["string"])
    if op not in allowed:
        _warn(warnings, "errors.query_ai_unknown_operator", f"{label} {text}")
        return allowed[0]
    return op


def _filter_value(operator: str, raw: Any) -> Optional[str]:
    if operator == "empty":
        return None
    if isinstance(raw, list):
        parts = [str(item).strip() for item in raw if str(item).strip()]
        if operator == "between":
            if len(parts) != 2:
                return None
            return FILTER_VALUES_SPLIT.join(parts)
        return FILTER_VALUES_SPLIT.join(parts) if parts else None
    if raw is None:
        return None
    text = str(raw).strip()
    if not text:
        return None
    if operator != "between":
        return text
    if FILTER_VALUES_SPLIT in text:
        parts = [part.strip() for part in text.split(FILTER_VALUES_SPLIT) if part.strip()]
    else:
        parts = [part.strip() for part in re.split(r"\s*(?:,|~|到|至)\s*", text) if part.strip()]
    if len(parts) != 2:
        return None
    return FILTER_VALUES_SPLIT.join(parts)


def _sanitize_filters(
    raw_filters: Any,
    index: _ColumnIndex,
    warnings: List[str],
) -> List[Dict[str, Any]]:
    filters: List[Dict[str, Any]] = []
    for item in _as_list(raw_filters):
        if not isinstance(item, dict):
            continue
        token = item.get("keyword") or item.get("column") or item.get("field") or item.get("name")
        col = index.find(token)
        label = str(token or "")
        if not col or not col.dbColumnName:
            _warn(warnings, "errors.query_ai_unknown_column", label)
            continue
        if col.colType == "metric" or col.name in ("ID", "id"):
            _warn(warnings, "errors.query_ai_unknown_column", col.name or label)
            continue
        operator = _normalize_operator(item.get("operator"), col.dataType, warnings, col.name or label)
        value = _filter_value(operator, item.get("value"))
        if operator != "empty" and not value:
            _warn(warnings, "errors.query_ai_empty_value", col.name or label)
            continue
        filters.append(
            {
                "keyword": col.dbColumnName,
                "operator": operator,
                "value": value,
            }
        )
    return filters


def _func_type(func_id: str) -> Optional[str]:
    for func_type, ids in FUNC_CATALOG.items():
        if func_id in ids:
            return func_type
    return None


def _sanitize_other_values(func_id: str, raw: Any) -> Dict[str, Any]:
    if not isinstance(raw, dict):
        raw = {}
    other: Dict[str, Any] = {}
    if func_id in ("topk", "bottomk"):
        agg = str(raw.get("kAggregate") or "VALUE").strip().upper()
        other["kAggregate"] = agg if agg in K_AGGREGATES else "VALUE"
    if func_id == "clamp":
        if raw.get("min") is not None:
            other["min"] = str(raw.get("min"))
        if raw.get("max") is not None:
            other["max"] = str(raw.get("max"))
    if func_id == "holt_winters":
        if raw.get("range") is not None:
            other["range"] = str(raw.get("range"))
        if raw.get("trend") is not None:
            other["trend"] = str(raw.get("trend"))
    if func_id == "predict_linear" and raw.get("predict") is not None:
        other["predict"] = str(raw.get("predict"))
    if func_id == "quantile_over_time" and raw.get("quantile") is not None:
        other["quantile"] = str(raw.get("quantile"))
    if "bool" in raw and func_id.startswith("__"):
        other["bool"] = bool(raw.get("bool"))
    return other


def _sanitize_funcs(
    raw_funcs: Any,
    index: _ColumnIndex,
    warnings: List[str],
) -> List[Dict[str, Any]]:
    funcs: List[Dict[str, Any]] = []
    for item in _as_list(raw_funcs):
        if not isinstance(item, dict):
            continue
        func_id = str(item.get("funcId") or item.get("func") or "").strip()
        func_type = _func_type(func_id)
        if not func_type:
            _warn(warnings, "errors.query_ai_unknown_func", func_id or str(item))
            continue
        dimension_ids: List[str] = []
        for token in _as_list(item.get("dimensionIds") or item.get("dimensions") or item.get("groupBy")):
            if isinstance(token, dict):
                token = token.get("dsColumnId") or token.get("id") or token.get("name")
            col = index.find(token)
            if not col or col.colType != "dimension":
                _warn(warnings, "errors.query_ai_unknown_column", str(token or ""))
                continue
            if col.id not in dimension_ids:
                dimension_ids.append(col.id)
        dimensions_type = str(item.get("dimensionsType") or "").strip()
        if dimensions_type not in ("all", "custom", "none"):
            dimensions_type = "custom" if dimension_ids else "none"
        if dimensions_type != "custom":
            dimension_ids = []
        value = item.get("value")
        value_text = None if value is None else str(value).strip()
        if func_type == "range":
            if value_text not in RANGE_VALUES:
                value_text = "interval"
        if func_id in ("topk", "bottomk") and not value_text:
            value_text = "10"
        funcs.append(
            {
                "funcId": func_id,
                "type": func_type,
                "dimensionsType": dimensions_type,
                "dimensionIds": dimension_ids,
                "value": value_text or None,
                "otherValues": _sanitize_other_values(func_id, item.get("otherValues")),
            }
        )
    return funcs


def _sanitize_order(
    raw_order: Any,
    index: _ColumnIndex,
    warnings: List[str],
) -> List[Dict[str, str]]:
    orders: List[Dict[str, str]] = []
    for item in _as_list(raw_order):
        if not isinstance(item, dict):
            continue
        col = index.find(item.get("colId") or item.get("column") or item.get("name"))
        if not col:
            _warn(warnings, "errors.query_ai_unknown_column", str(item.get("colId") or item.get("name") or ""))
            continue
        direction = str(item.get("direction") or "asc").strip().lower()
        if direction in ("desc", "descending", "降序"):
            direction = "desc"
        else:
            direction = "asc"
        orders.append({"colId": col.id, "direction": direction})
    return orders


def _optional_col(token: Any, index: _ColumnIndex, warnings: List[str]) -> Optional[str]:
    if token is None or str(token).strip() == "":
        return None
    col = index.find(token)
    if not col:
        _warn(warnings, "errors.query_ai_unknown_column", str(token))
        return None
    return col.id


def _sanitize_metric(
    data: Dict[str, Any],
    table: SchemaTable,
    warnings: List[str],
) -> Dict[str, Any]:
    index = _ColumnIndex(table)
    query_type = str(data.get("queryType") or "").strip()
    if query_type not in QUERY_TYPES:
        query_type = ""
    interval = data.get("interval")
    interval_value: Optional[int] = None
    if isinstance(interval, (int, float)) and not isinstance(interval, bool):
        interval_value = int(interval)
        if interval_value <= 0:
            interval_value = None
    interval_unit = str(data.get("intervalUnit") or "").strip()
    if interval_unit not in INTERVAL_UNITS:
        interval_unit = ""
    return {
        "mode": "metric",
        "summary": str(data.get("summary") or "").strip(),
        "dsTableId": table.id,
        "queryType": query_type or None,
        "interval": interval_value,
        "intervalUnit": interval_unit or None,
        "filters": _sanitize_filters(data.get("filters"), index, warnings),
        "funcs": _sanitize_funcs(data.get("funcs"), index, warnings),
    }


def _sanitize_table(
    data: Dict[str, Any],
    table: SchemaTable,
    warnings: List[str],
) -> Dict[str, Any]:
    index = _ColumnIndex(table)
    value_agg = str(data.get("valueAgg") or data.get("agg") or "none").strip().lower()
    agg_alias = {
        "average": "avg",
        "mean": "avg",
        "平均值": "avg",
        "求和": "sum",
        "计数": "count",
        "最小": "min",
        "最大值": "max",
        "最小值": "min",
    }
    value_agg = agg_alias.get(value_agg, value_agg)
    if value_agg not in VALUE_AGGS:
        value_agg = "none"
    groups: List[str] = []
    for token in _as_list(data.get("groups") or data.get("groupBy")):
        col_id = _optional_col(token, index, warnings)
        if col_id and col_id not in groups:
            groups.append(col_id)
    limit = data.get("limit")
    limit_value: Optional[int] = None
    if isinstance(limit, (int, float)) and not isinstance(limit, bool):
        limit_value = max(1, min(2000, int(limit)))
    value_col_id = _optional_col(data.get("valueColId") or data.get("valueField"), index, warnings)
    if value_agg in ("none", "sum", "avg", "min", "max") and value_col_id:
        value_col = next((col for col in table.columns if col.id == value_col_id), None)
        if value_col and value_col.dataType and value_col.dataType != "number":
            _warn(warnings, "errors.query_ai_unknown_column", value_col.name or value_col_id)
            value_col_id = None
    return {
        "mode": "table",
        "summary": str(data.get("summary") or "").strip(),
        "dsTableId": table.id,
        "filters": _sanitize_filters(data.get("filters"), index, warnings),
        "table": {
            "nameColId": _optional_col(data.get("nameColId") or data.get("nameField"), index, warnings),
            "valueColId": value_col_id,
            "valueAgg": value_agg,
            "groups": groups,
            "orderBy": _sanitize_order(data.get("orderBy"), index, warnings),
            "limit": limit_value,
        },
    }


def _sanitize_expression(
    data: Dict[str, Any],
    siblings: List[SiblingQuery],
    warnings: List[str],
) -> Optional[Dict[str, Any]]:
    expr_type = str(data.get("expressionType") or data.get("type") or "math").strip()
    if expr_type not in ("math", "condition"):
        expr_type = "math"
    ref_map = {_norm(item.refId): item.id for item in siblings if item.refId and item.id}
    math_value = str(data.get("mathValue") or "").strip()
    conditions: List[Dict[str, Any]] = []
    for raw_condition in _as_list(data.get("conditions")):
        if not isinstance(raw_condition, dict):
            continue
        items: List[Dict[str, Any]] = []
        for index, raw_item in enumerate(_as_list(raw_condition.get("items"))):
            if not isinstance(raw_item, dict):
                continue
            ref = _norm(raw_item.get("refId") or raw_item.get("queryRef") or raw_item.get("queryId"))
            query_id = ref_map.get(ref)
            if not query_id:
                _warn(warnings, "errors.query_ai_unknown_query_ref", str(raw_item.get("refId") or ""))
                continue
            relation = "when" if index == 0 or not items else str(raw_item.get("relation") or "and")
            if relation not in ("when", "and", "or"):
                relation = "and"
            if not items:
                relation = "when"
            aggregation = str(raw_item.get("aggregation") or "avg")
            if aggregation not in AGGREGATIONS:
                aggregation = "avg"
            operator = str(raw_item.get("operator") or "largerThan")
            operator = OPERATOR_ALIASES.get(operator, OPERATOR_ALIASES.get(_norm(operator), operator))
            if operator not in CONDITION_OPERATORS:
                operator = "largerThan"
            compare = raw_item.get("compareValue")
            sibling = next((item for item in siblings if item.id == query_id), None)
            items.append(
                {
                    "relation": relation,
                    "queryId": query_id,
                    "refId": sibling.refId if sibling else str(raw_item.get("refId") or ""),
                    "aggregation": aggregation,
                    "operator": operator,
                    "compareValue": None if compare is None or operator == "empty" else str(compare),
                }
            )
        if not items:
            continue
        conditions.append(
            {
                "items": items,
                "trueValue": _optional_text(raw_condition.get("trueValue")),
                "falseValue": _optional_text(raw_condition.get("falseValue")),
                "trueValueAggregation": _optional_agg(raw_condition.get("trueValueAggregation")),
                "falseValueAggregation": _optional_agg(raw_condition.get("falseValueAggregation")),
            }
        )
    if expr_type == "math" and not math_value:
        return None
    if expr_type == "condition" and not conditions:
        return None
    return {
        "mode": "expression",
        "summary": str(data.get("summary") or "").strip(),
        "expression": {
            "type": expr_type,
            "mathValue": math_value or None,
            "conditions": conditions,
        },
    }


def _optional_text(value: Any) -> Optional[str]:
    if value is None:
        return None
    text = str(value).strip()
    return text or None


def _optional_agg(value: Any) -> Optional[str]:
    text = str(value or "").strip()
    if text in AGGREGATIONS:
        return text
    return None


def sanitize_query_config(
    mode: str,
    data: Dict[str, Any],
    tables: List[SchemaTable],
    siblings: List[SiblingQuery],
    current_ds_table_id: Optional[str] = None,
) -> Tuple[Optional[Dict[str, Any]], Optional[str], Dict[str, Any]]:
    """把模型 JSON 收成可写回查询项的配置。失败时返回错误文案 key。"""
    warnings: List[str] = []
    query_mode = mode if mode in ("metric", "table", "expression") else "metric"
    if query_mode == "expression":
        payload = _sanitize_expression(data, siblings, warnings)
        if not payload:
            return None, "errors.query_ai_invalid_result", {}
        payload["warnings"] = warnings
        return payload, None, {}

    if not tables:
        return None, "errors.query_ai_schema_required", {}
    table = _find_table(
        tables,
        data.get("dsTableId") or data.get("table") or data.get("tableName"),
        current_ds_table_id,
    )
    if not table:
        named = str(data.get("dsTableId") or data.get("tableName") or "")
        return None, "errors.query_ai_unknown_table", {"detail": named or "-"}
    if query_mode == "table":
        payload = _sanitize_table(data, table, warnings)
    else:
        payload = _sanitize_metric(data, table, warnings)
    payload["warnings"] = warnings
    return payload, None, {}


def _schema_text(tables: List[SchemaTable]) -> str:
    rows: List[Dict[str, Any]] = []
    for table in tables:
        rows.append(
            {
                "id": table.id,
                "name": table.name,
                "columns": [
                    {
                        "id": col.id,
                        "name": col.name,
                        "dbColumnName": col.dbColumnName,
                        "colType": col.colType,
                        "dataType": col.dataType,
                    }
                    for col in table.columns
                ],
            }
        )
    return json.dumps(rows, ensure_ascii=False)


def _build_messages(body: GenerateQueryInput) -> Tuple[str, str]:
    mode = body.mode if body.mode in ("metric", "table", "expression") else "metric"
    if mode == "metric":
        shape = """{
  "summary": "一句话说明",
  "dsTableId": "数据表 id",
  "queryType": "range 或 instant",
  "interval": 15,
  "intervalUnit": "s|m|h 对应 ms/s/m/w/M/y",
  "filters": [{"keyword": "dbColumnName", "operator": "largerThan", "value": "18"}],
  "funcs": [{
    "funcId": "avg",
    "type": "aggregate",
    "dimensionsType": "custom",
    "dimensionIds": ["维度列 id"],
    "value": "",
    "otherValues": {}
  }]
}"""
        rules = """
- 分组（按某字段统计）写在聚合函数的 dimensionIds，只能使用 colType 为 dimension 的列，dimensionsType 用 custom。
- topk/bottomk 的 value 是 K，otherValues.kAggregate 取 VALUE、SUM、AVG、MIN、MAX、COUNT。VALUE 表示每个时间点按当前指标值取前 K；SUM/AVG 等表示先按时间范围汇总再选 TopK 序列。
- range 函数的 value 只能是 interval、1m、5m、10m、1h、24h。
- binary 函数的 value 是参与运算的标量。
- clamp 用 otherValues.min 和 otherValues.max。
- quantile_over_time 用 otherValues.quantile。
"""
    elif mode == "table":
        shape = """{
  "summary": "一句话说明",
  "dsTableId": "数据表 id",
  "nameColId": "名称项列 id",
  "valueColId": "值项列 id，valueAgg 为 count 时可省略",
  "valueAgg": "none|count|sum|avg|min|max",
  "groups": ["分组列 id"],
  "filters": [{"keyword": "dbColumnName", "operator": "equal", "value": "A"}],
  "orderBy": [{"colId": "列 id", "direction": "desc"}],
  "limit": 20
}"""
        rules = """
- valueAgg 为 sum/avg/min/max 时 valueColId 选数值列。
- limit 最大 2000。
"""
    else:
        shape = """{
  "summary": "一句话说明",
  "expressionType": "math 或 condition",
  "mathValue": "A + B",
  "conditions": [{
    "items": [{
      "relation": "when",
      "refId": "A",
      "aggregation": "avg",
      "operator": "largerThan",
      "compareValue": "10"
    }],
    "trueValue": "1",
    "falseValue": "0"
  }]
}"""
        rules = """
- mathValue 里的变量只能使用已有查询的 refId，例如 A、B。
- 条件的第一项 relation 必须是 when，之后用 and 或 or。
- aggregation 取 avg、min、max、sum、count、first、last、median、diff、diffAbs、percentDiff、percentDiffAbs、countNonNull、maxDiff、percentMaxDiff。
- operator 取 largerThan、lessThan、equal、notEqual、largerThanEqual、lessThanEqual、empty。
"""
    func_lines = [f"{func_type}: {', '.join(ids)}" for func_type, ids in FUNC_CATALOG.items()]
    sys_prompt = f"""你是查询配置生成器。根据用户的自然语言，为模式 {mode} 生成一份查询配置。
只返回一个 JSON 对象，不要 Markdown，不要解释。
summary 使用与用户描述相同的语言。
id、列名必须来自给定的数据表，不要编造。
过滤条件的 keyword 使用列的 dbColumnName，不要使用指标列，也不要使用名为 ID 的列。
operator 使用 equal、notEqual、largerThan、lessThan、largerThanEqual、lessThanEqual、contain、notContain、between。
between 的 value 写成 "最小值,最大值"。
实体或标签列如果不知道记录 id，不要生成过滤。
用户没提到的、当前配置里仍然合理的部分请保留。
函数只能使用下面的 funcId，type 必须与所属分类一致：
{chr(10).join(func_lines)}
JSON 结构：
{shape}
{rules}"""
    siblings = [{"id": item.id, "refId": item.refId} for item in body.siblings]
    current = body.current if isinstance(body.current, dict) else {}
    user_prompt = "\n".join(
        [
            f"模式: {mode}",
            f"当前数据表 id: {body.currentDsTableId or ''}",
            "数据表:",
            _schema_text(body.tables),
            "可引用查询:",
            json.dumps(siblings, ensure_ascii=False),
            "当前配置:",
            json.dumps(current, ensure_ascii=False)[:4000],
            "用户描述:",
            body.prompt.strip(),
        ]
    )
    return sys_prompt, user_prompt


async def generate_query_by_ai(body: GenerateQueryInput):
    prompt = (body.prompt or "").strip()
    if not prompt:
        return Resp.fail("errors.query_ai_prompt_required")
    if len(prompt) > 4000:
        prompt = prompt[:4000]
        body = body.model_copy(update={"prompt": prompt})
    mode = body.mode if body.mode in ("metric", "table", "expression") else "metric"
    if mode != "expression" and not body.tables:
        return Resp.fail("errors.query_ai_schema_required")

    from services.llmService.llmService import llm_provider

    sys_prompt, user_prompt = _build_messages(body)
    payload: Dict[str, Any] = {
        "modelId": (body.modelId or "").strip(),
        "sysPrompt": sys_prompt,
        "userPrompt": user_prompt,
    }
    try:
        result = await llm_provider(payload)
    except Exception as exc:
        return Resp.fail(str(exc))

    content = str((result or {}).get("content") or "")
    parsed = parse_model_json(content)
    if parsed is None:
        retry_payload = {
            **payload,
            "userPrompt": user_prompt
            + "\n\n你上一次的回复无法解析成 JSON。请只重新输出一个 JSON 对象。\n"
            + content[:2000],
        }
        try:
            result = await llm_provider(retry_payload)
        except Exception as exc:
            return Resp.fail(str(exc))
        content = str((result or {}).get("content") or "")
        parsed = parse_model_json(content)
    if parsed is None:
        return Resp.fail("errors.query_ai_invalid_result")

    sanitized, error, error_kwargs = sanitize_query_config(
        mode,
        parsed,
        body.tables,
        body.siblings,
        body.currentDsTableId,
    )
    if error or not sanitized:
        return Resp.fail(error or "errors.query_ai_invalid_result", **error_kwargs)
    return Resp.ok(sanitized)
