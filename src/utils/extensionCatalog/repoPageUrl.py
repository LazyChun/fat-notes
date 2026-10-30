"""把作者填写的 GitHub / Gitee 地址规范成仓库主页。

只接受这两个站点上的仓库地址。查询串、片段和账号信息一律拒绝，
避免卡片上的图标打开任意链接。
"""

from urllib.parse import urlparse

from utils.extensionCatalog.repoInstall import RepoInstallError, parse_repo_url

GITHUB_HOST = "github.com"
GITEE_HOST = "gitee.com"
_HOSTS = (GITHUB_HOST, GITEE_HOST)
_MAX_LEN = 300


class RepoPageUrlError(ValueError):
    def __init__(self, host: str = ""):
        super().__init__(host or "invalid")
        self.host = host


def canonical_repo_page_url(url: str, host: str = "") -> str:
    """返回 https://host/owner/repo。空字符串表示未配置。

    host 为空时接受 GitHub 或 Gitee。指定 host 时另一站点视为无效。
    """
    text = str(url or "").strip()
    if not text:
        return ""
    if len(text) > _MAX_LEN:
        raise RepoPageUrlError(host)
    parsed = urlparse(text)
    if parsed.query or parsed.fragment or parsed.username or parsed.password:
        raise RepoPageUrlError(host)
    try:
        found_host, owner, repo, _branch = parse_repo_url(text)
    except RepoInstallError as exc:
        raise RepoPageUrlError(host) from exc
    if found_host not in _HOSTS:
        raise RepoPageUrlError(host)
    expected = str(host or "").strip().lower()
    if expected and found_host != expected:
        raise RepoPageUrlError(expected)
    return f"https://{found_host}/{owner}/{repo}"


def safe_repo_page_url(url: str, host: str = "") -> str:
    """非法地址当成未配置，供目录数据回传前清洗。"""
    try:
        return canonical_repo_page_url(url, host)
    except RepoPageUrlError:
        return ""
