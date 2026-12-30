"""
关于信息与 AGPL 许可证文件定位。
"""

import os
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

SRC_DIR = Path(__file__).resolve().parents[1] / "src"
sys.path.insert(0, str(SRC_DIR))

from services import configService  # noqa: E402
from services.systemService import systemService  # noqa: E402


class AboutLicenseTest(unittest.TestCase):
    def test_about_info_declares_agpl_and_source(self) -> None:
        info = configService.get_about_info()
        self.assertEqual(info.get("license"), "AGPL-3.0-or-later")
        self.assertEqual(info.get("copyrightHolder"), "lazychun")
        self.assertEqual(
            info.get("sourceUrl"), "https://github.com/LazyChun/fat-notes"
        )
        self.assertEqual(
            info.get("licenseUrl"), "https://www.gnu.org/licenses/agpl-3.0.html"
        )

    def test_find_license_file_in_repo(self) -> None:
        path = systemService.find_license_file()
        self.assertIsNotNone(path)
        self.assertTrue(os.path.isfile(path or ""))
        text = Path(path or "").read_text(encoding="utf-8")
        self.assertIn("GNU AFFERO GENERAL PUBLIC LICENSE", text)

    def test_find_license_file_prefers_exe_dir_when_frozen(self) -> None:
        with tempfile_license_dir() as license_path:
            exe_path = str(Path(license_path).with_name("FatNotes.exe"))
            with patch.object(sys, "frozen", True, create=True), patch.object(
                sys, "executable", exe_path
            ), patch.object(sys, "_MEIPASS", "", create=True):
                found = systemService.find_license_file()
            self.assertEqual(os.path.normpath(found or ""), os.path.normpath(license_path))


class tempfile_license_dir:
    def __enter__(self) -> str:
        import tempfile

        self._tmp = tempfile.TemporaryDirectory()
        license_path = Path(self._tmp.name) / "LICENSE"
        license_path.write_text("GNU AFFERO GENERAL PUBLIC LICENSE\n", encoding="utf-8")
        return str(license_path)

    def __exit__(self, exc_type, exc, tb) -> None:
        self._tmp.cleanup()


if __name__ == "__main__":
    unittest.main()
