from pydantic import BaseModel
from typing import List,Union,Dict
from dataclasses import dataclass
from d_types import FilterInput,DbInput


class TableDelete(BaseModel):
     dsTableId:str
     dsId:str

class DsTableCreate(BaseModel):
     dbId:str
     dbTableId:str
     
     dsId:str
     # 数据源表名称
     name:str
     

class DsTableUpdate(BaseModel):
     dsId:str
     dsTableId:str
     # 数据源表名称
     name:str

class DsColumnEntity(BaseModel):
     dsId:str
     dsTableId:str
     displayDsCol:Union[str,None] = None

class DsTableColUpdate(BaseModel):
     dsId:str
     dsTableId:str
     dsTableColId:str
     #维度名称
     name:str
     # 数据类型
     colType:str
     # 单位
     unit:Union[str,None] = None
     # 精度
     precision:Union[int,None] = None
     # 数据源实体
     dsEntity:Union[DsColumnEntity,None] = None
     # 数据实体
     dbEntity:Union[DbInput.DbTableColEntity,None] = None
  
class DsTableColsUpdate(BaseModel):
     dsId:str
     dsTableId:str
     dbColIds:List[str]

class DsTableFatSqlCol(BaseModel):
     dsId:str
     dsTableId:str
     dsColId:str
     # 数据类型
     colType:str
     # 列名称
     name:str
     # 是否自动生成
     autoCreate:Union[bool,None] = None
     # 数据类型
     dataType:str
     # 是否必填
     required:Union[bool,None] = None
     # 实体
     entity:Union[DbInput.DbTableColEntity,None] = None
     # 单位
     unit:Union[bool,None] = None
     # 精度
     precision:Union[int,None] = None

class DsColDelete(BaseModel):
     dsId:str
     dsTableId:str
     dsColId:str

class DsFatSqlTableCreate(BaseModel):
     dbId:str
     dsId:str
     # 数据源表名称
     name:str

