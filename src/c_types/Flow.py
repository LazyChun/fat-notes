# ===============流程数据模型====================
from pydantic import BaseModel, Field
from typing import Any, Optional, List, Literal, Union, Dict
from enum import Enum


# 节点位置配置
class Pos(BaseModel):
    w: float
    h: float
    x: float
    y: float


class ScPoint(BaseModel):
    x: float
    y: float


# 错误处理配置
class ErrorHandling(BaseModel):
    # 超时时间
    timeLimit: int
    # 重试次数
    retryTimes: int
    # 异常处理方式 break-中断 customReturn-返回设定内容 excuteErrorWay-执行异常流程
    exceptionHandling: str  # "break" | "customReturn" | "excuteErrorWay"
    # 自定义返回内容 在exceptionHandling为customReturn时有效
    customReturnContent: Optional[str] = None


# 节点锚点
class Dot(BaseModel):
    id: str
    position: str  # "left" | "top" | "right" | "bottom"
    refId: Optional[str] = None
    refType: Optional[str] = None


# 引用变量配置
class VarRef(BaseModel):
    # 引用参数id
    paramId: str
    # 变量类型 page-本页 system-系统 flow-流程节点 varGroup-变量分组 expression-表达式变量
    varType: str
    # 引用节点id
    nodeId: Optional[str] = None
    # 引用线id
    lineId: Optional[str] = None


# 参数基类
class Param(BaseModel):
    id: str
    # 参数数据类型
    dataType: str
    # 参数名称
    name: Optional[str] = None
    # 参数值 当value = $[varRef]& 时，表示为变量引用
    value: Optional[str] = None
    # 参数说明
    description: Optional[str] = None
    # 引用变量
    varRef: Optional[VarRef] = None


# 输入参数
class InParam(Param):
    # 是否必填
    required: Optional[bool] = None


# 输出参数
class OutParam(Param):
    # 父级参数id
    parentId: Optional[str] = None
    # 子变量路径
    path: Optional[List[str]] = None
    # 子变量字段
    fieldKey: Optional[str] = None
    # 数据格式示例
    mockData: Optional[str] = None


# 卡片类型枚举
class NodeType(Enum):
    # 文本节点
    text = "text"
    # json序列化
    inToJson = "inToJson"
    # json反序列化
    jsonToOut = "jsonToOut"
    # 变量节点
    variable = "variable"
    # 输入点节点
    input = "in"
    # 输出点节点
    output = "out"
    # if节点
    ifNode = "if"
    # 等待节点
    wait = "wait"
    # log节点
    log = "log"
    # http节点
    http = "http"
    # 代码节点
    code = "code"
    # 文档提取器节点
    documentExtractor = "documentExtractor"
    # 新增ds数据
    dsAdd = "dsAdd"
    # 删除ds数据
    dsDelete = "dsDelete"
    # 更新ds数据
    dsUpdate = "dsUpdate"
    # 查询ds数据
    dsQuery = "dsQuery"
    # 消息发送节点
    msgSend = "msgSend"
    # 消息接收节点
    msgReceive = "msgReceive"
    # 开始节点
    start = "start"
    # 结束节点
    end = "end"
    # 鼠标移动节点
    scMouseMove = "scMouseMove"
    # 打开文件节点
    scOpenFile = "scOpenFile"
    scComputer = "scComputer"
    computerPerformance = "computerPerformance"
    # 写入剪切板节点
    scWriteToClipboard = "scWriteToClipboard"
    # 截图节点
    scScreenshot = "scScreenshot"
    # 读取剪切板节点
    scReadFromClipboard = "scReadFromClipboard"
    # 鼠标点击节点
    scMouseClick = "scMouseClick"
    # 打开网页节点
    scBrowserOpenWebPage = "scBrowserOpenWebPage"
    # 下载文件节点
    scBrowserDownloadFile = "scBrowserDownloadFile"
    scBrowserUploadFile = "scBrowserUploadFile"
    # 关闭网页节点
    scBrowserCloseWebPage = "scBrowserCloseWebPage"
    # 刷新网页节点
    scBrowserRefreshWebPage = "scBrowserRefreshWebPage"
    # 点击网页元素节点
    scBrowserClickWebElement = "scBrowserClickWebElement"
    # 悬停网页元素节点
    scBrowserHoverWebElement = "scBrowserHoverWebElement"
    # 网页勾选元素节点
    scBrowserCheckWebElement = "scBrowserCheckWebElement"
    # 网页拖拽元素节点
    scBrowserDragWebElement = "scBrowserDragWebElement"
    scBrowserScrollWebElement = "scBrowserScrollWebElement"
    scBrowserGetWebElementData = "scBrowserGetWebElementData"
    scBrowserSelectWebElement = "scBrowserSelectWebElement"
    # 启动/关闭程序节点
    scLaunchCloseExe = "scLaunchCloseExe"
    # 控制台执行节点
    consoleRun = "consoleRun"
    tts = "tts"
    asr = "asr"
    playAudio = "playAudio"
    playVideo = "playVideo"
    audioTranscode = "audioTranscode"
    videoTranscode = "videoTranscode"
    imageTranscode = "imageTranscode"
    # 注释节点
    annotation = "annotation"
    # 富文本节点
    richText = "richText"
    # 背景板节点
    backdrop = "backdrop"
    # 画板节点
    drawingBoard = "drawingBoard"


