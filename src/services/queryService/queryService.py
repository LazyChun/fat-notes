from fastapi import APIRouter
from d_types import Resp,DbInput,DsInput,QueryInput
from c_types import Data
import sqlite3
from typing import Dict,List,Tuple,Union
from dataclasses import asdict
from pydantic import BaseModel
from utils import arr,fTime,id,db,expression
from services.queryService.queryAi import GenerateQueryInput, generate_query_by_ai
from services import configService,updateService,fileService,dbService,dsService
import logging
from locales import t as i18n_t

queryApp = APIRouter()

class RunRawInput(BaseModel):
    dsId: str
    sql: str

#通用数据查询
@queryApp.post("/getData",response_model=Resp)
async def query(input:QueryInput.FilterParams):
    return Resp.ok(run_query_data(input))

@queryApp.post("/runRaw",response_model=Resp)
async def run_raw(input: RunRawInput):
    """执行原始 SQL 查询（插件 SDK 的 runRaw）。"""
    sources = dsService.get_ds_items()
    source = arr.find(sources, lambda s: s.get("id") == input.dsId)
    if not source:
        return Resp.fail(i18n_t("errors.data_source_not_found"))
    dbItems = dbService.get_database_items()
    dbItem = arr.find(dbItems, lambda d: d.get("id") == source.get("dbId"))
    if not dbItem:
        return Resp.fail(i18n_t("errors.database_not_found"))
    dbType = dbItem.get("dbType")
    rows = []
    try:
        if dbType == "fatsql":
            conn = sqlite3.connect(dbService.get_sqlite3_path(dbItem['sqlite3Id']))
            conn.row_factory = sqlite3.Row
            cursor = conn.cursor()
            cursor.execute(input.sql)
            if cursor.description:
                columns = [desc[0] for desc in cursor.description]
                rows = [dict(zip(columns, row)) for row in cursor.fetchall()]
            conn.commit()
            conn.close()
        else:
            conn = dbService.get_pool_connection(dbItem.get("id"))
            with conn.cursor() as cursor:
                cursor.execute(input.sql)
                if cursor.description:
                    columns = [desc[0] for desc in cursor.description]
                    rows = [dict(zip(columns, row)) for row in cursor.fetchall()]
            conn.commit()
    except Exception as e:
        logging.error(f"runRaw error: {e}")
        return Resp.fail(str(e))
    return Resp.ok(rows)


@queryApp.post("/generateByAi", response_model=Resp)
async def generate_by_ai(input: GenerateQueryInput):
    """用自然语言生成当前查询项的配置。"""
    return await generate_query_by_ai(input)


def data_query_ready(query: QueryInput.Query) -> bool:
    """指标查询需要数据源和指标，数据表查询需要数据源和数据表。"""
    if query.type != "query":
        return False
    mode = query.queryMode or "metric"
    if mode not in ("metric", "table"):
        return True
    data_config = query.dataConfig
    ds_table_id = data_config.dsTableId if data_config else None
    return bool(query.dbSource) and bool(ds_table_id)


def run_query_data(input: QueryInput.FilterParams) -> List[dict]:
    """同步执行数据查询并返回与 `/getData` HTTP 接口一致的结构。

    本函数是 `/getData` 的纯逻辑版本，不依赖 FastAPI 上下文，可被宿主
    内部其他服务（如插件后端 hostCall 桥接）直接调用。

    Returns:
        List[dict]：每个 dict 是 `Data.QueryData.model_dump()` 的结果，
        仅包含 `show=True` 的 query 的数据（与 HTTP 接口行为一致）。
    """
    sources = dsService.get_ds_items()
    dbItems = dbService.get_database_items()

    # 表达式
    eQueries:List[QueryInput.Query] = expressionQueries(input)
    # 查询项
    queryList:List[QueryInput.Query] = arr.filter(input.queries,lambda q:q.type == 'query')
    queries:List[QueryInput.Query] = usedQueries(eQueries, queryList, input)
    results:List[Data.QueryData] = []
    # 查询项查询
    for query in queries:
        if query.type == "query" and not data_query_ready(query):
            continue
        dsItem = arr.find(sources,lambda s:s.get("id") == query.dbSource )
        if not dsItem:
            continue
        dbItem = arr.find(dbItems,lambda d:d.get("id") == dsItem.get("dbId"))
        if dsItem and dbItem:
           result = queryOne(input, query, dsItem, dbItem)
           results.append(result)
    # 表达式项查询
    for eQuery in eQueries:
        result = expressionOne(input, eQuery,results, sources, dbItems)
        results.append(result)
    showQueryRefIds = arr.map(arr.filter(input.queries,lambda q:q.show),lambda q:q.refId)
    # 过滤后的展示结果
    showResults = arr.filter(results,lambda r:r.queryRefId in showQueryRefIds)
    # 整合查询结果
    return [result.model_dump() for result in showResults]
     

