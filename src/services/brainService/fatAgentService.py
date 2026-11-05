#默认agent调度
import json
import os
from typing import Any, Dict, List, Optional, AsyncIterator

from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from services import configService, fileService
from d_types import Resp

from .dbManager import DBChatManager
from locales import t as i18n_t

fatAgentService = APIRouter()

# 最大 tool-use 循环轮次，防止死循环
_MAX_AGENT_ITERATIONS = 10

ai_docs_path = configService.get_ai_docs_path()

# 会话存储路径
chats_path = configService.get_ai_docs_path(["chats"])

# 数据库路径
ai_db_path = os.path.join(ai_docs_path, "ai.db")

# 数据库管理器
chat_db_manager = DBChatManager(ai_db_path)

class ImageInfo(BaseModel):
    cacheKey: str
    ext: str


class ChatRefInfo(BaseModel):
    id: str
    type: str
    label: str
    bookId: Optional[str] = None
    boardId: Optional[str] = None
    blockId: Optional[str] = None
    widgetId: Optional[str] = None
    blockType: Optional[str] = None
    skillId: Optional[str] = None
    toolId: Optional[str] = None
    relPath: Optional[str] = None
    lineRange: Optional[List[int]] = None


class AgentChatMessage(BaseModel):
    role: str
    content: str
    images: Optional[List[ImageInfo]] = None
    refs: Optional[List[ChatRefInfo]] = None
    id: Optional[str] = None

class ActiveFileInfo(BaseModel):
    id: str = ""
    name: Optional[str] = None


class AgentChatInput(BaseModel):
    modelId: str
    messages: List[AgentChatMessage]
    sysPrompt: Optional[str] = None
    skills: Optional[List[Dict[str, Any]]] = None
    agentStrategyId: Optional[str] = None
    chatId: Optional[str] = None
    chatName: Optional[str] = None
    images: Optional[List[ImageInfo]] = None
    refs: Optional[List[ChatRefInfo]] = None
    assistantMsgId: Optional[str] = None
    # 当前选中并激活的文件。创建组件未指明目标文件时用它。
    activeFile: Optional[ActiveFileInfo] = None


def _active_file_context(active_file: Optional[ActiveFileInfo]) -> str:
    file_id = str(active_file.id or "").strip() if active_file else ""
    if not file_id or file_id == "new":
        return (
            "当前没有选中并激活的文件。"
            "用户要求创建组件（卡片、图表）但没有指明目标文件时，先确认要放在哪个文件，"
            "不要自行新建文件，也不要随便选一个已有文件。"
        )
    name = str(active_file.name or "").strip() or file_id
    return (
        "当前选中并激活的文件：\n"
        f"- 名称：{name}\n"
        f"- id：{file_id}\n"
        "创建组件（卡片、图表）时：用户没有指明目标文件，就在这个文件里创建。"
        "调用创建卡片时，所属文件ID 直接使用上面的 id。"
        "不要为了猜测目标文件去获取文件列表，也不要新建文件。"
        "只有用户明确说出了别的文件名，或用 @ 指定了别的文件时，才放到那个文件。"
    )


_CARD_CONFIG_CONTEXT = (
    "创建或编辑卡片前，先调用「查询卡片配置说明」。"
    "关键词用用户说的卡片名，例如趋势图。"
    "再按返回的 type 和 createExample 调用创建卡片："
    "请求参数用 reqParams，属性用 options，公共配置用 commonOptions。"
    "不要用终端查看本地文件来猜测格式，也不要到其它插件的工具目录里找卡片配置。"
)


def _apply_active_file_context(payload: Dict[str, Any], active_file: Optional[ActiveFileInfo]) -> None:
    ctx = f"{_active_file_context(active_file)}\n{_CARD_CONFIG_CONTEXT}"
    existing = str(payload.get("contextText") or "").strip()
    payload["contextText"] = f"{existing}\n\n{ctx}".strip() if existing else ctx