# 所有节点的基类
class Node(BaseModel):
    # 唯一id
    id: str
    # 节点位置配置
    pos: Pos
    # 节点名称
    name: str
    # 节点类型
    type: str  # NodeType
    # 锚点出入点方向
    dotsDirection: str  # "leftToRight" | "rightToLeft" | "topToBottom" | "bottomToTop"
    # 节点锚点
    dots: List[Dot]
    # 入参
    inParams: List[InParam]
    # 出参
    outParams: List[OutParam]
    # 节点描述
    description: str
    # 异常处理
    errorHandling: Optional[ErrorHandling] = None

    class Config:
        extra = "allow"


# 节点连接线
class Line(BaseModel):
    id: str
    fromNodeId: str
    toNodeId: str
    fromDotId: str
    toDotId: str


# If条件项
class IfConditionItem(BaseModel):
    id: str
    # equal:= notEqual:<> greater:> less:< greaterOrEqual:>= lessOrEqual:<= contain:包含 notContain:不包含
    operation: str
    # 条件值 可输入变量
    value: Optional[str] = None
    # 比较值 可输入变量
    compareValue: Optional[str] = None


# If条件
class IfCondition(BaseModel):
    id: str
    logicOperation: str  # "and" | "or"
    items: List[IfConditionItem] = Field(default_factory=list)


# If逻辑节点
class IfNode(Node):
    conditions: List[IfCondition] = Field(default_factory=list)


# 代码逻辑节点
class CodeNode(Node):
    # 语言类型
    codeType: str = "javascript"  # "javascript" | "python"
    # 代码内容
    code: Optional[str] = None


# 数据源条件
class DsCondition(IfCondition):
    name: str = ""


# 数据源基础节点
class DsBasicNode(Node):
    # 数据源id
    dsId: Optional[str] = None
    # 数据表id
    dsTableId: Optional[str] = None
    # 条件关系
    conditionsLogicOperation: str = "and"  # "and" | "or"
    # 相关条件
    conditions: Optional[List[DsCondition]] = None


# 数据源列更新
class DsColUpdate(BaseModel):
    id: str
    dsColId: str
    value: Optional[str] = None


# 数据源列排序
class DsColSort(BaseModel):
    id: str
    dsColId: str
    sort: str  # "asc" | "desc"


# 数据源新增节点
class DsAddNode(DsBasicNode):
    colsUpdate: List[DsColUpdate] = Field(default_factory=list)


# 数据源更新节点
class DsUpdateNode(DsBasicNode):
    colsUpdate: List[DsColUpdate] = Field(default_factory=list)


# 数据源删除节点
class DsRemoveNode(DsBasicNode):
    pass


# 数据源查询列
class DsQueryCol(BaseModel):
    id: str
    dsColId: str


