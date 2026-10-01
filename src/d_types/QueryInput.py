from pydantic import BaseModel
from typing import List,Union,Dict
from dataclasses import dataclass
from d_types import FilterInput,DbInput


# 过滤单项
class Filter(BaseModel):
    id:str
    # 过滤关键字
    keyword:Union[str,None] = None
    # 过滤操作符号
    operator:str
    # 过滤值
    value:Union[str,None] = None

class FuncLabel(BaseModel):
    id:str
    dsColumnId:Union[str,None] = None

# 数据处理函数
class DataFunction(BaseModel):
    id:str
    # 函数Id  比如说ln log 等
    funcId:str
    # 函数类型  无参函数等
    type:str
    # 函数值
    value:Union[str,None] = None
    # 维度选择 topK等函数要用 数据源的columnId
    dimensions:Union[List[FuncLabel],None] = None
    # 其他值 JSON格式化值 用建值对区分功能 如 {range:133} 代表范围值133
    otherValues:Union[object,None] = None


# 数据表查询排序项
class TableOrderBy(BaseModel):
    id:str
    # 排序列 dsColumnId
    colId:str
    # 排序方向 asc desc
    direction:str

# 数据表查询配置 仅 queryMode == 'table' 时使用
class TableConfig(BaseModel):
    # 名称项列 dsColumnId
    nameColId:Union[str,None] = None
    # 值项列 dsColumnId 当 valueAgg=count 时可为空
    valueColId:Union[str,None] = None
    # 值项聚合方式 none count sum avg min max
    valueAgg:Union[str,None] = None
    # 分组列 dsColumnId 列表
    groups:List[str] = []
    # 过滤条件
    filters:List[Filter] = []
    # 排序
    orderBy:List[TableOrderBy] = []
    # 限制返回条数
    limit:Union[int,None] = None


# 数据项查询配置
class DataConfig(BaseModel):
    # 数据项 type为query时必填
    dsTableId:Union[str,None] = None
    # 过滤条件
    filters:List[Filter] = []
    # 数据处理函数
    funcs:List[DataFunction] = []
    # 最小间隔
    interval: Union[int,None] = None
    # 最大数据量
    maxDataPoints:Union[int,None] = None
    # 最小间隔单位
    intervalUnit:Union[str,None] = None

class ExpressionConditionItem(BaseModel):
    # 表达式单项id
    id:str
    # and-且 or-或  第一个when 当
    relation:str
    # 查询id 不能是自己，不能循环引用
    queryId:str
    # 聚合方式
    aggregation:str
    # 比较操作符 >= = 等
    operator:str
    # 比较值  number 时间等
    compareValue:str

# 表达式条件
class ExpressionCondition(BaseModel):
    id:str
    # 所有条件
    items:List[ExpressionConditionItem] = []
    # 如果trueValue falseValue不填，此过滤条件忽略
    # 符合条件后展示值 默认为1
    trueValue:Union[str,None] = None
    # 不符合条件的展示值 如果不填，展示原值
    falseValue:Union[str,None] = None
    #  数据聚合方式 当value为 A B 等数据项时展示 默认为avg
    trueValueAggregation:Union[str,None] = None
    #  数据聚合方式 当value为 A B 等数据项时展示 默认为avg
    falseValueAggregation:Union[str,None] = None
    


# 表达式配置
class ExpressionConfig(BaseModel):
    # 表达式类型 math-数学 condition-条件
    type:str
    # 数值表达式值 type为math时必填
    mathValue:Union[str,None] = None
    # 条件表达式值 type为conditions时必填
    conditionsValue:Union[List[ExpressionCondition],None] = None

# 查询项
class Query(BaseModel):
    # 查询id
    id:str
    # 查询引用标识 如A,B,C
    refId:str
    # 别名
    alias:Union[str,None] = None
    # 查询类型 query-查询 expression-表达式
    type:str
    # 查询模式 metric-指标(默认) table-数据表查询 仅 type == 'query' 时有效
    queryMode:Union[str,None] = None
    # 是否展示
    show:bool
    # 数据源  如果值为expression,则为表达式 其他情况下为数据源id
    dbSource:str
    # 数据项配置
    dataConfig:Union[DataConfig,None] = None
    # 数据表查询配置 仅 queryMode == 'table' 时使用
    tableConfig:Union[TableConfig,None] = None
    # 表达式配置
    expressionConfig:Union[ExpressionConfig,None] = None

# 查询配置
class Params(BaseModel):
    # 对于一些需要染色项的图表，默认以第一个高亮的为染色项，染色项在右侧图表配置配置
    # 查询配置
    queries:List[Query]
    # 最小间隔
    interval: Union[int,None] = None
    # 最大数据量
    maxDataPoints:Union[int,None] = None
    # 最小间隔单位
    intervalUnit:Union[str,None] = None

# 查询过滤参数
class FilterParams(Params):
    # 数据开始时间
    startTime:str
    # 数据结束时间
    endTime:str

@dataclass
class DisplayFilter(BaseModel):
    # 数据源id
    dsId:str
    # 数据源tableId
    dsTableId:str
    # 反选对象id列表
    ids:Union[List[int],List[str]]

class DimensionOptionsFilter(BaseModel):
     # 数据源表ID
     dsTableId:str
     # 数据源id
     dsId:str
     # 分页条件
     pagination:FilterInput.Pagination
     # 过滤文本
     searchText:Union[str,None]= None
     # 过滤的列
     cols:List[str]
