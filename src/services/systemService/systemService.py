import sys
import time
import ctypes
import subprocess
import json
import os
import threading
import queue
import webbrowser
from ctypes import wintypes
from pathlib import Path
from typing import Optional, Dict, Any, Callable

from fastapi import APIRouter
from pydantic import BaseModel

from d_types import Resp
from services import configService
from utils.extensionCatalog.repoPageUrl import RepoPageUrlError, canonical_repo_page_url
from services.updateService import get_update_status, start_manual_check
from locales import get_locale, t as i18n_t

# 系统级 API
systemApp = APIRouter()


class SetServerPortReq(BaseModel):
    port: int


class SwitchWorkspaceReq(BaseModel):
    path: str
    # 新建工作区时的默认书籍名；不传则沿用该目录已有书籍，没有则使用 myBook
    bookName: Optional[str] = None


class InspectWorkspaceReq(BaseModel):
    path: str


class RemoveRecentWorkspaceReq(BaseModel):
    path: str


class SetRecommendColorsReq(BaseModel):
    colors: dict[str, list[str]] = {}


class SetShowEventLinkLinesReq(BaseModel):
    show: bool = True


class SetComponentStyleReq(BaseModel):
    style: dict[str, Any] = {}


class BigScreenCarouselReq(BaseModel):
    id: str = ""
    name: str = ""
    interval: int = 10
    fileIds: list[str] = []


class SetBigScreenReq(BaseModel):
    previewEnabled: bool = False
    carouselEnabled: bool = False
    carousels: list[BigScreenCarouselReq] = []


class SetFileExportReq(BaseModel):
    pdfEnabled: bool = False
    imageEnabled: bool = False


def _port_section(configured: int, default_port: int, desired_env: str, runtime_port: int) -> Dict[str, Any]:
    """构造单个端口的信息段。

    configured: 用户配置值（-1 表示自动）
    defaultPort: 默认端口
    desired: 本次启动解析后的期望端口
    actual: 本次启动实际使用的端口
    portSwitched: 期望端口被占用，启动时自动切换了端口
    pendingRestart: 配置在启动后被修改过，重启应用后生效
    """
    try:
        desired = int(os.environ.get(desired_env) or runtime_port)
    except (TypeError, ValueError):
        desired = runtime_port
    resolved = default_port if configured <= 0 else configured
    return {
        "configured": configured,
        "defaultPort": default_port,
        "desired": desired,
        "actual": runtime_port,
        "portSwitched": runtime_port != desired,
        "pendingRestart": resolved != desired,
    }


@systemApp.get("/portInfo")
def get_port_info():
    """启动端口信息（server: 后端服务端口, ui: UI服务器端口）"""
    return Resp.ok({
        "server": _port_section(
            configService.get_server_port(),
            configService.DEFAULT_SERVER_PORT,
            "FAT_SERVER_DESIRED_PORT",
            configService.get_runtime_server_port(),
        ),
        "ui": _port_section(
            configService.get_ui_port(),
            configService.DEFAULT_UI_SERVER_PORT,
            "FAT_UI_DESIRED_PORT",
            configService.get_runtime_ui_port(),
        ),
    })


class OpenExternalUrlReq(BaseModel):
    url: str = ""


# 帮助菜单「文档」只打开这两个地址，不接受调用方传入的链接。
_DOCS_URLS = {
    "zh_CN": "https://lazychun.github.io/fat-notes-home/docs/guides/features",
    "en_US": "https://lazychun.github.io/fat-notes-home/en/docs/guides/features",
}


@systemApp.post("/openDocs")
def open_docs():
    """用系统浏览器打开当前语言的使用文档。"""
    url = _DOCS_URLS.get(get_locale(), _DOCS_URLS["zh_CN"])
    try:
        opened = webbrowser.open(url, new=2)
    except Exception:
        opened = False
    if not opened:
        return Resp.fail(i18n_t("errors.docs_open_failed"))
    return Resp.ok({"url": url})