def _tool_call_context(
    messages: List[Dict[str, Any]],
    active_file: Optional[ActiveFileInfo],
) -> Dict[str, Any]:
    user_text = ""
    user_refs: List[Any] = []
    for message in reversed(messages):
        if message.get("role") == "user":
            user_text = str(message.get("content") or "")
            user_refs = message.get("refs") or []
            break
    active: Optional[Dict[str, str]] = None
    file_id = str(active_file.id or "").strip() if active_file else ""
    if file_id and file_id != "new":
        active = {"id": file_id, "name": str(active_file.name or "").strip()}
    return {
        "activeFile": active,
        "userText": user_text,
        "userRefs": user_refs,
    }


class ChatCreate(BaseModel):
    name: str
    summary: Optional[str] = ""


class ChatUpdate(BaseModel):
    name: Optional[str] = None
    summary: Optional[str] = None


def _get_max_iterations(strategy_id: Optional[str]) -> int:
    """根据 agentStrategyId 查询最大迭代次数，找不到则返回默认值。"""
    if not strategy_id:
        return _MAX_AGENT_ITERATIONS
    try:
        from services.agentService.agentService import _load_conf as _load_agent_conf
        conf = _load_agent_conf()
        strategies: List[Dict[str, Any]] = conf.get("agentStrategies", [])
        strategy = next((s for s in strategies if s.get("id") == strategy_id), None)
        if strategy:
            max_iters = strategy.get("maxIterations")
            if isinstance(max_iters, int) and max_iters > 0:
                return max_iters
    except Exception:
        pass
    return _MAX_AGENT_ITERATIONS


