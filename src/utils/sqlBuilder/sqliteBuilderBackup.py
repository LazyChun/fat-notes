
from d_types import Resp,DbInput,FilterInput, QueryInput
from typing import List,Union,Dict
from utils import db,arr,time
from .base import QueryBuilder,TEMP_FLAG,TEMP_WHERE_FLAG,TEMP_FILTER_WHERE_FLAG,TEMP_VALUE_GROUP_AND_FLAG,TEMP_GROUP_BY_FLAG,TEMP_INNER_JOIN_FLAG,TEMP_ORDER_BY_FLAG


class SqliteQueryBuilder(QueryBuilder):
    def __init__(self,*args):
        super().__init__(*args)
        self.__makeFilters()
        self.__makeFuncs()

    # 初始化话sql Filters
    def __makeFilters(self):
        interval = self.interval
        intervalUnit = self.intervalUnit
        tableName = self.tableName
        metricColName = self.metricColName
        timeColName = self.timeColName

        dsCols = self.dsTable.get("columns") 
        dbCols = self.dbTable.get("columns")
        # 获取dimension sql
        dSql = ''
        for dimension in self.dimensions:
           dsCol = arr.find(dsCols,lambda col:col.get("id") == dimension.dsColumnId)
           dbCol = arr.find(dbCols,lambda col:col.get("id") == dsCol.get("dbColumnId"))
           if dbCol:
              dbName = dbCol.get("name")
              if dbName:
                 dSql = f"{dSql},{dbName}\n"
        self.dimensionsSql = dSql        

        # 添加查询时间
        self.select_clause.append(f"interval_time AS time")
        # 添加时间范围过滤
        self.where_clause.append(f"{self.timeColName} >= ?")
        self.params.append(self.startTime)
        self.where_clause.append(f"{self.timeColName} <= ?")
        self.params.append(self.endTime)
        # 处理过滤条件
        filter_where_clause = db.get_filters_where_clause(self.filters,self.params)
        self.where_clause = self.where_clause + filter_where_clause
        
        self.tempValue = f"{metricColName}"
        # 添加时间分割处理
        self.select_sqls.append(f"WITH time_data AS (\n\
                                SELECT\n\
                                  datetime(strftime('%{intervalUnit}', {timeColName}) + ({interval} - (strftime('%{intervalUnit}', {timeColName}) % {interval})) % {interval}, 'unixepoch') AS interval_time\n\
                                  ,{TEMP_FLAG} AS value\n\
                                  {self.dimensionsSql}\
                                  FROM {tableName}\n\
                                  WHERE {TEMP_FILTER_WHERE_FLAG}\n\
                                  {TEMP_GROUP_BY_FLAG}\
                                  {TEMP_ORDER_BY_FLAG}\
                                )")
    
    # 添加范围函数
    def __addRangeFunc(self, func:QueryInput.DataFunction):
       self.__endAdd()
       self.__endAggFunc()
       interval = self.interval
       intervalUnit = self.intervalUnit
       funcs = self.funcs
       # 所有range或aggreate函数
       rangeFuncs = arr.filter(funcs,lambda f:f.type == "range" or f.type =="aggregate")
       # 聚合函数名称
       aggName = db.get_sql_agg_name(func.funcId)
       funcIndex = arr.find_index(rangeFuncs,lambda f:f.id == func.id)
       lastRangeFuncIndex = arr.find_last_index(rangeFuncs,lambda f:f.type == 'range' or f.type =="aggregate")
       # 是否是最后一个Range函数
       isLastRangeFunc = lastRangeFuncIndex <= funcIndex
       # 聚合范围值
       rangeValue = func.value
       if  rangeValue == "interval":
          rangeValue = str(interval)+intervalUnit
       # 聚合函数时间分拆
       timeValue,timeUnit = time.get_unit_time_split_by_time(rangeValue)
       # range函数个数
       rangeFuncsLen = len(rangeFuncs)
       if isLastRangeFunc:
          # 添加查询值
          self.select_clause.append("r.value AS value")
          
          if (rangeFuncsLen == 1):
             self.tempValue = f"{aggName}(t2.value)"
             self.select_clause.append(f"(\n\
                                       SELECT {TEMP_FLAG}\n\
                                       {self.dimensionsSql}\
                                       FROM time_data t2\n\
                                       WHERE datetime(strftime('%{timeUnit}', t2.interval_time), 'unixepoch') > \n\
                                                 datetime(strftime('%{timeUnit}', r.interval_time) - {timeValue}, 'unixepoch') AND \n\
                                                 datetime(strftime('%{timeUnit}', t2.interval_time), 'unixepoch') <= \n\
                                                 datetime(strftime('%{timeUnit}', r.interval_time), 'unixepoch') \n \
                                                 {self.__groupMatchAnd('r','t2')}\
                                    ) AS value")
             self.from_sql = f"time_data r"
          else:
             self.tempValue = f"{aggName}(r{funcIndex+1}.value)"
             self.select_clause.append(f"(\n\
                                        SELECT {TEMP_FLAG}\n\
                                        {self.dimensionsSql}\
                                        FROM rolling_{funcIndex-1} r{funcIndex+1} \n\
                                        WHERE datetime(strftime('%{timeUnit}', r{funcIndex+1}.interval_time), 'unixepoch') > \n\
                                                 datetime(strftime('%{timeUnit}', r.interval_time) - {timeValue}, 'unixepoch') AND \n\
                                                 datetime(strftime('%{timeUnit}', r{funcIndex+1}.interval_time), 'unixepoch') <= \n\
                                                 datetime(strftime('%{timeUnit}', r.interval_time), 'unixepoch') \n \
                                                 {self.__groupMatchAnd('r',f"r{funcIndex+1}")}\
                                       ) AS value")
             self.from_sql = f"rolling_{funcIndex-1} r"
          
       else:
          if funcIndex == 0:
             self.tempValue = f"(\n\
                                           SELECT {aggName}(t2.value)\n\
                                           {self.dimensionsSql}\
                                           FROM time_data t2\n\
                                           WHERE datetime(strftime('%{timeUnit}', t2.interval_time), 'unixepoch') > \n\
                                                 datetime(strftime('%{timeUnit}', t1.interval_time) - {timeValue}, 'unixepoch') AND \n\
                                                 datetime(strftime('%{timeUnit}', t2.interval_time), 'unixepoch') <= \n\
                                                 datetime(strftime('%{timeUnit}', t1.interval_time), 'unixepoch') \n \
                                                 {self.__groupMatchAnd('t1','t2')}\
                                        )"
             self.select_sqls.append(f"rolling_{funcIndex} AS (\n\
                                     SELECT\n\
                                        interval_time\n\
                                        {TEMP_FLAG} AS value \n\
                                        {self.dimensionsSql}\
                                      FROM time_data t1\n\
                                     # GROUP BY interval_time\n\
                                     {TEMP_WHERE_FLAG}\
                                     {TEMP_GROUP_BY_FLAG}\
                                     {TEMP_ORDER_BY_FLAG})")
          else:
             self.tempValue = f" (\n\
                                         SELECT {aggName}(r{funcIndex+1}.value) \n\
                                         {self.dimensionsSql}\
                                         FROM rolling_{funcIndex-1} r{funcIndex+1} \n\
                                         WHERE datetime(strftime('%{timeUnit}', r{funcIndex+1}.interval_time), 'unixepoch') > \n\
                                                 datetime(strftime('%{timeUnit}', r{funcIndex}.interval_time) - {timeValue}, 'unixepoch') AND \n\
                                                 datetime(strftime('%{timeUnit}', r{funcIndex+1}.interval_time), 'unixepoch') <= \n\
                                                 datetime(strftime('%{timeUnit}', r{funcIndex}.interval_time), 'unixepoch') \n \
                                                {self.__groupMatchAnd(f"r{funcIndex}",f"r{funcIndex+1}")}\
                                       )"
             self.select_sqls.append(f"rolling_{funcIndex} AS (\n\
                                     SELECT\n\
                                       interval_time,\n\
                                       {TEMP_FLAG} AS value\n\
                                       {self.dimensionsSql}\
                                      FROM rolling_{funcIndex} r{funcIndex} \n\
                                     {TEMP_WHERE_FLAG})\
                                     {TEMP_GROUP_BY_FLAG}\
                                     {TEMP_ORDER_BY_FLAG} ")
    
    # 添加三角函数
    def __addTrigonometricFunc(self, func:QueryInput.DataFunction):
       # 三角函数名称
       triName = db.get_sql_trigoometric_name(func.funcId)
       if self.tempValue.startswith("("):
          self.tempValue =  triName + self.tempValue
       else:
          self.tempValue = triName + f"({self.tempValue})"
    
    # 添加普通函数
    def __addInstantFunc(self, func:QueryInput.DataFunction):
       funcId = func.funcId
       value = func.value
       funcs = self.funcs
       funcIndex = arr.find_index(funcs,lambda f:f.id == func.id)
       #firstRangeIndex = arr.find_index(funcs,lambda f:f.type == "range")
       lastRangeIndex = arr.find_last_index(funcs,lambda f:f.type == "range")
       if funcId == "round":
          self.tempValue =  f"ROUND({self.tempValue},{value})"
       elif funcId == "log2":
          self.__tempFunc("LOG2")
       elif funcId == "log10":
          self.__tempFunc("LOG10")
       elif funcId == "floor":
          self.__tempFunc("FLOOR")
       elif funcId == "exp":
          self.tempValue =  f"EXP({self.tempValue})"
       elif funcId == "deg":
          self.tempValue =  f"DEG({self.tempValue})"
       elif funcId == "rad":
          self.tempValue = f"RAG({self.tempValue})"
       elif funcId == "ceil":
          self.__tempFunc("CEIL")
       elif funcId == "ln":
          self.__tempFunc("LN")
       elif funcId == "absent":
          self.tempValue =  f"ABSENT({self.tempValue},{value})"
       elif funcId == "clamp":
          otherValues = func.otherValues         
          if otherValues:
             maxValue = otherValues.get("max") 
             minValue = otherValues.get("min")
             if maxValue and minValue:
                self.tempValue = f"MAX(MIN({self.tempValue}, {maxValue}), {minValue})"
       elif funcId =="clamp_max":
          if value:
             self.tempValue = f"MIN({self.tempValue}, {value})"
       elif funcId == "clamp_min":
          if value:
             self.tempValue = f"MAX({self.tempValue}, {value})"
    #    elif funcId == "quantile":
    #       pass
    #    elif funcId == "scalar":
    #       pass
       elif funcId == "sqrt":
          self.__tempFunc("SQRT")
    #    elif funcId == "stddev":
    #       pass
       elif funcId == "sgn":
          self.__tempFunc("SGN")
       elif funcId == "sort":
          if funcIndex>lastRangeIndex:
             self.order_by_clause.append(f"value ASC")
          else :
             self.tempOrderByValue = "ORDER BY value ASC\n"
       elif funcId == "sort_desc":
          if funcIndex>lastRangeIndex:
             self.order_by_clause.append(f"value DESC")
          else:
             self.tempOrderByValue = "ORDER BY value DESC\n"

    # 添加二元函数
    def __addBinaryFunc(self, func:QueryInput.DataFunction):
       funcId = func.funcId
       value = func.value
       if funcId == "__addition":
          self.tempValue = f"({self.tempValue} + {value})"
       elif funcId == "__subtraction":
          self.tempValue = f"({self.tempValue} - {value})"
       elif funcId == "__multiply_by":
          self.tempValue = f"({self.tempValue} * {value})"
       elif funcId == "__divide_by":
          self.tempValue = f"({self.tempValue} / {value})"
       elif funcId == "__modulo":
          self.tempValue = f"({self.tempValue} % {value})"
       elif funcId == "__exponent":
          if self.tempValue.startswith("("):
            self.tempValue =  "EXPONENT" + self.tempValue
          else:
            self.tempValue = "EXPONENT" + f"({self.tempValue})"
       elif funcId == "_equal_to":
          self.__createCompareFunc(func, "=")
       elif funcId == "__not_equal_to":
          self.__createCompareFunc(func, "!=")
       elif funcId == "__greater_than":
          self.__createCompareFunc(func, ">")
       elif funcId == "__less_than":
          self.__createCompareFunc(func, "<")
       elif funcId == "__greater_or_equal":
          self.__createCompareFunc(func, ">=")
       elif funcId == "__less_or_equal":
          self.__createCompareFunc(func, "<=")

    # 比较函数   
    def __createCompareFunc(self,func:QueryInput.DataFunction, operator:str):
       # 比较值
       cValue = func.value
       # 是否显示bool
       isBool = False
       if func.otherValues and func.otherValues.get("bool"):
          isBool = True
       if isBool:
          if self.tempValue.startswith("("):
            self.tempValue = f"CASE \n\
             When {self.tempValue} {operator} {cValue} THEN 1 ELSE 0 \n\
             END"
          else:
            self.tempValue = f"CASE \n\
             When ({self.tempValue}) {operator} {cValue} THEN 1 ELSE 0 \n\
             END"
       else:
          funcs = self.funcs
          funcIndex = arr.find_index(funcs,lambda f:f.id == func.id)
          firstRangeIndex = arr.find_index(funcs,lambda f:f.type == "range")
          lastRangeIndex = arr.find_last_index(funcs,lambda f:f.type == "range")
          
          if funcIndex < firstRangeIndex:
             self.where_clause.append(f"value {operator} {cValue}")
             return
          if funcIndex > lastRangeIndex:
             self.final_where_clause.append(f"value {operator} {cValue}")
             return
          if self.tempWhereValue:
             self.tempWhereValue = f"{self.tempWhereValue} AND value {operator} {cValue}\n"
          else:
             self.tempWhereValue = f" HAVING value {operator} {cValue}\n"

    # 普通函数      
    def __tempFunc(self,funcName:str):
       if self.tempValue.startswith("("):
          self.tempValue =  funcName + self.tempValue
       else:
          self.tempValue = funcName + f"({self.tempValue})"

    # 添加聚合函数
    def __addAggregate(self, func:QueryInput.DataFunction):
       self.__endAdd()
       self.__endAggFunc()
       funcs = self.funcs
       sqlStructFuncs:List[QueryInput.DataFunction] = arr.filter(funcs, lambda f:f.type == "range" or f.type =="aggregate")
       # 聚合函数名称
       aggName = func.funcId.upper()
       # 当前函数索引
       funcIndex = arr.find_index(sqlStructFuncs, lambda f:f.id == func.id)
       lastStructFuncIndex = arr.find_last_index(sqlStructFuncs, lambda f:f.type == 'range' or f.type =="aggregate")
       # 是否是最后一个结构函数
       isLastStructFunc = lastStructFuncIndex <= funcIndex
       # 维度列
       dimensionsDbCols:List[str] = []
       isRankAgg = aggName == "TOPK" or aggName == "BOTTOMK"
       kValue = 10
       kAgg = "SUM"
       dimensions = func.dimensions
       # topk与bottomk 单独处理
       if isRankAgg:
          kValue = func.value
          kAgg = "SUM"
          if func.otherValues and func.otherValues.get("kAggregate"):
             kAgg = func.otherValues.get("kAggregate")
  
       if arr.is_empty(func.dimensions) and not isRankAgg:
          pass
       else:
          dsCols = self.dsTable.get("columns") 
          dbCols = self.dbTable.get("columns")
          
          # 如果没有维度，则用左侧最近StructFunc中的维度
          if len(dimensions) == 0:
             leftStructFunc = arr.find_in_left(sqlStructFuncs,funcIndex,lambda f:f.dimensions and len(f.dimensions)>0)
             if leftStructFunc:
                 dimensions = leftStructFunc.dimensions
          for dimension in dimensions:
             dsCol = arr.find(dsCols,lambda col:col.get("id") == dimension.dsColumnId)
             dbCol = arr.find(dbCols,lambda col:col.get("id") == dsCol.get("dbColumnId"))
             dimensionsDbCols.append(dbCol.get("name"))
       if len(dimensionsDbCols) > 0:
          self.tempGroupByValue = 'GROUP BY interval_time,' + ",".join(dimensionsDbCols) +'\n'
       self.tempValue = f"{aggName}(r.value)"
       if isRankAgg:
          self.tempValue = "r.value"
          sortOrder = "DESC"
          if aggName == "BOTTOMK":
             sortOrder = "ASC"
          # 如果左侧最近StuctFunc也没有维度，则用间隔时间未维度
          if len(dimensionsDbCols) == 0:
             dimensionsDbCols = ['interval_time']
          groupValue = ",".join(dimensionsDbCols)
          self.select_sqls.append(f"rank_groups_{funcIndex} AS (\n\
                                  SELECT \n\
                                     {kAgg}(value) AS gValue \n\
                                     {self.dimensionsSql}\
                                  FROM rolling_{funcIndex-1}\n\
                                  GROUP BY  {groupValue} \n\
                                  ORDER BY gValue {sortOrder}  LIMIT {kValue} \n\
                                  )")
          if isLastStructFunc:
             pass
          else:
             if funcIndex == 0:
                pass
             else:
                pass
       if isLastStructFunc:
          # 添加查询值
          self.select_clause.append(f"{TEMP_FLAG} AS value {self.dimensionsSql}")
          self.group_by_clause = arr.uniq(["interval_time"] + dimensionsDbCols)

          self.from_sql = f"rolling_{funcIndex-1} r"
          if isRankAgg:
             self.final_inner_join_sql = f"\n INNER JOIN rank_groups_{funcIndex}  g ON {db.match_group_equal("g","r",dimensionsDbCols)} "
       else:
          if funcIndex == 0:
             self.select_sqls.append(f"rolling_{funcIndex} AS (\n\
                                     SELECT\n\
                                        interval_time\n\
                                        {TEMP_FLAG} AS value \n\
                                        {self.dimensionsSql}\
                                      FROM time_data r\n\
                                     {TEMP_WHERE_FLAG}\
                                     {TEMP_GROUP_BY_FLAG}\
                                     {TEMP_ORDER_BY_FLAG})")
          else:
             self.select_sqls.append(f"rolling_{funcIndex} AS (\n\
                                     SELECT\n\
                                       interval_time,\n\
                                       {TEMP_FLAG} AS value\n\
                                       {self.dimensionsSql}\
                                      FROM rolling_{funcIndex} r{funcIndex} \n\
                                     {TEMP_WHERE_FLAG})\
                                     {TEMP_GROUP_BY_FLAG}\
                                     {TEMP_ORDER_BY_FLAG} ")
       

    # 创建函数
    def __makeFuncs(self):
       funcs = self.funcs
       for func in funcs:
          self.__addFunc(func)
       self.__endAdd()
        

    # 添加函数
    def __addFunc(self,func:QueryInput.DataFunction):
       if(func.type == "range"):
          self.__addRangeFunc(func)
       elif(func.type == "instant"):
          self.__addInstantFunc(func)
       elif(func.type == "trigonometric"):
          self.__addTrigonometricFunc(func)
       elif(func.type == "binary"):
          self.__addBinaryFunc(func)
       elif(func.type == "aggregate"):
          self.__addAggregate(func)
 
    def __groupMatchAnd(self,matchA, matchB):
       dimensions = self.dimensions
       dsCols = self.dsTable.get("columns") 
       dbCols = self.dbTable.get("columns")
       
       andSql = ''
       for dimension in dimensions:
          dsCol = arr.find(dsCols,lambda col:col.get("id") == dimension.dsColumnId)
          dbCol = arr.find(dbCols,lambda col:col.get("id") == dsCol.get("dbColumnId"))
          dbColName = dbCol.get("name")
          andSql = andSql +f" AND {matchA}.{dbColName} = {matchB}.{dbColName} \n"  
       return andSql
      
    # 添加RangeFunc结束巡检
    def __endAdd(self):
       self.select_clause = arr.map(self.select_clause,lambda sql:sql.replace(TEMP_FLAG, self.tempValue))
       self.select_sqls = arr.map(self.select_sqls,lambda sql:sql.replace(TEMP_FLAG, self.tempValue))
       self.select_sqls = arr.map(self.select_sqls,lambda sql:sql.replace(TEMP_WHERE_FLAG, self.tempWhereValue))
       self.select_sqls = arr.map(self.select_sqls,lambda sql:sql.replace(TEMP_FILTER_WHERE_FLAG, ' AND '.join(self.where_clause)))
       self.select_sqls = arr.map(self.select_sqls,lambda sql:sql.replace(TEMP_ORDER_BY_FLAG, self.tempOrderByValue))
       self.tempValue = ""
       self.tempWhereValue = ""
       self.tempOrderByValue = ""
       
   
   # 添加AggregateFunc结束巡检
    def __endAggFunc(self):
       self.select_sqls = arr.map(self.select_sqls,lambda sql:sql.replace(TEMP_GROUP_BY_FLAG, self.tempGroupByValue))
       self.tempGroupByValue = ""
       
    # 构建sql
    def build(self):
       select_sqls = self.select_sqls
       select_clause = self.select_clause
       where_clause = self.final_where_clause
       group_by_clause = self.group_by_clause
       order_by_clause = self.order_by_clause
       inner_json_sql = self.final_inner_join_sql
       maxDataPoints = self.maxDataPoints
       
       params = self.params
       # 如果内连接，在字段前加上r.
       if inner_json_sql:
          select_join = ",".join(select_clause)
          select_clause = select_join.split(",")
          select_clause = [f"r.{c}" if not c.strip().endswith("value") else f"{c}" for c in select_clause]
          group_by_clause = [f"r.{c}" for c in group_by_clause]
          order_by_clause = [f"r.{c}" for c in order_by_clause]

       # 分组点统计sql   
       partitionSql = ''
       for g_clause in group_by_clause:
           if(g_clause != "interval_time"):
             partitionSql += f"r.{g_clause},"
       if partitionSql:
             partitionSql = partitionSql[:-1]
      
       # 构建完整SQL
       if maxDataPoints and partitionSql:
          
          point_rank_clause = [f"ROW_NUMBER() OVER(\n\
                              PARTITION BY {partitionSql}\n\
                              ORDER BY interval_time\n\
                               ) as point_rank"]
          sql = f"SELECT {', '.join(select_clause+point_rank_clause)} \n FROM {self.from_sql}"
       else:
          sql = ',\n'.join(select_sqls) +"\n" +f"SELECT {', '.join(select_clause)} FROM {self.from_sql}"
    
       if inner_json_sql:
          sql += inner_json_sql+"\n"

       if where_clause:
         sql += f" WHERE {' AND '.join(where_clause)}"
    
       if group_by_clause:
         sql += f" GROUP BY {', '.join(group_by_clause)}"
    
       if order_by_clause:
         sql += f" ORDER BY {', '.join(order_by_clause)}"
    
       # 如果有最大数据点限制
       if maxDataPoints and partitionSql:
          select_sqls.append(f"rank_points AS (\n\
          {sql}\n\
          )")
          points_sql = ',\n'.join(select_sqls) +"\n" +f"SELECT {', '.join(['time','value'] + group_by_clause[1:])} FROM rank_points"
          points_sql += f" WHERE point_rank <= {maxDataPoints}"
          sql = points_sql       
       elif maxDataPoints and not partitionSql:
          sql += f"\n LIMIT {maxDataPoints}"

       # 清空自身
       self.__clear__()
       return sql, params
