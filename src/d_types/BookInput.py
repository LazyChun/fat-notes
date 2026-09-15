from pydantic import BaseModel
from typing import List,Union

# 分类移动输入
class CatalogMove(BaseModel):
    originalId:str
    targetId:str
    # 是否是平级移动
    dropToGap:bool
    # 是否是抵用到目标上方了
    dropPostion:int

# 分类配置输入
class CatalogsConf(BaseModel):
    activeCatalog:str
    expandedCatalogs:List[str]
    filesDirectoryExpandedKeys:List[str]

