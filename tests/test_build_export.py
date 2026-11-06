"""构建导出时，funcs.json 的名称和描述跟这次构建走。"""

import json
import os
import sys
import tempfile
import unittest
from pathlib import Path

SRC_DIR = Path(__file__).resolve().parents[1] / "src"
sys.path.insert(0, str(SRC_DIR))

from utils.extensionCatalog.buildExport import export_build_package  # noqa: E402


class BuildExportIdentityTest(unittest.TestCase):
    def test_existing_export_funcs_takes_current_name_and_description(self) -> None:
        with tempfile.TemporaryDirectory() as root:
            export_dir = os.path.join(root, "export")
            package_dir = os.path.join(root, "package")
            os.makedirs(export_dir)
            os.makedirs(package_dir)
            with open(os.path.join(package_dir, "remoteEntry.js"), "w", encoding="utf-8") as handle:
                handle.write("/* built */\n")
            old_funcs = {
                "schemaVersion": 1,
                "id": "7e2c9a14-6b58-4f3d-a1e0-9c8d4b7f2a61",
                "type": "bespokePlugin",
                "name": "FatItInterview",
                "description": "dd",
                "features": [
                    {
                        "id": "fatitinterview",
                        "name": "FatItInterview",
                        "description": "dd",
                        "match": "FatItInterview",
                    },
                    {
                        "id": "custom",
                        "name": "算法题",
                        "description": "单独维护的说明",
                        "match": "算法",
                    },
                ],
                "version": "0.1.0",
                "packageFile": "fat-it-interview_v0.1.0.zip",
                "code": "fat-it-interview",
            }
            with open(os.path.join(export_dir, "funcs.json"), "w", encoding="utf-8") as handle:
                json.dump(old_funcs, handle, ensure_ascii=False)

            export_build_package(
                export_dir,
                extension_type="bespokePlugin",
                extension_id=old_funcs["id"],
                name="IT 面试题库",
                version="0.1.0",
                description="覆盖 Web 前端 / Java / 后端",
                package_dir=package_dir,
                code="fat-it-interview",
            )

            with open(os.path.join(export_dir, "funcs.json"), encoding="utf-8") as handle:
                written = json.load(handle)

        self.assertEqual(written["name"], "IT 面试题库")
        self.assertEqual(written["description"], "覆盖 Web 前端 / Java / 后端")
        mirrored = written["features"][0]
        self.assertEqual(mirrored["id"], "fatitinterview")
        self.assertEqual(mirrored["name"], "IT 面试题库")
        self.assertEqual(mirrored["description"], "覆盖 Web 前端 / Java / 后端")
        self.assertEqual(mirrored["match"], "IT\\ 面试题库")
        custom = written["features"][1]
        self.assertEqual(custom["name"], "算法题")
        self.assertEqual(custom["description"], "单独维护的说明")
        self.assertEqual(custom["match"], "算法")


if __name__ == "__main__":
    unittest.main()
