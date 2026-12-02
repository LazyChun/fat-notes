"""fat-notes stdio MCP 桥测试。不连接宿主。"""

import json
import sys
import unittest
from pathlib import Path
from typing import Any, Dict
from unittest.mock import patch

SRC_DIR = Path(__file__).resolve().parents[1] / "src"
sys.path.insert(0, str(SRC_DIR))

import mcp_stdio_server as server  # noqa: E402


class McpStdioServerTest(unittest.TestCase):
    def test_initialize_and_tools(self) -> None:
        resp = server.handle_rpc(
            {
                "jsonrpc": "2.0",
                "id": 1,
                "method": "initialize",
                "params": {"protocolVersion": "2024-11-05"},
            }
        )
        self.assertEqual(resp["result"]["serverInfo"]["name"], "fat-notes")
        self.assertEqual(resp["result"]["protocolVersion"], "2024-11-05")
        self.assertIn("discover", resp["result"]["instructions"])

        listed = server.handle_rpc({"jsonrpc": "2.0", "id": 2, "method": "tools/list"})
        names = [item["name"] for item in listed["result"]["tools"]]
        self.assertEqual(names, ["discover", "query"])

    def test_notification_has_no_response(self) -> None:
        resp = server.handle_rpc({"jsonrpc": "2.0", "method": "notifications/initialized"})
        self.assertIsNone(resp)

    def test_discover_categories(self) -> None:
        captured: Dict[str, Any] = {}

        def fake_post(url: str, payload: Dict[str, Any], timeout: float):
            captured["url"] = url
            captured["payload"] = payload
            captured["timeout"] = timeout
            return {"isOk": True, "data": [{"category": "board", "count": 1, "tools": ["system.board.create"]}]}

        with patch.object(server, "_post_json", fake_post):
            resp = server.handle_rpc(
                {
                    "jsonrpc": "2.0",
                    "id": 3,
                    "method": "tools/call",
                    "params": {"name": "discover", "arguments": {}},
                }
            )
        self.assertTrue(captured["url"].endswith("/app/mcp/listCategories"))
        self.assertEqual(captured["payload"], {})
        body = json.loads(resp["result"]["content"][0]["text"])
        self.assertEqual(body[0]["category"], "board")
        self.assertFalse(resp["result"]["isError"])

    def test_discover_unknown_category_is_tool_error(self) -> None:
        def fake_post(url: str, payload: Dict[str, Any], timeout: float):
            return {"isOk": False, "message": "unknown category: nope. known: board"}

        with patch.object(server, "_post_json", fake_post):
            resp = server.handle_rpc(
                {
                    "jsonrpc": "2.0",
                    "id": 4,
                    "method": "tools/call",
                    "params": {"name": "discover", "arguments": {"category": "nope"}},
                }
            )
        self.assertTrue(resp["result"]["isError"])
        self.assertIn("unknown category", resp["result"]["content"][0]["text"])

    def test_query_calls_tool_and_strips_headers(self) -> None:
        captured: Dict[str, Any] = {}

        def fake_post(url: str, payload: Dict[str, Any], timeout: float):
            captured["url"] = url
            captured["payload"] = payload
            return {
                "isOk": True,
                "data": {"status": 200, "data": {"id": "b1"}, "headers": {"X-Fat-Api-Token": "secret"}},
            }

        with patch.object(server, "_post_json", fake_post):
            resp = server.handle_rpc(
                {
                    "jsonrpc": "2.0",
                    "id": 5,
                    "method": "tools/call",
                    "params": {
                        "name": "query",
                        "arguments": {
                            "name": "system.board.create",
                            "params": {"name": "笔记"},
                            "type": "board",
                        },
                    },
                }
            )
        self.assertTrue(captured["url"].endswith("/app/mcp/callTool"))
        self.assertEqual(captured["payload"]["toolId"], "system.board.create")
        self.assertEqual(captured["payload"]["params"]["name"], "笔记")
        self.assertEqual(captured["payload"]["params"]["type"], "board")
        body = json.loads(resp["result"]["content"][0]["text"])
        self.assertNotIn("headers", body)
        self.assertEqual(body["data"]["id"], "b1")

    def test_delete_requires_confirm_and_confirm_is_not_forwarded(self) -> None:
        calls = []

        def fake_post(url: str, payload: Dict[str, Any], timeout: float):
            calls.append(payload)
            return {"isOk": True, "data": {"ok": True}}

        with patch.object(server, "_post_json", fake_post):
            denied = server.handle_rpc(
                {
                    "jsonrpc": "2.0",
                    "id": 6,
                    "method": "tools/call",
                    "params": {
                        "name": "query",
                        "arguments": {"name": "system.block.delete", "params": {"id": "1"}},
                    },
                }
            )
            allowed = server.call_tool(
                "query",
                {"name": "删除卡片", "params": {"id": "1", "confirm": True}},
            )
        self.assertTrue(denied["result"]["isError"])
        self.assertIn("confirm", denied["result"]["content"][0]["text"])
        self.assertEqual(len(calls), 1)
        self.assertNotIn("confirm", calls[0]["params"])
        self.assertEqual(allowed, {"ok": True})

    def test_handbook_resource(self) -> None:
        resp = server.handle_rpc(
            {
                "jsonrpc": "2.0",
                "id": 7,
                "method": "resources/read",
                "params": {"uri": "fat-notes://handbook"},
            }
        )
        text = resp["result"]["contents"][0]["text"]
        self.assertIn("discover", text)
        self.assertIn("confirm", text)

    def test_dev_launch_uses_python_script(self) -> None:
        with patch.object(server.sys, "frozen", False, create=True):
            config = server.mcp_client_config("http://127.0.0.1:9000")
        entry = config["mcpServers"]["fat-notes"]
        self.assertEqual(entry["command"], sys.executable)
        self.assertTrue(entry["args"][0].endswith("mcp_stdio_server.py"))
        self.assertEqual(entry["args"][0].count("mcp_stdio_server.py"), 1)
        self.assertEqual(entry["env"]["FAT_NOTES_PLUGIN_HOST_URL"], "http://127.0.0.1:9000")

    def test_frozen_launch_uses_console_exe(self) -> None:
        frozen_exe = r"C:\Users\a\AppData\Local\FatNotes\app\FatNotes.exe"
        with patch.object(server.sys, "frozen", True, create=True), patch.object(
            server.sys, "executable", frozen_exe
        ):
            config = server.mcp_client_config("http://127.0.0.1:8022")
        entry = config["mcpServers"]["fat-notes"]
        self.assertTrue(entry["command"].endswith("FatNotesMcp.exe"))
        self.assertNotIn("FatNotes.exe", Path(entry["command"]).name)
        self.assertEqual(entry["args"], [])
        self.assertEqual(entry["cwd"], str(Path(frozen_exe).parent))

    def test_publish_writes_client_config(self) -> None:
        with patch.dict("os.environ", {"LOCALAPPDATA": str(Path(self._tmp.name))}, clear=False):
            target = server.publish_mcp_client_config("http://127.0.0.1:8022")
        self.assertEqual(target.name, "mcp.json")
        saved = json.loads(target.read_text(encoding="utf-8"))
        self.assertIn("fat-notes", saved["mcpServers"])

    def setUp(self) -> None:
        import tempfile

        self._tmp = tempfile.TemporaryDirectory()

    def tearDown(self) -> None:
        self._tmp.cleanup()

    def test_local_token_header_only(self) -> None:
        with patch.dict("os.environ", {"FAT_NOTES_API_TOKEN": "token-1"}, clear=False):
            local = server._request_headers("http://127.0.0.1:8022/app/mcp/listCategories")
            remote = server._request_headers("https://example.com/app/mcp/listCategories")
        self.assertEqual(local["X-Fat-Api-Token"], "token-1")
        self.assertNotIn("X-Fat-Api-Token", remote)


if __name__ == "__main__":
    unittest.main()