def _build_tool_result_messages(
    tool_call_results: List[Dict[str, Any]],
    raw_tool_calls: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    """将 tool call 结果转为 messages 追加到对话历史中。"""
    msgs: List[Dict[str, Any]] = []
    # assistant 消息：包含 tool_calls（按 OpenAI/豆包规范，content 应为 None）
    msgs.append({
        "role": "assistant",
        "content": None,
        "tool_calls": raw_tool_calls,
    })
    # tool 结果消息
    for r in tool_call_results:
        tool_call_id = str(r.get("toolCallId") or "").strip()
        content = r.get("content") or ""
        if not isinstance(content, str):
            content = json.dumps(content, ensure_ascii=False)
        msgs.append({
            "role": "tool",
            "tool_call_id": tool_call_id,
            "content": content,
        })
    return msgs


def _auto_discover_mcp_skills() -> List[Dict[str, Any]]:
    """自动发现所有已启用的 MCP 工具，包装成 skills 供 Agent 自主调用。"""
    try:
        from services.mcpService.mcpService import _load_conf as _load_mcp_conf
    except Exception:
        return []
    try:
        conf = _load_mcp_conf()
    except Exception:
        return []
    tools = conf.get("mcpTools") if isinstance(conf, dict) else None
    if not isinstance(tools, list):
        return []
    skills: List[Dict[str, Any]] = []
    for t in tools:
        if not isinstance(t, dict):
            continue
        if t.get("enable") is False:
            continue
        tid = str(t.get("id") or "").strip()
        if not tid:
            continue
        skills.append({
            "type": "mcp",
            "objId": tid,
            "name": t.get("name") or tid,
        })
    print(f"DEBUG: auto-discovered {len(skills)} MCP tool skills")
    return skills


def _resolve_skills(raw_skills: Optional[List[Dict[str, Any]]]) -> List[Dict[str, Any]]:
    """若请求未显式提供 skills，则自动注入所有已启用的 MCP 工具。"""
    skills = list(raw_skills) if isinstance(raw_skills, list) else []
    if skills:
        return skills
    return _auto_discover_mcp_skills()


def _save_chat_to_json(
    chat_id: str,
    chat_name: str,
    model: str,
    messages: List[Dict[str, Any]],
    final_content: str,
    thinking_steps: Optional[List[Dict[str, Any]]] = None,
) -> None:
    """将会话保存为 JSON 文件，同时持久化思考过程"""
    chat_data = {
        "name": chat_name,
        "model": model,
        "messages": messages,
        "finalContent": final_content,
        "thinkingSteps": thinking_steps or [],
    }
    chat_file_path = os.path.join(chats_path, f"{chat_id}.json")
    fileService.write_file(chat_file_path, json.dumps(chat_data, ensure_ascii=False, indent=2))


def _load_chat_json(chat_id: str) -> Optional[Dict[str, Any]]:
    """从 JSON 文件加载会话内容"""
    chat_file_path = os.path.join(chats_path, f"{chat_id}.json")
    if os.path.exists(chat_file_path):
        content = fileService.read_file(chat_file_path)
        if content:
            return json.loads(content)
    return None


def _ensure_message_ids(messages: List[Dict[str, Any]]) -> bool:
    """为缺失 id 的 user/assistant/tool 消息补发 uuid。返回是否有变更。"""
    import uuid as _uuid
    changed = False
    if not isinstance(messages, list):
        return False
    for m in messages:
        if not isinstance(m, dict):
            continue
        if not m.get("id"):
            m["id"] = str(_uuid.uuid4())
            changed = True
    return changed


@fatAgentService.post("/chat", response_model=Resp)
async def agent_chat(input: AgentChatInput):
    """系统默认 Agent 对话接口，支持多轮 tool use 循环。"""
    from services.llmService.llmService import llm_provider
    from services.agentService.agentService import agent_tool_provider
    from services.cacheService.cacheService import get_cache_image_base64_data_url
    import uuid

    messages: List[Dict[str, Any]] = []
    for m in input.messages:
        msg: Dict[str, Any] = {
            "role": m.role,
            "content": m.content
        }
        if m.images:
            msg["images"] = [{"cacheKey": img.cacheKey, "ext": img.ext} for img in m.images]
        if m.refs:
            msg["refs"] = [r.dict(exclude_none=True) for r in m.refs]
        if m.id:
            msg["id"] = m.id
        messages.append(msg)
    
    # 如果有顶层的 input.images，合并到最后一条用户消息中
    if input.images and isinstance(input.images, list) and len(messages) > 0:
        # 找到最后一条用户消息
        for i in range(len(messages)-1, -1, -1):
            if messages[i]["role"] == "user":
                if "images" in messages[i] and messages[i]["images"]:
                    # 已有的 images 和 input.images 合并
                    existing_keys = {img["cacheKey"] for img in messages[i]["images"]}
                    for img in input.images:
                        if img.cacheKey not in existing_keys:
                            messages[i]["images"].append({"cacheKey": img.cacheKey, "ext": img.ext})
                else:
                    messages[i]["images"] = [{"cacheKey": img.cacheKey, "ext": img.ext} for img in input.images]
                break
    skills: List[Dict[str, Any]] = input.skills or []
    if not skills:
        skills = _auto_discover_mcp_skills()
    max_iterations = _get_max_iterations(input.agentStrategyId)

    payload: Dict[str, Any] = {
        "modelId": input.modelId,
        "messages": messages,
        "skills": skills,
    }
    if input.sysPrompt:
        payload["sysPrompt"] = input.sysPrompt
    _apply_active_file_context(payload, input.activeFile)
    
    if input.images and isinstance(input.images, list):
        image_urls = []
        for img in input.images:
            if img and hasattr(img, 'cacheKey') and hasattr(img, 'ext'):
                data_url = get_cache_image_base64_data_url(img.cacheKey, img.ext)
                if data_url:
                    image_urls.append(data_url)
        if image_urls:
            payload["images"] = image_urls

    # 记录思考过程/步骤
    thinking_steps: List[Dict[str, Any]] = []

    try:
        for _iteration in range(max_iterations):
            result = await llm_provider(payload)
            tool_calls: List[Dict[str, Any]] = result.get("toolCalls") or []

            if not tool_calls:
                content = result.get("content", "")
                model = result.get("model", "")
                
                # 把最终的 assistant 消息添加到 messages
                final_assistant_msg: Dict[str, Any] = {
                    "role": "assistant",
                    "content": content
                }
                if input.assistantMsgId:
                    final_assistant_msg["id"] = input.assistantMsgId
                messages.append(final_assistant_msg)
                
                chat_id = input.chatId
                if input.chatName:
                    chat_name = input.chatName
                else:
                    first_user_msg = next((m for m in messages if m.get("role") == "user"), None)
                    chat_name = first_user_msg.get("content", "")[:50] if first_user_msg else "新会话"
                
                if not chat_id:
                    chat_id = str(uuid.uuid4())
                    chat_db_manager.create_chat(chat_id, chat_name, content[:100])
                else:
                    chat_db_manager.update_chat(chat_id, summary=content[:100])
                
                _ensure_message_ids(messages)
                _save_chat_to_json(chat_id, chat_name, model, messages, content, thinking_steps)
                
                return Resp.ok({
                    "content": content,
                    "model": model,
                    "iterations": _iteration + 1,
                    "chatId": chat_id,
                    "thinkingSteps": thinking_steps,
                })

            # 记录思考步骤 - 工具调用
            step_content = result.get("content", "") or "我需要使用工具来解决这个问题。"
            thinking_steps.append({
                "type": "thinking",
                "content": step_content,
                "iteration": _iteration + 1,
            })
            thinking_steps.append({
                "type": "tool_call",
                "toolCalls": tool_calls,
                "iteration": _iteration + 1,
            })

            tool_results = await agent_tool_provider({
                "skills": skills,
                "toolCalls": tool_calls,
                **_tool_call_context(messages, input.activeFile),
            })

            # 记录思考步骤 - 工具结果
            thinking_steps.append({
                "type": "tool_result",
                "toolResults": tool_results,
                "iteration": _iteration + 1,
            })

            tool_msgs = _build_tool_result_messages(tool_results, tool_calls)
            messages = list(payload["messages"]) + tool_msgs
            payload["messages"] = messages

        final = await llm_provider(payload)
        content = final.get("content", "")
        model = final.get("model", "")
        
        # 把最终的 assistant 消息添加到 messages
        final_assistant_msg: Dict[str, Any] = {
            "role": "assistant",
            "content": content
        }
        if input.assistantMsgId:
            final_assistant_msg["id"] = input.assistantMsgId
        messages.append(final_assistant_msg)
        
        chat_id = input.chatId
        if input.chatName:
            chat_name = input.chatName
        else:
            first_user_msg = next((m for m in messages if m.get("role") == "user"), None)
            chat_name = first_user_msg.get("content", "")[:50] if first_user_msg else "新会话"
        
        if not chat_id:
            chat_id = str(uuid.uuid4())
            chat_db_manager.create_chat(chat_id, chat_name, content[:100])
        else:
            chat_db_manager.update_chat(chat_id, summary=content[:100])
        
        _ensure_message_ids(messages)
        _save_chat_to_json(chat_id, chat_name, model, messages, content, thinking_steps)
        
        return Resp.ok({
            "content": content,
            "model": model,
            "iterations": max_iterations,
            "chatId": chat_id,
            "thinkingSteps": thinking_steps,
        })

    except Exception as e:
        return Resp.fail(str(e))


async def _generate_sse_events(input: AgentChatInput) -> AsyncIterator[str]:
    """生成 SSE 事件流"""
    from services.llmService.llmService import llm_provider_stream
    from services.agentService.agentService import agent_tool_provider
    from services.cacheService.cacheService import get_cache_image_base64_data_url
    import uuid

    messages: List[Dict[str, Any]] = []
    for m in input.messages:
        msg: Dict[str, Any] = {
            "role": m.role,
            "content": m.content
        }
        if m.images:
            msg["images"] = [{"cacheKey": img.cacheKey, "ext": img.ext} for img in m.images]
        if m.refs:
            msg["refs"] = [r.dict(exclude_none=True) for r in m.refs]
        if m.id:
            msg["id"] = m.id
        messages.append(msg)

    if input.images and isinstance(input.images, list) and len(messages) > 0:
        for i in range(len(messages)-1, -1, -1):
            if messages[i]["role"] == "user":
                if "images" in messages[i] and messages[i]["images"]:
                    existing_keys = {img["cacheKey"] for img in messages[i]["images"]}
                    for img in input.images:
                        if img.cacheKey not in existing_keys:
                            messages[i]["images"].append({"cacheKey": img.cacheKey, "ext": img.ext})
                else:
                    messages[i]["images"] = [{"cacheKey": img.cacheKey, "ext": img.ext} for img in input.images]
                break
    skills: List[Dict[str, Any]] = input.skills or []
    if not skills:
        skills = _auto_discover_mcp_skills()
    max_iterations = _get_max_iterations(input.agentStrategyId)

    payload: Dict[str, Any] = {
        "modelId": input.modelId,
        "messages": messages,
        "skills": skills,
    }
    if input.sysPrompt:
        payload["sysPrompt"] = input.sysPrompt
    _apply_active_file_context(payload, input.activeFile)

    if input.images and isinstance(input.images, list):
        image_urls = []
        for img in input.images:
            if img and hasattr(img, 'cacheKey') and hasattr(img, 'ext'):
                data_url = get_cache_image_base64_data_url(img.cacheKey, img.ext)
                if data_url:
                    image_urls.append(data_url)
        if image_urls:
            payload["images"] = image_urls

    thinking_steps: List[Dict[str, Any]] = []
    chat_id = input.chatId

    try:
        for _iteration in range(max_iterations):
            thinking_step_index = len(thinking_steps)

            async for chunk in llm_provider_stream(payload):
                chunk_type = chunk.get("type", "")

                if chunk_type == "thinking":
                    content = chunk.get("content", "")
                    if content:
                        if thinking_step_index < len(thinking_steps):
                            thinking_steps[thinking_step_index]["content"] = content
                        else:
                            thinking_steps.append({
                                "type": "thinking",
                                "content": content,
                                "iteration": _iteration + 1,
                            })
                        yield f"data: {json.dumps({'type': 'thinking', 'content': content}, ensure_ascii=False)}\n\n"

                elif chunk_type == "content":
                    content = chunk.get("content", "")
                    yield f"data: {json.dumps({'type': 'content', 'content': content}, ensure_ascii=False)}\n\n"

                elif chunk_type == "tool_call_delta":
                    tool_name = chunk.get("toolName", "")
                    tool_args = chunk.get("toolArgs", "")
                    yield f"data: {json.dumps({'type': 'tool_call_delta', 'toolName': tool_name, 'toolArgs': tool_args}, ensure_ascii=False)}\n\n"

                elif chunk_type == "done":
                    tool_calls = chunk.get("toolCalls", [])
                    content = chunk.get("content", "")
                    thinking = chunk.get("thinking", "")

                    if not tool_calls:
                        final_content = content or thinking

                        # 把最终的 assistant 消息追加到 messages，确保对话被完整保存
                        assistant_msg: Dict[str, Any] = {
                            "role": "assistant",
                            "content": final_content,
                        }
                        if thinking and thinking != final_content:
                            assistant_msg["thinking"] = thinking
                        if input.assistantMsgId:
                            assistant_msg["id"] = input.assistantMsgId
                        messages.append(assistant_msg)
                        payload["messages"] = messages

                        if not chat_id:
                            chat_id = str(uuid.uuid4())
                            first_user_msg = next((m for m in messages if m.get("role") == "user"), None)
                            chat_name = input.chatName or (first_user_msg.get("content", "")[:50] if first_user_msg else "新会话")
                            chat_db_manager.create_chat(chat_id, chat_name, final_content[:100] if final_content else "")
                        else:
                            chat_db_manager.update_chat(chat_id, summary=final_content[:100] if final_content else "")

                        model_name = chunk.get("model", "")
                        first_user_msg = next((m for m in messages if m.get("role") == "user"), None)
                        chat_name = input.chatName or (first_user_msg.get("content", "")[:50] if first_user_msg else "新会话")
                        _ensure_message_ids(messages)
                        _save_chat_to_json(chat_id, chat_name, model_name, messages, final_content, thinking_steps)

                        yield f"data: {json.dumps({'type': 'done', 'content': final_content, 'chatId': chat_id, 'thinkingSteps': thinking_steps}, ensure_ascii=False)}\n\n"
                        return

                    thinking_steps.append({
                        "type": "tool_call",
                        "toolCalls": tool_calls,
                        "iteration": _iteration + 1,
                    })
                    yield f"data: {json.dumps({'type': 'tool_calls', 'toolCalls': tool_calls}, ensure_ascii=False)}\n\n"

                    tool_results = await agent_tool_provider({
                        "skills": skills,
                        "toolCalls": tool_calls,
                        **_tool_call_context(messages, input.activeFile),
                    })

                    thinking_steps.append({
                        "type": "tool_result",
                        "toolResults": tool_results,
                        "iteration": _iteration + 1,
                    })
                    yield f"data: {json.dumps({'type': 'tool_result', 'toolResults': tool_results}, ensure_ascii=False)}\n\n"

                    tool_msgs = _build_tool_result_messages(tool_results, tool_calls)
                    messages = list(payload["messages"]) + tool_msgs
                    payload["messages"] = messages
                    break

        # 达到最大迭代次数仍未给出最终答案：取最后一段 thinking 内容兜底
        final_content = ""
        for step in reversed(thinking_steps):
            if step.get("type") == "thinking" and step.get("content"):
                final_content = step.get("content", "")
                break

        # 把兜底的 assistant 消息也追加到 messages，确保对话被完整保存
        fallback_assistant_msg: Dict[str, Any] = {
            "role": "assistant",
            "content": final_content,
        }
        if input.assistantMsgId:
            fallback_assistant_msg["id"] = input.assistantMsgId
        messages.append(fallback_assistant_msg)
        payload["messages"] = messages

        if not chat_id:
            chat_id = str(uuid.uuid4())
            first_user_msg = next((m for m in messages if m.get("role") == "user"), None)
            chat_name = input.chatName or (first_user_msg.get("content", "")[:50] if first_user_msg else "新会话")
            chat_db_manager.create_chat(chat_id, chat_name, final_content[:100] if final_content else "")
        else:
            chat_db_manager.update_chat(chat_id, summary=final_content[:100] if final_content else "")

        first_user_msg = next((m for m in messages if m.get("role") == "user"), None)
        chat_name = input.chatName or (first_user_msg.get("content", "")[:50] if first_user_msg else "新会话")
        _ensure_message_ids(messages)
        _save_chat_to_json(chat_id, chat_name, "", messages, final_content, thinking_steps)
        yield f"data: {json.dumps({'type': 'done', 'content': final_content, 'chatId': chat_id, 'thinkingSteps': thinking_steps}, ensure_ascii=False)}\n\n"

    except Exception as e:
        import traceback
        traceback.print_exc()
        yield f"data: {json.dumps({'type': 'error', 'error': str(e)}, ensure_ascii=False)}\n\n"


@fatAgentService.post("/chat/stream")
async def agent_chat_stream(input: AgentChatInput):
    """流式 Agent 对话接口，SSE 事件流返回思考步骤和内容"""
    return StreamingResponse(
        _generate_sse_events(input),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
            "Content-Encoding": "identity",
            "Transfer-Encoding": "chunked",
        }
    )


