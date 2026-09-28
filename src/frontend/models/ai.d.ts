namespace AI {
  // ai 配置项
  export interface Conf {
    // OCR配置列表
    ocrs: Ocr[];
    // 大模型配置列表
    models: Model[];
    // 文字转语音配置列表
    tts: TTS[];
    // 语音转文字配置列表
    asrs: ASR[];
    // 知识库配置列表
    knowledgeBases: KnowledgeBase[];
    memories: Memory[];
    // MCP 工具配置列表
    mcpTools: McpTool[];
    // Skill 配置列表
    skills: Skill[];
    agentStrategies: AgentStrategy[];
  }

  // 文字转语音
  export interface TTS {
    // tts id
    id: string;
    // tts 名称
    name: string;
    // 类型 system-系统 或 custom-自定义
    type: string;
    // 系统tts sdk入参 （系统tts时可填）
    sysParams?: object;
    // 请求url 当type为custom时必填
    url?: string;
    // 请求方法 （默认POST）
    method?: string;
    // 请求头 （自定义请求头）
    headers?: object;
    // 请求体 （自定义请求体）
    body?: object;
    // 是否默认tts （设置后，在合成时如果未指定tts，将使用默认tts）
    isDefault?: boolean;
  }

  // 语音转文字
  export interface ASR {
    // asr id
    id: string;
    // asr 名称
    name: string;
    //  请求url （提交任务）
    url?: string;
    // 请求方法 （默认POST）
    method?: string;
    // 请求头 （自定义请求头）
    headers?: object;
    // 请求体 （自定义请求体）
    body?: object;
    // 查询结果url （查询任务结果）
    queryUrl?: string;
    // 查询结果请求头 （自定义查询结果请求头）
    queryHeaders?: object;
    // 查询结果请求体 （自定义查询结果请求体）
    queryBody?: object;
    // 音频上传url （上传音频文件）
    uploadAudioUrl?: string;
    // 上传音频头部 （自定义上传音频头部）
    uploadAudioHeaders?: object;
    // 上传音频请求体 （自定义上传音频请求体）
    uploadAudioBody?: object;
    // 使用后是否删除上传的音频文件 （默认删除） 选中后需要配置 删除云端音频url
    deleteAfterUse?: boolean;
    // 删除云端音频url （删除上传到云端的音频文件）
    deleteAudioUrl?: string;
    // 删除云端音频请求头 （自定义删除云端音频请求头）
    deleteAudioHeaders?: object;
    // 删除云端音频请求体 （自定义删除云端音频请求体）
    deleteAudioBody?: object;
    // 是否默认asr （设置后，在识别时如果未指定asr，将使用默认asr）
    isDefault?: boolean;
  }

  export interface Ocr {
    // ocr id
    id: string;
    // ocr 名称
    name: string;
    // 识别语言配置
    langs?: string[];
    // 是否可用 (通过判断python包是否安装判定是否可用)
    enabled?: boolean;
    // 是否默认ocr （设置后，在识别时如果未指定ocr，将使用默认ocr）
    isDefault?: boolean;
    // 需要python包 （如果需要python包，需要在python环境中安装对应的包）
    requiredPythonPackages?: string[];
    // 安装命令 （需要在python环境中执行对应的命令）
    installCommand?: string;
  }

  export interface Model {
    // 模型id
    id: string;
    // 模型图标 存储base64编码
    icon?: string;
    // 模型名称 包含版本号
    name: string;
    // apiKey
    apiKey: string;
    // 模型地址
    url: string;
    // 模型标识
    model?: string;
    // 自定如此
    customParams?: object;
    // 是否支持图片
    supportImages?: boolean;
  }

  // 记忆
  export interface Memory {
    // 记忆id
    id: string;
    // 记忆名称
    name: string;
    // 记忆描述
    description?: string;
    // 存储类型 向量数据库 或 临时内存中 markdown存储上下问文本
    storageType: string;
    // 存储路径
    storagePath: string;
    // 记忆类型 长期记忆 或 短期记忆 或 临时记忆
    type: string;
    //  为短期记忆时可设置 记忆过期时间 单位秒  0 表示永不过期
    expiration?: number;
    // 记忆过期时间单位 s-秒(默认) 或 min-分钟 或 h-小时 或 d-天 m-月 y-年
    expirationUnit?: string;
    // 创建时间
    createdAt?: string;
    // 更新时间
    updatedAt?: string;
  }

  // 当前为单机单用户模式：知识库不做多租户/权限隔离，默认均为本地可读写
  // 可见性：单机模式仅保留 local，便于未来扩展
  export type KnowledgeBaseVisibility = "local" | string;

  // 状态：ready-可用；indexing-索引中；disabled-禁用；error-异常
  export type KnowledgeBaseStatus =
    | "ready"
    | "indexing"
    | "disabled"
    | "error"
    | string;

  // 存储配置：知识库仅使用向量数据库进行存储与检索
  export interface KnowledgeBaseStorage {
    // 存储类型：固定为 vector
    type: "vector";
    // 存储路径/根目录（部分本地向量库会用到，如本地持久化目录）
    path?: string;
    // 向量索引名称/集合名
    indexName: string;
    // 命名空间/分区（向量库常用）
    namespace?: string;
    // 自定义参数（透传给具体实现）
    customParams?: object;
  }

  // 向量化配置：描述 embedding 的模型与行为
  export interface KnowledgeBaseEmbedding {
    // embedding 模型ID（通常对应 AI.Model.id）
    modelId: string;
    // 向量维度（可选，部分后端需要显式声明）
    dims?: number;
    // 是否归一化向量（可选）
    normalize?: boolean;
    // 批量向量化大小（可选）
    batchSize?: number;
    // 自定义参数（透传给具体实现）
    customParams?: object;
  }

  // 切分配置：将文档切分为可检索的 chunk
  export interface KnowledgeBaseChunking {
    // 切分策略：recursive/markdown/token 等
    strategy?: "recursive" | "markdown" | "token" | string;
    // chunk 大小（按策略含义可能为字符/Token）
    chunkSize?: number;
    // chunk 重叠（按策略含义可能为字符/Token）
    chunkOverlap?: number;
    // 分隔符（文本切分常用）
    separators?: string[];
    // 自定义参数（透传给具体实现）
    customParams?: object;
  }

  // 检索配置：决定如何从知识库召回内容
  export interface KnowledgeBaseRetrieval {
    // 召回数量
    topK?: number;
    // 相似度阈值（低于阈值的召回可丢弃）
    scoreThreshold?: number;
    // 是否启用重排
    useRerank?: boolean;
    // 重排模型ID（可选）
    rerankModelId?: string;
    // Query Rewrite 模型ID（可选）
    queryRewriteModelId?: string;
    // 自定义参数（透传给具体实现）
    customParams?: object;
  }

  // 统计信息：用于展示/监控
  export interface KnowledgeBaseStats {
    // 文档数量
    documentCount?: number;
    // chunk 数量
    chunkCount?: number;
    // 占用空间（字节）
    sizeBytes?: number;
    // 最近一次完成索引时间（ISO字符串）
    lastIndexedAt?: string;
  }

  // 知识来源：可用于管理“哪些内容进入该知识库”
  export interface KnowledgeBaseSource {
    // 来源id
    id: string;
    // 来源类型：file/url/note/db 等
    type: "file" | "url" | "note" | "db" | string;
    // 来源名称（展示用）
    name?: string;
    // 来源地址：文件路径/URL/资源URI
    uri?: string;
    // MIME类型（可选）
    mimeType?: string;
    // 内容哈希/指纹（用于去重/增量索引）
    hash?: string;
    // 来源状态：pending/ready/failed 等
    status?: "pending" | "ready" | "failed" | string;
    // 创建时间（ISO字符串）
    createdAt?: string;
    // 更新时间（ISO字符串）
    updatedAt?: string;
    // 额外信息（透传）
    extra?: object;
  }

  // 片段来源信息：用于定位召回文本对应的文档位置
  export interface KnowledgePassageSource {
    // 来源id（对应 KnowledgeBaseSource.id）
    sourceId?: string;
    // 文档标题
    title?: string;
    // 文档地址：文件路径/URL/资源URI
    uri?: string;
    // chunk id（用于回溯）
    chunkId?: string;
    // 页码（如PDF）
    page?: number;
    // 额外信息（透传）
    extra?: object;
  }

  // 召回片段：用于检索节点输出 passages
  export interface KnowledgePassage {
    // 知识库ID
    knowledgeBaseId?: string;
    // 召回文本内容
    text: string;
    // 相似度/得分（越大越相关，具体语义由实现决定）
    score?: number;
    // 片段来源定位信息
    source?: KnowledgePassageSource;
    // 额外信息（透传）
    extra?: object;
  }

  // 知识库
  export interface KnowledgeBase {
    // 知识库id
    id: string;
    // 知识库名称
    name: string;
    // 知识库描述
    description?: string;
    // 知识库图标（base64等）
    icon?: string;
    // 标签
    tags?: string[];
    // 语言（如 zh_CN/en_US）
    langs?: string[];
    // 单机单用户模式下通常为 local，仅用于未来扩展
    visibility?: KnowledgeBaseVisibility;
    // 知识库状态
    status?: KnowledgeBaseStatus;
    // 创建时间（ISO字符串）
    createdAt?: string;
    // 更新时间（ISO字符串）
    updatedAt?: string;
    // 存储与索引配置（向量数据库必填）
    storage: KnowledgeBaseStorage;
    // embedding 配置（向量数据库必填）
    embedding: KnowledgeBaseEmbedding;
    // 文档切分配置
    chunking?: KnowledgeBaseChunking;
    // 检索配置
    retrieval?: KnowledgeBaseRetrieval;
    // 统计信息
    stats?: KnowledgeBaseStats;
    // 来源列表（可选，单机模式可不维护）
    sources?: KnowledgeBaseSource[];
  }

  // mcp 工具配置
  export type McpToolType = "pyFunc" | "flow" | "requestUrl" | string;

  export interface McpFlowConf {
    flowId: string;
    inParams?: LogicFlow.InParams;
  }

  export interface McpRequestUrlConf {
    url: string;
    method: "get" | "post" | "put" | "delete" | "patch" | "head" | string;
    inParams?: LogicFlow.InParams;
  }

  export interface McpPyFuncConf {
    entry: string;
    code: string;
    inParams?: LogicFlow.InParams;
  }

  // MCP工具
  export interface McpTool {
    // 工具id
    id: string;
    // 工具名称
    name: string;
    // 工具描述
    description?: string;
    // 工具图标（base64等）
    icon?: string;
    // 标签
    tags?: string[];
    // 语言（如 zh_CN/en_US）
    langs?: string[];
    // 工具类型
    type?: McpToolType;
    // 是否可用
    enable?: boolean;
    // 系统内置工具
    isSystem?: boolean;
    // 是否允许编辑
    editable?: boolean;
    // 工具配置
    conf?:
      | McpFlowConf
      | McpRequestUrlConf
      | McpPyFuncConf
      | Record<string, unknown>;
  }

  export interface Skill {
    id: string;
    name?: string;
    description?: string;
    icon?: string;
    tags?: string[];
    langs?: string[];
    enable?: boolean;
    // 创建时间
    createdAt?: string;
    // 更新时间
    updatedAt?: string;
    // skillPath 不填时默认为 项目目录下 skills 文件夹下 对应名称为该Skill id的文件夹
    skillPath?: string;
    // 实际生效的路径
    effectiveSkillPath?: string;
  }

  // 工具调用策略
  // - sequential: 顺序调用 - 按工具优先级依次尝试
  // - best_match: 最优匹配 - 根据任务描述匹配最适合的工具
  // - parallel: 并行调用 - 同时调用多个相关工具（适合多数据源查询）
  export type ToolChoiceStrategy = "sequential" | "best_match" | "parallel";

  // 任务拆解策略
  // - none: 不拆解
  // - auto: 自动拆解 - 复杂任务会被拆分为子任务
  export type TaskDecompositionStrategy = "none" | "auto";

  // 结果处理策略
  // - direct: 直接返回 - 返回工具原始结果
  // - summary: 总结后返回 - 整理成自然语言结论
  export type ResultProcessingStrategy = "direct" | "summary";

  // 终止条件策略
  // - task_completed: 任务完成
  // - no_tools: 无可用工具
  // - max_iterations: 达到思考次数上限
  export type TerminationCondition =
    | "task_completed"
    | "no_tools"
    | "max_iterations";

  // Agent策略定义
  export interface AgentStrategy {
    // 策略唯一标识
    id: string;
    name: string;

    // 思考次数限制 (最大轮数)
    maxIterations?: number;

    // 工具调用策略
    toolChoiceStrategy?: ToolChoiceStrategy;

    // 任务拆解策略
    taskDecomposition?: TaskDecompositionStrategy;

    // 结果处理策略
    resultProcessing?: ResultProcessingStrategy;

    // 终止条件策略 (可能包含多个)
    terminationConditions?: TerminationCondition[];
  }
}