# 通用维度反选  
@queryApp.post("/display",response_model=Resp)
def display(params:QueryInput.DisplayFilter):
    sources = dsService.get_ds_items()
    
# 通用下拉查询
@queryApp.post("/dimensionOptions",response_model=Resp)
def dimensionOptions(params:QueryInput.DimensionOptionsFilter):
    sources = dsService.get_ds_items()

# 查询实体标签列反选值
def colDisplayOptionsFrames(rowCols:List[Data.RowCol], rows:List[Tuple], query:QueryInput.Query, source:Dict):
    frames:List[Data.FrameData] = []
    displayRowCols = arr.filter(rowCols,lambda rowCol:rowCol.dataType == "entity" or rowCol.dataType == "tags")
    if len(displayRowCols) <= 0 or query.type == "expression":
        return frames
    dsItems = dsService.get_ds_items()    
    for index, rowCol in enumerate(rowCols):
        if rowCol.dataType == "entity" or rowCol.dataType == "tags":
            frameData: Data.FrameData = Data.FrameData(type="displayCol",values=[],fields=[])
            ids:List[str] = []
            for row in rows:
                value = str(row[index])
                values = value.split(",")
                ids = arr.uniq(ids + values)
            # 反选名称
            displayNames:List[str] = []
            dsEntity = rowCol.dsEntity
            dsId = dsEntity.get("dsId")
            dsItem = arr.find(dsItems, lambda item:item.get("id") == dsId)
            dsTableId = dsEntity.get("dsTableId")
            dsTables = dsItem.get("tables")
            dsTable = arr.find(dsTables,lambda dsT:dsT.get("id") == dsTableId)
            displayDsCol = dsEntity.get("displayDsCol")
            dbId = dsItem.get("dbId")
            dbTableId = dsTable.get("dbTableId")
            resp = dbService.query_display_items({"dbTableId":dbTableId,"dbId":dbId,"ids":ids})
            if resp.get("isOk"):
                items = resp.get("data")
                for item in ids:
                    item = arr.find(items,lambda i:i.get("id") == item or i.get("ID") == item)
                    displayValue =  item.get(displayDsCol) if item else ""
                    displayNames.append(displayValue)
                    
            frameData.values.append(ids)
            frameData.values.append(displayNames)
            frameData.fields.append(Data.QueryField(id=id.new(), name="value",colType="dimension",dataType="str"))
            frameData.fields.append(Data.QueryField(id=id.new(), name="name",colType="dimension",dataType="str"))
            frames.append(frameData)
    return frames

# 拼接frames
def createFrames(rowCols:List[Data.RowCol],rows:List[Tuple],query:QueryInput.Query):
    frames:List[Data.FrameData] = []
    groupRowCols = rowCols[2:]
    groupsMap = arr.group_by(rows,lambda r:",".join(str(i) for i in r[2:]))
    groupsValues = groupsMap.items()
    for groupKey, groupValues in groupsValues:
        gKey = query.refId + "=>" + groupKey
        frameData: Data.FrameData = Data.FrameData(type="normal",values=[],fields=[],groupKey=gKey)
        times:List[str] = []
        metricValues:List[Union[float,None,int]] = []
        for row in groupValues:
            time = row[0]
            value = row[1]
            times.append(time)
            metricValues.append(value)
        frameData.values.append(times)
        frameData.values.append(metricValues)
        firstRow = arr.head(groupValues)
        frameData.fields.append(Data.QueryField(id=id.new(),name=rowCols[0].name,colType="time",dataType="date"))
        fieldDimensions:List[Data.QueryDimension] = []
        for index,groupCol in enumerate(groupRowCols):
            value = None
            if firstRow:
                value = firstRow[index+2]
            dsTableId = ""
            if query.dataConfig:
                dsTableId = query.dataConfig.dsTableId
            fieldDimensions.append(Data.QueryDimension(name=groupCol.name,value=value,dbColName=groupCol.dbColName,dsColId=groupCol.dsColumnId,dsTableId=dsTableId,dsItemId=query.dbSource))
        frameData.fields.append(Data.QueryField(id=id.new(),name=rowCols[1].name,colType="metric", unit=rowCols[1].unit, precision=rowCols[1].precision, dataType="number",dimensions=fieldDimensions))
        frames.append(frameData)
    return frames