@fatAgentService.get("/chats", response_model=Resp)
async def get_chats():
    """获取所有聊天会话"""
    try:
        chats = chat_db_manager.get_chats()
        return Resp.ok(chats)
    except Exception as e:
        return Resp.fail(str(e))


@fatAgentService.get("/chats/{chat_id}", response_model=Resp)
async def get_chat(chat_id: str):
    """获取指定聊天会话"""
    try:
        chat = chat_db_manager.get_chat(chat_id)
        if chat:
            chat_json = _load_chat_json(chat_id)
            if chat_json:
                # 为历史会话的消息补齐缺失的 id，并持久化以保持稳定性
                msgs = chat_json.get("messages") or []
                if _ensure_message_ids(msgs):
                    chat_json["messages"] = msgs
                    chat_file_path = os.path.join(chats_path, f"{chat_id}.json")
                    fileService.write_file(
                        chat_file_path,
                        json.dumps(chat_json, ensure_ascii=False, indent=2),
                    )
                chat["content"] = chat_json
            return Resp.ok(chat)
        return Resp.fail(i18n_t("errors.chat_not_found"))
    except Exception as e:
        return Resp.fail(str(e))


@fatAgentService.post("/chats", response_model=Resp)
async def create_chat(chat: ChatCreate):
    """创建新的聊天会话"""
    import uuid
    try:
        chat_id = str(uuid.uuid4())
        success = chat_db_manager.create_chat(chat_id, chat.name, chat.summary)
        if success:
            chat_file_path = os.path.join(chats_path, f"{chat_id}.json")
            chat_data = {
                "name": chat.name,
                "model": "",
                "messages": [],
                "finalContent": "",
            }
            fileService.write_file(chat_file_path, json.dumps(chat_data, ensure_ascii=False, indent=2))
            return Resp.ok({"id": chat_id, "name": chat.name, "summary": chat.summary})
        return Resp.fail(i18n_t("errors.failed_to_create_chat"))
    except Exception as e:
        return Resp.fail(str(e))