# 数据源查询节点
class DsQueryNode(DsBasicNode):
    # 查询上限
    limit: int = 100
    # 排序方式
    sorts: List[DsColSort] = Field(default_factory=list)
    # 查询字段
    queryCols: List[DsQueryCol] = Field(default_factory=list)


# 循环项
class LoopItem(BaseModel):
    id: str
    value: str


# 循环节点
class LoopNode(Node):
    # 循环次数 noLimit-无限 custom-自定义
    loopTimesType: str = "noLimit"  # "noLimit" | "custom"
    # 循环次数
    loopTimes: int = 0
    # 自定义循环列
    customLoopItems: Optional[List[LoopItem]] = None
    # 定时类型
    cronType: str = "interval"  # "cron" | "interval"
    # 定时循环配置
    cron: Optional[str] = None
    loopInterval: Optional[int] = None
    loopIntervalUnit: Optional[str] = None
    # 终止条件
    breakConditions: Optional[List[DsCondition]] = None
    breakConditionsLogicOperation: Optional[str] = None
    # 忽略条件
    continueConditions: Optional[List[DsCondition]] = None
    continueConditionsLogicOperation: Optional[str] = None
    # 子流程信息
    flow: Optional["Flow"] = None


# 迭代节点
class IterationNode(Node):
    # 并行模式
    parallelMode: bool = False
    # 最大并行数
    parallelMax: int = 10
    # 扁平化输出
    outputFlat: bool = True
    # 子流程信息
    flow: Optional["Flow"] = None
    # 终止条件
    breakConditions: Optional[List[DsCondition]] = None
    breakConditionsLogicOperation: Optional[str] = None
    # 忽略条件
    continueConditions: Optional[List[DsCondition]] = None
    continueConditionsLogicOperation: Optional[str] = None


# 文本节点
class TextNode(Node):
    # 数组拼接符号
    arrJoin: str = ","
    # 文本内容
    text: Optional[str] = None
    # 字符串分割符号
    textSplit: Optional[str] = None
    # 是否转Json输出
    outputToJson: Optional[bool] = None


class DocumentExtractorNode(Node):
    documentPath: Optional[str] = None
    ocrId: Optional[str] = None
    maxChars: int = 5000


# 输入节点
class InNode(Node):
    pass


# 输出节点
class OutNode(Node):
    # 输出类型
    contentType: str = "text"  # "text" | "img" | "csv" | "xls" | "file"
    # 输出展示模式
    displayMode: Optional[str] = None  # "none" | "modal" | "drawer" | "message" | "notication"
    # 文本内容
    textContent: Optional[str] = None
    # 文件路径
    filePath: Optional[str] = None


# 开始节点
class StartNode(Node):
    pass


# 结束节点
class EndNode(Node):
    pass


# 其他组件节点
class WidgetNode(Node):
    pass


# 消息发送节点
class MsgSendNode(Node):
    # 消息类型 global-全局广播 code-频段广播
    msgType: str = "code"
    # 消息频段
    msgCode: Optional[str] = None
    # 发送消息的内容
    msgContent: Optional[str] = None
    # 消息发送类型 varsChange-变量变更时触发 interval-定时发送
    msgSendTrigger: str = "varsChange"  # "varsChange" | "interval"
    # 定时发送表达式
    cron: Optional[str] = None


# 消息接收节点
class MsgReceiveNode(Node):
    # 监听的频段
    msgCode: str = ""


# 日志节点
class LogNode(Node):
    # 日志名称
    logName: Optional[str] = None
    # 日志内容
    logContent: Optional[str] = None
    # 日志外放路径
    logFilePath: Optional[str] = None


class ConsoleRunNode(Node):
    command: str


class LLMSkill(BaseModel):
    id: str
    type: str = ""
    objId: str = ""


class LLMNode(Node):
    modelId: str
    contextText: Optional[str] = None
    imgVars: Optional[List[str]] = None
    sysPrompt: Optional[str] = None
    userPrompt: Optional[str] = None
    delayAfterAction: Optional[int] = 0


