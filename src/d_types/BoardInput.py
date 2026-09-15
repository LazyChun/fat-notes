from pydantic import BaseModel, Field
from d_types import BlockInput
from typing import List, Union


class BoardInput(BaseModel):
    id: str
    name: str
    type: str
    blocks: List[BlockInput.Input] = Field(default_factory=list)


class BoardCreateInput(BaseModel):
    name: str
    parentId: Union[str, None] = None
    type: str
    activeCatalog: Union[str, None] = None


class Delete(BaseModel):
    id: str


class Rename(BaseModel):
    id: str
    name: str


class Clone(BaseModel):
    id: str


class Fetch(BaseModel):
    id: str


class BatchFetch(BaseModel):
    ids: List[str]
