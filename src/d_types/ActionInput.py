from pydantic import BaseModel
from typing import List, Dict, Optional
from c_types import Action


class Execute(BaseModel):
    # 事件
    action: Action.Item
    # 组件id
    blockId: str
    # 仪表id
    boardId: str
    # 当前客户端websockert id
    clientId: str
    # 入参
    params: Dict
    # FunctionRender 等场景下，事件链路对应的原始board文件路径（绝对路径）
    boardPath: Optional[str] = None
    # 前端当前实际渲染出来的组件id列表，用于判断是否可前端执行
    renderedBlockIds: Optional[List[str]] = None