class TTSNode(Node):
    ttsId: Optional[str] = None
    text: Optional[str] = None
    params: Optional[Dict[str, Any]] = None
    autoPlay: Optional[bool] = True
    audioPath: Optional[str] = None
    audioName: Optional[str] = None
    audioFileType: Optional[str] = None
    delayAfterAction: Optional[int] = 0


class ASRNode(Node):
    asrId: Optional[str] = None
    audioOSSPath: Optional[str] = None
    params: Optional[Dict[str, Any]] = None
    delayAfterAction: Optional[int] = 0


class PlayAudioNode(Node):
    # 音频路径 可引用变量
    audioPath: Optional[str] = None
    # 音量 0-100 默认50
    volume: int = 50
    # 播放速度 1-正常 0.5-半速 2-双倍速 默认1
    playSpeed: float = 1.0
    # 循环次数 默认1次
    loopCount: int = 1


class AudioTranscodeNode(Node):
    audioPath: Optional[str] = None
    outputAudioPath: Optional[str] = None
    outputAudioFormat: Optional[str] = None
    volume: Optional[int] = None
    delayAfterAction: Optional[int] = 0


class VideoTranscodeNode(Node):
    videoPath: Optional[str] = None
    outputVideoPath: Optional[str] = None
    outputVideoFormat: Optional[str] = None
    volume: Optional[int] = None
    frameRate: Optional[float] = None
    delayAfterAction: Optional[int] = 0


class ImageTranscodeNode(Node):
    imagePath: Optional[str] = None
    outputImagePath: Optional[str] = None
    outputImageFormat: Optional[str] = None
    qualityOrCompression: Optional[int] = None
    width: Optional[int] = None
    height: Optional[int] = None
    resizeMode: Optional[str] = None
    background: Optional[str] = None
    colorMode: Optional[str] = None
    optimize: Optional[bool] = None
    delayAfterAction: Optional[int] = 0


class AgentNode(Node):
    agentId: str
    modelId: str
    contextText: Optional[str] = None
    skills: List[LLMSkill] = Field(default_factory=list)
    instruction: Optional[str] = None
    queryText: Optional[str] = None
    maxIterations: int = 3


class KnowledgeRetrievalNode(Node):
    knowledgeBaseIds: List[str] = Field(default_factory=list)
    queryText: Optional[str] = None
    delayAfterAction: Optional[int] = 0


class QuestionClassificationCondition(BaseModel):
    id: str
    name: str
    conditionText: Optional[str] = None


class QuestionClassificationNode(Node):
    modelId: str
    questionText: Optional[str] = None
    conditions: List[QuestionClassificationCondition] = Field(default_factory=list)
    instruction: Optional[str] = None
    delayAfterAction: Optional[int] = 0


# Json反序列化节点
class JsonToOut(Node):
    pass


# Json序列化节点
class InToJson(Node):
    pass


# Http请求参数
class HttpReqParam(BaseModel):
    id: str
    # 参数名称
    name: str
    # 参数值
    value: Optional[str] = None


# 变量项
class VarItem(BaseModel):
    id: str
    name: str
    dataType: str


# Http请求节点
class HttpNode(Node):
    # 请求类型
    reqType: str = "get"  # "get" | "post" | "put" | "delete" | "patch" | "head"
    # 请求url
    reqUrl: Optional[str] = None
    # 请求体类型
    reqBodyType: str = "none"  # "none" | "json" | "rawText"
    # body内容
    reqBodyContent: Optional[str] = None
    # 请求时间限制 秒
    reqTimeLimit: int = 60
    # 重试次数
    retryCount: int = 3
    # 请求参数
    reqParams: Optional[List[HttpReqParam]] = None
    # 请求头
    reqHeader: Optional[List[HttpReqParam]] = None
    # 是否开启鉴权
    enableAuth: Optional[bool] = None
    # 鉴权类型
    authType: Optional[str] = None  # "bearerToken" | "custom"
    # token值
    tokenValue: Optional[str] = None
    # 鉴权加入方式
    authAddTo: Optional[str] = None  # "header" | "query"
    # 自定义变量key
    customAuthKey: Optional[str] = None
    # 自定义变量值
    customAuthValue: Optional[str] = None
    # 是否启动异常忽略
    enableErrorIgnore: Optional[bool] = None
    # 异常默认输出内容
    errorOutJson: Optional[str] = None


