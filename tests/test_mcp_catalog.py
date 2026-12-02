"""fat-notes MCP 对外目录测试。不启动宿主。"""

import sys
import unittest
from pathlib import Path

SRC_DIR = Path(__file__).resolve().parents[1] / "src"
sys.path.insert(0, str(SRC_DIR))

from services.mcpService.mcpCatalog import list_categories, list_tools  # noqa: E402


def _sample_tools():
    return [
        {
            "id": "system.board.create",
            "name": "创建文件",
            "description": "创建新的文件",
            "type": "requestUrl",
            "enable": True,
            "tags": ["system", "fat-notes", "board"],
            "conf": {
                "url": "http://127.0.0.1:8022/app/board/createBoard",
                "method": "post",
                "headers": {"X-Secret": "nope"},
                "inParams": [
                    {"id": "name", "name": "文件名", "dataType": "string", "required": True},
                    {"id": "type", "name": "文件类型", "dataType": "string", "value": "board"},
                ],
            },
        },
        {
            "id": "system.block.delete",
            "name": "删除卡片",
            "description": "删除卡片",
            "type": "requestUrl",
            "enable": False,
            "tags": ["system", "fat-notes", "block"],
            "conf": {"url": "http://secret", "inParams": [{"id": "id", "name": "卡片ID"}]},
        },
        {
            "id": "custom.echo",
            "name": "回声",
            "description": "返回输入",
            "type": "pyFunc",
            "enable": True,
            "tags": ["demo"],
            "conf": {
                "entry": "echo",
                "code": "def echo(params):\n    return params\n",
                "inParams": [{"id": "text", "name": "文本", "dataType": "string", "description": "要回声的内容"}],
            },
        },
    ]


class McpCatalogTest(unittest.TestCase):
    def test_categories_skip_disabled_and_keep_order(self) -> None:
        categories = list_categories(_sample_tools())
        self.assertEqual(
            categories,
            [
                {"category": "board", "count": 1, "tools": ["system.board.create"]},
                {"category": "demo", "count": 1, "tools": ["custom.echo"]},
            ],
        )

    def test_public_tool_hides_implementation(self) -> None:
        tools = list_tools(_sample_tools(), category="board")
        self.assertEqual(len(tools), 1)
        tool = tools[0]
        self.assertNotIn("conf", tool)
        self.assertNotIn("url", tool)
        blob = str(tool)
        self.assertNotIn("createBoard", blob)
        self.assertNotIn("X-Secret", blob)
        self.assertEqual(tool["params"][0]["name"], "name")
        self.assertEqual(tool["params"][0]["label"], "文件名")
        self.assertTrue(tool["params"][0]["required"])
        self.assertEqual(tool["params"][1]["default"], "board")

    def test_pyfunc_code_is_not_exposed(self) -> None:
        tools = list_tools(_sample_tools(), keyword="回声")
        self.assertEqual([item["id"] for item in tools], ["custom.echo"])
        self.assertNotIn("def echo", str(tools))
        self.assertEqual(tools[0]["params"][0]["description"], "要回声的内容")

    def test_unknown_category(self) -> None:
        with self.assertRaises(ValueError) as ctx:
            list_tools(_sample_tools(), category="missing")
        self.assertIn("unknown category: missing", str(ctx.exception))
        self.assertIn("board", str(ctx.exception))
        self.assertNotIn("block", str(ctx.exception))


if __name__ == "__main__":
    unittest.main()
