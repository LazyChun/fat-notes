# Ai配置相关声明
from typing import Any, Dict, List, Optional

from pydantic import BaseModel


class OcrItem(BaseModel):
    id: str
    name: str
    langs: Optional[List[str]] = None
    enabled: Optional[bool] = None
    isDefault: Optional[bool] = None
    requiredPythonPackages: Optional[List[str]] = None
    installCommand: Optional[str] = None


class ModelItem(BaseModel):
    id: str
    name: str
    apiKey: str
    url: str
    model: Optional[str] = None
    supportImages: Optional[bool] = None
    customParams: Optional[Dict[str, Any]] = None
    isDefault: Optional[bool] = None
    apiType: Optional[str] = None


class TtsItem(BaseModel):
    id: str
    name: str
    type: str
    sysParams: Optional[Dict[str, Any]] = None
    url: Optional[str] = None
    method: Optional[str] = None
    headers: Optional[Dict[str, Any]] = None
    body: Optional[Dict[str, Any]] = None
    isDefault: Optional[bool] = None


class AsrItem(BaseModel):
    id: str
    name: str
    url: Optional[str] = None
    method: Optional[str] = None
    headers: Optional[Dict[str, Any]] = None
    body: Optional[Dict[str, Any]] = None
    queryUrl: Optional[str] = None
    queryHeaders: Optional[Dict[str, Any]] = None
    queryBody: Optional[Dict[str, Any]] = None
    isDefault: Optional[bool] = None


class TtsSpeakInput(BaseModel):
    text: str
    ttsId: Optional[str] = None
    sysParams: Optional[Dict[str, Any]] = None
    audioFilePath: Optional[str] = None
    autoPlay: Optional[bool] = None


class AsrRecognizeInput(BaseModel):
    audioFilePath: str
    asrId: Optional[str] = None
    params: Optional[Dict[str, Any]] = None


class MemoryItem(BaseModel):
    id: str
    name: str
    description: Optional[str] = None
    storageType: str
    storagePath: str
    type: str
    expiration: Optional[int] = None
    expirationUnit: Optional[str] = None
    createdAt: Optional[str] = None
    updatedAt: Optional[str] = None


class IdInput(BaseModel):
    id: str


class IdListInput(BaseModel):
    ids: List[str]


class KnowledgeBaseStorage(BaseModel):
    type: str = "vector"
    path: Optional[str] = None
    indexName: Optional[str] = None
    namespace: Optional[str] = None
    customParams: Optional[Dict[str, Any]] = None


class KnowledgeBaseEmbedding(BaseModel):
    modelId: str
    dims: Optional[int] = None
    normalize: Optional[bool] = None
    batchSize: Optional[int] = None
    customParams: Optional[Dict[str, Any]] = None


class KnowledgeBaseChunking(BaseModel):
    strategy: Optional[str] = None
    chunkSize: Optional[int] = None
    chunkOverlap: Optional[int] = None
    separators: Optional[List[str]] = None
    customParams: Optional[Dict[str, Any]] = None


class KnowledgeBaseRetrieval(BaseModel):
    topK: Optional[int] = None
    scoreThreshold: Optional[float] = None
    useRerank: Optional[bool] = None
    rerankModelId: Optional[str] = None
    queryRewriteModelId: Optional[str] = None
    customParams: Optional[Dict[str, Any]] = None


class KnowledgeBaseItem(BaseModel):
    id: str
    name: str
    description: Optional[str] = None
    tags: Optional[List[str]] = None
    langs: Optional[List[str]] = None
    visibility: Optional[str] = None
    status: Optional[str] = None
    createdAt: Optional[str] = None
    updatedAt: Optional[str] = None
    storage: KnowledgeBaseStorage
    embedding: KnowledgeBaseEmbedding
    chunking: Optional[KnowledgeBaseChunking] = None
    retrieval: Optional[KnowledgeBaseRetrieval] = None
    stats: Optional[Dict[str, Any]] = None
    sources: Optional[List[Dict[str, Any]]] = None


class KnowledgeBaseDocListInput(BaseModel):
    kbId: str


class KnowledgeBaseDocIdInput(BaseModel):
    kbId: str
    docId: str


class McpFlowConf(BaseModel):
    flowId: str
    inParams: Optional[List[Dict[str, Any]]] = None


class McpRequestUrlConf(BaseModel):
    url: str
    method: str
    inParams: Optional[List[Dict[str, Any]]] = None


class McpToolItem(BaseModel):
    id: str
    name: str
    description: Optional[str] = None
    icon: Optional[str] = None
    tags: Optional[List[str]] = None
    langs: Optional[List[str]] = None
    type: Optional[str] = None
    enable: Optional[bool] = None
    conf: Optional[Dict[str, Any]] = None


class McpToolCallInput(BaseModel):
    toolId: str
    params: Optional[Dict[str, Any]] = None


class SkillItem(BaseModel):
    id: str
    name: Optional[str] = None
    description: Optional[str] = None
    icon: Optional[str] = None
    tags: Optional[List[str]] = None
    langs: Optional[List[str]] = None
    enable: Optional[bool] = None
    createdAt: Optional[str] = None
    updatedAt: Optional[str] = None
    skillPath: Optional[str] = None


class AgentStrategyItem(BaseModel):
    id: str
    name: str
    maxIterations: Optional[int] = None
    toolChoiceStrategy: Optional[str] = None
    taskDecomposition: Optional[str] = None
    resultProcessing: Optional[str] = None
    terminationConditions: Optional[List[str]] = None