# 拼接数据表查询 frames。数据格式与 createFrames 保持一致:
# values[0] 为名称列(x轴) values[1] 为数值列(y轴)
# rowCols[0].colType 为 'time'(这里指x轴轴列) rowCols[1] 为 metric
def createTableFrames(rowCols:List[Data.RowCol],rows:List[Tuple],query:QueryInput.Query):
    frames:List[Data.FrameData] = []
    if not rowCols or len(rowCols) < 2:
        return frames
    groupRowCols = rowCols[2:]
    # 按分组列拼接 groupKey
    groupsMap = arr.group_by(rows,lambda r:",".join(str(i) for i in r[2:]))
    for groupKey, groupValues in groupsMap.items():
        gKey = query.refId + "=>" + groupKey
        frameData = Data.FrameData(type="normal",values=[],fields=[],groupKey=gKey)
        names:List[Union[str,int,float,None]] = []
        metricValues:List[Union[float,None,int]] = []
        for row in groupValues:
            name = row[0]
            value = row[1]
            names.append(name)
            metricValues.append(value)
        frameData.values.append(names)
        frameData.values.append(metricValues)
        firstRow = arr.head(groupValues)
        # 名称列作为 x 轴 使用 colType=time 保持协议兼容
        frameData.fields.append(Data.QueryField(id=id.new(),name=rowCols[0].name,colType="time",dataType=rowCols[0].dataType or "str"))
        # 组维度
        fieldDimensions:List[Data.QueryDimension] = []
        for index,groupCol in enumerate(groupRowCols):
            value = None
            if firstRow:
                value = firstRow[index+2]
            dsTableId = ""
            if query.dataConfig:
                dsTableId = query.dataConfig.dsTableId
            fieldDimensions.append(Data.QueryDimension(name=groupCol.name,value=value,dbColName=groupCol.dbColName,dsColId=groupCol.dsColumnId,dsTableId=dsTableId,dsItemId=query.dbSource))
        frameData.fields.append(Data.QueryField(id=id.new(),name=rowCols[1].name,colType="metric", unit=rowCols[1].unit, precision=rowCols[1].precision, dataType="number",dimensions=fieldDimensions))
        frames.append(frameData)
    return frames

# 查询单个query
def queryOne(input:QueryInput.FilterParams, queryItem:QueryInput.Query, source:Dict,dbItem:Dict):
    queryData:Data.QueryData = Data.QueryData(queryId=queryItem.id,queryRefId=queryItem.refId,status=200,frames= [])
    try:
        # 数据表查询模式
        queryMode = queryItem.queryMode
        if queryMode == "table":
            rowCols, rows = dbService.query_table_one(input, queryItem, source, dbItem)
            frames:List[Data.FrameData] = createTableFrames(rowCols, rows, queryItem)
            displayFrames:List[Data.FrameData] = colDisplayOptionsFrames(rowCols, rows, queryItem, source)
            queryData.frames = frames + displayFrames
        else:
            rowCols,rows = dbService.query_one(input, queryItem, source, dbItem)
            frames:List[Data.FrameData] = createFrames(rowCols, rows, queryItem)
            displayFrames:List[Data.FrameData] = colDisplayOptionsFrames(rowCols, rows, queryItem, source)
            queryData.frames = frames + displayFrames
    except Exception as e:
        logging.error("query error===========>>>>",e)
        queryData.status = 500
    return queryData

