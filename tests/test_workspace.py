"""工作区初始化与书籍名清洗。"""

import os
import tempfile
import unittest

from support import SRC_DIR  # noqa: F401

from services import configService


class WorkspaceTest(unittest.TestCase):
    def test_clean_book_name_strips_invalid_and_reserved(self) -> None:
        self.assertEqual(configService.clean_book_name("  学习笔记  "), "学习笔记")
        self.assertEqual(configService.clean_book_name('a<>:"/\\|?*b'), "ab")
        self.assertEqual(configService.clean_book_name("CON"), "")
        self.assertEqual(configService.clean_book_name(".."), "")
        self.assertEqual(configService.clean_book_name(""), "")
        self.assertEqual(configService.normalize_book_name("???"), configService.DEFAULT_BOOK_NAME)
        long_name = "n" * 80
        self.assertEqual(len(configService.clean_book_name(long_name)), 64)

    def test_ensure_workspace_folders_creates_required_dirs(self) -> None:
        with tempfile.TemporaryDirectory() as folder:
            configService.ensure_workspace_folders(folder)
            for sub in configService.WORKSPACE_SUB_FOLDERS:
                path = os.path.join(folder, *sub.split("/"))
                self.assertTrue(os.path.isdir(path), path)
            configService.ensure_workspace_folders(folder)
            self.assertTrue(os.path.isdir(os.path.join(folder, "books")))
