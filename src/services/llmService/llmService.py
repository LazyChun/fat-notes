# 大语言模型服务
import asyncio
import codecs
import json
import os
from typing import Any, Dict, List, Optional

import requests

from services import configService, fileService
from services.agentService.agentService import (
    build_openai_tools_from_skills,
    build_ark_mcp_tools_from_skills,
)
from services.llmService.llmDeepseek import is_deepseek_base_url
from services.llmService.llmDoubao import (
    invoke_ark_responses,
    invoke_ark_responses_stream,
    is_ark_base_url,
)


def _read_ai_conf() -> Dict[str, Any]:
    path = configService.get_ai_conf_path()
    try:
        conf = fileService.read_json_to_dict(path)
    except Exception:
        conf = {}
    return conf if isinstance(conf, dict) else {}


def _find_model_conf(model_id: str) -> Optional[Dict[str, Any]]:
    conf = _read_ai_conf()
    models = conf.get("models") or []
    if not isinstance(models, list):
        models = []
    match = next(
        (m for m in models if isinstance(m, dict) and m.get("id") == model_id),
        None,
    )
    if match is not None:
        return match
    return next((m for m in models if isinstance(m, dict) and m.get("isDefault")), None)


def _build_openai_chat_endpoint(base_url: str) -> str:
    u = (base_url or "").strip()
    if not u:
        raise RuntimeError("模型 URL 为空，请在 AI 设置里配置模型 URL。")
    if not (u.startswith("http://") or u.startswith("https://")):
        raise RuntimeError(f"模型 URL 无效：{u}")
    if "/chat/completions" in u:
        return u
    u2 = u.rstrip("/")
    # 兼容用户不小心填了 Ark Responses API 的地址
    if u2.endswith("/responses"):
        u2 = u2[: -len("/responses")].rstrip("/")
    if u2.endswith("/v1"):
        return f"{u2}/chat/completions"
    if u2.endswith("/api/v3"):
        return f"{u2}/chat/completions"
    return f"{u2}/v1/chat/completions"


def _extract_openai_content(resp_json: Dict[str, Any]) -> str:
    try:
        choices = resp_json.get("choices") or []
        if isinstance(choices, list) and choices:
            first = choices[0] if isinstance(choices[0], dict) else {}
            msg = first.get("message")
            if isinstance(msg, dict) and msg.get("content") is not None:
                return "" if msg.get("content") is None else str(msg.get("content"))
            if first.get("text") is not None:
                return "" if first.get("text") is None else str(first.get("text"))
    except Exception:
        pass
    if resp_json.get("content") is not None:
        return "" if resp_json.get("content") is None else str(resp_json.get("content"))
    if resp_json.get("text") is not None:
        return "" if resp_json.get("text") is None else str(resp_json.get("text"))
    if resp_json.get("message") is not None:
        return "" if resp_json.get("message") is None else str(resp_json.get("message"))
    return ""


def _extract_openai_tool_calls(resp_json: Dict[str, Any]) -> List[Dict[str, Any]]:
    try:
        choices = resp_json.get("choices") or []
        if isinstance(choices, list) and choices:
            first = choices[0] if isinstance(choices[0], dict) else {}
            msg = first.get("message")
            if isinstance(msg, dict):
                tool_calls = msg.get("tool_calls")
                if isinstance(tool_calls, list):
                    return [tc for tc in tool_calls if isinstance(tc, dict)]
                if isinstance(tool_calls, dict):
                    return [tool_calls]
    except Exception:
        pass
    return []


def _build_image_url_items(images: Any) -> List[Dict[str, Any]]:
    """将消息中的 images（[{cacheKey, ext}]）转为 OpenAI 视觉输入格式：
    [{"type": "image_url", "image_url": {"url": "data:image/xxx;base64,..."}}]
    读取失败的图片会被跳过。
    """
    from services.cacheService.cacheService import get_cache_image_base64_data_url

    items: List[Dict[str, Any]] = []
    if not isinstance(images, list):
        return items
    for img in images:
        if not isinstance(img, dict):
            continue
        cache_key = img.get("cacheKey") or img.get("cache_key")
        ext = img.get("ext") or ""
        data_url = get_cache_image_base64_data_url(cache_key, ext)
        if not data_url:
            print(f"[llmService] skip image, cacheKey={cache_key}, ext={ext}")
            continue
        items.append({
            "type": "image_url",
            "image_url": {"url": data_url},
        })
    return items


