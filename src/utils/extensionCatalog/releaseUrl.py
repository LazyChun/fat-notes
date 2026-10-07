import re
from urllib.parse import quote, unquote, urlparse

_BUILD_CODE_RE = re.compile(r"^[A-Za-z]+(?:-[A-Za-z]+)*$")


def is_build_code(code: str) -> bool:
    """构建码只允许英文字母，段与段之间用一个连字符。"""
    text = str(code or "").strip()
    if not text or len(text) > 80:
        return False
    return _BUILD_CODE_RE.fullmatch(text) is not None


def package_name_for_code(code: str, version: str) -> str:
    return f"{str(code or '').strip()}_v{str(version or '').strip()}.zip"


def release_download_url(host: str, repo: str, tag: str, package_file: str) -> str:
    asset = quote(str(package_file or "").strip(), safe="")
    tag_part = quote(str(tag or "").strip(), safe="")
    return f"https://{host}/{repo}/releases/download/{tag_part}/{asset}"


def urls_for_build_code(
    code: str,
    version: str,
    tag: str,
    github_repo: str,
    gitee_repo: str,
) -> tuple:
    """用构建码拼出安装包名和 Release 下载地址。

    返回 (download_url, fallback_url, package_file)。
    主地址优先 Gitee，GitHub 作为备用。拼不出来时三项都是空字符串。
    """
    build_code = str(code or "").strip()
    version_text = str(version or "").strip()
    if not is_build_code(build_code) or not version_text:
        return "", "", ""
    package_file = package_name_for_code(build_code, version_text)
    tag_text = str(tag or "").strip() or f"v{version_text}"
    github_url = ""
    gitee_url = ""
    if str(github_repo or "").strip():
        github_url = release_download_url(
            "github.com", str(github_repo).strip(), tag_text, package_file
        )
    if str(gitee_repo or "").strip():
        gitee_url = release_download_url(
            "gitee.com", str(gitee_repo).strip(), tag_text, package_file
        )
    download_url = gitee_url or github_url
    fallback_url = github_url if gitee_url and github_url else ""
    if not download_url:
        return "", "", ""
    return download_url, fallback_url, package_file


def _is_plugin_asset(name: str) -> bool:
    text = unquote(str(name or "")).strip()
    if not text.lower().endswith(".zip"):
        return False
    if len(text) < 5 or len(text) > 180:
        return False
    if text in (".", "..") or ".." in text:
        return False
    if any(ch in text for ch in ("/", "\\", "\x00")):
        return False
    return True


def is_allowed_plugin_download_url(url: str) -> bool:
    """只接受 GitHub / Gitee Release 上的安装包 zip。"""
    text = str(url or "").strip()
    if not text:
        return False
    parsed = urlparse(text)
    if parsed.scheme != "https":
        return False
    if parsed.username or parsed.password or parsed.query or parsed.fragment:
        return False
    host = (parsed.hostname or "").lower()
    if host not in ("github.com", "gitee.com"):
        return False
    parts = [part for part in parsed.path.split("/") if part]
    if len(parts) != 6:
        return False
    owner, repo, releases, download, tag, name = parts
    if releases != "releases" or download != "download":
        return False
    if not _is_plugin_asset(name):
        return False
    if not owner or not repo or not tag:
        return False
    if ".." in (owner, repo, tag, name):
        return False
    return True
