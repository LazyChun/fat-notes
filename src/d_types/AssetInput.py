from pydantic import BaseModel
from typing import List, Optional, Dict, Any

class CategoryConfig(BaseModel):
    id: str
    name: str
    description: Optional[str] = ""
    tags: Optional[List[str]] = []
    target_folder: Optional[str] = ""

class AssetMeta(BaseModel):
    guid: str
    description: Optional[str] = ""
    category_id: str
    file_size: int
    file_type: str
    created_at: int
    duration: Optional[float] = None
    tags: Optional[List[str]] = []
    
class CategoryInput(BaseModel):
    id: Optional[str] = None
    parentId: Optional[str] = None
    name: str
    description: Optional[str] = ""
    tags: Optional[List[str]] = []
    target_folder: Optional[str] = ""

class PasteInput(BaseModel):
    category_id: str
    target_folder: Optional[str] = None

class AssetListQuery(BaseModel):
    keyword: Optional[str] = None
    category_id: Optional[str] = None
    file_type: Optional[List[str]] = []
    tags: Optional[List[str]] = []
    page: int = 1
    page_size: int = 50

class AssetUpdateInput(BaseModel):
    description: Optional[str] = None
    tags: Optional[List[str]] = None

class AssetDeleteInput(BaseModel):
    guid: str

class AssetRenameInput(BaseModel):
    guid: str
    new_name: str

class AssetMoveInput(BaseModel):
    guid: str
    target_folder: str

class NewFolderInput(BaseModel):
    category_id: str
    target_folder: Optional[str] = None
    folder_name: str