@systemApp.post("/openExternalUrl")
def open_external_url(req: OpenExternalUrlReq):
    """用系统浏览器打开 GitHub 或 Gitee 仓库主页。"""
    try:
        url = canonical_repo_page_url(req.url)
    except RepoPageUrlError:
        return Resp.fail(i18n_t("errors.repo_page_url_invalid"))
    if not url:
        return Resp.fail(i18n_t("errors.repo_page_url_invalid"))
    try:
        opened = webbrowser.open(url, new=2)
    except Exception:
        opened = False
    if not opened:
        return Resp.fail(i18n_t("errors.repo_page_url_invalid"))
    return Resp.ok({"url": url})


def _open_fixed_url(url: str, error_key: str):
    try:
        opened = webbrowser.open(url, new=2)
    except Exception:
        opened = False
    if not opened:
        return Resp.fail(i18n_t(error_key))
    return Resp.ok({"url": url})


def find_license_file() -> Optional[str]:
    """定位随分发提供的 LICENSE。开发环境读仓库根目录，安装包读 exe 旁或 _internal。"""
    candidates = []
    if getattr(sys, "frozen", False):
        exe_dir = os.path.dirname(sys.executable)
        candidates.append(os.path.join(exe_dir, "LICENSE"))
        meipass = getattr(sys, "_MEIPASS", None)
        if meipass:
            candidates.append(os.path.join(meipass, "LICENSE"))
        candidates.append(os.path.join(exe_dir, "_internal", "LICENSE"))
    else:
        repo_root = os.path.abspath(
            os.path.join(os.path.dirname(__file__), "..", "..", "..")
        )
        candidates.append(os.path.join(repo_root, "LICENSE"))
    for path in candidates:
        if path and os.path.isfile(path):
            return os.path.normpath(path)
    return None


@systemApp.post("/openSource")
def open_source():
    """用系统浏览器打开 FatNotes 源代码仓库。地址写死，不接受调用方传入。"""
    return _open_fixed_url(
        configService.SOURCE_REPO_URL, "errors.source_open_failed"
    )


@systemApp.post("/openLicense")
def open_license():
    """打开本地 LICENSE；找不到文件时回退到 GNU AGPL 页面。"""
    license_path = find_license_file()
    if license_path:
        try:
            if sys.platform == "win32":
                os.startfile(license_path)  # type: ignore[attr-defined]
                return Resp.ok({"path": license_path})
            opened = webbrowser.open(Path(license_path).as_uri(), new=2)
            if opened:
                return Resp.ok({"path": license_path})
        except Exception:
            pass
    return _open_fixed_url(
        configService.AGPL_LICENSE_URL, "errors.license_open_failed"
    )


@systemApp.get("/about")
def get_about():
    """关于信息（应用名、版本、许可证与源代码地址）"""
    return Resp.ok(configService.get_about_info())


@systemApp.get("/update/status")
def get_app_update_status():
    """安装包更新状态：idle / checking / downloading / ready / uptodate / error"""
    return Resp.ok(get_update_status())


@systemApp.get("/ffmpeg/status")
def get_ffmpeg_prepare_status():
    """ffmpeg 准备状态：idle / resolving / downloading / extracting / ready / error"""
    from services import pluginService

    return Resp.ok(pluginService.get_ffmpeg_status())


@systemApp.post("/update/check")
def check_app_update():
    """手动检查更新。有新版本时后台下载安装包，装好后等重启。"""
    return Resp.ok(start_manual_check())


@systemApp.post("/setServerPort")
def set_server_port(req: SetServerPortReq):
    """设置后端服务启动端口（-1 表示自动），重启应用后生效"""
    if req.port != -1 and not (1 <= req.port <= 65535):
        return Resp.fail(i18n_t("errors.invalid_port_use_1_65535_or_1_for_automatic"))
    configService.set_server_port(req.port)
    return Resp.ok({"port": req.port})


@systemApp.post("/setUiPort")
def set_ui_port(req: SetServerPortReq):
    """设置UI服务器启动端口（-1 表示自动），重启应用后生效"""
    if req.port != -1 and not (1 <= req.port <= 65535):
        return Resp.fail(i18n_t("errors.invalid_port_use_1_65535_or_1_for_automatic"))
    configService.set_ui_port(req.port)
    return Resp.ok({"port": req.port})