# 查询单个表达式
def expressionOne(input:QueryInput.FilterParams,queryItem:QueryInput.Query,results:List[Data.QueryData],sources:List[Dict],dbItems:List[Dict]):
    queryData:Data.QueryData = Data.QueryData(queryId=queryItem.id,queryRefId=queryItem.refId,status=200,frames= [])
    # 表达式query refId
    eName = queryItem.refId
    queryRefIds = [query.refId for query in input.queries]
    otherQueryNames = arr.delete(queryRefIds,lambda name:name == eName)
    eConifg = queryItem.expressionConfig
    if not eConifg:
        return queryData
    if eConifg.type == 'math':
      # 数据表达式
      mathFormula = eConifg.mathValue
      # 校验表达式是否正确
      checked = expression.checkExpression(mathFormula, otherQueryNames)
      if not checked:
          queryData.status = 444
          return queryData
      # 如果表达式正确，进行计算
      frames = createMathExpressionFrames(mathFormula, queryItem, results)
      queryData.frames = frames
    elif eConifg.type == 'condition':
      frames = createConditionExpressionFrames(input, queryItem, results)
      queryData.frames = frames
    return queryData

# 创建数学表达式frames
def createMathExpressionFrames(mathFormula:str, queryItem:QueryInput.Query, results:List[Data.QueryData]):
    frames:List[Data.FrameData] = []
    # 表达式中的变量
    vars = expression.getExpressionVars(mathFormula)
    
    # 获取计算线条
    clacLines:List[List[str]] = []
    for vIndex, var in enumerate(vars):
        varResult:Data.QueryData = arr.find(results, lambda r:r.queryRefId == var)
        if not varResult:
            return frames
        vFrames:List[Data.FrameData] = arr.filter(varResult.frames, lambda frame:frame.type == "normal")
        newClacLines:List[List[str]] = []
        if vIndex == 0:
            newClacLines = arr.map(vFrames,lambda f:[f.groupKey])
            clacLines += newClacLines
            continue
        isSameGroup = True
        linesLastKeyList:List[str] =arr.uniq(arr.map(clacLines,lambda line:arr.last(line)))
        if len(linesLastKeyList) != len(vFrames):
            isSameGroup = False
        if not arr.find(linesLastKeyList,lambda key:arr.find(vFrames,lambda f:f.groupKey == key)):
            isSameGroup = False
        if isSameGroup:
            for cLine in clacLines:
                cLine += cLine +[arr.last(cLine)]
        else:
            for cLine in clacLines:
                oldCline = [] + cLine
                for fIndex, frame in enumerate(vFrames):
                    groupKey = frame.groupKey
                    if fIndex == 0:
                       cLine.append(groupKey)
                    else:
                       newClacLines.append(oldCline + [groupKey])
        clacLines += newClacLines
    # 全部的Frames   
    allFrames:List[Data.FrameData] = []
    # 遍历结果集中的Frame,设置给alllFrames
    for result in results:
        allFrames += result.frames
    
    # 获取线条后，拼接frame  
    for cIndex, clacLine in enumerate(clacLines):
        eGroupKey = "[" + mathFormula + "]" +"[&&]".join(clacLine)
        eFrame:Data.FrameData = Data.FrameData(fields=[],values=[],groupKey = eGroupKey,type="normal")
        times:List[str] = []
        clacFrames:List[Data.FrameData] = []       
        for gIndex, gKey in enumerate(clacLine):
            queryRefId = vars[gIndex]
            varResult:Data.QueryData = arr.find(results, lambda r:r.queryRefId == queryRefId)
            vFrame:Data.FrameData = arr.find(varResult.frames, lambda f:f.groupKey == gKey)
            vFrameTimes = vFrame.values[0]
            times += arr.uniq(times + vFrameTimes)
            clacFrames.append(vFrame)
        times = sorted(times)
        values:List[Union[int,float,None,str]] = []
        for time in times:
            # 变量值
            vValues:Dict = {}
            for index,var in enumerate(vars):
                value = 0
                cFrame = clacFrames[index]
                cFValues = cFrame.values[1]
                cFTimes = cFrame.values[0]
                timeIndex = arr.find_index(cFTimes,lambda cT:cT == time)
                if timeIndex >= 0:
                   value = cFValues[timeIndex]
                vValues[var] = value
            values.append(expression.calcExpression(expression=mathFormula, variables = vValues))
        eFrame.values = [times, values]
        eFrame.fields = [Data.QueryField(id=id.new(),name="time", colType="time" ,dataType="date"), Data.QueryField(id=id.new(),name="value", colType= "metric",dataType= "number")]         
        expressFields:List[Data.ExpressField] = []
        for item in clacLine:
            # 获取queryRefId
            queryRefId = item.split("=>")[0]  # 正确的字符串分割方式
            frame = arr.find(allFrames, lambda f:f.groupKey == item)
            if frame is not None:  # 使用Python推荐的比较方式
                # 指标field
                metricField = arr.find(frame.fields, lambda f:f.colType == 'metric')
                if metricField is not None:
                    expressField:Data.ExpressField = Data.ExpressField(queryRefId=queryRefId, fieldId=metricField.id)
                    expressFields.append(expressField)
        eFrame.expressFields = expressFields
        frames.append(eFrame)
    return frames

