import os
import copy
from typing import Any, Dict, List, Optional

from fastapi import APIRouter
from pydantic import BaseModel

from c_types import Ai
from d_types import Resp
from services import configService, fileService
from services.fatMcpService import fatMcpService
from services.knowledgeBaseService.knowledgeBaseService import normalize_kb_item
from services.memoryService.memoryService import normalize_memory_item
from services.ocrService import ocrService
from utils import id as idUtils

aiApp = APIRouter()

DEFAULT_WINDOWS_OCR_ID = "windows_ocr"

_DEFAULT_WINDOWS_OCR: Dict[str, Any] = {
    "id": DEFAULT_WINDOWS_OCR_ID,
    "name": "Windows OCR API",
    "langs": ["zh-CN", "en-US"],
    "isDefault": True,
    "requiredPythonPackages": [],
    "installCommand": "",
}



def _get_ai_conf_path() -> str:
    return configService.get_ai_conf_path()


def _ensure_parent_dir(path: str) -> None:
    parent = os.path.dirname(path)
    if parent:
        os.makedirs(parent, exist_ok=True)


def _normalize_conf(conf: Any) -> Dict[str, Any]:
    if not isinstance(conf, dict):
        conf = {}
    ocrs = conf.get("ocrs")
    models = conf.get("models")
    knowledge_bases = conf.get("knowledgeBases")
    memories = conf.get("memories")
    mcp_tools = conf.get("mcpTools")
    skills = conf.get("skills")
    agent_strategies = conf.get("agentStrategies")
    conf["ocrs"] = ocrs if isinstance(ocrs, list) else []
    conf["models"] = models if isinstance(models, list) else []
    conf["knowledgeBases"] = (
        knowledge_bases if isinstance(knowledge_bases, list) else []
    )
    conf["memories"] = memories if isinstance(memories, list) else []
    conf["mcpTools"] = mcp_tools if isinstance(mcp_tools, list) else []
    conf["skills"] = skills if isinstance(skills, list) else []
    conf["agentStrategies"] = (
        agent_strategies if isinstance(agent_strategies, list) else []
    )
    return conf


def _apply_hardcoded_defaults(conf: Dict[str, Any]) -> Dict[str, Any]:
    conf = _normalize_conf(conf)

    ocrs: List[Dict[str, Any]] = [o for o in conf["ocrs"] if isinstance(o, dict)]
    models: List[Dict[str, Any]] = [m for m in conf["models"] if isinstance(m, dict)]
    knowledge_bases: List[Dict[str, Any]] = [
        normalize_kb_item(k)
        for k in conf.get("knowledgeBases", [])
        if isinstance(k, dict)
    ]
    memories: List[Dict[str, Any]] = [
        normalize_memory_item(m) for m in conf.get("memories", []) if isinstance(m, dict)
    ]
    mcp_tools, _ = fatMcpService.merge_default_mcp_tools(conf.get("mcpTools", []))
    skills: List[Dict[str, Any]] = []
    for s in conf.get("skills", []):
        if not isinstance(s, dict):
            continue
        n = dict(s)
        if n.get("enable") is None:
            n["enable"] = True
        skills.append(n)
    agent_strategies: List[Dict[str, Any]] = [
        s for s in conf.get("agentStrategies", []) if isinstance(s, dict)
    ]

    ocr = next((o for o in ocrs if o.get("id") == DEFAULT_WINDOWS_OCR_ID), None)
    if ocr is None:
        ocrs.insert(0, copy.deepcopy(_DEFAULT_WINDOWS_OCR))
    else:
        is_default = ocr.get("isDefault")
        ocr.update(copy.deepcopy(_DEFAULT_WINDOWS_OCR))
        if is_default is not None:
            ocr["isDefault"] = is_default

    if not any(bool(o.get("isDefault")) for o in ocrs):
        for o in ocrs:
            o["isDefault"] = o.get("id") == DEFAULT_WINDOWS_OCR_ID

    conf["ocrs"] = ocrs
    conf["models"] = models
    conf["knowledgeBases"] = knowledge_bases
    conf["memories"] = memories
    conf["mcpTools"] = mcp_tools
    conf["skills"] = skills
    conf["agentStrategies"] = agent_strategies
    return conf