# 这些 customParams 字段是前端/内部使用的元数据，不能原样塞进 LLM 请求 body。
_INTERNAL_CUSTOM_PARAM_KEYS = {"provider", "apiType"}


def _apply_custom_params(body: Dict[str, Any], custom_params: Any) -> None:
    if not isinstance(custom_params, dict):
        return
    for k, v in custom_params.items():
        if k in _INTERNAL_CUSTOM_PARAM_KEYS:
            continue
        if k in body:
            continue
        body[k] = v


def _normalize_openai_messages(messages: Any) -> List[Dict[str, Any]]:
    out: List[Dict[str, Any]] = []
    if not isinstance(messages, list):
        return out
    for m in messages:
        if not isinstance(m, dict):
            continue
        role = m.get("role")
        if role not in {"system", "user", "assistant", "tool"}:
            continue

        msg: Dict[str, Any] = {"role": role}

        text_content = "" if m.get("content") is None else str(m.get("content"))
        image_items = _build_image_url_items(m.get("images")) if role == "user" else []

        if image_items:
            content_items: List[Dict[str, Any]] = list(image_items)
            if text_content:
                content_items.append({"type": "text", "text": text_content})
            msg["content"] = content_items
        elif "content" in m:
            msg["content"] = text_content

        if role == "assistant":
            # 保留 reasoning_content（DeepSeek 思考模式多轮对话需要）
            reasoning = m.get("reasoning_content")
            if reasoning:
                msg["reasoning_content"] = reasoning

            tool_calls = m.get("tool_calls")
            if tool_calls is None:
                tool_calls = m.get("toolCalls")
            if isinstance(tool_calls, list):
                msg["tool_calls"] = tool_calls
            elif isinstance(tool_calls, dict):
                msg["tool_calls"] = [tool_calls]
            # OpenAI/豆包规范：带 tool_calls 的 assistant 消息内容应为 null，
            # 不能是空字符串，否则部分模型会报参数错。
            if "tool_calls" in msg and msg.get("content") in ("", None):
                msg["content"] = None

        if role == "tool":
            tool_call_id = m.get("tool_call_id")
            if tool_call_id is None:
                tool_call_id = m.get("toolCallId")
            if tool_call_id is None:
                tool_call_id = m.get("toolCallID")
            if tool_call_id is not None and str(tool_call_id).strip():
                msg["tool_call_id"] = str(tool_call_id).strip()

        out.append(msg)

    return out


