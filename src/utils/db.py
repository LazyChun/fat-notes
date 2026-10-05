import sqlite3
from d_types import DbInput,FilterInput,QueryInput
from typing import List,Union,Tuple,Dict
from utils import arr, time,id
from locales import t as i18n_t

FILTER_VALUES_SPLIT = "$[^_^]$_FatLC"


def _between_parts(value) -> List[str]:
    """区间过滤的值可以是二元列表，或用过滤分隔符拼成的字符串。"""
    if isinstance(value, list):
        parts = value
    else:
        parts = str(value or "").split(FILTER_VALUES_SPLIT)
    return [str(part).strip() for part in parts if str(part).strip()]


# 将查询转化为sql语句
def filter_to_sql(tableName: str, pagination: FilterInput.Pagination, items: List[FilterInput.FilterItem],sortByPIndex = False) -> Tuple[str, str, List[Union[str, int, float]]]:
    # 基础查询
    sql = f"SELECT * FROM {tableName}"
    count_sql = f"SELECT COUNT(*) FROM {tableName}"  # 用于统计总条数的 SQL
    params = []
    
    # 处理过滤条件
    if items:
        conditions = []
        for item in items:
            field = item.keyword
            operator = item.operator
            value = item.value
            if not value:
                continue
            # 处理 equal 和 notEqual 的多值逻辑
            if operator in ["equal", "notEqual"]:
                split_values = value.split(FILTER_VALUES_SPLIT)
                # 过滤掉空字符串（根据需求可选）
                split_values = [v for v in split_values if v.strip() != ""]
                if not split_values:  # 分割后无有效值则跳过
                    continue
                # 根据值数量生成不同条件
                if len(split_values) == 1:
                    op = "=" if operator == "equal" else "!="
                    conditions.append(f"{field} {op} ?")
                    params.append(split_values[0])
                else:
                    op = "IN" if operator == "equal" else "NOT IN"
                    placeholders = ', '.join(['?'] * len(split_values))
                    conditions.append(f"{field} {op} ({placeholders})")
                    params.extend(split_values)
            # 其他操作符保持原有逻辑
            elif operator == "largerThan":
                conditions.append(f"{field} > ?")
                params.append(value)
            elif operator == "lessThan":
                conditions.append(f"{field} < ?")
                params.append(value)
            elif operator == "largerThanEqual":
                conditions.append(f"{field} >= ?")
                params.append(value)
            elif operator == "lessThanEqual":
                conditions.append(f"{field} <= ?")
                params.append(value)
            elif operator == "contain":
                conditions.append(f"{field} LIKE ?")
                params.append(f"%{value}%")
            elif operator == "notContain":
                conditions.append(f"{field} NOT LIKE ?")
                params.append(f"%{value}%")
            elif operator == "between":
                between_parts = _between_parts(value)
                if len(between_parts) != 2:
                    raise ValueError(i18n_t("errors.between_operator_requires_a_list_of_two_values"))
                conditions.append(f"{field} BETWEEN ? AND ?")
                params.extend(between_parts)
        
        where_clause = " AND ".join(conditions)
        if where_clause:
            sql += f" WHERE {where_clause}"
            count_sql += f" WHERE {where_clause}"
    
    # 处理排序（仅适用于主查询）
    if pagination.sort and pagination.order:
        order_direction = "ASC" if pagination.order.lower() == "asc" else "DESC"
        sql += f" ORDER BY {pagination.sort} {order_direction}" +   ", P_INDEX DESC" if sortByPIndex else ""
    else:
        if sortByPIndex:
          # 默认采用p_index 排序
          sql += " ORDER BY P_INDEX DESC"

    # 处理分页（仅适用于主查询）
    if pagination:
        offset = (pagination.page - 1) * pagination.pageSize
        sql += " LIMIT ? OFFSET ?"
        params.extend([pagination.pageSize, offset])
    
    return sql, count_sql, params


