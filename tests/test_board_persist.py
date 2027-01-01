"""看板读写：本地 JSON 落盘、新增和编辑卡片。"""

import json
import os
import tempfile
import unittest
from unittest.mock import patch

from support import SRC_DIR  # noqa: F401

from d_types.BlockInput import Delete, Input
from services.blockService import blockService


def _write_board(book_path: str, board_id: str, blocks=None) -> str:
    files_dir = os.path.join(book_path, "fatFiles")
    os.makedirs(files_dir, exist_ok=True)
    path = os.path.join(files_dir, f"{board_id}.json")
    payload = {
        "id": board_id,
        "name": "测试看板",
        "type": "dashboard",
        "blocks": blocks or [],
    }
    with open(path, "w", encoding="utf-8") as handle:
        json.dump(payload, handle, ensure_ascii=False)
    return path


class BoardPersistTest(unittest.IsolatedAsyncioTestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory()
        self.book_path = self._tmp.name
        self.board_id = "board-demo"
        self.board_path = _write_board(self.book_path, self.board_id)
        self._patch = patch.object(
            blockService,
            "get_book_path",
            return_value=self.book_path,
        )
        self._patch.start()

    def tearDown(self) -> None:
        self._patch.stop()
        self._tmp.cleanup()

    def _read_saved(self) -> dict:
        with open(self.board_path, "r", encoding="utf-8") as handle:
            return json.load(handle)

    async def test_read_board_file_normalizes_blocks(self) -> None:
        _write_board(
            self.book_path,
            self.board_id,
            blocks=[{"id": "b1", "type": "markdown"}],
        )
        board, path, store_id, plugin_id = blockService._read_board_file(self.board_id)
        self.assertEqual(store_id, self.board_id)
        self.assertIsNone(plugin_id)
        self.assertEqual(os.path.normpath(path), os.path.normpath(self.board_path))
        self.assertEqual(board["blocks"][0]["options"], {})

    async def test_add_and_edit_block_roundtrip(self) -> None:
        created = await blockService.add_block(
            Input(
                boardId=self.board_id,
                type="markdown",
                title="第一章",
                options={"markdown": {"content": "初稿"}},
            ),
            request=None,
        )
        self.assertTrue(created["isOk"], created.get("message"))
        block_id = created["data"]["id"]
        saved = self._read_saved()
        self.assertEqual(len(saved["blocks"]), 1)
        self.assertEqual(saved["blocks"][0]["title"], "第一章")
        self.assertTrue(saved["blocks"][0]["createTime"])

        edited = await blockService.edit_block(
            Input(
                id=block_id,
                boardId=self.board_id,
                type="markdown",
                title="第一章（修订）",
                options={"markdown": {"content": "改稿"}},
            ),
            request=None,
        )
        self.assertTrue(edited["isOk"], edited.get("message"))
        saved = self._read_saved()
        self.assertEqual(saved["blocks"][0]["title"], "第一章（修订）")
        self.assertEqual(
            saved["blocks"][0]["options"]["markdown"]["content"],
            "改稿",
        )
        self.assertEqual(saved["blocks"][0]["id"], block_id)

    async def test_missing_board_cannot_add_block(self) -> None:
        result = await blockService.add_block(
            Input(boardId="missing-board", type="text", title="x"),
            request=None,
        )
        self.assertFalse(result["isOk"])

    async def test_delete_group_removes_nested_children(self) -> None:
        _write_board(
            self.book_path,
            self.board_id,
            blocks=[
                {
                    "id": "group-1",
                    "type": "group",
                    "options": {
                        "group": {"box": {"id": "box-1", "blocks": [{"id": "md-1"}]}}
                    },
                },
                {
                    "id": "md-1",
                    "type": "markdown",
                    "options": {"markdown": {"content": "nested"}},
                },
                {"id": "keep-1", "type": "text", "title": "保留"},
            ],
        )
        result = await blockService.remove_block(
            Delete(id="group-1", boardId=self.board_id),
            request=None,
        )
        self.assertTrue(result["isOk"], result.get("message"))
        saved_ids = [item["id"] for item in self._read_saved()["blocks"]]
        self.assertEqual(saved_ids, ["keep-1"])

    async def test_edit_unknown_block_fails(self) -> None:
        result = await blockService.edit_block(
            Input(
                id="no-such-block",
                boardId=self.board_id,
                type="markdown",
                title="x",
            ),
            request=None,
        )
        self.assertFalse(result["isOk"])