# 创建条件表达式frames
def createConditionExpressionFrames(input:QueryInput.FilterParams,queryItem:QueryInput.Query, results:List[Data.QueryData]):
    frames:List[Data.FrameData] = []
    queries = input.queries
    conditions = queryItem.expressionConfig.conditionsValue
    eFrame:Data.FrameData = Data.FrameData(fields=[],values=[],groupKey="conditionExpression"+str(queryItem.refId),type="normal")
    allUsedQueryNames:List[str] =  []
    for condition in conditions:
        conditionItems = condition.items
        for cItem in conditionItems:
            queryId = cItem.queryId
            query:QueryInput.Query = arr.find(queries, lambda q:q.id == queryId)
            if not query:
                continue
            allUsedQueryNames.append(query.refId)
    allUsedQueryNames = arr.uniq(allUsedQueryNames)
    times:List[str] = []

    for queryName in allUsedQueryNames:
        varResult:Data.QueryData = arr.find(results, lambda r:r.queryRefId == queryName)
        if not varResult:
            continue
        vFrames = varResult.frames
        for vFrame in vFrames:
            vFrameTimes = vFrame.values[0]
            times += arr.uniq(times + vFrameTimes)
    times = sorted(times)
    values:List[Union[int,float,None,str]] = arr.map(times,lambda t:None)
    for tIndex, time in enumerate(times):
      for condition in conditions:
        conditionItems = condition.items
        conditionAndItemsList:List[List[QueryInput.ExpressionConditionItem]] = []
        conditionAndItems:List[QueryInput.ExpressionConditionItem] = []
        for cItem in conditionItems:
            if cItem.relation == "and":
                conditionAndItems.append(cItem)
            elif cItem.relation == "or":
                conditionAndItemsList.append([] + conditionAndItems)
                conditionAndItems = [cItem]
        conditionAndItemsList.append(conditionAndItems)
        isTrueCondition = False
        for conditionAndItems in conditionAndItemsList:
            if isTrueAndConditions(conditionAndItems, input, results, time):
                isTrueCondition = True
                break
        if isTrueCondition:
            values[tIndex] = getConditionValue(True,condition, results, time) 
        else:
            if condition.falseValue != None:
               values[tIndex] = getConditionValue(False,condition, results, time) 
    eFrame.fields = [Data.QueryField(id=id.new(), name="time", colType="time" ,dataType="date"), Data.QueryField(id=id.new(), name="value", colType= "metric",dataType= "number")]         
    eFrame.values = [times, arr.map(values,lambda v:float(v) if v != None else None)]
    frames.append(eFrame)    
    return frames

# 判断表达式and条件是否为真
def isTrueAndConditions(items:List[QueryInput.ExpressionConditionItem],input:QueryInput.FilterParams,results:List[Data.QueryData],time:str):
    isTrue = True
    for item in items:
       conditionTrue = isTrueCondition(item, input, results, time)
       if not conditionTrue:
           isTrue = False
           break
    return isTrue

# 判断表达式条件是否为真
def isTrueCondition(item:QueryInput.ExpressionConditionItem, input:QueryInput.FilterParams,results:List[Data.QueryData],time:str):
    queries = input.queries
    agg = item.aggregation
    operator = item.operator
    compareValue = float(item.compareValue)
    result = arr.find(results, lambda r:r.queryId == item.queryId)
    if not result:
        return False
    aggValue = getAggValue(agg, result, time)
    if aggValue == None:
       if operator == "empty":
           return True
       else: 
           return False
    if operator == "largerThan":
        return aggValue > compareValue 
    elif operator == "lessThan":
        return aggValue < compareValue
    elif operator == "equal":
        return aggValue == compareValue
    elif operator == "notEqual":
        return aggValue != compareValue
    elif operator == "largerThanEqual":
        return aggValue >= compareValue
    elif operator == "lessThanEqual":
        return aggValue <= compareValue     
    return False

