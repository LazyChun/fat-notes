from pydantic import BaseModel
from typing import List,Union,Dict
from d_types import FilterInput

class Column(BaseModel):
     id:str
     # 维度名称
     name:str
     # mysql等数据表维度的底名
     tableColumnName:Union[str, None]
     # 是否自动生成
     autoCreate:Union[bool,None]
     # 数据类型
     dataType:str
     # 是否是必填 如果是必填项用户不填就随机生成一个
     required:Union[bool,None]

class Table(BaseModel):
     # tableId
     id:str
     # 表名
     name:str
     # mysql等数据表的底名
     tableName:Union[str, None]
     # 数据列
     columns:List[Column]

# 数据源详情
class Info(BaseModel):
     id:str
     # 数据库类型
     dbType:str
     # 数据源名称
     name:str

     # mysql等数据库会用到的一些设置
     # 数据库端口
     dbPort:Union[str,None] = None
     # 数据库ip
     dbIp:Union[str,None] = None
     # 是否是当前页面私有的数据源
     pagePrivate:Union[bool,None] = None
     # sqlite3数据库id
     sqlite3Id:Union[str,None] = None
     # 所属块路径
     blockPath:Union[List[str],None] = None


# 数据库单项
class DbItem(BaseModel):
     id:str
     dbType:str
     # 数据库名称 不可重复
     name:str
     # 数据库是否可用
     enable:bool

     # mysql等数据库会用到的一些设置 
     # 数据库端口
     dbPort:Union[str,None] = None
     # 数据库ip
     dbIp:Union[str,None] = None
     # 数据库用户
     dbUsername:Union[str,None] = None
     # 数据库登录密码
     dbPassword:Union[str,None] = None
     
     # sqlite3数据库id  用来组成sqlite3 path
     sqlite3Id:Union[str,None] = None

class Delete(BaseModel):
     id:str

class Sync(BaseModel):
     id:str

class TableDelete(BaseModel):
     id:str
     dbId:str

class EditDbTable(BaseModel):
     id:str
     dbId:str
     tableName:str
     optionDisplayCols:Union[List[str],None] = None

class DbTable(BaseModel):
     id:str
     dbId:str


class DbTableColEntity(BaseModel):
     dbTableId:str
     dbId:str
     targetCol:str
     displayCol:str

class DbCol(BaseModel):
     # col ID
     id:str
     dbTableId:str
     dbId:str
     # 列名称
     name:str
     # 是否自动生成
     autoCreate:Union[bool,None] = None
     # 数据类型
     dataType:str
     # 是否必填
     required:Union[bool,None] = None
     # 实体
     entity:Union[DbTableColEntity,None] = None
     
class DbColDelete(BaseModel):
     # col ID
     id:str
     dbTableId:str
     dbId:str


# 查询过滤
class DbTableFilter(BaseModel):
     # 分页条件
     pagination:FilterInput.Pagination
     # 过滤条件
     items:List[FilterInput.FilterItem]
     # 表ID
     dbTableId:str
     # 数据库id
     dbId:str

class DbSelectOptions(BaseModel):
     # 表ID
     dbTableId:str
     # 数据库id
     dbId:str
     # 分页条件
     pagination:FilterInput.Pagination
     # 过滤文本
     searchText:Union[str,None]= None
     # 过滤的列
     cols:List[str]

class DbDistinctQuery(BaseModel):
     # 数据库id
     dbId:str
     # 表ID
     dbTableId:str
     # 列名，必须是该表已有列
     column:str

class DbDisplayFilter(BaseModel):
     # 表ID
     dbTableId:str
     # 数据库id
     dbId:str
     ids:Union[List[int],List[str]]

class DbTableColUpdate(BaseModel):
     # 表ID
     dbTableId:str
     # 数据库id
     dbId:str
     # 原列名称
     colName:str
     # 新列名
     newColName:str

class DbTableRowUpdate(BaseModel):
     # 行id
     id:int
     # 表ID
     dbTableId:str
     # 数据库id
     dbId:str
     # 更新的参数
     params:Dict

class DbTableRowsDelete(BaseModel):
     # 表ID
     dbTableId:str
     # 数据库id
     dbId:str
     # 删除的行id
     ids:List[int]

class DbTableRowsExport(BaseModel):
     # 表ID
     dbTableId:str
     # 数据库id
     dbId:str
     # 分页条件
     pagination:FilterInput.Pagination
     # 过滤条件
     items:List[FilterInput.FilterItem]
     # 导出的文件类型 xls csv json
     exportType:str

class DbTableHideCols(BaseModel):
     # 表ID
     dbTableId:str
     # 数据库id
     dbId:str
     # 列id
     colIds:List[str]

class DbTableRowsAdd(BaseModel):
     # 表ID
     dbTableId:str
     # 数据库id
     dbId:str
     # 批量新增的对象
     newItems:List[Dict]
     # 目标行id
     targetRowId:Union[int,None] = None
     # 插入类型
     insertType:Union[str,None] = None

class DbTableRowsSort(BaseModel):
     # 表ID
     dbTableId:str
     # 数据库id
     dbId:str
     # 移动的行id
     moveRowId:int
     # 目标行id
     targetRowId:int
     # 移动到目标行的位置  before-在目标行之前  after-在目标行之后
     position:str
      # 分页条件
     pagination:FilterInput.Pagination
     # 过滤条件
     items:List[FilterInput.FilterItem]