@systemApp.get("/workspace")
def get_workspace_info():
    """获取当前工作区与最近打开的工作区列表"""
    folder = configService.get_last_closed_folder()
    return Resp.ok({
        "folder": folder,
        "recents": configService.get_recent_opened_folders(),
        "bookName": configService.find_existing_book_name(folder),
    })


@systemApp.post("/inspectWorkspace")
def inspect_workspace(req: InspectWorkspaceReq):
    """查看目录是否已经有默认书籍，用于决定新建工作区时要不要询问书名"""
    path = os.path.normpath(req.path or "")
    if not path or not os.path.isdir(path):
        return Resp.fail(i18n_t("errors.directory_not_found", detail=req.path or ""))
    book_name = configService.find_existing_book_name(path)
    return Resp.ok({
        "hasBook": bool(book_name),
        "bookName": book_name,
    })


@systemApp.post("/switchWorkspace")
def switch_workspace(req: SwitchWorkspaceReq):
    """切换工作区（重启应用后生效），并维护最近打开列表。

    目标目录还没有书籍时，用 bookName 创建默认书籍；未填写则使用 myBook。
    """
    path = os.path.normpath(req.path or "")
    if not path or not os.path.isdir(path):
        return Resp.fail(i18n_t("errors.directory_not_found", detail=req.path or ""))
    current = configService.get_last_closed_folder()
    current_book = configService.find_existing_book_name(current)
    next_book = configService.resolve_book_name(path, req.bookName)
    same_folder = os.path.normcase(path) == os.path.normcase(current)
    same_book = os.path.normcase(current_book or "") == os.path.normcase(next_book)
    if same_folder and same_book and current_book:
        return Resp.ok({"folder": path, "switched": False, "bookName": current_book})
    try:
        configService.set_last_closed_folder(path, req.bookName)
    except Exception as e:
        return Resp.fail(i18n_t("errors.failed_to_create_workspace", detail=str(e)))
    book_name = os.path.basename(configService.get_current_opening_book())
    return Resp.ok({"folder": path, "switched": True, "bookName": book_name})


@systemApp.post("/removeRecentWorkspace")
def remove_recent_workspace(req: RemoveRecentWorkspaceReq):
    """从最近打开列表中移除指定工作区"""
    configService.remove_recent_opened_folder(req.path or "")
    return Resp.ok(True)


@systemApp.get("/recommendColors")
def get_recommend_colors():
    """外框与浮层颜色选择器的默认推荐色"""
    return Resp.ok({"colors": configService.get_recommend_colors()})


@systemApp.post("/setRecommendColors")
def set_recommend_colors(req: SetRecommendColorsReq):
    """保存外框与浮层的默认推荐色，最多 64 个"""
    colors = configService.set_recommend_colors(req.colors or [])
    return Resp.ok({"colors": colors})


@systemApp.get("/eventLinkLines")
def get_event_link_lines():
    """看板事件连线是否显示"""
    return Resp.ok({"show": configService.get_show_event_link_lines()})


@systemApp.post("/setEventLinkLines")
def set_event_link_lines(req: SetShowEventLinkLinesReq):
    """保存看板事件连线的显示状态"""
    show = configService.set_show_event_link_lines(req.show)
    return Resp.ok({"show": show})


@systemApp.get("/componentStyle")
def get_component_style():
    """新建卡片的外框与浮层默认样式"""
    return Resp.ok({"style": configService.get_component_style()})


@systemApp.post("/setComponentStyle")
def set_component_style(req: SetComponentStyleReq):
    """保存新建卡片的外框与浮层默认样式"""
    style = configService.set_component_style(req.style or {})
    return Resp.ok({"style": style})


@systemApp.get("/bigScreen")
def get_big_screen():
    """大屏预览开关、轮播开关和轮播列表"""
    return Resp.ok(configService.get_big_screen())


@systemApp.post("/setBigScreen")
def set_big_screen(req: SetBigScreenReq):
    """保存大屏预览与轮播配置"""
    saved = configService.set_big_screen(req.model_dump())
    return Resp.ok(saved)


@systemApp.get("/fileExport")
def get_file_export():
    """文件导出：PDF 与图片开关"""
    return Resp.ok(configService.get_file_export())


