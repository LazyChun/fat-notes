from urllib.parse import unquote, urlparse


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