# 变量分组
class VarGroup(BaseModel):
    # 分组id
    id: str
    # 分组名称
    name: str
    # 变量id
    inParamIds: List[str] = Field(default_factory=list)


# 变量聚合节点
class VarGroupsNode(Node):
    # 聚合方式 firstNotNullValue-第一个非空值 max-最大值 min-最小值
    aggregationType: str = "firstNotNullValue"  # "firstNotNullValue" | "max" | "min"
    # 分组
    groups: List[VarGroup] = Field(default_factory=list)


# 延时节点
class WaitNode(Node):
    # 等待类型 fixed-固定时间（默认值） random-随机时间
    waitType:str = "fixed"
    # 随机等待时间范围
    randomTimeRange:List[float] = [0,30]
    # 延时时间
    time: float = 0
    # 时间单位
    timeUnit: str = "s"  # "ms" | "s" | "m" | "h" | "d"


# 工作流节点
class FlowNode(Node):
    # 仪表id
    boardId: str = ""
    # 组件id
    blockId: str = ""
    # 流程信息
    flow: Optional['Flow'] = None
    # 是否启动异常忽略
    enableErrorIgnore: Optional[bool] = None
    # 异常默认输出内容
    errorOutJson: Optional[str] = None


# 表达式变量
class ExpressionVar(InParam):
    # var-变量值 equation-方程式结果
    valueType: str = "var"  # "var" | "equation"
    # 索引名称
    indexName: str = ""


# 表达式方程
class ExpressionEquation(BaseModel):
    id: str
    # 方程名称
    name: str
    value: Optional[str] = None


# 表达式计算节点
class ExpressionNode(Node):
    # 表达式变量
    expressionVars: List[ExpressionVar] = Field(default_factory=list)
    # 表达式方程
    equations: List[ExpressionEquation] = Field(default_factory=list)


# Flow变量数据类型
class FlowVarDataType(BaseModel):
    # 数据类型
    type: str
    # 数据名称
    name: str
    # 简短名称
    shortName: str


# 流程
class Flow(BaseModel):
    # 流程id
    id: Optional[str] = None
    # card-卡片模式 simple-简化模式
    mode: str = "card"  # "card" | "simple"
    # 布局模式
    orient: str = "horizontal"  # "horizontal" | "vertical" | "auto"
    # 节点列表
    nodes: List[Node] = Field(default_factory=list)
    # 连接线列表
    lines: List[Line] = Field(default_factory=list)
    # 缩放类型
    zoomType: str = "auto"  # "auto" | "custom"
    # 缩放值
    zoom: float = 1.0
    # 流程版本
    version: Optional[str] = None
    # 流程描述
    description: Optional[str] = None
    # 变量上下文标识 alarm-告警流程（由 fat-monitor 触发行为/Agent 标记，
    # 前端变量值选择面板据此展示“告警变量”分类）
    varContext: Optional[str] = None
    # 流程角色标识 agent-Agent 流程（由 fat-monitor Agent 标记）。
    # 当 flowRole == "agent" 时：
    # - end 节点固定输出 result (number) 变量，不可修改
    # - EndExecutor 确保输出包含 result 字段
    # 该标记随 flow 一并持久化，用于约束 end 节点的输出格式
    flowRole: Optional[str] = None


# ETL流程图
class ETLFlow(Flow):
    pass


# 屏幕区域
class ScRegion(BaseModel):
    x: Optional[float] = None
    y: Optional[float] = None
    w: Optional[float] = None
    h: Optional[float] = None


# 屏幕区域
class ScRegion(BaseModel):
    x: Optional[int] = None
    y: Optional[int] = None
    w: Optional[int] = None
    h: Optional[int] = None