@fatAgentService.put("/chats/{chat_id}", response_model=Resp)
async def update_chat(chat_id: str, chat: ChatUpdate):
    """更新聊天会话"""
    try:
        success = chat_db_manager.update_chat(chat_id, chat.name, chat.summary)
        if success:
            chat_file_path = os.path.join(chats_path, f"{chat_id}.json")
            if os.path.exists(chat_file_path):
                content = fileService.read_file(chat_file_path)
                if content:
                    chat_data = json.loads(content)
                    if chat.name:
                        chat_data["name"] = chat.name
                    if chat.summary:
                        chat_data["summary"] = chat.summary
                    fileService.write_file(chat_file_path, json.dumps(chat_data, ensure_ascii=False, indent=2))
            return Resp.ok({"id": chat_id, "name": chat.name, "summary": chat.summary})
        return Resp.fail(i18n_t("errors.failed_to_update_chat"))
    except Exception as e:
        return Resp.fail(str(e))


@fatAgentService.delete("/chats/{chat_id}", response_model=Resp)
async def delete_chat(chat_id: str):
    """删除聊天会话"""
    try:
        success = chat_db_manager.delete_chat(chat_id)
        if success:
            chat_file_path = os.path.join(chats_path, f"{chat_id}.json")
            if os.path.exists(chat_file_path):
                os.remove(chat_file_path)
            return Resp.ok({"id": chat_id})
        return Resp.fail(i18n_t("errors.failed_to_delete_chat"))
    except Exception as e:
        return Resp.fail(str(e))


