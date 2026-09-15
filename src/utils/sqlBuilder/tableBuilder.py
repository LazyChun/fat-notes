from d_types import QueryInput
from typing import List, Dict, Tuple, Union
from c_types import Data
from utils import arr

# ====== 公共工具 ======

# 根据数据源列id查找数据源列
def _find_ds_col(dsTable: Dict, dsColId: str):
    if not dsColId:
        return None
    dsCols = dsTable.get("columns") or []
    return arr.find(dsCols, lambda c: c.get("id") == dsColId)

# 根据 dsCol 反查 dbCol
def _find_db_col(dbTable: Dict, dsCol: Dict):
    if not dsCol:
        return None
    dbCols = dbTable.get("columns") or []
    return arr.find(dbCols, lambda c: c.get("id") == dsCol.get("dbColumnId"))


# 数据表查询过滤拼接 使用指定占位符
def _get_filters_where_clause_with_placeholder(filters: List[QueryInput.Filter], params: List, placeholder: str = "?"):
    from utils.db import FILTER_VALUES_SPLIT
    conditions = []
    if not filters:
        return conditions
    for filter_item in filters:
        field = filter_item.keyword
        operator = filter_item.operator
        value = filter_item.value
        if not value:
            continue
        if operator in ["equal", "notEqual"]:
            split_values = value.split(FILTER_VALUES_SPLIT)
            split_values = [v for v in split_values if v.strip() != ""]
            if not split_values:
                continue
            if len(split_values) == 1:
                op = "=" if operator == "equal" else "!="
                conditions.append(f"{field} {op} {placeholder}")
                params.append(split_values[0])
            else:
                op = "IN" if operator == "equal" else "NOT IN"
                placeholders = ", ".join([placeholder] * len(split_values))
                conditions.append(f"{field} {op} ({placeholders})")
                params.extend(split_values)
        elif operator == "largerThan":
            conditions.append(f"{field} > {placeholder}")
            params.append(value)
        elif operator == "lessThan":
            conditions.append(f"{field} < {placeholder}")
            params.append(value)
        elif operator == "largerThanEqual":
            conditions.append(f"{field} >= {placeholder}")
            params.append(value)
        elif operator == "lessThanEqual":
            conditions.append(f"{field} <= {placeholder}")
            params.append(value)
        elif operator == "contain":
            conditions.append(f"{field} LIKE {placeholder}")
            params.append(f"%{value}%")
        elif operator == "notContain":
            conditions.append(f"{field} NOT LIKE {placeholder}")
            params.append(f"%{value}%")
        elif operator == "between":
            if isinstance(value, list) and len(value) == 2:
                conditions.append(f"{field} BETWEEN {placeholder} AND {placeholder}")
                params.extend(value)
    return conditions


# 获取值项聚合sql片段 name: 数据库列名 agg: 聚合方式
def _get_value_agg_expr(dbColName: Union[str, None], agg: Union[str, None]) -> str:
    aggLower = (agg or "none").lower()
    if aggLower == "count":
        # count(*) 或 count(col)
        if dbColName:
            return f"COUNT(t.{dbColName})"
        return "COUNT(*)"
    if aggLower in ("sum", "avg", "min", "max"):
        if not dbColName:
            # 没有列时无法聚合
            return "NULL"
        return f"{aggLower.upper()}(t.{dbColName})"
    # none
    if dbColName:
        return f"t.{dbColName}"
    return "NULL"