async def llm_provider(payload: Dict[str, Any]) -> Dict[str, Any]:
    model_id = str(payload.get("modelId") or "").strip()
    model_conf = _find_model_conf(model_id)
    if not model_conf:
        raise RuntimeError(f"未找到模型配置：{model_id}。请在 AI 设置里添加模型并选择对应 modelId。")

    base_url = str(model_conf.get("url") or "").strip()
    custom_params = model_conf.get("customParams")
    provider_tag = ""
    if isinstance(custom_params, dict):
        provider_tag = str(custom_params.get("provider") or "").strip().lower()

    use_ark_responses = provider_tag in {"volc_ark", "ark"}

    api_key = str(model_conf.get("apiKey") or "").strip()
    if (use_ark_responses or is_ark_base_url(base_url)) and not api_key:
        api_key = str(os.getenv("ARK_API_KEY") or "").strip()

    model_name = str(model_conf.get("model") or "").strip()
    if not model_name:
        raise RuntimeError(f"模型未配置 model 字段：{model_conf.get('name') or model_conf.get('id')}")

    sys_prompt = str(payload.get("sysPrompt") or "").strip()
    ctx_text = str(payload.get("contextText") or "").strip()
    user_prompt = str(payload.get("userPrompt") or "").strip()
    tools = build_openai_tools_from_skills(payload.get("skills"))
    ark_mcp_tools = build_ark_mcp_tools_from_skills(payload.get("skills")) if use_ark_responses else []

    # Function Calling 优先走 Chat Completions （火山方舟文档 82379/1494384），
    # 原因：Ark Responses API 的实现不读取 messages 多轮历史也不开箱 tool_calls。
    # 但如果存在原生 Ark MCP tools，必须走 /responses 带 ark-beta-mcp header。
    has_multi_turn = isinstance(payload.get("messages"), list) and len(payload.get("messages") or []) > 0
    if use_ark_responses and not ark_mcp_tools and (tools or has_multi_turn):
        use_ark_responses = False

    headers: Dict[str, str] = {"Content-Type": "application/json"}
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"

    timeout_s = 60

    if use_ark_responses:
        effective_tools = ark_mcp_tools if ark_mcp_tools else tools
        return await invoke_ark_responses(
            base_url=base_url,
            api_key=api_key,
            model_name=model_name,
            custom_params=custom_params if isinstance(custom_params, dict) else None,
            sys_prompt=sys_prompt,
            ctx_text=ctx_text,
            user_prompt=user_prompt,
            images=payload.get("images") or [],
            tools=effective_tools,
            timeout_s=timeout_s,
            messages=payload.get("messages") if has_multi_turn else None,
        )

    endpoint = _build_openai_chat_endpoint(base_url)

    messages = _normalize_openai_messages(payload.get("messages"))
    if not messages:
        if sys_prompt:
            messages.append({"role": "system", "content": sys_prompt})
        if ctx_text:
            messages.append({"role": "system", "content": ctx_text})
        messages.append({"role": "user", "content": user_prompt})
    else:
        # 当调用方直接传入 messages 时，仍需把 sysPrompt / ctxText 作为
        # 系统消息前置，否则模型只能看到 user 消息，无法遵循自定义指令。
        # （例如 AI 创建弹框依赖 sysPrompt 约束工具调用顺序）
        prepend: List[Dict[str, Any]] = []
        if sys_prompt:
            prepend.append({"role": "system", "content": sys_prompt})
        if ctx_text:
            prepend.append({"role": "system", "content": ctx_text})
        if prepend:
            messages = prepend + messages

    body: Dict[str, Any] = {"model": model_name, "messages": messages, "stream": False}

    _apply_custom_params(body, custom_params)

    # DeepSeek 思考模式默认参数
    if is_deepseek_base_url(base_url):
        body.setdefault("reasoning_effort", "high")
        body.setdefault("thinking", {"type": "enabled"})

    if tools:
        body["tools"] = tools
        # 优先使用调用方显式传入的 toolChoice（允许 auto/none/required/或 {type,function}）
        tool_choice_override = payload.get("toolChoice")
        if tool_choice_override is not None and "tool_choice" not in body:
            body["tool_choice"] = tool_choice_override
        if "tool_choice" not in body:
            body["tool_choice"] = "auto"

    print(
        f"[llmService] chat/completions model={model_name} tools={len(tools)} "
        f"messages={len(messages)} tool_choice={body.get('tool_choice')}"
    )

    def _post() -> requests.Response:
        return requests.post(endpoint, json=body, headers=headers, timeout=timeout_s)

    resp = await asyncio.to_thread(_post)
    content_type = resp.headers.get("Content-Type", "")
    if resp.status_code < 200 or resp.status_code >= 300:
        text = resp.text
        try:
            if "application/json" in content_type.lower():
                text = json.dumps(resp.json(), ensure_ascii=False)
        except Exception:
            pass
        raise RuntimeError(f"LLM 请求失败：HTTP {resp.status_code}，{text}")

    data: Any
    if "application/json" in content_type.lower():
        data = resp.json()
    else:
        data = {"content": resp.text}

    raw = data if isinstance(data, dict) else {"data": data}
    content = _extract_openai_content(raw)
    tool_calls = _extract_openai_tool_calls(raw)
    
    reasoning_content = ""
    try:
        choices = raw.get("choices") or []
        if isinstance(choices, list) and choices:
            first = choices[0] if isinstance(choices[0], dict) else {}
            msg = first.get("message")
            if isinstance(msg, dict) and msg.get("reasoning_content"):
                reasoning_content = str(msg.get("reasoning_content"))
    except Exception:
        pass
    
    out: Dict[str, Any] = {"content": content, "raw": raw, "usage": raw.get("usage"), "model": raw.get("model") or model_name}
    if reasoning_content:
        out["thinking"] = reasoning_content
    if tool_calls:
        out["toolCalls"] = tool_calls
    return out


