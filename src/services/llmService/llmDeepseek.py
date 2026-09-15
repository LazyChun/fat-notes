# deepseek模型服务
from typing import Any, Dict, List, Optional


def is_deepseek_base_url(base_url: str) -> bool:
    """检测是否为 DeepSeek API 地址"""
    u = (base_url or "").strip().lower()
    return "api.deepseek.com" in u or "deepseek.com" in u


def get_deepseek_thinking_defaults() -> Dict[str, Any]:
    """获取 DeepSeek 思考模式默认参数
    
    思考模式下不支持 temperature、top_p、presence_penalty、frequency_penalty 参数，
    这些参数即使传入也不会生效。
    """
    return {
        "reasoning_effort": "high",
        "thinking": {"type": "enabled"},
    }


def normalize_deepseek_messages(messages: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """规范化 DeepSeek 消息列表，保留 reasoning_content 以支持思考模式多轮对话。
    
    关键规则（参考 DeepSeek API 文档）：
    - 未进行工具调用的 assistant 轮次：reasoning_content 无需传入，API 会忽略
    - 进行了工具调用的 assistant 轮次：reasoning_content 必须回传，否则 API 返回 400
    - 为简化处理，始终保留 reasoning_content（非工具调用轮次传入也无害）
    """
    out: List[Dict[str, Any]] = []
    for m in messages:
        if not isinstance(m, dict):
            continue
        role = m.get("role")
        if role not in {"system", "user", "assistant", "tool"}:
            continue

        msg: Dict[str, Any] = {"role": role}

        text_content = "" if m.get("content") is None else str(m.get("content"))
        if "content" in m:
            msg["content"] = text_content

        if role == "assistant":
            # 保留 reasoning_content（DeepSeek 思考模式核心字段）
            reasoning = m.get("reasoning_content")
            if reasoning:
                msg["reasoning_content"] = reasoning

            tool_calls = m.get("tool_calls") or m.get("toolCalls")
            if isinstance(tool_calls, list):
                msg["tool_calls"] = tool_calls
            elif isinstance(tool_calls, dict):
                msg["tool_calls"] = [tool_calls]

            # OpenAI 规范：带 tool_calls 的 assistant 消息 content 应为 null
            if "tool_calls" in msg and msg.get("content") in ("", None):
                msg["content"] = None

        if role == "tool":
            tool_call_id = m.get("tool_call_id") or m.get("toolCallId") or m.get("toolCallID")
            if tool_call_id and str(tool_call_id).strip():
                msg["tool_call_id"] = str(tool_call_id).strip()

        out.append(msg)
    return out


def apply_deepseek_params(body: Dict[str, Any], custom_params: Optional[Dict[str, Any]] = None) -> None:
    """应用 DeepSeek 特有参数到请求体。
    
    在 _apply_custom_params 之后调用，确保自定义参数优先于默认值。
    """
    defaults = get_deepseek_thinking_defaults()
    for k, v in defaults.items():
        body.setdefault(k, v)

    # 应用用户自定义参数（覆盖默认值）
    if isinstance(custom_params, dict):
        for k, v in custom_params.items():
            if k in ("provider", "apiType"):
                continue
            body.setdefault(k, v)