def _read_ai_conf_raw() -> Dict[str, Any]:
    path = _get_ai_conf_path()
    try:
        return fileService.read_json_to_dict(path)
    except FileNotFoundError:
        return {}
    except Exception:
        return {}


def _write_ai_conf(conf: Dict[str, Any]) -> None:
    path = _get_ai_conf_path()
    _ensure_parent_dir(path)
    fileService.write_json(path, conf)


def init_ai_conf() -> Dict[str, Any]:
    path = _get_ai_conf_path()
    try:
        conf = fileService.read_json_to_dict(path)
    except FileNotFoundError:
        conf = {
            "ocrs": [],
            "models": [],
            "knowledgeBases": [],
            "memories": [],
            "mcpTools": [],
            "skills": [],
            "agentStrategies": [],
        }

    conf = _apply_hardcoded_defaults(conf)
    _write_ai_conf(conf)
    return conf


def _load_conf() -> Dict[str, Any]:
    conf = _read_ai_conf_raw()
    conf = _apply_hardcoded_defaults(conf)
    return conf


def _save_conf(conf: Dict[str, Any]) -> None:
    conf = _apply_hardcoded_defaults(conf)
    _write_ai_conf(conf)


def _sync_ocr_enabled(ocrs: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    cache = ocrService.get_ocr_cache()
    available_winrt = bool(cache.get("engines", {}).get("winrt", {}).get("available"))
    next_items: List[Dict[str, Any]] = []
    for item in ocrs:
        if not isinstance(item, dict):
            continue
        n = dict(item)
        if n.get("id") == DEFAULT_WINDOWS_OCR_ID:
            n["enabled"] = available_winrt
        next_items.append(n)
    return next_items


def _with_effective_skill_path(skills: List[Any]) -> List[Dict[str, Any]]:
    root = configService.get_skills_path()
    next_items: List[Dict[str, Any]] = []
    for item in skills:
        if not isinstance(item, dict):
            continue
        n = dict(item)
        sid = str(n.get("id") or "").strip()
        if not sid:
            continue
        skill_path = str(n.get("skillPath") or "").strip()
        if not skill_path:
            n["effectiveSkillPath"] = os.path.normpath(os.path.join(root, sid))
        else:
            n["effectiveSkillPath"] = os.path.normpath(skill_path)
        next_items.append(n)
    return next_items


@aiApp.get("/getConf", response_model=Resp)
def get_conf():
    conf = _load_conf()
    conf["ocrs"] = _sync_ocr_enabled(conf.get("ocrs", []))
    conf["skills"] = _with_effective_skill_path(conf.get("skills", []))
    return Resp.ok(conf)


@aiApp.get("/getOcrs", response_model=Resp)
def get_ocrs():
    conf = _load_conf()
    return Resp.ok(_sync_ocr_enabled(conf.get("ocrs", [])))


@aiApp.post("/setDefaultOcr", response_model=Resp)
def set_default_ocr(input: Ai.IdInput):
    conf = _load_conf()
    ocrs: List[Dict[str, Any]] = conf.get("ocrs", [])
    item = next((o for o in ocrs if o.get("id") == input.id), None)
    if not item:
        return Resp.fail("ocr不存在")
    
    for o in ocrs:
        o["isDefault"] = False
    item["isDefault"] = True
    
    conf["ocrs"] = ocrs
    _save_conf(conf)
    return Resp.ok()


@aiApp.post("/setDefaultModel", response_model=Resp)
def set_default_model(input: Ai.IdInput):
    conf = _load_conf()
    models: List[Dict[str, Any]] = conf.get("models", [])
    item = next((m for m in models if m.get("id") == input.id), None)
    if not item:
        return Resp.fail("模型不存在")
    
    for m in models:
        m["isDefault"] = False
    item["isDefault"] = True
    
    conf["models"] = models
    _save_conf(conf)
    return Resp.ok()


class ChatMessage(BaseModel):
    role: str
    content: str


class ChatInput(BaseModel):
    modelId: str
    messages: List[ChatMessage]
    sysPrompt: Optional[str] = None
    # MCP 工具调用能力（参考火山方舟 Function Calling）
    # skills: 显式指定技能，每项 { type: 'mcp'|'tool', objId: <toolId>, name?: str }
    skills: Optional[List[Dict[str, Any]]] = None
    # toolIds: 快捷方式，只传 mcpTool 的 id 列表，后台自动包装成 skills
    toolIds: Optional[List[str]] = None
    # 将已启用的全部 MCP 工具自动推送给模型供其自主调用
    autoMcp: Optional[bool] = None
    # tool_choice 策略：auto / none / required / {type:'function',function:{name:'xx'}}
    toolChoice: Optional[Any] = None
    # 最大工具循环轮数
    maxIterations: Optional[int] = None


def _build_chat_skills(
    skills: Optional[List[Dict[str, Any]]],
    tool_ids: Optional[List[str]],
    auto_mcp: Optional[bool],
) -> List[Dict[str, Any]]:
    """构建技能列表。
    优先级：skills > toolIds > autoMcp 自动发现。
    """
    if isinstance(skills, list) and skills:
        return [s for s in skills if isinstance(s, dict)]
    if isinstance(tool_ids, list) and tool_ids:
        return [
            {"type": "mcp", "objId": str(tid).strip()}
            for tid in tool_ids
            if str(tid or "").strip()
        ]
    if auto_mcp:
        try:
            from services.brainService.fatAgentService import _auto_discover_mcp_skills
            return _auto_discover_mcp_skills()
        except Exception:
            return []
    return []


@aiApp.post("/chat", response_model=Resp)
async def chat(input: ChatInput):
    from services.llmService.llmService import llm_provider
    from services.agentService.agentService import agent_tool_provider
    from services.brainService.fatAgentService import _build_tool_result_messages

    messages: List[Dict[str, Any]] = [
        {"role": m.role, "content": m.content} for m in input.messages
    ]
    skills = _build_chat_skills(input.skills, input.toolIds, input.autoMcp)

    max_iterations = input.maxIterations if isinstance(input.maxIterations, int) and input.maxIterations > 0 else 10
    # 封顶，防止用户恶意设置过大值
    max_iterations = max(1, min(max_iterations, 50))

    payload: Dict[str, Any] = {
        "modelId": input.modelId,
        "messages": messages,
    }
    if input.sysPrompt:
        payload["sysPrompt"] = input.sysPrompt
    if skills:
        payload["skills"] = skills
    if input.toolChoice is not None:
        payload["toolChoice"] = input.toolChoice

    tool_steps: List[Dict[str, Any]] = []

    try:
        # 没有技能时保持旧的简单调用路径
        if not skills:
            result = await llm_provider(payload)
            return Resp.ok(
                {
                    "content": result.get("content", ""),
                    "model": result.get("model", ""),
                    "toolSteps": [],
                    "iterations": 1,
                }
            )

        iterations = 0
        last_result: Dict[str, Any] = {}
        for _i in range(max_iterations):
            iterations += 1
            last_result = await llm_provider(payload)
            tool_calls: List[Dict[str, Any]] = last_result.get("toolCalls") or []
            if not tool_calls:
                return Resp.ok(
                    {
                        "content": last_result.get("content", ""),
                        "model": last_result.get("model", ""),
                        "toolSteps": tool_steps,
                        "iterations": iterations,
                    }
                )

            tool_results = await agent_tool_provider(
                {"skills": skills, "toolCalls": tool_calls}
            )
            tool_steps.append(
                {
                    "iteration": iterations,
                    "toolCalls": tool_calls,
                    "toolResults": tool_results,
                }
            )

            tool_msgs = _build_tool_result_messages(tool_results, tool_calls)
            payload["messages"] = list(payload["messages"]) + tool_msgs

        # 超过最大轮次：返回最后一轮的内容
        return Resp.ok(
            {
                "content": last_result.get("content", ""),
                "model": last_result.get("model", ""),
                "toolSteps": tool_steps,
                "iterations": iterations,
                "terminatedBy": "max_iterations",
            }
        )
    except Exception as e:
        return Resp.fail(str(e))


@aiApp.post("/getOcr", response_model=Resp)
def get_ocr(input: Ai.IdInput):
    conf = _load_conf()
    item = next((o for o in conf.get("ocrs", []) if o.get("id") == input.id), None)
    if not item:
        return Resp.fail("ocr不存在")
    return Resp.ok(_sync_ocr_enabled([item])[0])


@aiApp.post("/addOcr", response_model=Resp)
def add_ocr(input: Ai.OcrItem):
    conf = _load_conf()
    ocrs: List[Dict[str, Any]] = conf.get("ocrs", [])

    if any(o.get("id") == input.id for o in ocrs):
        return Resp.fail("ocr已存在")

    item = input.model_dump()
    if idUtils.isNew(item.get("id", "")):
        item["id"] = idUtils.new()

    if item.get("isDefault"):
        for o in ocrs:
            o["isDefault"] = False

    ocrs.append(item)
    conf["ocrs"] = ocrs
    _save_conf(conf)
    return Resp.ok(item)


@aiApp.post("/editOcr", response_model=Resp)
def edit_ocr(input: Ai.OcrItem):
    conf = _load_conf()
    ocrs: List[Dict[str, Any]] = conf.get("ocrs", [])

    item = next((o for o in ocrs if o.get("id") == input.id), None)
    if not item:
        return Resp.fail("ocr不存在")

    if input.id == DEFAULT_WINDOWS_OCR_ID:
        next_item = input.model_dump()
        next_item.update(copy.deepcopy(_DEFAULT_WINDOWS_OCR))
        next_item["isDefault"] = bool(input.isDefault) if input.isDefault is not None else bool(item.get("isDefault"))
    else:
        next_item = input.model_dump()

    if next_item.get("isDefault"):
        for o in ocrs:
            o["isDefault"] = False
        next_item["isDefault"] = True
    elif item.get("isDefault") and not next_item.get("isDefault"):
        pass

    for k, v in next_item.items():
        item[k] = v

    if not any(bool(o.get("isDefault")) for o in ocrs):
        for o in ocrs:
            o["isDefault"] = o.get("id") == DEFAULT_WINDOWS_OCR_ID

    conf["ocrs"] = ocrs
    _save_conf(conf)
    return Resp.ok(item)


@aiApp.post("/deleteOcr", response_model=Resp)
def delete_ocr(input: Ai.IdInput):
    if input.id == DEFAULT_WINDOWS_OCR_ID:
        return Resp.fail("默认OCR不可删除")

    conf = _load_conf()
    ocrs: List[Dict[str, Any]] = conf.get("ocrs", [])
    existed = next((o for o in ocrs if o.get("id") == input.id), None)
    if not existed:
        return Resp.fail("ocr不存在")

    was_default = bool(existed.get("isDefault"))
    ocrs = [o for o in ocrs if o.get("id") != input.id]
    if was_default:
        for o in ocrs:
            o["isDefault"] = o.get("id") == DEFAULT_WINDOWS_OCR_ID

    conf["ocrs"] = ocrs
    _save_conf(conf)
    return Resp.ok()


@aiApp.post("/reorderOcrs", response_model=Resp)
def reorder_ocrs(input: Ai.IdListInput):
    conf = _load_conf()
    ocrs: List[Dict[str, Any]] = conf.get("ocrs", [])
    id_map = {o.get("id"): o for o in ocrs}
    new_ocrs = []
    for id in input.ids:
        if id in id_map:
            new_ocrs.append(id_map[id])
            del id_map[id]
    # append remaining
    for o in ocrs:
        if o.get("id") in id_map:
            new_ocrs.append(o)
            
    conf["ocrs"] = new_ocrs
    _save_conf(conf)
    return Resp.ok()


@aiApp.post("/reorderModels", response_model=Resp)
def reorder_models(input: Ai.IdListInput):
    conf = _load_conf()
    models: List[Dict[str, Any]] = conf.get("models", [])
    id_map = {m.get("id"): m for m in models}
    new_models = []
    for id in input.ids:
        if id in id_map:
            new_models.append(id_map[id])
            del id_map[id]
    # append remaining
    for m in models:
        if m.get("id") in id_map:
            new_models.append(m)
            
    conf["models"] = new_models
    _save_conf(conf)
    return Resp.ok()


@aiApp.get("/getModels", response_model=Resp)
def get_models():
    conf = _load_conf()
    return Resp.ok(conf.get("models", []))


@aiApp.get("/getMcpTools", response_model=Resp)
def get_mcp_tools():
    """返回脱敏的 MCP 工具列表（不含 conf 内部细节，插件调用时由宿主执行）。"""
    conf = _load_conf()
    tools = conf.get("mcpTools", []) or []
    sanitized = [
        {
            "id": t.get("id", ""),
            "name": t.get("name", ""),
            "description": t.get("description"),
            "icon": t.get("icon"),
            "tags": t.get("tags"),
            "langs": t.get("langs"),
            "type": t.get("type"),
            "enable": t.get("enable"),
        }
        for t in tools
        if isinstance(t, dict)
    ]
    return Resp.ok(sanitized)


@aiApp.get("/getSkills", response_model=Resp)
def get_skills():
    """返回脱敏的技能列表。"""
    conf = _load_conf()
    skills = _with_effective_skill_path(conf.get("skills", []) or [])
    sanitized = [
        {
            "id": s.get("id", ""),
            "name": s.get("name"),
            "description": s.get("description"),
            "icon": s.get("icon"),
            "tags": s.get("tags"),
            "langs": s.get("langs"),
            "enable": s.get("enable"),
            "createdAt": s.get("createdAt"),
            "updatedAt": s.get("updatedAt"),
        }
        for s in skills
        if isinstance(s, dict)
    ]
    return Resp.ok(sanitized)


@aiApp.post("/getModel", response_model=Resp)
def get_model(input: Ai.IdInput):
    conf = _load_conf()
    item = next((m for m in conf.get("models", []) if m.get("id") == input.id), None)
    if not item:
        return Resp.fail("模型不存在")
    return Resp.ok(item)


@aiApp.post("/addModel", response_model=Resp)
def add_model(input: Ai.ModelItem):
    conf = _load_conf()
    models: List[Dict[str, Any]] = conf.get("models", [])

    if any(m.get("id") == input.id for m in models):
        return Resp.fail("模型已存在")

    item = input.model_dump()
    if idUtils.isNew(item.get("id", "")):
        item["id"] = idUtils.new()

    if item.get("isDefault"):
        for m in models:
            m["isDefault"] = False

    models.append(item)
    conf["models"] = models
    _save_conf(conf)
    return Resp.ok(item)


@aiApp.post("/editModel", response_model=Resp)
def edit_model(input: Ai.ModelItem):
    conf = _load_conf()
    models: List[Dict[str, Any]] = conf.get("models", [])

    item = next((m for m in models if m.get("id") == input.id), None)
    if not item:
        return Resp.fail("模型不存在")

    next_item = input.model_dump()

    if next_item.get("isDefault"):
        for m in models:
            m["isDefault"] = False
        next_item["isDefault"] = True
    elif item.get("isDefault") and not next_item.get("isDefault"):
        pass

    for k, v in next_item.items():
        item[k] = v

    conf["models"] = models
    _save_conf(conf)
    return Resp.ok(item)


@aiApp.post("/deleteModel", response_model=Resp)
def delete_model(input: Ai.IdInput):
    conf = _load_conf()
    models: List[Dict[str, Any]] = conf.get("models", [])
    existed = next((m for m in models if m.get("id") == input.id), None)
    if not existed:
        return Resp.fail("模型不存在")

    was_default = bool(existed.get("isDefault"))
    models = [m for m in models if m.get("id") != input.id]
    if was_default:
        for m in models:
            m["isDefault"] = False

    conf["models"] = models
    _save_conf(conf)
    return Resp.ok()
