"""
本地 API 鉴权与令牌泄露防护测试。

@author By AICode
@date 2026-11-01
"""

import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

SRC_DIR = Path(__file__).resolve().parents[1] / "src"
sys.path.insert(0, str(SRC_DIR))

from utils.apiSecurity import (  # noqa: E402
    API_AUTH_COOKIE,
    API_AUTH_HEADER,
    add_local_api_auth_header,
    get_api_token_file,
    install_requests_local_api_auth,
    prepare_local_api_request,
    get_allowed_ui_origins,
    is_http_request_authorized,
    is_websocket_authorized,
    publish_api_token_file,
)


class ApiSecurityTest(unittest.TestCase):
    # 验证 Cookie 和显式请求头均可通过鉴权 - By AICode
    def test_http_token_sources(self) -> None:
        with patch.dict(
            os.environ,
            {"FAT_API_TOKEN": "test-token", "FAT_UI_PORT": "9000"},
        ):
            self.assertTrue(
                is_http_request_authorized(
                    {API_AUTH_COOKIE: "test-token"},
                    {},
                ),
            )
            self.assertTrue(
                is_http_request_authorized(
                    {},
                    {API_AUTH_HEADER: "test-token"},
                ),
            )
            self.assertTrue(
                is_http_request_authorized(
                    {},
                    {"origin": "http://127.0.0.1:9000"},
                ),
            )
            self.assertFalse(
                is_http_request_authorized(
                    {},
                    {"origin": "https://malicious.example"},
                ),
            )
            self.assertFalse(is_http_request_authorized({}, {}))

    # 验证 WebSocket 同时限制令牌和 UI 来源 - By AICode
    def test_websocket_origin(self) -> None:
        environment = {
            "FAT_API_TOKEN": "test-token",
            "FAT_UI_PORT": "9000",
        }
        cookies = {API_AUTH_COOKIE: "test-token"}
        with patch.dict(os.environ, environment):
            self.assertTrue(
                is_websocket_authorized(
                    cookies,
                    {"origin": "http://127.0.0.1:9000"},
                ),
            )
            self.assertFalse(
                is_websocket_authorized(
                    cookies,
                    {"origin": "https://malicious.example"},
                ),
            )
            self.assertEqual(
                get_allowed_ui_origins(),
                [
                    "http://127.0.0.1:9000",
                    "http://localhost:9000",
                ],
            )

    # 验证进程令牌只会发送给当前 FatNotes 本地 API - By AICode
    def test_local_auth_header_does_not_leak(self) -> None:
        environment = {
            "FAT_API_TOKEN": "test-token",
            "FAT_SERVER_PORT": "8022",
        }
        with patch.dict(os.environ, environment):
            local_headers: dict[str, str] = {}
            add_local_api_auth_header(
                "http://127.0.0.1:8022/app/book",
                local_headers,
            )
            self.assertEqual(local_headers[API_AUTH_HEADER], "test-token")

            external_headers: dict[str, str] = {}
            add_local_api_auth_header(
                "https://example.com/app/book",
                external_headers,
            )
            self.assertNotIn(API_AUTH_HEADER, external_headers)

    # 验证回环地址直连并只给当前本机 API 附带令牌 - By AICode
    def test_prepare_local_api_request_bypasses_proxy_for_loopback(self) -> None:
        environment = {
            "FAT_API_TOKEN": "test-token",
            "FAT_SERVER_PORT": "8022",
        }
        with patch.dict(os.environ, environment):
            local_headers: dict[str, str] = {}
            self.assertTrue(
                prepare_local_api_request(
                    "http://127.0.0.1:8022/app/book",
                    local_headers,
                ),
            )
            self.assertEqual(local_headers[API_AUTH_HEADER], "test-token")

            other_port_headers: dict[str, str] = {}
            self.assertTrue(
                prepare_local_api_request(
                    "http://127.0.0.1:9000/health",
                    other_port_headers,
                ),
            )
            self.assertNotIn(API_AUTH_HEADER, other_port_headers)

            external_headers: dict[str, str] = {}
            self.assertFalse(
                prepare_local_api_request(
                    "https://example.com/app/book",
                    external_headers,
                ),
            )
            self.assertNotIn(API_AUTH_HEADER, external_headers)

    # 验证运行时令牌按端口原子发布，且支持显式路径覆盖 - By AICode
    def test_publish_api_token_file(self) -> None:
        with tempfile.TemporaryDirectory() as temp_dir:
            token_file = Path(temp_dir) / "api.token"
            with patch.dict(
                os.environ,
                {
                    "FAT_API_TOKEN": "runtime-token",
                    "FAT_API_TOKEN_FILE": str(token_file),
                },
            ):
                published = publish_api_token_file(8022)
                self.assertEqual(published, token_file)
                self.assertEqual(token_file.read_text(encoding="utf-8"), "runtime-token")
                self.assertEqual(get_api_token_file(8022), token_file)

    # 验证进程内 requests 回调本机 API 时会带上令牌且不走系统代理 - By AICode
    def test_requests_patch_authenticates_loopback(self) -> None:
        import requests

        install_requests_local_api_auth()
        captured: dict[str, object] = {}

        class CaptureAdapter(requests.adapters.HTTPAdapter):
            def send(self, request, stream=False, timeout=None, verify=True, cert=None, proxies=None):
                captured["token"] = request.headers.get(API_AUTH_HEADER)
                captured["proxies"] = dict(proxies or {})
                response = requests.Response()
                response.status_code = 204
                response.url = request.url
                response.request = request
                return response

        with patch.dict(
            os.environ,
            {"FAT_API_TOKEN": "test-token", "FAT_SERVER_PORT": "8022"},
        ):
            session = requests.Session()
            session.mount("http://", CaptureAdapter())
            session.post(
                "http://127.0.0.1:8022/app/pluginBackend/invoke",
                json={},
                headers={"Content-Type": "application/json", "X-From-Agent": "1"},
                timeout=5,
            )

        self.assertEqual(captured.get("token"), "test-token")
        proxies = captured.get("proxies")
        self.assertIsInstance(proxies, dict)
        self.assertNotIn("http", proxies)
        self.assertNotIn("https", proxies)


if __name__ == "__main__":
    unittest.main()
