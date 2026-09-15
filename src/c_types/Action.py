from pydantic import BaseModel, Field
from typing import List,Union,Dict
from utils import time,id

class RelatePayload(BaseModel):
    linkLineIds:List[str] = Field(default_factory=list)


class Item(BaseModel):
    #单任务id
    id:str
    # 动作id  如 filter-过滤  linkTo-跳转等 drill-下钻 update-更新配置properties delete-删除数据 relate-联动
    actionId:str
    # 动作名称
    name:str
    # 是否启用
    enable:bool
    # 事件触发方式
    trigger:str
    # 关联配置
    relate:Union[RelatePayload,None] = None
    

# 单个子任务
class UnitTask:
    #单任务id
    id:str
    #所属job的id
    jobId:str
    # 当前客户端websockert id  没有的话为 system
    clientId:str
    # 前一级任务
    parentId:str
    # 任务状态 pending-准备中  working-执行中 finished-执行完毕
    status:str
    # 有前端任务
    frontTask:bool = False
    # 错误信息
    errorMsg:Union[str,None] = None
    # 作用的组件id
    blockId:str
    # 作用的组件所在仪表的id
    boardId:str
    # 事件配置
    action:Union[Item,None] = None
    # 创建时间
    createTime:int
    # 执行次数
    exeCount:int
    # 输入的参数
    params:Dict
    # 执行的结果
    resulst:Dict
    def __init__(self,id:str,jobId:str,clientId:str,parentId:str,status:str,blockId:str,boardId:str):
        self.id = id
        self.clientId = clientId
        self.jobId = jobId
        self.parentId = parentId
        self.status = status
        self.frontTask = False
        self.errorMsg = None
        self.blockId = blockId
        self.boardId = boardId
        self.action = None
        self.createTime = time.nowIntTimestamp()
        self.exeCount = 0
        self.params = {}
        self.resulst = {}



# 工作线 一次触发的任务
class Job:
    # id
    id:str
    # 当前客户端websockert id  没有的话为 system
    clientId:str
    # 在同一堆栈的所有任务列表
    tasks:List[UnitTask]
    # 整体任务状态 pending-准备中  working-执行中 finished-执行完毕
    status:str
    # 是否执行成功
    success:bool = True
    # 用过的boards缓存  用来取blocks中的 lines linkLines等关系
    boardsCache:List[Dict]
    # 创建时间
    createTime:int
    finishTime:Union[int,None] = None
    # 是否是循环任务  如果是循环任务，其task将重复使用   并且将不会由单个线程来完成此任务，除非特殊指定
    circle:bool = False
    def __init__(self,id:str,clientId:str,status:str):
        self.id = id
        self.clientId = clientId
        self.status = status
        self.tasks = []
        self.success = True
        self.boardsCache = []
        self.createTime = time.nowIntTimestamp()
        self.finishTime = None
        self.circle = False

# 工作线集合
class JobLines:
    # 工作线类型
    type:str
    jobs:List[Job]
    def __init__(self,type:str):
        self.type = type
        self.jobs = []

# 消息单项
class FrontMessageItem(BaseModel):
    id:str
    # 消息单项类型
    type:str = "relate"
    # 作用的目标仪表盘
    boardId:str
    fromBlockId: str
    toBlockId: str
    # 事件id
    actionId:str
    # pipeLine  一个卡片可能对应多个传控线
    pipeLines:List[Dict] = Field(default_factory=list)
    # 出参值
    params:Dict = Field(default_factory=dict)
    def __init__(self,boardId:str,fromBlockId:str,toBlockId:str,actionId:str):
        newId = id.new()
        super().__init__(id=newId, boardId=boardId,fromBlockId= fromBlockId,toBlockId = toBlockId,actionId=actionId)

# 返回给前端的任务消息
class FrontMessage(BaseModel):
    # 消息单项列
    items:List[FrontMessageItem] = Field(default_factory=list)
    # 消息发送时间
    createTime:str = time.formatNow()
    # 消息类型 blockEvent-组件事件 alertEvent-告警类型
    type:str
    def __init__(self,type:str):
        super().__init__(type=type)
    
    