class DeleteMessageInput(BaseModel):
    messageId: str


@fatAgentService.delete("/chats/{chat_id}/messages/{message_id}", response_model=Resp)
async def delete_message(chat_id: str, message_id: str):
    """删除聊天会话中的单条消息"""
    try:
        chat_file_path = os.path.join(chats_path, f"{chat_id}.json")
        if not os.path.exists(chat_file_path):
            return Resp.fail(i18n_t("errors.chat_not_found"))
        
        content = fileService.read_file(chat_file_path)
        if not content:
            return Resp.fail(i18n_t("errors.failed_to_read_chat_content"))
        
        chat_data = json.loads(content)
        messages = chat_data.get("messages", [])
        
        original_count = len(messages)
        messages = [m for m in messages if m.get("id") != message_id]
        
        if len(messages) == original_count:
            return Resp.fail(i18n_t("errors.message_not_found"))
        
        chat_data["messages"] = messages
        fileService.write_file(chat_file_path, json.dumps(chat_data, ensure_ascii=False, indent=2))
        
        # 更新聊天摘要（如果删除了最后一条消息，取新的最后一条作为摘要）
        if messages:
            last_msg = messages[-1]
            summary = last_msg.get("content", "")[:100]
            chat_db_manager.update_chat(chat_id, summary=summary)
        
        return Resp.ok({"chatId": chat_id, "messageId": message_id})
    except Exception as e:
        return Resp.fail(str(e))