def search_items_to_sql(tableName: str,
                       pagination: FilterInput.Pagination,
                       cols: List[str],
                       searchText: str) -> Tuple[str, list, str, list]:
    # 参数校验
    if not cols:
        raise ValueError(i18n_t("errors.select_at_least_one_search_column"))

    # 转义特殊字符（保持SQLite兼容）
    escaped_text = searchText.replace("%", r"\%").replace("_", r"\_")
    search_pattern = f"%{escaped_text}%"

    # 构建公共WHERE条件（使用?作为占位符）
    conditions = " OR ".join([f"`{col}` LIKE ?" for col in cols])  # 修改为?
    where_clause = f"WHERE ({conditions})"

    # ===== 构建数据查询SQL =====
    # 处理排序
    order_clause = ""
    if pagination.sort:
        order_dir = pagination.order.upper() if pagination.order else "ASC"
        order_dir = order_dir if order_dir in ("ASC", "DESC") else "ASC"
        order_clause = f"ORDER BY `{pagination.sort}` {order_dir}"

    # 分页参数计算
    page_size = pagination.pageSize
    offset = (pagination.page - 1) * page_size

    # 主查询SQL（LIMIT/OFFSET使用?占位符）
    data_sql = f"""
        SELECT * FROM `{tableName}`
        {where_clause}
        {order_clause}
        LIMIT ? OFFSET ?;
    """.strip()

    # 主查询参数（注意参数顺序）
    data_params = [search_pattern] * len(cols) + [page_size, offset]

    # ===== 构建总数查询SQL =====
    count_sql = f"""
        SELECT COUNT(*) AS total 
        FROM `{tableName}`
        {where_clause};
    """.strip()

    # 总数查询参数
    count_params = [search_pattern] * len(cols)

    return data_sql, data_params, count_sql, count_params


# 通过id查询反选值
def display_sql(tableName: str, ids: Union[List[int],List[str]],idKey:str = "ID") -> str:
    if not ids:
        raise ValueError(i18n_t("errors.ids_list_cannot_be_empty"))
    
    id_list = ', '.join(map(str, ids))
    return f"SELECT * FROM {tableName} WHERE {idKey} IN ({id_list});"

# 获取query相关参数
def query_params(input:QueryInput.FilterParams, queryItem:QueryInput.Query, source:Dict,dbItem:Dict):
    dsTableId = queryItem.dataConfig.dsTableId
    dsTables = source.get("tables")
    dbTables = dbItem.get("tables")
    dsTable = arr.find(dsTables,lambda t:t.get("id") == dsTableId)
    dbTableId = dsTable.get("dbTableId")
    dbTable = arr.find(dbTables,lambda t:t.get("id") == dbTableId)
    dsCols = dsTable.get("columns")
    metricDsCol =  arr.find(dsCols,lambda c:c.get("colType") == 'metric')
    timeDsCol = arr.find(dsCols,lambda c:c.get("colType") =='time')
    # 查询需要参数
    dsCols = dsTable.get("columns")
    dbCols = dbTable.get("columns")
    dbMetricCol = arr.find(dbCols,lambda c:c.get("id") == metricDsCol.get("dbColumnId"))
    dbTimeCol = arr.find(dbCols,lambda c:c.get("id") == timeDsCol.get("dbColumnId"))
    intervalExisted = True
    interval = queryItem.dataConfig.interval
    # 时间间隔
    if not interval:
        interval = input.interval
    if not interval:
        intervalExisted = False
        interval = 15
    # 最小时间间隔
    intervalUnit = queryItem.dataConfig.intervalUnit
    if not intervalUnit:
        intervalUnit = input.intervalUnit
    if not intervalUnit:
        intervalUnit = 's'
    # 最小粒度
    minGranularity = time.get_time_ms(interval, intervalUnit)
    # 默认粒度
    defaultGranularity = time.get_granularity(input.startTime, input.endTime)
    if minGranularity < defaultGranularity and not intervalExisted:
        value,unit = time.get_unit_time_split(defaultGranularity)
        interval = value
        intervalUnit = unit
    # 最大点数
    maxDataPoints = queryItem.dataConfig.maxDataPoints
    if not maxDataPoints:
        maxDataPoints = input.maxDataPoints
    if not maxDataPoints:
        maxDataPoints = 2000
    # 表名
    tableName = dbTable.get("tableName")
    # 处理时间列
    timeColName = dbTimeCol.get("name")
    # 处理指标列
    metricColName = dbMetricCol.get("name")
    
    # 数据处理函数
    funcs:List[QueryInput.DataFunction] = queryItem.dataConfig.funcs
    if not funcs:
      funcs = []
    # 如果没有设置时间聚合函数，默认添加一个
    if not arr.find(funcs, lambda f:f.type == "range"):
        avgRange = QueryInput.DataFunction(id=id.new(),funcId="avg_over_time",type="range",value=str(interval)+intervalUnit)
        funcs.insert(0, avgRange)
    # 过滤条件。事件联动写入的 keyword 是数据源列 id，SQL 需要数据库列名
    filters:List[QueryInput.Filter] = queryItem.dataConfig.filters
    if not filters:
      filters = []
    filters = resolve_query_filters(filters, dsTable, dbTable)
    return dsTable,dbTable, metricDsCol,timeDsCol, tableName,timeColName, metricColName,interval, intervalUnit,maxDataPoints,funcs,filters