@systemApp.post("/setFileExport")
def set_file_export(req: SetFileExportReq):
    """保存文件导出开关"""
    saved = configService.set_file_export(req.model_dump())
    return Resp.ok(saved)

def _get_cursor_pos_win() -> tuple[int, int]:
    pt = wintypes.POINT()
    ctypes.windll.user32.GetCursorPos(ctypes.byref(pt))
    return int(pt.x), int(pt.y)

_picker_process: Optional[subprocess.Popen] = None
_picker_stdout_queue: Optional[queue.Queue] = None
_picker_stdout_thread: Optional[threading.Thread] = None
_picker_lock = threading.Lock()

def _restore_window_focus(win: Any, hidden: bool) -> None:
    try:
        if hidden and hasattr(win, "show"):
            win.show()
    except Exception:
        pass
    try:
        win.restore()
    except Exception:
        pass
    for method_name in ("bring_to_front", "focus", "activate"):
        try:
            m = getattr(win, method_name, None)
            if callable(m):
                m()
        except Exception:
            pass

def _reset_picker_locked():
    global _picker_process, _picker_stdout_queue, _picker_stdout_thread
    if _picker_process is not None:
        try:
            _picker_process.kill()
        except Exception:
            pass
    _picker_process = None
    _picker_stdout_queue = None
    _picker_stdout_thread = None

def _ensure_picker_locked() -> Optional[subprocess.Popen]:
    global _picker_process, _picker_stdout_queue, _picker_stdout_thread

    if _picker_process is not None and _picker_process.poll() is not None:
        _reset_picker_locked()

    if _picker_process is None:
        try:
            current_dir = os.path.dirname(os.path.abspath(__file__))
            script_path = os.path.join(current_dir, "picker_gui.py")
            _picker_process = subprocess.Popen(
                [sys.executable, script_path],
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                stderr=subprocess.DEVNULL,
                text=True,
                bufsize=1,
                creationflags=0x08000000,
            )
            _picker_stdout_queue = queue.Queue()

            def stdout_reader(proc: subprocess.Popen, q: queue.Queue):
                try:
                    if proc.stdout is None:
                        return
                    while True:
                        line = proc.stdout.readline()
                        if line == "":
                            return
                        q.put(line)
                except Exception:
                    return

            _picker_stdout_thread = threading.Thread(
                target=stdout_reader,
                args=(_picker_process, _picker_stdout_queue),
                daemon=True,
            )
            _picker_stdout_thread.start()
        except Exception as e:
            print(f"Failed to start picker process: {e}")
            _reset_picker_locked()
            return None

    return _picker_process

def _drain_queue(q: queue.Queue):
    while True:
        try:
            q.get_nowait()
        except Exception:
            return

def pick_screen_pos(win: Any, timeout_s: float = 60.0) -> Optional[Dict[str, int]]:
    if not win:
        return None
    try:
        timeout_s = float(timeout_s)
    except Exception:
        timeout_s = 60.0
    if timeout_s <= 0:
        timeout_s = 60.0

    if sys.platform != "win32":
        return None

    try:
        hidden = False
        try:
            if hasattr(win, "hide"):
                win.hide()
                hidden = True
            else:
                win.minimize()
        except Exception:
            try:
                win.minimize()
            except Exception:
                pass
        time.sleep(0.2)

        with _picker_lock:
            proc = _ensure_picker_locked()
            q = _picker_stdout_queue
            if proc is None or q is None or proc.stdin is None:
                _reset_picker_locked()
                return None
            _drain_queue(q)
            try:
                proc.stdin.write("PICK\n")
                proc.stdin.flush()
            except Exception:
                _reset_picker_locked()
                return None

        try:
            line = q.get(timeout=timeout_s)
        except Exception:
            with _picker_lock:
                _reset_picker_locked()
            return None

        if not line or not line.strip():
            return None

        try:
            res = json.loads(line.strip())
            # Check for error from picker
            if isinstance(res, dict) and "error" in res:
                print(f"Picker reported error: {res['error']}")
                return None
            return res
        except json.JSONDecodeError:
            return None
            
    finally:
        _restore_window_focus(win, bool(locals().get("hidden")))

