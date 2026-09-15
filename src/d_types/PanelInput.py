from pydantic import BaseModel
from typing import List

# 单页input
class PageInput(BaseModel):
    id:str
    boardId:str
    preview:bool=False

# splitPanel input
class PanelInput(BaseModel):
    id:str
    activeTabId:str
    tabs:List[PageInput]
    widthRatio:float