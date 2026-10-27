import json
import os
import sqlite3
import tempfile
import urllib.request
from typing import Any, Callable, Dict, Optional, Tuple
from urllib.parse import quote

import requests

HttpGet = Callable[[str, int], Tuple[int, bytes]]


def refresh_extension_catalog(
    queries_dir: str,
    prefer: str,
    github_repo: str,
    gitee_repo: str,
    http_get: Optional[HttpGet] = None,
    force: bool = False,
) -> bool:
    """拉取目录仓库最新 Release 的 extension.sqlite。失败时保留本地库。

    force 为真时忽略本地 tag，直接下载线上 extension.sqlite。
    """
    getter = http_get or _default_get
    os.makedirs(queries_dir, exist_ok=True)
    index_path = os.path.join(queries_dir, "index.json")
    sqlite_path = os.path.join(queries_dir, "extension.sqlite")
    local_tag = _read_catalog_tag(index_path)
    order = ["github", "gitee"] if str(prefer or "").lower() == "github" else ["gitee", "github"]
    repos = {"github": github_repo, "gitee": gitee_repo}
    for platform in order:
        repo = str(repos.get(platform) or "").strip()
        if "/" not in repo:
            continue
        tag = _latest_tag(platform, repo, getter)
        if not tag:
            continue
        if not force and local_tag and tag == local_tag and os.path.exists(sqlite_path):
            return _keep_local_imports(sqlite_path)
        download_url = _catalog_asset_url(platform, repo, tag)
        if _download_sqlite(download_url, sqlite_path, getter):
            _write_index(index_path, tag, download_url)
            return _keep_local_imports(sqlite_path)
    if force:
        print("[extension_catalog] 强制拉取线上 extension.sqlite 失败")
        return False
    if _sqlite_ok(sqlite_path):
        print("[extension_catalog] 远程目录不可用，继续使用本地 extension.sqlite")
        return _keep_local_imports(sqlite_path)
    return False


def _keep_local_imports(sqlite_path: str) -> bool:
    """远程目录整库覆盖后，把 catalog_source=local 的导入写回。"""
    try:
        from utils.extensionCatalog.localImport import restore_local_extensions

        restore_local_extensions(os.path.dirname(os.path.abspath(sqlite_path)), sqlite_path)
    except Exception as exc:
        print(f"[extension_catalog] 回写本地导入插件失败: {exc}")
    return True


def _default_get(url: str, timeout: int) -> Tuple[int, bytes]:
    # 系统代理（如 127.0.0.1 上的代理客户端）断开时，再直连试一次。
    use_proxy = bool(urllib.request.getproxies())
    attempts = (True, False) if use_proxy else (False,)
    last_error: Optional[BaseException] = None
    for trust_env in attempts:
        session = requests.Session()
        session.trust_env = trust_env
        try:
            response = session.get(
                url,
                timeout=timeout,
                headers={"User-Agent": "fat-notes", "Accept": "application/vnd.github+json"},
            )
            return response.status_code, response.content
        except Exception as exc:
            last_error = exc
            if trust_env:
                print(f"[extension_catalog] 系统代理请求失败，改为直连: {exc}")
                continue
            raise
    if last_error is not None:
        raise last_error
    raise RuntimeError("catalog request failed")


def _latest_tag(platform: str, repo: str, http_get: HttpGet) -> str:
    owner, name = repo.split("/", 1)
    if platform == "github":
        url = f"https://api.github.com/repos/{quote(owner)}/{quote(name)}/releases/latest"
    else:
        url = f"https://gitee.com/api/v5/repos/{quote(owner)}/{quote(name)}/releases/latest"
    try:
        status, body = http_get(url, 20)
    except Exception as exc:
        print(f"[extension_catalog] 读取 {platform} Release 失败: {exc}")
        return ""
    if status != 200:
        print(f"[extension_catalog] {platform} Release 状态 {status}")
        return ""
    try:
        payload = json.loads(body.decode("utf-8"))
    except Exception:
        return ""
    if not isinstance(payload, dict):
        return ""
    return str(payload.get("tag_name") or "").strip()


def _catalog_asset_url(platform: str, repo: str, tag: str) -> str:
    if platform == "github":
        return f"https://github.com/{repo}/releases/download/{tag}/extension.sqlite"
    return f"https://gitee.com/{repo}/releases/download/{tag}/extension.sqlite"


def _download_sqlite(url: str, target_path: str, http_get: HttpGet) -> bool:
    try:
        status, body = http_get(url, 30)
    except Exception as exc:
        print(f"[extension_catalog] 下载目录库失败: {exc}")
        return False
    if status != 200 or not body:
        print(f"[extension_catalog] 下载目录库状态 {status}")
        return False
    tmp_file = ""
    try:
        # 临时文件必须和目标在同一磁盘，Windows 上 os.replace 不能跨盘。
        target_dir = os.path.dirname(os.path.abspath(target_path)) or "."
        os.makedirs(target_dir, exist_ok=True)
        fd, tmp_file = tempfile.mkstemp(suffix=".sqlite", dir=target_dir)
        try:
            os.write(fd, body)
        finally:
            os.close(fd)
        if not _sqlite_ok(tmp_file):
            print("[extension_catalog] 目录库缺少 extension_search_exports")
            return False
        os.replace(tmp_file, target_path)
        tmp_file = ""
        return True
    except Exception as exc:
        print(f"[extension_catalog] 写入目录库失败: {exc}")
        return False
    finally:
        if tmp_file and os.path.exists(tmp_file):
            try:
                os.remove(tmp_file)
            except Exception:
                pass


def _sqlite_ok(path: str) -> bool:
    try:
        conn = sqlite3.connect(path)
        try:
            row = conn.execute(
                "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'extension_search_exports'"
            ).fetchone()
            return row is not None
        finally:
            conn.close()
    except Exception:
        return False


def _read_catalog_tag(index_path: str) -> str:
    if not os.path.exists(index_path):
        return ""
    try:
        with open(index_path, "r", encoding="utf-8") as handle:
            data = json.load(handle)
    except Exception:
        return ""
    if isinstance(data, dict):
        return str(data.get("catalogTag") or "").strip()
    return ""


def _write_index(index_path: str, tag: str, download_url: str) -> None:
    payload: Dict[str, Any] = {"catalogTag": tag, "downloadUrl": download_url}
    os.makedirs(os.path.dirname(index_path), exist_ok=True)
    with open(index_path, "w", encoding="utf-8") as handle:
        json.dump(payload, handle, ensure_ascii=False, indent=2)