class PlayVideoNode(Node):
    videoPath: Optional[str] = None
    screenType: str = "window"
    windowPosition: Optional[ScPoint] = None
    region: Optional[ScRegion] = None
    volume: int = 50
    playSpeed: float = 1.0
    hideHeader: bool = False
    autoClose: bool = True
    isMute: Optional[bool] = False
    windowOpacity: int = 100
    loopCount: int = 1


# 截屏节点
class ScScreenshotNode(Node):
    # 保存路径
    savePath: Optional[str] = None
    # 截取区域
    region: Optional[ScRegion] = None
    # 是否保存到剪贴板
    saveToClipboard: Optional[bool] = None


# 屏幕找图节点
class ScFindImgNode(Node):
    imageRefKey: Optional[str] = None
    imagePath: Optional[str] = None
    region: Optional[ScRegion] = None
    similarity: float = 0.6
    findType: str = "repeat"
    repeatCount: int = 1
    interval: int = 200
    timeout: int = 60
    mouseAction: str = "none"
    mousePosInRegion: str = "center"
    offsetX: Optional[int] = 0
    offsetY: Optional[int] = 0


# 屏幕找色节点
class ScFindColorNode(Node):
    pass


# 文字识别节点
class ScFindTextNode(Node):
    # 待查找文本
    text: str
    # 查找区域
    region: Optional[ScRegion] = None
    # 语言库
    lang: Optional[str] = "cn"
    # 文字匹配度 0-1  默认0.9
    similarity: float = 0.9
    # 查找此时 repeat-重复识别指定次数(默认值) loop-循环识别，直到找到为止
    findType: str = "repeat"  # "repeat" | "loop"
    # 识别次数 默认1次
    repeatCount: int = 1
    #查找时间间隔(ms) 默认200ms
    interval: int = 200
    # 查找超时时间(s)  默认60s在findType为loop时设置
    timeout: int = 60
    # 找到后执行动作 none-无(默认值) click-点击 move-移动
    mouseAction: str = "none"
    # 鼠标移动到图片的位置
    mousePosInRegion: str = "center"


# 鼠标点击节点
class ScMouseClickNode(Node):
    # 鼠标按键
    button: str = "left"  # "left" | "right" | "middle"
    # 点击类型
    clickType: str = "click"  # "click" | "doubleClick" | "down" | "up"
    # 坐标来源
    posType: str = "current"  # "current" | "custom"
    # 同时点击多个按键
    modifiers: Optional[List[str]] = None
    # 自定义坐标
    x: Optional[Union[int, str]] = None
    y: Optional[Union[int, str]] = None
    # 延迟时间(ms)
    delayAfter: Optional[int] = None


# 鼠标移动节点
class ScMouseMoveNode(Node):
    # 移动方式 instant-瞬间 smooth-平滑
    moveType: str = "instant"  # "instant" | "smooth"
    # 目标X
    x: Union[int, str] = 0
    # 目标Y
    y: Union[int, str] = 0
    # 移动耗时(ms) smooth模式下有效
    duration: Optional[int] = 500
    # 延迟时间(ms)
    delayAfter: Optional[int] = 0
    # 延迟单位
    delayUnit: Optional[str] = "ms"  # "ms" | "s" | "min"
    # 添加坐标随机抖动
    addOffset: bool = False
    # x随机
    xOffset: Union[int, str] = 0
    # y随机
    yOffset: Union[int, str] = 0


# 键盘点击节点
class ScKeyboardClickNode(Node):
    # 按键键码/名称
    key: str
    # 键盘动作 click-点击(按下+松开) press-按下 release-松开
    action: str = "click"  # "click" | "press" | "release"
    # 组合键 ["Ctrl", "Shift"]
    modifiers: Optional[List[str]] = None
    # 按下时长(ms)
    duration: Optional[int] = None
    # 重复次数
    repeatCount: Optional[int] = 1


# 读取剪切板节点
class ScReadFromClipboardNode(Node):
    # 读取类型
    readType: str = "text"  # "text" | "file"
    # 读取文本
    text: Optional[str] = None
    # 读取文件路径
    filePath: Optional[str] = None


# 文本输入节点
class ScInputNode(Node):
    # 输入文本
    text: str
    # 输入间隔(ms)
    interval: Optional[int] = 0
    # 是否使用剪贴板输入
    pasteMode: Optional[bool] = False
    # 重复次数
    repeatCount: Optional[int] = 1


