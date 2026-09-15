from d_types import Resp,DbInput,FilterInput, QueryInput
from typing import List,Union,Dict
from utils import db,arr,time
from c_types import Data

TEMP_FLAG = "*&&TEMP_VALUE&&*"
TEMP_WHERE_FLAG = "*&&TEMP_WHERE_VALUE&&*"
TEMP_FILTER_WHERE_FLAG = "*&&TEMP_FILTER_WHERE_VALUE&&*"
TEMP_ORDER_BY_FLAG = "*&&TEMP_ORDER_BY_FLAG&&*"
TEMP_GROUP_BY_FLAG = "*&&TEMP_GROUP_BY_FLAG&&*"
TEMP_VALUE_GROUP_AND_FLAG = "*&&TEMP_VALUE_GROUP_AND_FLAG&&*"
TEMP_INNER_JOIN_FLAG = "*&&TEMP_INNER_JOIN_FLAG&&*"

class QueryBuilder:
    # 子查询
    select_sqls:List[str] = []
    # 基础查询部分
    select_clause:List[str] = []
    where_clause:List[str] = []
    final_where_clause:List[str] = []
    # 内链接
    final_inner_join_sql = ""
    group_by_clause = []
    order_by_clause = []
    from_sql =""
    params = []
    # 数据源表
    dsTable:Dict
    # 数据表
    dbTable:Dict
    # 指标数据源列
    metricDsCol:Dict
    # 时间数据源列
    timeDsCol:Dict
    # 表名
    tableName:str
    # 指标列名
    metricColName:str
    # 时间列名
    timeColName:str
    # 开始时间
    startTime:str
    # 结束时间
    endTime:str
    # 查询间隔
    interval:int = 15
    # 查询间隔单位
    intervalUnit:str ='s'
    # 单行最大点数
    maxDataPoints:int = 2000
    # 过滤配置
    filters:List[QueryInput.Filter] = []
    # 处理函数配置
    funcs:List[QueryInput.DataFunction] = []
 
    # 维度分组
    dimensions:List[QueryInput.FuncLabel] = []
    
    # 维度sql
    dimensionsSql:str = ''

    # 临时查询结果值
    tempValue:str = ''

    # 临时查询where值
    tempWhereValue:str = ''

    # 临时排序order by值
    tempOrderByValue:str = ''

    # 临时groupBy值
    tempGroupByValue:str = ''

    # 临时分组and值
    tempGroupAndValue:str = ''
    


    def __init__(self,dsTable,dbTable,metricDsCol,timeDsCol, tableName, metricColName, timeColName,startTime,endTime,interval,intervalUnit,maxDataPoints,filters,funcs:List[QueryInput.DataFunction]):
        self.dsTable = dsTable
        self.dbTable = dbTable
        self.metricDsCol = metricDsCol
        self.timeDsCol = timeDsCol
        self.tableName = tableName
        self.metricColName = metricColName
        self.timeColName = timeColName
        self.startTime = startTime
        self.endTime = endTime
        self.interval = interval
        self.intervalUnit = intervalUnit
        self.maxDataPoints = maxDataPoints
        self.filters = filters
        self.funcs = funcs
        self.from_sql = tableName + ' t'
        # 维度去重
        dimensions:List[QueryInput.FuncLabel] = []
        for func in funcs:
           if func.dimensions:
              for fDimension in func.dimensions:
                 if not arr.find(dimensions,lambda d:d.dsColumnId == fDimension.dsColumnId):
                     dimensions.append(fDimension)
        self.dimensions = dimensions
        self.__clear__()
    
    def __clear__(self):
        self.select_sqls = []
        self.select_clause = []
        self.where_clause = []
        self.final_where_clause = []
        self.order_by_clause = []
        self.group_by_clause = []
        self.tempValue = ""
        self.tempWhereValue = ""
        self.final_inner_join_sql = ""
        self.params = []

    # 批量获取维度的数据库列表名称
    def getColNamesByDimensions(self,dimensions:Union[List[QueryInput.FuncLabel],None] = None):
        dsCols = self.dsTable.get("columns") 
        dbCols = self.dbTable.get("columns")
        dbNames:List[str] = []
        for dimension in dimensions if dimensions else self.dimensions:
           dsCol = arr.find(dsCols,lambda col:col.get("id") == dimension.dsColumnId)
           dbCol = arr.find(dbCols,lambda col:col.get("id") == dsCol.get("dbColumnId"))
           if dbCol:
              dbName = dbCol.get("name")
              dbNames.append(dbName)
        return dbNames
    
    # 获取维度的数据库列表名称
    def getColNameByDimension(self,dimension:QueryInput.FuncLabel):
        dbNames = self.getColNamesByDimensions([dimension])
        return arr.head(dbNames)
    
    # 获取结构Funcs
    def getStructFuncs(self):
        return arr.filter(self.funcs,lambda f:f.type == "range" or f.type =="aggregate")
    
    # 最后一个结构函数所有
    def getLastStructFuncIndex(self):
        structFuncs = self.getStructFuncs()
        return arr.find_last_index(structFuncs,lambda f:f.type == 'range' or f.type =="aggregate")
    
    # 是否是最后一个结构函数
    def isLastStructFunc(self,funcIndex:int):
        lastStructFuncIndex = self.getLastStructFuncIndex()
        return lastStructFuncIndex <= funcIndex
    
    # 组匹配
    def groupMatchAnd(self,matchA, matchB):
       dimensions = self.dimensions
       dsCols = self.dsTable.get("columns") 
       dbCols = self.dbTable.get("columns")
       
       andSql = ''
       for dimension in dimensions:
          dsCol = arr.find(dsCols,lambda col:col.get("id") == dimension.dsColumnId)
          dbCol = arr.find(dbCols,lambda col:col.get("id") == dsCol.get("dbColumnId"))
          dbColName = dbCol.get("name")
          MATCH_A = f"{matchA}."
          if not matchA:
              MATCH_A = ""
          MATCH_B = f"{matchB}."
          if not matchB:
              MATCH_B = ""
          andSql = andSql +f" AND {MATCH_A}{dbColName} = {MATCH_B}{dbColName} \n"  
       return andSql
    
    # 获取dimensionsSql
    def getDimensionsSql(self,dimensionsCols:List[str]):
        return ("," + ",".join([f"t.{col} AS {col}"for col in dimensionsCols] ) + "\n") if len(dimensionsCols)>0 else ""
   # 拼接数据列
    def makeRowCols(self):
    
        dsTable = self.dsTable
        dbTable = self.dbTable
        dbColumns = dbTable.get("columns")
        dsColumns = dsTable.get("columns")
        metricDsCol = self.metricDsCol
        timeDsCol = self.timeDsCol 
        metricDsName = metricDsCol.get("name")
        metricDsId = metricDsCol.get("id")
        metricDbColId = metricDsCol.get("dbColumnId")
        metricDbCol = arr.find(dbColumns,lambda col:col.get("id") == metricDbColId)
        metricUnit = metricDsCol.get("unit")
        metricPrecision = metricDsCol.get("precision")
        metricDbColName = metricDbCol.get("name")
        timeDsName = timeDsCol.get("name")
        timeDsId = timeDsCol.get("id")
        timeDbColId = timeDsCol.get("dbColumnId")
        timeDbCol = arr.find(dbColumns,lambda col:col.get("id") == timeDbColId)
        timeDbColName = timeDbCol.get("name")
        rowCols:List[Data.RowCol] = []
        # 添加时间列
        rowCols.append(Data.RowCol(name=timeDsName,dsColumnId=timeDsId,colType="time",dataType="date",dbColumnId=timeDbColId,dbColName=timeDbColName))
        # 添加指标列
        rowCols.append(Data.RowCol(name=metricDsName,dsColumnId=metricDsId,colType="metric",dataType="number",dbColumnId=metricDbColId,dbColName=metricDbColName,unit=metricUnit,precision=metricPrecision))
        # 添加分组维度列
        groups = self.group_by_clause[1:]
        for group in groups:
            dbCol = arr.find(dbColumns,lambda col:col.get("name") == group)
            dbColId = dbCol.get("id")
            dbColName  = dbCol.get("name")
            dbDataType = dbCol.get("dataType")
            dsCol = arr.find(dsColumns,lambda col:col.get("dbColumnId") == dbColId)
            dsColId = dsCol.get("id")
            dsColName = dsCol.get("name")
            dsEntity = dsCol.get("dsEntity")
            rowCols.append(Data.RowCol(name=dsColName,dsColumnId=dsColId,colType="dimension",dataType=dbDataType,dbColumnId=dbColId,dbColName=dbColName,dsEntity=dsEntity))
        return rowCols 