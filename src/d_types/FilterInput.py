from pydantic import BaseModel
from typing import List,Union

class Pagination(BaseModel):
    pageSize:int
    page:int
    sort:Union[str,None] = None
    order:Union[str,None]= None

class FilterItem(BaseModel):
    id:str
    keyword:str
    value:Union[str,None] = None
    operator:str

