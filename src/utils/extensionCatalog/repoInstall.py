"""从 GitHub / Gitee 仓库根目录的 funcs.json 解析出 Release 安装包地址。"""

import base64
import json
import urllib.request
from dataclasses import dataclass
from typing import Any, Callable, Dict, List, Optional, Tuple
from urllib.parse import quote, unquote, urlparse

import requests

from utils.extensionCatalog.releaseUrl import (
    is_allowed_plugin_download_url,
    is_build_code,
    package_name_for_code,
    release_download_url,
)
from utils.extensionCatalog.semver import parse_version, strip_v

HttpGet = Callable[[str, int], Tuple[int, bytes]]

_MAX_FUNCS_BYTES = 1_000_000
_HOSTS = ("github.com", "gitee.com")
_EXTENSION_TYPES = {
    "app",
    "skill",
    "mcpTool",
    "mcpServer",
    "func",
    "workFlow",
    "bespokePlugin",
    "collection",
}


class RepoInstallError(Exception):
    def __init__(self, code: str, detail: str = ""):
        super().__init__(detail or code)
        self.code = code
        self.detail = detail


@dataclass
class RepoRelease:
    repo_url: str
    host: str
    owner: str
    repo: str
    extension_id: str
    extension_type: str
    name: str
    description: str
    version: str
    download_urls: List[str]
    engines: str


def parse_repo_url(url: str) -> Tuple[str, str, str, str]:
    """解析仓库地址。返回 (host, owner, repo, branch)。branch 为空表示未在地址里指定。"""
    text = str(url or "").strip()
    parsed = urlparse(text)
    if parsed.scheme not in ("http", "https") or parsed.username or parsed.password:
        raise RepoInstallError("invalid_url")
    host = (parsed.hostname or "").lower()
    if host.startswith("www."):
        host = host[4:]
    if host not in _HOSTS:
        raise RepoInstallError("invalid_url")
    parts = [unquote(part) for part in parsed.path.split("/") if part]
    if parts and parts[-1].lower().endswith(".git") and len(parts) <= 2:
        parts[-1] = parts[-1][:-4]
    if len(parts) < 2:
        raise RepoInstallError("invalid_url")
    owner, repo = parts[0].strip(), parts[1].strip()
    if not _safe_segment(owner) or not _safe_segment(repo):
        raise RepoInstallError("invalid_url")
    branch = ""
    if len(parts) == 2:
        return host, owner, repo, branch
    if len(parts) >= 4 and parts[2] == "tree":
        branch = "/".join(parts[3:]).strip()
    elif len(parts) >= 4 and parts[2] == "blob":
        branch = "/".join(parts[3:-1]).strip() if len(parts) > 4 else parts[3].strip()
    else:
        raise RepoInstallError("invalid_url")
    if not branch or ".." in branch.split("/"):
        raise RepoInstallError("invalid_url")
    return host, owner, repo, branch


def resolve_repo_release(repo_url: str, http_get: Optional[HttpGet] = None) -> RepoRelease:
    """读取仓库根目录 funcs.json，拼出可安装的 Release 地址。"""
    host, owner, repo, branch_hint = parse_repo_url(repo_url)
    getter = http_get or _default_get
    funcs = _load_funcs(host, owner, repo, branch_hint, getter)
    return _release_from_funcs(host, owner, repo, funcs)


def _safe_segment(text: str) -> bool:
    if not text or text in (".", "..") or ".." in text:
        return False
    return not any(ch in text for ch in ("/", "\\", "\x00", " ", "?"))


def _default_get(url: str, timeout: int) -> Tuple[int, bytes]:
    use_proxy = bool(urllib.request.getproxies())
    attempts = (True, False) if use_proxy else (False,)
    last_error: Optional[BaseException] = None
    headers = {"User-Agent": "fat-notes", "Accept": "application/json, text/plain, */*"}
    for trust_env in attempts:
        session = requests.Session()
        session.trust_env = trust_env
        try:
            response = session.get(url, timeout=timeout, headers=headers, allow_redirects=True)
            body = response.content or b""
            if len(body) > _MAX_FUNCS_BYTES:
                return response.status_code, b""
            return response.status_code, body
        except Exception as exc:
            last_error = exc
            if trust_env:
                continue
            raise
    if last_error is not None:
        raise last_error
    raise RuntimeError("repo request failed")


def _load_funcs(
    host: str,
    owner: str,
    repo: str,
    branch_hint: str,
    http_get: HttpGet,
) -> Dict[str, Any]:
    branches: List[str] = []
    for name in (branch_hint, _default_branch(host, owner, repo, http_get), "master", "main"):
        text = str(name or "").strip()
        if text and text not in branches:
            branches.append(text)
    for branch in branches:
        found = _read_funcs(http_get, _raw_funcs_url(host, owner, repo, branch))
        if found is not None:
            return found
    for branch in branches:
        found = _read_funcs(http_get, _contents_url(host, owner, repo, branch))
        if found is not None:
            return found
    raise RepoInstallError("funcs_not_found")