# 获取表达式聚合值
def getAggValue(agg:str,result:Data.QueryData,time:str):
    frames = result.frames
    fValues:List[Union[float,int,None]] = []
    for frame in frames:
        tIndex = arr.find_index(frame.values[0],lambda t:t == time)
        if tIndex >= 0:
            fValue = frame.values[1][tIndex]
            if fValue != None:
               fValues.append(fValue) 
    aggValue = arr.aggValue(fValues, agg)
    return aggValue


# 获取条件的值
def getConditionValue(isTrueCondition:bool,condition:QueryInput.ExpressionCondition, results:List[Data.QueryData],time:str):
    if isTrueCondition:
        # 先判断trueValue是否是QueryRefId
        result:Data.QueryData = arr.find(results, lambda r:r.queryRefId == condition.trueValue)
        if result:
            agg = condition.trueValueAggregation
            aggValue = getAggValue(agg, result, time)
            return aggValue
        return condition.trueValue
    else:
        # 先判断falseValue是否是QueryRefId
        result:Data.QueryData = arr.find(results, lambda r:r.queryRefId == condition.falseValue)
        if result:
            agg = condition.falseValueAggregation
            aggValue = getAggValue(agg, result, time)
            return aggValue
        return condition.falseValue


# 表达式项
def expressionQueries(input:QueryInput.FilterParams):
    eQueries:List[QueryInput.Query] = []
    queries:List[QueryInput.Query] = []
    for query in input.queries:
        # 只有展示的expression才进行查询
        if query.type == 'expression' and query.show:
            eQueries.append(query)
        if query.type == 'query':
            queries.append(query)
    # 表达式排序 将只使用了 query或未使用query的表达式的式子放在最前面
    eQueries = expressionsSort(eQueries, queries,input)
    return eQueries
    

# 表达式排序 将只使用了 query或未使用query的表达式的式子放在最前面
def expressionsSort(eQueries:List[QueryInput.Query],queries:List[QueryInput.Query],input:QueryInput.FilterParams):
    # 排序前列的查询
    queryNames = arr.map(queries,lambda q:q.refId)
    eQueryNames = arr.map(eQueries,lambda q:q.refId)
    newEQueries:List[QueryInput.Query] = []
    unusedEQueries:List[QueryInput.Query] = []
    for eQuery in eQueries:
        otherEQueryNames = arr.filter(eQueryNames,lambda eQueryName:eQueryName != eQuery.refId)
        if isQueriesUsedInExpression(queryNames,eQuery,input) and not isQueriesUsedInExpression(otherEQueryNames,eQuery,input):
            newEQueries.append(eQuery)
        else:
            unusedEQueries.append(eQuery)
    if len(newEQueries) > 0:
        return newEQueries + expressionsSort(unusedEQueries, queries + newEQueries ,input)
    else:
       return unusedEQueries

# 获取已使用的queries
def usedQueries(eQueries:List[QueryInput.Query],queries:List[QueryInput.Query],input:QueryInput.FilterParams):
    used:List[QueryInput.Query]= []
    for query in queries:
        if query.show:
            used.append(query)
        else:
            for eQuery in eQueries:
                if isQueriesUsedInExpression([query.refId],eQuery,input):
                    used.append(query)
                    break
    return used

# 表达式中是否包含queryNames
def isQueriesUsedInExpression(queryNames:List[str],expressionQuery:QueryInput.Query,input:QueryInput.FilterParams):
    if len(queryNames) == 0:
        return False
    if expressionQuery.expressionConfig.type == 'math':
        for queryName in queryNames:
            if queryName in expressionQuery.expressionConfig.mathValue:
                return True
    queires = input.queries            
    if expressionQuery.expressionConfig.type == 'condition':
        for queryName in queryNames:
           for condition in  expressionQuery.expressionConfig.conditionsValue:
               if queryName in condition.trueValue if condition.trueValue else "":
                   return True
               if queryName in condition.falseValue if condition.falseValue else "":
                   return True 
               for conditionItem in condition.items:
                    conditionItemQueryRefId = arr.find(queires,lambda q:q.id == conditionItem.queryId).refId
                    if queryName == conditionItemQueryRefId:
                        return True    
    return False