"""
ffmpeg 本地探测、后台预热与按需安装。

@author By AICode
@date 2026-12-30
"""

import os
import sys
import tempfile
import threading
import time
import unittest
from pathlib import Path
from unittest.mock import patch

SRC_DIR = Path(__file__).resolve().parents[1] / "src"
sys.path.insert(0, str(SRC_DIR))

from services.pluginService import pluginService  # noqa: E402


def _touch_ffmpeg(plugin_dir: str) -> str:
    os.makedirs(plugin_dir, exist_ok=True)
    exe = "ffmpeg.exe" if os.name == "nt" else "ffmpeg"
    path = os.path.join(plugin_dir, exe)
    with open(path, "wb") as f:
        f.write(b"fake-ffmpeg")
    return path


class FfmpegInstallTest(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory()
        self.root = self._tmp.name
        self.plugin_dir = os.path.join(self.root, "plugins", "ffmpeg")
        pluginService._cached_paths = None
        pluginService._static_version_resolved = False
        pluginService._static_version = None
        pluginService._status.update(
            {
                "state": "idle",
                "progress": 0,
                "error": "",
                "ready": False,
                "ffmpegPath": None,
                "ffplayPath": None,
                "ffprobePath": None,
            }
        )
        self._patches = [
            patch.object(pluginService, "_get_install_root", return_value=self.root),
            patch.object(pluginService, "_find_system_ffmpeg", return_value=None),
            patch.object(pluginService, "_get_bundled_ffmpeg_path", return_value=None),
        ]
        for item in self._patches:
            item.start()

    def tearDown(self) -> None:
        for item in self._patches:
            item.stop()
        pluginService._cached_paths = None
        self._tmp.cleanup()

    def test_resolve_does_not_download(self) -> None:
        with patch.object(pluginService, "_download") as download:
            paths = pluginService.resolve_ffmpeg_paths()
        download.assert_not_called()
        self.assertIsNone(paths.get("ffmpegPath"))
        self.assertFalse(pluginService.get_ffmpeg_status()["ready"])

    def test_resolve_uses_local_plugin_copy(self) -> None:
        local = _touch_ffmpeg(self.plugin_dir)
        with patch.object(pluginService, "_download") as download:
            paths = pluginService.resolve_ffmpeg_paths()
        download.assert_not_called()
        self.assertEqual(os.path.normpath(paths["ffmpegPath"] or ""), os.path.normpath(local))
        status = pluginService.get_ffmpeg_status()
        self.assertTrue(status["ready"])
        self.assertEqual(status["state"], "ready")

    def test_ensure_downloads_when_missing(self) -> None:
        def fake_download(url, out_path, on_progress=None):
            os.makedirs(os.path.dirname(out_path), exist_ok=True)
            with open(out_path, "wb") as f:
                f.write(b"zip")
            if on_progress:
                on_progress(50)

        def fake_extract(zip_path, target_dir):
            _touch_ffmpeg(target_dir)

        with patch.object(pluginService, "_download", side_effect=fake_download) as download:
            with patch.object(pluginService, "_extract_ffmpeg_zip", side_effect=fake_extract):
                paths = pluginService.ensure_ffmpeg_installed()

        if os.name == "nt":
            download.assert_called_once()
            self.assertTrue(paths.get("ffmpegPath"))
            self.assertTrue(pluginService.get_ffmpeg_status()["ready"])
        else:
            download.assert_not_called()

    def test_concurrent_ensure_downloads_once(self) -> None:
        started = threading.Event()
        release = threading.Event()
        calls = {"n": 0}

        def fake_download(url, out_path, on_progress=None):
            calls["n"] += 1
            started.set()
            release.wait(timeout=2)
            os.makedirs(os.path.dirname(out_path), exist_ok=True)
            with open(out_path, "wb") as f:
                f.write(b"zip")

        def fake_extract(zip_path, target_dir):
            _touch_ffmpeg(target_dir)

        results = []

        def worker():
            results.append(pluginService.ensure_ffmpeg_installed())

        with patch.object(pluginService, "_download", side_effect=fake_download):
            with patch.object(pluginService, "_extract_ffmpeg_zip", side_effect=fake_extract):
                t1 = threading.Thread(target=worker)
                t2 = threading.Thread(target=worker)
                t1.start()
                if os.name == "nt":
                    self.assertTrue(started.wait(timeout=2))
                    t2.start()
                    time.sleep(0.05)
                    release.set()
                    t1.join(timeout=3)
                    t2.join(timeout=3)
                    self.assertEqual(calls["n"], 1)
                else:
                    t2.start()
                    t1.join(timeout=3)
                    t2.join(timeout=3)
                    self.assertEqual(calls["n"], 0)
        self.assertEqual(len(results), 2)

    def test_failed_download_can_retry(self) -> None:
        if os.name != "nt":
            self.skipTest("download path is Windows-only")

        with patch.object(pluginService, "_download", side_effect=RuntimeError("network")):
            first = pluginService.ensure_ffmpeg_installed()
        self.assertIsNone(first.get("ffmpegPath"))
        self.assertEqual(pluginService.get_ffmpeg_status()["state"], "error")
        self.assertIsNone(pluginService._cached_paths)

        def fake_download(url, out_path, on_progress=None):
            os.makedirs(os.path.dirname(out_path), exist_ok=True)
            with open(out_path, "wb") as f:
                f.write(b"zip")

        def fake_extract(zip_path, target_dir):
            _touch_ffmpeg(target_dir)

        with patch.object(pluginService, "_download", side_effect=fake_download):
            with patch.object(pluginService, "_extract_ffmpeg_zip", side_effect=fake_extract):
                second = pluginService.ensure_ffmpeg_installed()
        self.assertTrue(second.get("ffmpegPath"))
        self.assertTrue(pluginService.get_ffmpeg_status()["ready"])

    def test_warmup_does_not_raise_on_failure(self) -> None:
        with patch.object(
            pluginService,
            "ensure_ffmpeg_installed",
            side_effect=RuntimeError("boom"),
        ):
            pluginService.warmup_ffmpeg()
        self.assertEqual(pluginService.get_ffmpeg_status()["state"], "error")


if __name__ == "__main__":
    unittest.main()