def _default_branch(host: str, owner: str, repo: str, http_get: HttpGet) -> str:
    if host == "github.com":
        url = f"https://api.github.com/repos/{quote(owner)}/{quote(repo)}"
    else:
        url = f"https://gitee.com/api/v5/repos/{quote(owner)}/{quote(repo)}"
    try:
        status, body = http_get(url, 20)
    except Exception:
        return ""
    if status != 200 or not body:
        return ""
    try:
        payload = json.loads(body.decode("utf-8"))
    except Exception:
        return ""
    if not isinstance(payload, dict):
        return ""
    return str(payload.get("default_branch") or "").strip()


def _raw_funcs_url(host: str, owner: str, repo: str, branch: str) -> str:
    branch_q = quote(branch, safe="")
    owner_q = quote(owner)
    repo_q = quote(repo)
    if host == "github.com":
        return f"https://raw.githubusercontent.com/{owner_q}/{repo_q}/{branch_q}/funcs.json"
    return f"https://gitee.com/{owner_q}/{repo_q}/raw/{branch_q}/funcs.json"


def _contents_url(host: str, owner: str, repo: str, branch: str) -> str:
    owner_q = quote(owner)
    repo_q = quote(repo)
    if host == "github.com":
        url = f"https://api.github.com/repos/{owner_q}/{repo_q}/contents/funcs.json"
    else:
        url = f"https://gitee.com/api/v5/repos/{owner_q}/{repo_q}/contents/funcs.json"
    if branch:
        return url + "?ref=" + quote(branch, safe="")
    return url


def _read_funcs(http_get: HttpGet, url: str) -> Optional[Dict[str, Any]]:
    try:
        status, body = http_get(url, 20)
    except Exception:
        return None
    if status != 200 or not body:
        return None
    return _funcs_from_body(body)


def _funcs_from_body(body: bytes) -> Optional[Dict[str, Any]]:
    try:
        text = body.decode("utf-8-sig").strip()
    except UnicodeError:
        return None
    if not text.startswith("{"):
        return None
    try:
        data = json.loads(text)
    except json.JSONDecodeError:
        return None
    if not isinstance(data, dict):
        return None
    if data.get("encoding") == "base64" and data.get("type") == "file" and "content" in data:
        try:
            raw = base64.b64decode(str(data.get("content") or ""), validate=False)
        except Exception:
            return None
        return _funcs_from_body(raw)
    return data


def _release_from_funcs(host: str, owner: str, repo: str, funcs: Dict[str, Any]) -> RepoRelease:
    extension_id = str(funcs.get("id") or "").strip()
    extension_type = str(funcs.get("type") or "").strip()
    if not _safe_segment(extension_id) or extension_type not in _EXTENSION_TYPES:
        raise RepoInstallError("funcs_invalid", "id/type")
    version_raw = str(funcs.get("version") or "").strip()
    if not version_raw:
        raise RepoInstallError("version_missing")
    if parse_version(version_raw) is None:
        raise RepoInstallError("funcs_invalid", "version")
    version = strip_v(version_raw)
    code = str(funcs.get("code") or "").strip()
    package_file = str(funcs.get("packageFile") or "").strip()
    package_names: List[str] = []
    if package_file:
        package_names.append(package_file)
    if is_build_code(code):
        generated = package_name_for_code(code, version)
        if generated not in package_names:
            package_names.append(generated)
    if not package_names:
        raise RepoInstallError("funcs_invalid", "code")
    repo_path = f"{owner}/{repo}"
    tags = [f"v{version}"]
    if version not in tags:
        tags.append(version)
    download_urls: List[str] = []
    for tag in tags:
        for name in package_names:
            url = release_download_url(host, repo_path, tag, name)
            if url in download_urls:
                continue
            if is_allowed_plugin_download_url(url):
                download_urls.append(url)
    if not download_urls:
        raise RepoInstallError("release_url_invalid")
    engines = ""
    engines_obj = funcs.get("engines")
    if isinstance(engines_obj, dict):
        engines = str(engines_obj.get("fat-notes") or "").strip()
    return RepoRelease(
        repo_url=f"https://{host}/{owner}/{repo}",
        host=host,
        owner=owner,
        repo=repo,
        extension_id=extension_id,
        extension_type=extension_type,
        name=str(funcs.get("name") or "").strip() or extension_id,
        description=str(funcs.get("description") or "").strip(),
        version=version,
        download_urls=download_urls,
        engines=engines,
    )