# 把过滤字段解析成数据库列名。keyword 已是列名时保持不变
def resolve_filter_keyword(keyword:Union[str,None], dsTable:Dict, dbTable:Dict) -> Union[str,None]:
    if not keyword or not dsTable or not dbTable:
        return keyword
    dsCols = dsTable.get("columns") or []
    dbCols = dbTable.get("columns") or []
    dsCol = arr.find(dsCols, lambda c: c.get("id") == keyword)
    if not dsCol:
        return keyword
    dbCol = arr.find(dbCols, lambda c: c.get("id") == dsCol.get("dbColumnId"))
    if dbCol and dbCol.get("name"):
        return dbCol.get("name")
    return keyword

def resolve_query_filters(filters:List[QueryInput.Filter], dsTable:Dict, dbTable:Dict) -> List[QueryInput.Filter]:
    if not filters:
        return []
    resolved:List[QueryInput.Filter] = []
    for item in filters:
        keyword = resolve_filter_keyword(item.keyword, dsTable, dbTable)
        if keyword != item.keyword:
            resolved.append(item.model_copy(update={"keyword": keyword}))
        else:
            resolved.append(item)
    return resolved

# 获取filters 拼接参数
def get_filters_where_clause(filters:List[QueryInput.Filter],params):
  if filters and len(filters) > 0:
      conditions = []
      for filter_item in filters:
          field = filter_item.keyword
          operator = filter_item.operator
          value = filter_item.value
          if not value:
             continue
          # 处理 equal 和 notEqual 的多值逻辑
          if operator in ["equal", "notEqual"]:
                split_values = value.split(FILTER_VALUES_SPLIT)
                # 过滤掉空字符串（根据需求可选）
                split_values = [v for v in split_values if v.strip() != ""]
                if not split_values:  # 分割后无有效值则跳过
                    continue
                # 根据值数量生成不同条件
                if len(split_values) == 1:
                    op = "=" if operator == "equal" else "!="
                    conditions.append(f"{field} {op} ?")
                    params.append(split_values[0])
                else:
                    op = "IN" if operator == "equal" else "NOT IN"
                    placeholders = ', '.join(['?'] * len(split_values))
                    conditions.append(f"{field} {op} ({placeholders})")
                    params.extend(split_values)
          # 其他操作符保持原有逻辑
          elif operator == "largerThan":
                conditions.append(f"{field} > ?")
                params.append(value)
          elif operator == "lessThan":
                conditions.append(f"{field} < ?")
                params.append(value)
          elif operator == "largerThanEqual":
                conditions.append(f"{field} >= ?")
                params.append(value)
          elif operator == "lessThanEqual":
                conditions.append(f"{field} <= ?")
                params.append(value)
          elif operator == "contain":
                conditions.append(f"{field} LIKE ?")
                params.append(f"%{value}%")
          elif operator == "notContain":
                conditions.append(f"{field} NOT LIKE ?")
                params.append(f"%{value}%")
          elif operator == "between":
                between_parts = _between_parts(value)
                if len(between_parts) != 2:
                    raise ValueError(i18n_t("errors.between_operator_requires_a_list_of_two_values"))
                conditions.append(f"{field} BETWEEN ? AND ?")
                params.extend(between_parts)
      return conditions
  return []

# 获取sql聚合函数名称
def get_sql_agg_name(funcId:str):
    if funcId == "avg_over_time":
        return 'AVG'
    if funcId == "sum_over_time":
        return 'SUM'
    if funcId == "min_over_time":
        return 'MIN'
    if funcId == "max_over_time":
        return 'MAX'
    if funcId == "last_over_time":
        return 'LAST'
    if funcId == 'first_over_time':
        return 'FIRST'
    if funcId == 'quantile_over_time':
        return "QUANTILE"
    if funcId == "changes":
        return "CHANGES"
    if funcId == "rate":
        return "RATE"
    if funcId == "delta":
        return "DELTA"
    if funcId == "count_over_time":
        return "COUNT"
    return funcId

# 获取三角函数名称
def get_sql_trigoometric_name(funcId:str):
    return funcId.upper()

# 不同表分组匹配
def match_group_equal(tableA:str,tableB:str,groups:List[str]):
    matchValues:List[str] = []
    for group in groups:
        matchValues.append(f"{tableA}.{group} = {tableB}.{group}")
    return " AND ".join(matchValues)
# 使用示例
# database_path = 'example.db'
# table_name = 'your_table_name'
# column_to_delete = 'column_to_delete'
# delete_column(database_path, table_name, column_to_delete)