class TableSqlBuilder:
    """数据表查询 SQL 构建器
    - 根据 TableConfig 生成 SELECT name, value, group1, group2 ...
    - 支持聚合 (none/count/sum/avg/min/max)
    - 支持分组列、过滤条件、时间范围(若数据源表存在时间列)、limit
    - 参数占位符可配置 默认 ? (sqlite)，mysql/postgres 传入 %s
    """

    def __init__(
        self,
        dsTable: Dict,
        dbTable: Dict,
        tableConfig: QueryInput.TableConfig,
        startTime: str,
        endTime: str,
        placeholder: str = "?",
    ):
        self.dsTable = dsTable
        self.dbTable = dbTable
        self.tableConfig = tableConfig
        self.startTime = startTime
        self.endTime = endTime
        self.placeholder = placeholder
        self.tableName = dbTable.get("tableName")

    def build(self) -> Tuple[str, List, List[Data.RowCol]]:
        tableConfig = self.tableConfig
        dsTable = self.dsTable
        dbTable = self.dbTable
        placeholder = self.placeholder

        # 名称列
        nameDsCol = _find_ds_col(dsTable, tableConfig.nameColId)
        nameDbCol = _find_db_col(dbTable, nameDsCol)
        # 值列
        valueDsCol = _find_ds_col(dsTable, tableConfig.valueColId)
        valueDbCol = _find_db_col(dbTable, valueDsCol)

        # 名称数据库列名
        nameDbColName = nameDbCol.get("name") if nameDbCol else None
        # 值数据库列名
        valueDbColName = valueDbCol.get("name") if valueDbCol else None

        # 分组列
        groupColIds = tableConfig.groups or []
        groupDsCols = []
        groupDbCols = []
        for colId in groupColIds:
            dsCol = _find_ds_col(dsTable, colId)
            dbCol = _find_db_col(dbTable, dsCol)
            if dsCol and dbCol:
                groupDsCols.append(dsCol)
                groupDbCols.append(dbCol)

        # 值聚合表达式
        valueAgg = tableConfig.valueAgg or "none"
        valueExpr = _get_value_agg_expr(valueDbColName, valueAgg)

        # SELECT 片段
        select_parts: List[str] = []
        # 名称
        if nameDbColName:
            select_parts.append(f"t.{nameDbColName} AS f_name")
        else:
            # 若未配置名称项，则直接用序号
            select_parts.append("NULL AS f_name")
        # 值
        select_parts.append(f"{valueExpr} AS f_value")
        # 分组列
        for gDb in groupDbCols:
            gName = gDb.get("name")
            select_parts.append(f"t.{gName} AS {gName}")

        # WHERE 片段
        where_parts: List[str] = []
        params: List = []

        # 尝试使用时间列过滤（若存在）
        dsCols = dsTable.get("columns") or []
        timeDsCol = arr.find(dsCols, lambda c: c.get("colType") == "time")
        timeDbCol = _find_db_col(dbTable, timeDsCol) if timeDsCol else None
        if timeDbCol and self.startTime and self.endTime:
            timeDbColName = timeDbCol.get("name")
            where_parts.append(f"t.{timeDbColName} >= {placeholder}")
            params.append(self.startTime)
            where_parts.append(f"t.{timeDbColName} <= {placeholder}")
            params.append(self.endTime)

        # 过滤条件
        filter_conds = _get_filters_where_clause_with_placeholder(
            tableConfig.filters or [], params, placeholder
        )
        where_parts = where_parts + filter_conds

        sql_parts: List[str] = []
        sql_parts.append("SELECT")
        sql_parts.append(",\n  ".join(select_parts))
        sql_parts.append(f"FROM {self.tableName} t")
        if where_parts:
            sql_parts.append("WHERE " + " AND ".join(where_parts))

        # GROUP BY：聚合时必须按 name + 分组列
        is_aggregated = valueAgg and valueAgg.lower() in ("count", "sum", "avg", "min", "max")
        if is_aggregated:
            group_by_cols: List[str] = []
            if nameDbColName:
                group_by_cols.append(f"t.{nameDbColName}")
            for gDb in groupDbCols:
                group_by_cols.append(f"t.{gDb.get('name')}")
            if group_by_cols:
                sql_parts.append("GROUP BY " + ", ".join(group_by_cols))

        # ORDER BY
        orderBy = tableConfig.orderBy or []
        order_by_parts: List[str] = []
        for ob in orderBy:
            dsCol = _find_ds_col(dsTable, ob.colId)
            dbCol = _find_db_col(dbTable, dsCol)
            if dbCol:
                direction = "DESC" if (ob.direction or "asc").lower() == "desc" else "ASC"
                order_by_parts.append(f"t.{dbCol.get('name')} {direction}")
        if order_by_parts:
            sql_parts.append("ORDER BY " + ", ".join(order_by_parts))
        elif nameDbColName:
            sql_parts.append(f"ORDER BY t.{nameDbColName} ASC")

        # LIMIT
        if tableConfig.limit and tableConfig.limit > 0:
            sql_parts.append(f"LIMIT {int(tableConfig.limit)}")

        sql = "\n".join(sql_parts)

        # 组装 rowCols
        rowCols: List[Data.RowCol] = []
        # 名称列（作为 x 轴） colType 使用 "time" 保证下游 Frame 协议兼容
        nameColDataType = "str"
        nameColDsId = ""
        nameColDbId = ""
        nameColDsName = ""
        nameColDbName = nameDbColName or ""
        if nameDsCol and nameDbCol:
            nameColDsId = nameDsCol.get("id")
            nameColDbId = nameDbCol.get("id")
            nameColDsName = nameDsCol.get("name")
            nameColDataType = nameDbCol.get("dataType") or "str"
        rowCols.append(
            Data.RowCol(
                name=nameColDsName or "name",
                dsColumnId=nameColDsId,
                colType="time",
                dataType=nameColDataType,
                dbColumnId=nameColDbId,
                dbColName=nameColDbName,
            )
        )
        # 值列（作为 metric）
        valueColDsId = ""
        valueColDbId = ""
        valueColDsName = "value"
        valueColDbName = valueDbColName or ""
        valueUnit = None
        valuePrecision = None
        if valueDsCol and valueDbCol:
            valueColDsId = valueDsCol.get("id")
            valueColDbId = valueDbCol.get("id")
            valueColDsName = valueDsCol.get("name")
            valueUnit = valueDsCol.get("unit")
            valuePrecision = valueDsCol.get("precision")
        # 聚合类型描述拼入名称
        if valueAgg and valueAgg.lower() != "none":
            valueColDsName = f"{valueAgg.lower()}({valueColDsName if valueColDsName else '*'})"
        rowCols.append(
            Data.RowCol(
                name=valueColDsName,
                dsColumnId=valueColDsId,
                colType="metric",
                dataType="number",
                dbColumnId=valueColDbId,
                dbColName=valueColDbName,
                unit=valueUnit,
                precision=valuePrecision,
            )
        )
        # 分组列
        for gDs, gDb in zip(groupDsCols, groupDbCols):
            rowCols.append(
                Data.RowCol(
                    name=gDs.get("name"),
                    dsColumnId=gDs.get("id"),
                    colType="dimension",
                    dataType=gDb.get("dataType") or "str",
                    dbColumnId=gDb.get("id"),
                    dbColName=gDb.get("name"),
                    dsEntity=gDs.get("dsEntity"),
                )
            )

        return sql, params, rowCols
