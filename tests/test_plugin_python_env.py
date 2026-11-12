"""
打包后插件子进程仍能导入安装目录里的 vendor。

@author By AICode
@date 2026-11-09
"""

import os
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

SRC_DIR = Path(__file__).resolve().parents[1] / "src"
sys.path.insert(0, str(SRC_DIR))

from services.extensionService.pluginBackendService import (  # noqa: E402
    _prepare_plugin_python_env,
)


class PluginPythonEnvTest(unittest.TestCase):
    # 安装根目录下的 extensions/vendor 必须留在 PYTHONPATH，_internal 必须去掉 - By AICode
    def test_packaged_env_keeps_plugin_vendor(self) -> None:
        install = r"D:\FatNotes"
        internal = install + r"\_internal"
        vendor = install + r"\extensions\bespokePlugins\remote\fat-stock\dist\backend\vendor"
        backend = install + r"\extensions\bespokePlugins\remote\fat-stock\dist\backend"
        env = {
            "PATH": os.pathsep.join([internal, install, r"C:\Python311", r"C:\Windows"]),
            "PYTHONPATH": os.pathsep.join([backend, vendor, internal]),
            "PYTHONHOME": internal,
            "_MEIPASS2": internal,
            "_PYI_ARCHIVE_FILE": install + r"\FatNotes.exe",
        }
        with patch.object(sys, "frozen", True, create=True), patch.object(
            sys, "executable", install + r"\FatNotes.exe"
        ), patch.object(sys, "_MEIPASS", internal, create=True):
            prepared = _prepare_plugin_python_env(env)

        self.assertNotIn("PYTHONHOME", prepared)
        self.assertNotIn("_MEIPASS2", prepared)
        self.assertNotIn("_PYI_ARCHIVE_FILE", prepared)
        path_entries = prepared["PATH"].split(os.pathsep)
        pythonpath_entries = prepared["PYTHONPATH"].split(os.pathsep)
        self.assertIn(vendor, pythonpath_entries)
        self.assertIn(backend, pythonpath_entries)
        self.assertNotIn(internal, pythonpath_entries)
        self.assertNotIn(internal, path_entries)
        self.assertNotIn(install, path_entries)
        self.assertIn(r"C:\Python311", path_entries)


if __name__ == "__main__":
    unittest.main()
