from typing import List,Union,Dict
from pydantic import BaseModel
from datetime import datetime

class QueryResult(BaseModel):
    count:int = 0
    items:List[object] = []
    def __init__(self,count:int,items:List[object]):
        super().__init__(count = count,items = items)

# 数据列
class RowCol(BaseModel):
    # 数据列返回名称  （数据源列名称）
    name:str
    # 数据表列名称
    dbColName:str
    # 数据列类型 metric-指标  dimension-维度 time-时间
    colType:str
    # 数据值类型 number string boolean date entity tags  
    dataType:str
    # 实体列
    dsEntity:Union[Dict,None] = None
    # 数据列数据源列id
    dsColumnId:str
    # 数据列数据表列id
    dbColumnId:str
    # 指标单位
    unit:Union[str,None] = None
    # 指标默认小数位数
    precision:Union[int,None] = None


class QueryDimension(BaseModel):
    # 数据源id  
    dsItemId:str
    # 数据源Table id
    dsTableId:str
    # 数据源列
    dsColId:str
    # 数据库数据列名
    dbColName:str
    # 名称 （数据源 列名）
    name:str
    # 维度值
    value:Union[str,int,float,None]

class QueryField(BaseModel):
    # field ID
    id:str
    # 维度列名称
    name:str
    # 列类型
    colType:str
    # 数据类型
    dataType:str
    # 数据维度信息
    dimensions:Union[List[QueryDimension],None] = None
    # 指标单位
    unit:Union[str,None] = None
    # 指标默认小数位数
    precision:Union[int,None] = None

# 表达式对应的Field
class ExpressField(BaseModel):
    # 查询引用标识 对应Query.refId
    queryRefId:str
    fieldId:str

class FrameData(BaseModel):
    # 数据含义
    fields:List[QueryField]
    # 当前Frame数据值
    values:List[List[Union[int,float,str,None,datetime]]]
    # frame类型 normal-普通数据  displayCol-反选列 （如实体，标签数据需要反选名称） 
    type:str
    # 分组key值,方便后续计算表达式 只有指标FrameData有
    groupKey:Union[str] = None
    # 表达式对应的fields 只有在为表达式数据时，才有值
    expressFields:Union[List[ExpressField]] = None

# 单个Query数据集合
class QueryData(BaseModel):
    # 查询query id
    queryId:str
    # 查询引用标识 A B等
    queryRefId:str
    # 数据查询状态  正常情况为200
    status:int
    # 数据集
    frames:List[FrameData] = []

