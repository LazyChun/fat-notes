from pydantic import BaseModel
from typing import List,Union

class UnitItem(BaseModel):
    # 单位id
    id:str
    # 单位类型  custom-自定义  default-默认
    type:str
    # 单位名称
    name:str
    # 分类
    category:str
    # 进位值
    placeValue:Union[float,None] = None
    # 下级进位单位id
    nextUnitId:Union[str,None] = None
    # 单位描述
    description:Union[str,None] = None
  
    


type UnitLine = List[UnitItem]

class UnitLines(BaseModel):
    # 自定义单位链条
    lines:List[UnitLine] = []