# 写入剪切板节点
class ScWriteToClipboardNode(Node):
    # 写入类型 text-文本 file-文件
    writeType: str = "text"  # "text" | "file"
    # 写入文本
    text: Optional[str] = None
    # 写入文件路径
    filePath: Optional[str] = None


# 鼠标滚轮节点
class ScScrollNode(Node):
    # 滚动行为 instant-瞬间 smooth-平滑
    scrollType: str = "instant"  # "instant" | "smooth"
    # 滚动耗时(ms) smooth模式下有效
    duration: Optional[int] = None
    # 滚动轴向 vertical-垂直 horizontal-水平
    orientation: str = "vertical"  # "vertical" | "horizontal"
    # 滚动方向 up down left right
    direction: str = "down"  # "up" | "down" | "left" | "right"
    # 滚动步长
    amount: int = 100


# 打开文件节点
class ScOpenFileNode(Node):
    # 文件路径
    filePath: str = ""
    # 打开方式 default-默认 custom-自定义
    openType: str = "default"  # "default" | "custom"
    # 自定义打开方式 (命令行参数等)
    customOpenType: Optional[str] = None
    # 执行完毕后等待毫秒数
    delayAfterAction: int = 0


class ScComputerNode(Node):
    computerAction: str = "shutdown"
    delayAfterAction: int = 0


class ComputerMetricFilter(BaseModel):
    id: str
    key: str
    operator: str = "equal"
    value: List[str] = Field(default_factory=list)


class ComputerMetric(BaseModel):
    id: str
    metricId: Optional[str] = None
    aggregate: str = "last"
    filterLogic: str = "and"
    filters: Optional[List[ComputerMetricFilter]] = None


class ComputerMetricGroup(BaseModel):
    id: str
    groupKey: str


class ComputerPerformanceNode(Node):
    relativeTime: Optional[int] = None
    relativeTimeUnit: Optional[str] = None
    metrics: List[ComputerMetric] = Field(default_factory=list)
    groups: List[ComputerMetricGroup] = Field(default_factory=list)


# 打开网页节点
class ScBrowserOpenWebPageNode(Node):
    # 网页URL
    url: str
    # 打开方式
    openType: str = "default"  # "default" | "custom"
    # 自定义打开方式
    customOpenType: Optional[str] = None
    # 等待条件
    waitType: str = "loadComplete"  # "loadComplete" | "domComplete" | "custom"
    # 等待时间(s)
    waitTime: Optional[int] = None
    # 执行完毕后等待毫秒数
    delayAfterAction: Optional[int] = 0


# 下载文件节点
class ScBrowserDownloadFileNode(Node):
    # 下载类型 trigger-触发下载 url-链接下载
    downloadType: str = "trigger"  # "trigger" | "url"
    # 触发下载的元素选择器 downloadType=trigger 必填
    triggerSelector: Optional[str] = None
    # 文件URL downloadType=url 必填
    fileUrl: Optional[str] = None
    # 下载路径（建议绝对路径）
    downloadPath: str = ""
    # 文件名（可选）
    fileName: Optional[str] = None
    # 执行完毕后等待毫秒数 默认0ms
    delayAfterAction: Optional[int] = 0

class ScBrowserUploadFileNode(Node):
    uploadType: str = "trigger"
    triggerSelector: Optional[str] = None
    fileUrl: Optional[str] = None
    requestType: str = "POST"
    uploadParams: Optional[Dict[str, str]] = None
    uploadPath: str = ""
    delayAfterAction: Optional[int] = 0


# 关闭网页节点
class ScBrowserCloseWebPageNode(Node):
    # 关闭方式 default-默认浏览器 custom-自定义浏览器
    closeType: str = "default"  # "default" | "custom"
    # 作用的浏览器
    browser: Optional[str] = None
    # 自定义关闭方式
    customCloseType: Optional[str] = None
    # 是否精确匹配
    isExactMatch: bool = False
    # 匹配值
    matchValue: Optional[str] = None
    # 执行完毕后等待毫秒数
    delayAfterAction: int = 0