async def llm_provider_stream(payload: Dict[str, Any]):
    """流式 LLM provider，生成器版本"""
    model_id = str(payload.get("modelId") or "").strip()
    model_conf = _find_model_conf(model_id)
    if not model_conf:
        raise RuntimeError(f"未找到模型配置：{model_id}。请在 AI 设置里添加模型并选择对应 modelId。")

    base_url = str(model_conf.get("url") or "").strip()
    custom_params = model_conf.get("customParams")
    provider_tag = ""
    if isinstance(custom_params, dict):
        provider_tag = str(custom_params.get("provider") or "").strip().lower()

    use_ark_responses = provider_tag in {"volc_ark", "ark"}

    api_key = str(model_conf.get("apiKey") or "").strip()
    if (use_ark_responses or is_ark_base_url(base_url)) and not api_key:
        api_key = str(os.getenv("ARK_API_KEY") or "").strip()

    model_name = str(model_conf.get("model") or "").strip()
    if not model_name:
        raise RuntimeError(f"模型未配置 model 字段：{model_conf.get('name') or model_conf.get('id')}")

    sys_prompt = str(payload.get("sysPrompt") or "").strip()
    ctx_text = str(payload.get("contextText") or "").strip()
    user_prompt = str(payload.get("userPrompt") or "").strip()
    tools = build_openai_tools_from_skills(payload.get("skills"))
    ark_mcp_tools = build_ark_mcp_tools_from_skills(payload.get("skills")) if use_ark_responses else []

    # Stream 分支：有 tools 或多轮 messages 时，Ark 也走 chat/completions；
    # 但存在原生 Ark MCP tools 时必须走 /responses + ark-beta-mcp header。
    has_multi_turn = isinstance(payload.get("messages"), list) and len(payload.get("messages") or []) > 0
    if use_ark_responses and not ark_mcp_tools and (tools or has_multi_turn):
        use_ark_responses = False

    headers: Dict[str, str] = {"Content-Type": "application/json"}
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"

    timeout_s = 120

    if use_ark_responses:
        effective_tools = ark_mcp_tools if ark_mcp_tools else tools
        async for ark_chunk in invoke_ark_responses_stream(
            base_url=base_url,
            api_key=api_key,
            model_name=model_name,
            custom_params=custom_params if isinstance(custom_params, dict) else None,
            sys_prompt=sys_prompt,
            ctx_text=ctx_text,
            user_prompt=user_prompt,
            images=payload.get("images") or [],
            tools=effective_tools,
            timeout_s=timeout_s,
            messages=payload.get("messages") if has_multi_turn else None,
        ):
            yield ark_chunk
        return

    endpoint = _build_openai_chat_endpoint(base_url)

    messages = _normalize_openai_messages(payload.get("messages"))
    if not messages:
        if sys_prompt:
            messages.append({"role": "system", "content": sys_prompt})
        if ctx_text:
            messages.append({"role": "system", "content": ctx_text})
        messages.append({"role": "user", "content": user_prompt})
    else:
        # 当调用方直接传入 messages 时，仍需把 sysPrompt / ctxText 作为
        # 系统消息前置，否则模型只能看到 user 消息，无法遵循自定义指令。
        # （例如 AI 创建弹框依赖 sysPrompt 约束工具调用顺序）
        prepend: List[Dict[str, Any]] = []
        if sys_prompt:
            prepend.append({"role": "system", "content": sys_prompt})
        if ctx_text:
            prepend.append({"role": "system", "content": ctx_text})
        if prepend:
            messages = prepend + messages

    body: Dict[str, Any] = {"model": model_name, "messages": messages, "stream": True}

    _apply_custom_params(body, custom_params)

    # DeepSeek 思考模式默认参数
    if is_deepseek_base_url(base_url):
        body.setdefault("reasoning_effort", "high")
        body.setdefault("thinking", {"type": "enabled"})

    if tools:
        body["tools"] = tools
        tool_choice_override = payload.get("toolChoice")
        if tool_choice_override is not None and "tool_choice" not in body:
            body["tool_choice"] = tool_choice_override
        if "tool_choice" not in body:
            body["tool_choice"] = "auto"

    print(
        f"[llmService] chat/completions(stream) model={model_name} tools={len(tools)} "
        f"messages={len(messages)} tool_choice={body.get('tool_choice')}"
    )

    def _post() -> requests.Response:
        return requests.post(endpoint, json=body, headers=headers, timeout=timeout_s, stream=True)

    resp = await asyncio.to_thread(_post)
    content_type = resp.headers.get("Content-Type", "")
    if resp.status_code < 200 or resp.status_code >= 300:
        text = resp.text
        try:
            if "application/json" in content_type.lower():
                text = json.dumps(resp.json(), ensure_ascii=False)
        except Exception:
            pass
        raise RuntimeError(f"LLM 流式请求失败：HTTP {resp.status_code}，{text}")

    accumulated_content = ""
    accumulated_thinking = ""
    tool_calls_buffer: List[Dict[str, Any]] = []
    current_tool_call_index = -1
    current_tool_call_id = ""
    current_tool_call_name = ""
    current_tool_call_args = ""

    def _flush_current_tool_call() -> None:
        nonlocal current_tool_call_index, current_tool_call_id, current_tool_call_name, current_tool_call_args
        if current_tool_call_index < 0 or not current_tool_call_name:
            return
        tc_id = current_tool_call_id or f"call_{current_tool_call_index}"
        tool_calls_buffer.append({
            "id": tc_id,
            "type": "function",
            "function": {
                "name": current_tool_call_name,
                "arguments": current_tool_call_args,
            },
        })

    buffer = ""
    # 使用增量式 UTF-8 解码器，避免中文等多字节字符在跨 chunk 边界被截断产生 \uFFFD 乱码
    utf8_decoder = codecs.getincrementaldecoder("utf-8")(errors="replace")
    for chunk in resp.iter_content(chunk_size=64):
        if chunk:
            buffer += utf8_decoder.decode(chunk)
            while "\n" in buffer:
                line, buffer = buffer.split("\n", 1)
                line = line.strip()
                if not line:
                    continue
                if line.startswith("data: "):
                    data_str = line[6:].strip()
                    if data_str == "[DONE]":
                        yield {
                            "type": "done",
                            "content": accumulated_content,
                            "thinking": accumulated_thinking,
                            "toolCalls": tool_calls_buffer,
                        }
                        return
                    try:
                        data = json.loads(data_str)
                        choices = data.get("choices", [])
                        if not choices:
                            continue
                        delta = choices[0].get("delta", {})
                        finish_reason = choices[0].get("finish_reason", "")

                        if delta.get("content"):
                            content_chunk = delta.get("content", "")
                            accumulated_content += content_chunk
                            yield {
                                "type": "content",
                                "content": accumulated_content,
                                "delta": content_chunk,
                            }

                        if delta.get("reasoning_content"):
                            reasoning_chunk = delta.get("reasoning_content", "")
                            accumulated_thinking += reasoning_chunk
                            yield {
                                "type": "thinking",
                                "content": accumulated_thinking,
                                "delta": reasoning_chunk,
                            }

                        if delta.get("tool_calls"):
                            for tc_delta in delta.get("tool_calls"):
                                index = tc_delta.get("index", 0)
                                if index != current_tool_call_index:
                                    _flush_current_tool_call()
                                    current_tool_call_index = index
                                    current_tool_call_id = ""
                                    current_tool_call_name = ""
                                    current_tool_call_args = ""

                                # 模型会在首个 tool_call delta 中下发真实的 id，
                                # 后续 chunk 的相同 index 不再重复下发 id。
                                tc_id = tc_delta.get("id")
                                if tc_id and not current_tool_call_id:
                                    current_tool_call_id = str(tc_id)

                                fn_delta = tc_delta.get("function") or {}
                                if fn_delta.get("name"):
                                    current_tool_call_name += fn_delta.get("name", "")
                                if fn_delta.get("arguments"):
                                    current_tool_call_args += fn_delta.get("arguments", "")

                                yield {
                                    "type": "tool_call_delta",
                                    "toolCallId": current_tool_call_id or f"call_{current_tool_call_index}",
                                    "toolName": current_tool_call_name,
                                    "toolArgs": current_tool_call_args,
                                }

                        if finish_reason in {"stop", "tool_calls"}:
                            _flush_current_tool_call()
                            current_tool_call_index = -1
                            current_tool_call_id = ""
                            current_tool_call_name = ""
                            current_tool_call_args = ""

                    except json.JSONDecodeError:
                        continue

    yield {
        "type": "done",
        "content": accumulated_content,
        "thinking": accumulated_thinking,
        "toolCalls": tool_calls_buffer,
    }
