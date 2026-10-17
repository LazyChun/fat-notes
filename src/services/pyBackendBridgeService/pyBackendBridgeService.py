"""
Py Backend Bridge — 将原 localPyScripts 脚本调用桥接到 bespoke 插件 backend。

背景：
  原架构通过 localPyScripts/wrapper.py 常驻子进程执行 chromadb / paddleocr /
  paddlepaddle / opencv / playwright 等重型 Python 包的相关脚本，且这些包
  是宿主的硬依赖（requirements.txt），体积大、安装慢。

  拆分后（按需安装）：
  - fat-ai-base      -> chromadb_script.py / paddleocr_script.py /
                        paddlepaddle_script.py / opencv_script.py / user_script.py
  - fat-browser-use  -> playwright_script.py

  各插件 backend 均提供通用 handler "run_script"，入参
  {script, func, args, kwargs}，与原 wrapper.py 协议一致；脚本文件原样
  迁移至插件 backend 的 scripts/ 目录，模块缓存与常驻状态（playwright
  session、paddleocr 实例等）由插件子进程维持，行为与原常驻进程等价。

本模块职责：
  - 维护 脚本名 -> 插件ID 的映射
  - 提供 sync/async 两个入口，内部调用 pluginBackendService.invoke_plugin_handler
    （插件 backend 未运行时会自动按需启动，含依赖安装）
  - 插件未安装时抛出带安装指引的清晰错误
"""

import asyncio
from typing import Any, Dict, List, Optional

from locales import t as i18n_t

# 插件 ID 常量（与子插件的 plugin.json id 保持一致）
PLUGIN_AI_BASE = "fat-ai-base"
PLUGIN_BROWSER_USE = "fat-browser-use"

# 原本地脚本 -> 插件 backend 映射
SCRIPT_PLUGIN_MAP: Dict[str, str] = {
    "chromadb_script.py": PLUGIN_AI_BASE,
    "paddleocr_script.py": PLUGIN_AI_BASE,
    "paddlepaddle_script.py": PLUGIN_AI_BASE,
    "opencv_script.py": PLUGIN_AI_BASE,
    "user_script.py": PLUGIN_AI_BASE,
    "playwright_script.py": PLUGIN_BROWSER_USE,
}

# 默认调用超时（秒）：浏览器节点导航、OCR、选择器工具等都可能较慢；
# run_selector_tool 会阻塞等待用户在浏览器中手动选择元素，需要更长超时。
DEFAULT_SCRIPT_TIMEOUT = 3600.0


def resolve_script_plugin(script: str) -> Optional[str]:
    """返回脚本所属插件 ID；未知脚本返回 None。"""
    return SCRIPT_PLUGIN_MAP.get(script)


def _plugin_missing_error(plugin_id: str, script: str) -> RuntimeError:
    return RuntimeError(
        i18n_t(
            "errors.py_plugin_required",
            plugin=plugin_id,
            script=script,
        )
    )


def execute_script_sync(
    script: str,
    func: str,
    args: Optional[List[Any]] = None,
    kwargs: Optional[Dict[str, Any]] = None,
    timeout: float = DEFAULT_SCRIPT_TIMEOUT,
) -> Any:
    """同步执行插件 backend 脚本函数（等价原 resident_process.execute_sync）。

    Returns:
        脚本函数的返回值（JSON 可序列化数据）。

    Raises:
        RuntimeError: 插件未安装 / backend 启动失败 / 脚本函数执行失败。
    """
    plugin_id = resolve_script_plugin(script)
    if not plugin_id:
        raise RuntimeError(i18n_t("errors.unknown_local_script", script=script))

    from services.extensionService.pluginBackendService import invoke_plugin_handler

    params = {
        "script": script,
        "func": func,
        "args": args or [],
        "kwargs": kwargs or {},
    }

    try:
        resp = invoke_plugin_handler(plugin_id, "run_script", params, timeout)
    except RuntimeError as e:
        # 区分"插件未安装"与"backend 启动失败"：前者给出安装指引
        try:
            from services.extensionService.pluginBackendService import _get_plugin_manifest

            if not _get_plugin_manifest(plugin_id):
                raise _plugin_missing_error(plugin_id, script) from e
        except RuntimeError:
            raise
        except Exception:
            pass
        # backend 无法启动等错误，原样透传（其中已含插件 ID 信息）
        raise RuntimeError(str(e)) from e
    except TimeoutError as e:
        raise RuntimeError(
            i18n_t("errors.py_script_timeout", script=script, func=func, timeout=int(timeout))
        ) from e

    if not isinstance(resp, dict):
        raise RuntimeError(i18n_t("errors.local_script_execution_failed"))

    if resp.get("status") == "success":
        return resp.get("result")

    if resp.get("error"):
        raise RuntimeError(str(resp.get("error")))

    raise RuntimeError(i18n_t("errors.local_script_execution_failed"))


async def execute_script(
    script: str,
    func: str,
    args: Optional[List[Any]] = None,
    kwargs: Optional[Dict[str, Any]] = None,
    timeout: float = DEFAULT_SCRIPT_TIMEOUT,
) -> Any:
    """异步执行插件 backend 脚本函数（等价原 resident_process.execute）。"""
    return await asyncio.to_thread(
        execute_script_sync, script, func, args, kwargs, timeout
    )
