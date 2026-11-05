from pydantic import BaseModel, ConfigDict
from typing import List, Union, Optional, Any


class WPosition(BaseModel):
    model_config = ConfigDict(extra="allow")
    x: Optional[float] = None
    y: Optional[float] = None
    w: Optional[float] = None
    h: Optional[float] = None
    minW: Union[float, None] = None
    minH: Union[float, None] = None


# 块 input
class Input(BaseModel):
    model_config = ConfigDict(extra="allow")
    # 新建时由服务端生成。编辑、删除仍要带已有 id。
    id: Optional[str] = None
    title: Union[str, None] = None
    showTitle: Union[bool, None] = None
    layout: Union[WPosition, None] = None
    type: str
    defaultTitle: Union[str, None] = None
    # 所属仪表id
    boardId: str
    # 父组件id
    parentId: Union[str, None] = None
    # 请求参数
    reqParams: Union[dict, None] = None
    # 卡片私有配置
    options: Union[dict, None] = None
    # 公共配置
    commonOptions: Union[dict, None] = None
    # aiMarks
    aiMarks: Union[dict, None] = None
    actions: Union[List[Any], None] = None
    lines: Union[List[Any], None] = None
    linkLines: Union[List[Any], None] = None
    createTime: Union[str, None] = None
    lastUpdatedTime: Union[str, None] = None


class ActionsInput(BaseModel):
    id: str
    # 所属仪表id
    boardId: str
    # 事件配置
    actions: Union[List[object], None] = None


class LinesInput(BaseModel):
    id: str
    # 所属仪表id
    boardId: str
    # 事件配置
    lines: Union[List[object], None] = None


class LinkLinesInput(BaseModel):
    id: str
    # 所属仪表id
    boardId: str
    # 事件配置
    linkLines: Union[List[object], None] = None


# 克隆组件
class Clone(BaseModel):
    boardId: Optional[str] = None
    # 克隆的组件
    inputs: List[Input]


# 删除组件
class Delete(BaseModel):
    id: str
    # 所属仪表id
    boardId: str


# 触发事件
class Trigger(BaseModel):
    blockType: str = ""
