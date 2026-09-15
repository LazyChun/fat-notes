# 豆包模型（火山引擎 Ark）
import asyncio
import codecs
import json
from typing import Any, Dict, List, Optional

import requests


def is_ark_base_url(base_url: str) -> bool:
    u = (base_url or "").strip().lower()
    return "ark.cn-beijing.volces.com/api/v3" in u or "volces.com/api/v3" in u


def _build_ark_responses_endpoint(base_url: str) -> str:
    u = (base_url or "").strip()
    if not u:
        raise RuntimeError("模型 URL 为空，请在 AI 设置里配置模型 URL。")
    if not (u.startswith("http://") or u.startswith("https://")):
        raise RuntimeError(f"模型 URL 无效：{u}")
    u2 = u.rstrip("/")
    if u2.endswith("/responses"):
        return u2
    return f"{u2}/responses"


def _extract_openai_content_fallback(resp_json: Dict[str, Any]) -> str:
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


def _extract_ark_responses_content(resp_json: Dict[str, Any]) -> str:
    if resp_json.get("output_text") is not None:
        return "" if resp_json.get("output_text") is None else str(resp_json.get("output_text"))

    output = resp_json.get("output")
    if isinstance(output, list):
        for item in output:
            if not isinstance(item, dict):
                continue
            content = item.get("content")
            if isinstance(content, list):
                for c in content:
                    if not isinstance(c, dict):
                        continue
                    if c.get("type") == "output_text" and c.get("text") is not None:
                        return "" if c.get("text") is None else str(c.get("text"))
                    if c.get("text") is not None:
                        return "" if c.get("text") is None else str(c.get("text"))

    content = resp_json.get("content")
    if isinstance(content, list):
        for c in content:
            if not isinstance(c, dict):
                continue
            if c.get("type") == "output_text" and c.get("text") is not None:
                return "" if c.get("text") is None else str(c.get("text"))
            if c.get("text") is not None:
                return "" if c.get("text") is None else str(c.get("text"))

    return _extract_openai_content_fallback(resp_json)


def _messages_to_ark_input(messages: Any) -> Optional[List[Dict[str, Any]]]:
    """将 OpenAI 风格的 messages 转换为 Ark /responses 的 input 数组格式。"""
    if not isinstance(messages, list) or not messages:
        return None
    out: List[Dict[str, Any]] = []
    for m in messages:
        if not isinstance(m, dict):
            continue
        role = m.get("role")
        if role not in {"system", "user", "assistant", "tool"}:
            continue
        content = m.get("content")
        if role == "user":
            if isinstance(content, list):
                out.append({"role": role, "content": content})
            else:
                text = "" if content is None else str(content)
                out.append({
                    "role": role,
                    "content": [{"type": "input_text", "text": text}],
                })
        else:
            text = "" if content is None else (content if isinstance(content, str) else str(content))
            out.append({"role": role, "content": text})
    return out if out else None


def _build_ark_body(
    model_name: str,
    custom_params: Optional[Dict[str, Any]],
    sys_prompt: str,
    ctx_text: str,
    user_prompt: str,
    images: Any,
    tools: List[Dict[str, Any]],
    stream: bool,
    messages: Any = None,
) -> Dict[str, Any]:
    parts = [p for p in (sys_prompt, ctx_text, user_prompt) if p]
    full_text = "\n\n".join(parts)

    image_urls: List[str] = []
    if isinstance(images, list):
        for x in images:
            if x is None:
                continue
            s = str(x).strip()
            if s:
                image_urls.append(s)

    input_from_messages = _messages_to_ark_input(messages)
    if input_from_messages:
        # 调用方直接传入 messages 时，仍需把 sysPrompt / ctxText 作为
        # 系统消息前置，否则模型只能看到 user 消息，无法遵循自定义指令。
        prepend_sys: List[Dict[str, Any]] = []
        if sys_prompt:
            prepend_sys.append({"role": "system", "content": sys_prompt})
        if ctx_text:
            prepend_sys.append({"role": "system", "content": ctx_text})
        if prepend_sys:
            input_value: Any = _messages_to_ark_input(prepend_sys) + input_from_messages
        else:
            input_value = input_from_messages
    elif image_urls:
        content_items = [{"type": "input_image", "image_url": u} for u in image_urls]
        content_items.append({"type": "input_text", "text": full_text})
        input_value = [{"role": "user", "content": content_items}]
    else:
        input_value = full_text

    body: Dict[str, Any] = {"model": model_name, "input": input_value}
    if stream:
        body["stream"] = True
    if tools:
        body["tools"] = tools
        # 原生 Ark MCP tools 不需要 tool_choice，仅对 function 类型设置
        if all(t.get("type") != "mcp" for t in tools) and "tool_choice" not in body:
            body["tool_choice"] = "auto"
    if isinstance(custom_params, dict):
        for k, v in custom_params.items():
            if k not in body:
                body[k] = v
    return body


