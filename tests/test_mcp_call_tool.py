"""MCP 工具调用：禁用、缺失、pyFunc 执行和路径穿越防护。"""

import unittest
from unittest.mock import patch

from support import SRC_DIR  # noqa: F401

from c_types.Ai import McpToolCallInput
from services.mcpService import mcpService


def _conf(tools):
    return {"mcpTools": tools}


class McpCallToolTest(unittest.IsolatedAsyncioTestCase):
    def test_safe_rel_path_rejects_escape(self) -> None:
        safe = mcpService._safe_rel_path("notes/a.md")
        self.assertTrue(safe.replace("\\", "/").endswith("notes/a.md"))
        for bad in ("../secret", "C:/Windows", "foo/../../x", ""):
            with self.assertRaises(ValueError):
                mcpService._safe_rel_path(bad)

    def test_pick_tool_by_id_or_name(self) -> None:
        conf = _conf(
            [
                {"id": "tool.echo", "name": "回声"},
                {"id": "tool.other", "name": "其他"},
            ]
        )
        self.assertEqual(mcpService._pick_tool(conf, "tool.echo")["name"], "回声")
        self.assertEqual(mcpService._pick_tool(conf, "回声")["id"], "tool.echo")
        self.assertIsNone(mcpService._pick_tool(conf, "missing"))

    async def test_missing_and_disabled_tools(self) -> None:
        tools = [
            {
                "id": "custom.off",
                "name": "关闭",
                "type": "pyFunc",
                "enable": False,
                "conf": {"entry": "run", "code": "def run(params):\n    return 1\n"},
            }
        ]
        with patch.object(mcpService, "_load_conf", return_value=_conf(tools)):
            missing = await mcpService.call_tool(McpToolCallInput(toolId="nope"))
            disabled = await mcpService.call_tool(McpToolCallInput(toolId="custom.off"))
        self.assertFalse(missing["isOk"])
        self.assertFalse(disabled["isOk"])

    async def test_pyfunc_executes_and_returns_json(self) -> None:
        tools = [
            {
                "id": "custom.echo",
                "name": "回声",
                "type": "pyFunc",
                "enable": True,
                "conf": {
                    "entry": "echo",
                    "code": "def echo(params):\n    return {'text': params.get('text'), 'n': params.get('n')}\n",
                    "inParams": [
                        {"id": "text", "name": "文本", "dataType": "string", "value": "default"},
                        {"id": "n", "name": "次数", "dataType": "number", "value": "2"},
                    ],
                },
            }
        ]
        with patch.object(mcpService, "_load_conf", return_value=_conf(tools)):
            result = await mcpService.call_tool(
                McpToolCallInput(toolId="custom.echo", params={"text": "hi"})
            )
        self.assertTrue(result["isOk"], result.get("message"))
        self.assertEqual(result["data"]["entry"], "echo")
        self.assertEqual(result["data"]["result"]["text"], "hi")
        self.assertEqual(result["data"]["result"]["n"], 2)

    async def test_unsupported_tool_type(self) -> None:
        tools = [{"id": "custom.bad", "type": "unknown", "enable": True, "conf": {}}]
        with patch.object(mcpService, "_load_conf", return_value=_conf(tools)):
            result = await mcpService.call_tool(McpToolCallInput(toolId="custom.bad"))
        self.assertFalse(result["isOk"])
