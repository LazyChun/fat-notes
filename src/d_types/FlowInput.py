from pydantic import BaseModel
from c_types import Flow


class Execte(BaseModel):
    # 组件id
    blockId: str = ""
    # 仪表id
    boardId: str
    # 当前客户端websockert id
    clientId: str
    flow: Flow.Flow
