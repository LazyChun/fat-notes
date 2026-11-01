"""
本地 API 鉴权与令牌泄露防护测试。

@author By AICode
@date 2026-11-01
"""

import os
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

SRC_DIR = Path(__file__).resolve().parents[1] / "src"
sys.path.insert(0, str(SRC_DIR))

from utils.apiSecurity import (  # noqa: E402
    API_AUTH_COOKIE,
    API_AUTH_HEADER,
    add_local_api_auth_header,
    get_allowed_ui_origins,
    is_http_request_authorized,
    is_websocket_authorized,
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


if __name__ == "__main__":
    unittest.main()