def _has_ark_mcp_tools(tools: Any) -> bool:
    if not isinstance(tools, list):
        return False
    return any(isinstance(t, dict) and t.get("type") == "mcp" for t in tools)


async def invoke_ark_responses(
    base_url: str,
    api_key: str,
    model_name: str,
    custom_params: Optional[Dict[str, Any]],
    sys_prompt: str,
    ctx_text: str,
    user_prompt: str,
    images: Any,
    tools: List[Dict[str, Any]],
    timeout_s: int = 60,
    messages: Any = None,
) -> Dict[str, Any]:
    endpoint = _build_ark_responses_endpoint(base_url)

    headers: Dict[str, str] = {"Content-Type": "application/json"}
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"
    if _has_ark_mcp_tools(tools):
        # Ark MCP 测试阶段需要此 header
        headers["ark-beta-mcp"] = "true"

    body = _build_ark_body(
        model_name, custom_params, sys_prompt, ctx_text, user_prompt, images, tools, stream=False,
        messages=messages,
    )

    print(f"DEBUG: LLM request: {endpoint}, {headers}, {body}")

    def _post_ark() -> requests.Response:
        return requests.post(endpoint, json=body, headers=headers, timeout=timeout_s)

    resp = await asyncio.to_thread(_post_ark)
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
    content = _extract_ark_responses_content(raw)
    return {"content": content, "raw": raw, "usage": raw.get("usage"), "model": raw.get("model") or model_name}


async def invoke_ark_responses_stream(
    base_url: str,
    api_key: str,
    model_name: str,
    custom_params: Optional[Dict[str, Any]],
    sys_prompt: str,
    ctx_text: str,
    user_prompt: str,
    images: Any,
    tools: List[Dict[str, Any]],
    timeout_s: int = 120,
    messages: Any = None,
):
    endpoint = _build_ark_responses_endpoint(base_url)

    headers: Dict[str, str] = {"Content-Type": "application/json"}
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"
    if _has_ark_mcp_tools(tools):
        headers["ark-beta-mcp"] = "true"

    body = _build_ark_body(
        model_name, custom_params, sys_prompt, ctx_text, user_prompt, images, tools, stream=True,
        messages=messages,
    )

    print(f"DEBUG: LLM request stream: {endpoint}, {headers}, {body}")

    
    def _post_ark() -> requests.Response:
        return requests.post(endpoint, json=body, headers=headers, timeout=timeout_s, stream=True)

    resp = await asyncio.to_thread(_post_ark)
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
    event_type = ""
    event_data = ""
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
                if line.startswith("event:"):
                    event_type = line[6:].strip()
                elif line.startswith("data:"):
                    event_data = line[6:].strip()
                    if event_type == "thinking" or "thinking" in event_data.lower():
                        try:
                            data = json.loads(event_data)
                            chunk_content = data.get("thinking", "") or data.get("content", "")
                            if chunk_content:
                                accumulated_thinking += chunk_content
                                yield {
                                    "type": "thinking",
                                    "content": accumulated_thinking,
                                    "delta": chunk_content,
                                }
                        except json.JSONDecodeError:
                            pass
                    elif event_type == "content_block.delta":
                        try:
                            data = json.loads(event_data)
                            delta = data.get("delta", {})
                            delta_type = delta.get("type", "")
                            if delta_type == "thinking_output":
                                chunk_content = delta.get("thinking", "")
                                if chunk_content:
                                    accumulated_thinking += chunk_content
                                    yield {
                                        "type": "thinking",
                                        "content": accumulated_thinking,
                                        "delta": chunk_content,
                                    }
                            elif delta_type == "content_block":
                                chunk_content = delta.get("content", "")
                                if chunk_content:
                                    accumulated_content += chunk_content
                                    yield {
                                        "type": "content",
                                        "content": accumulated_content,
                                        "delta": chunk_content,
                                    }
                        except json.JSONDecodeError:
                            pass
                    elif event_type == "tool_call.done":
                        try:
                            data = json.loads(event_data)
                            tool_call = data.get("tool_call", {})
                            if tool_call:
                                tool_calls_buffer.append(tool_call)
                        except json.JSONDecodeError:
                            pass
                    elif event_type == "message.end":
                        yield {
                            "type": "done",
                            "content": accumulated_content,
                            "thinking": accumulated_thinking,
                            "toolCalls": tool_calls_buffer,
                        }
                        return
                    event_type = ""
            event_data = ""

    yield {
        "type": "done",
        "content": accumulated_content,
        "thinking": accumulated_thinking,
        "toolCalls": tool_calls_buffer,
    }