# 刷新网页节点
class ScBrowserRefreshWebPageNode(Node):
    # 刷新方式
    refreshType: str = "default"  # "default" | "custom"
    # 自定义刷新方式
    customRefreshType: Optional[str] = None
    # 作用的浏览器
    browser: Optional[str] = None
    # 自定义匹配方式
    matchType: Optional[str] = None
    # 是否精确匹配
    isExactMatch: bool = False
    # 匹配值
    matchValue: Optional[str] = None
    # 执行完毕后等待毫秒数
    delayAfterAction: int = 0


# 点击网页元素节点
class ScBrowserClickWebElementNode(Node):
    # 元素选择器
    selector: str
    # 点击方式 click-点击(按下+松开) dbclick-双击 press-按下 release-松开
    action: str = "click"  # "click" | "doubleClick" | "press" | "release"
    # 组合键 ["Ctrl", "Shift"]
    modifiers: Optional[List[str]] = None
    # 按下时长(ms)
    duration: Optional[int] = None
    # 点击次数 默认1次
    clickCount: int = 1
    # 点击间隔(ms) 默认0ms
    interval: int = 0
    # 执行完毕后等待毫秒数 默认0ms
    delayAfterAction: Optional[int] = 0


# 网页输入文本节点
class ScBrowserInputTextNode(Node):
    selector: str
    text: str
    modifiers: Optional[List[str]] = None
    delayAfterAction: Optional[int] = 0


# 悬停网页元素节点
class ScBrowserHoverWebElementNode(Node):
    # 元素选择器
    selector: str
    # 悬停方式 hover-悬停(按下+松开)
    action: str = "hover"  # "hover"
    # 组合键 ["Ctrl", "Shift"]
    modifiers: Optional[List[str]] = None
    # 悬停时长(ms)
    duration: Optional[int] = None
    # 执行完毕后等待毫秒数 默认0ms
    delayAfterAction: Optional[int] = 0


# 网页拖拽元素节点
class ScBrowserDragWebElementNode(Node):
    # 元素选择器
    selector: str
    # 目标元素选择器
    targetSelector: str
    # 拖拽方式 drag-拖拽(按下+松开)
    action: str = "drag"  # "drag"
    # 组合键 ["Ctrl", "Shift"]
    modifiers: Optional[List[str]] = None
    # 拖拽时长(ms)
    duration: Optional[int] = None
    # 执行完毕后等待毫秒数 默认0ms
    delayAfterAction: Optional[int] = 0


# 网页勾选元素节点
class ScBrowserCheckWebElementNode(Node):
    # 元素选择器
    selector: str
    # 勾选方式 check-勾选(选中) uncheck-取消勾选(取消选中)
    action: str = "check"  # "check" | "uncheck"
    # 组合键 ["Ctrl", "Shift"]
    modifiers: Optional[List[str]] = None
    # 执行完毕后等待毫秒数 默认0ms
    delayAfterAction: Optional[int] = 0


class ScBrowserSelectWebElementNode(Node):
    selector: str
    selectType: str = "value"
    value: str
    modifiers: Optional[List[str]] = None
    delayAfterAction: Optional[int] = 0


class ScBrowserScrollWebElementNode(Node):
    selector: str
    actionType: str = "mouseScroll"
    orientation: str = "vertical"
    direction: str = "down"
    modifiers: Optional[List[str]] = None
    duration: Optional[int] = None
    delayAfterAction: Optional[int] = 0


class ScBrowserGetWebElementDataNode(Node):
    selector: str
    dataType: str = "text"
    delayAfterAction: Optional[int] = 0


# 屏幕任务流程图
class ScreenTaskFlow(Flow):
    pass


# 启动/关闭程序节点
class ScLaunchCloseExeNode(Node):
    # 启动方式
    runType: str = "start"  # "start" | "close"
    # 程序路径
    exePath: str
    # 启动参数
    args: Optional[List[str]] = None
    # 执行完毕后等待毫秒数
    delayAfterAction: int = 0