def pick_screen_region(win: Any, timeout_s: float = 60.0) -> Optional[Dict[str, int]]:
    if not win:
        return None
    try:
        timeout_s = float(timeout_s)
    except Exception:
        timeout_s = 60.0
    if timeout_s <= 0:
        timeout_s = 60.0

    if sys.platform != "win32":
        return None

    try:
        hidden = False
        try:
            if hasattr(win, "hide"):
                win.hide()
                hidden = True
            else:
                win.minimize()
        except Exception:
            try:
                win.minimize()
            except Exception:
                pass
        time.sleep(0.2)

        with _picker_lock:
            proc = _ensure_picker_locked()
            q = _picker_stdout_queue
            if proc is None or q is None or proc.stdin is None:
                _reset_picker_locked()
                return None
            _drain_queue(q)
            try:
                proc.stdin.write("REGION\n")
                proc.stdin.flush()
            except Exception:
                _reset_picker_locked()
                return None

        try:
            line = q.get(timeout=timeout_s)
        except Exception:
            with _picker_lock:
                _reset_picker_locked()
            return None

        if not line or not line.strip():
            return None

        try:
            res = json.loads(line.strip())
            if isinstance(res, dict) and "error" in res:
                print(f"Picker reported error: {res['error']}")
                return None
            return res
        except json.JSONDecodeError:
            return None
    finally:
        _restore_window_focus(win, bool(locals().get("hidden")))

def pick_screen_color(win: Any, timeout_s: float = 60.0) -> Optional[Dict[str, str]]:
    if not win:
        return None
    try:
        timeout_s = float(timeout_s)
    except Exception:
        timeout_s = 60.0
    if timeout_s <= 0:
        timeout_s = 60.0

    if sys.platform != "win32":
        return None

    try:
        hidden = False
        try:
            if hasattr(win, "hide"):
                win.hide()
                hidden = True
            else:
                win.minimize()
        except Exception:
            try:
                win.minimize()
            except Exception:
                pass
        time.sleep(0.2)

        with _picker_lock:
            proc = _ensure_picker_locked()
            q = _picker_stdout_queue
            if proc is None or q is None or proc.stdin is None:
                _reset_picker_locked()
                return None
            _drain_queue(q)
            try:
                proc.stdin.write("COLOR\n")
                proc.stdin.flush()
            except Exception:
                _reset_picker_locked()
                return None

        try:
            line = q.get(timeout=timeout_s)
        except Exception:
            with _picker_lock:
                _reset_picker_locked()
            return None

        if not line or not line.strip():
            return None

        try:
            res = json.loads(line.strip())
            if isinstance(res, dict) and "error" in res:
                print(f"Picker reported error: {res['error']}")
                return None
            if isinstance(res, dict) and res.get("color"):
                return {"color": str(res["color"])}
            return None
        except json.JSONDecodeError:
            return None
    finally:
        _restore_window_focus(win, bool(locals().get("hidden")))

def register_ui_routes(
    ui_server: Any,
    find_window: Callable[[str], Any],
    resp: Any,
    bottle_request: Any,
) -> None:
    @ui_server.route("/pickScreenPos/<windowUid>")
    def pickScreenPos(windowUid: str):
        win = find_window(windowUid)
        if win is None:
            return resp.fail("window not found")
        timeout_raw = bottle_request.query.get("timeout") or "60"
        pos = pick_screen_pos(win, timeout_raw)
        if not pos:
            return resp.fail("cancel")
        return resp.ok(pos)

    @ui_server.route("/pickScreenRegion/<windowUid>")
    def pickScreenRegion(windowUid: str):
        win = find_window(windowUid)
        if win is None:
            return resp.fail("window not found")
        timeout_raw = bottle_request.query.get("timeout") or "60"
        region = pick_screen_region(win, timeout_raw)
        if not region:
            return resp.fail("cancel")
        return resp.ok(region)

    @ui_server.route("/pickScreenColor/<windowUid>")
    def pickScreenColor(windowUid: str):
        win = find_window(windowUid)
        if win is None:
            return resp.fail("window not found")
        timeout_raw = bottle_request.query.get("timeout") or "60"
        picked = pick_screen_color(win, timeout_raw)
        if not picked:
            return resp.fail("cancel")
        return resp.ok(picked)
