import multiprocessing
import requests
import os
import sys
import subprocess
import threading
from utils import version as versionUtils
from services import configService
from services.fileService import read_json_to_dict, web_path, fileMd5, download_open_file, unzip, write_json

SETUP_PREFIX = "FatNotes-Setup-"
# 脱离父进程作业，避免主程序退出时把安装包一起杀掉
_DETACHED_FLAGS = getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0) | getattr(subprocess, "CREATE_BREAKAWAY_FROM_JOB", 0)

# 是否时开发模式
isDev = os.getenv("PY_MODE") == "dev"


def _updates_dir() -> str:
    path = os.path.join(configService.user_config_dir(), "updates")
    os.makedirs(path, exist_ok=True)
    return path


def _setup_path(version: str) -> str:
    return os.path.join(_updates_dir(), f"{SETUP_PREFIX}{version}.exe")


def _pending_path() -> str:
    return os.path.join(_updates_dir(), "pending.json")


def _file_md5(path: str):
    digest = fileMd5(path, True)
    return digest.lower() if digest else None


def _current_app_version() -> str:
    # 安装包里的版本写在 dist/static/web/version.json。开发环境没有这份文件，
    # 和关于窗口一样回退到 package.json。
    try:
        version = read_json_to_dict(web_path("version.json"))
        current = str(version.get("version") or "").strip()
        if current:
            return current
    except Exception as e:
        if not isDev:
            print("读取安装包版本失败：", e)
    try:
        return configService.get_app_version()
    except Exception as e:
        print("读取当前版本失败：", e)
        return ""


def _write_pending(version: str, md5: str, file_name: str):
    write_json(_pending_path(), {
        "appVersion": version,
        "md5": md5,
        "fileName": file_name,
    })


def _cleanup_old_setups(keep_version: str):
    keep_name = f"{SETUP_PREFIX}{keep_version}.exe"
    for name in os.listdir(_updates_dir()):
        if name == keep_name or not name.startswith(SETUP_PREFIX) or not name.endswith(".exe"):
            continue
        try:
            os.remove(os.path.join(_updates_dir(), name))
        except OSError as e:
            print("清理旧安装包失败：", e)


# 手动检查的进度。启动时的后台进程不写这里，界面通过 pending.json 识别已下好的包
_status_lock = threading.Lock()
_status = {
    "state": "idle",
    "version": "",
    "progress": 0,
    "message": "",
}


def _read_status():
    with _status_lock:
        return dict(_status)


def _write_status(**kwargs):
    with _status_lock:
        _status.update(kwargs)


def _can_install() -> bool:
    return (not isDev) and bool(getattr(sys, "frozen", False))


def _query_remote_version():
    """比对远程版本。ok 为 False 表示检查失败；update 为 None 表示已是最新。"""
    try:
        print("检查更新")
        current = _current_app_version()
        if not current:
            return {"ok": False, "update": None, "error": "no_local_version"}
        version_resp = requests.get(configService.get_remote_version_url(), timeout=15)
        version_resp.raise_for_status()
        version_resp.encoding = "utf-8"
        last_version = version_resp.json()
        remote_version = last_version.get("version")
        if not remote_version:
            return {"ok": False, "update": None, "error": "no_remote_version"}
        if versionUtils.largerThan(str(remote_version), current):
            return {"ok": True, "update": last_version, "error": ""}
        return {"ok": True, "update": None, "error": ""}
    except Exception as e:
        print("检查更新失败：", e)
        return {"ok": False, "update": None, "error": str(e)}


# 检查是否需要更新。需要更新时返回远程版本信息，否则返回 None
def check_update():
    result = _query_remote_version()
    if not result["ok"]:
        return None
    return result["update"]


def _download_setup(version: str, expected_md5, on_progress=None):
    if not expected_md5:
        print("更新信息缺少 md5，已跳过下载")
        return None
    expected = str(expected_md5).strip().lower()
    dest = _setup_path(version)
    if os.path.isfile(dest) and _file_md5(dest) == expected:
        _write_pending(version, expected, os.path.basename(dest))
        print("本地安装包已校验通过", dest)
        if on_progress:
            on_progress(100)
        return dest

    url = configService.get_remote_last_app_setup_url(version)
    part = dest + ".part"
    print("下载安装包", url)
    try:
        with requests.get(url, stream=True, timeout=(15, 120)) as resp:
            resp.raise_for_status()
            total = int(resp.headers.get("Content-Length") or 0)
            written = 0
            last_pct = -1
            with open(part, "wb") as handle:
                for chunk in resp.iter_content(chunk_size=256 * 1024):
                    if chunk:
                        handle.write(chunk)
                        written += len(chunk)
                        if on_progress and total > 0:
                            pct = min(99, int(written * 100 / total))
                            if pct != last_pct:
                                last_pct = pct
                                on_progress(pct)
        os.replace(part, dest)
    except Exception as e:
        print("安装包下载失败：", e)
        if os.path.exists(part):
            try:
                os.remove(part)
            except OSError:
                pass
        return None

    actual = _file_md5(dest)
    if actual != expected:
        print(f"安装包校验失败：期望 {expected}，实际 {actual}")
        try:
            os.remove(dest)
        except OSError:
            pass
        return None
    _cleanup_old_setups(version)
    _write_pending(version, expected, os.path.basename(dest))
    print("安装包已就绪", dest)
    if on_progress:
        on_progress(100)
    return dest


def _peek_pending_version() -> str:
    """已下载且比当前版本新的安装包版本。不做整包 md5，避免状态轮询反复读大文件。"""
    pending_file = _pending_path()
    if not os.path.isfile(pending_file):
        return ""
    try:
        pending = read_json_to_dict(pending_file, True)
    except Exception:
        return ""
    version = str(pending.get("appVersion") or "")
    file_name = pending.get("fileName") or f"{SETUP_PREFIX}{version}.exe"
    path = os.path.join(_updates_dir(), file_name)
    current = _current_app_version()
    if not version or not current or not versionUtils.largerThan(version, current):
        return ""
    if not os.path.isfile(path):
        return ""
    return version


def get_update_status() -> dict:
    current = _current_app_version()
    snap = _read_status()
    state = snap["state"]
    version = snap["version"]
    progress = int(snap["progress"] or 0)
    message = snap["message"] or ""
    if state not in ("checking", "downloading"):
        pending_version = _peek_pending_version()
        if pending_version:
            state = "ready"
            version = pending_version
            progress = 100
            message = ""
    return {
        "state": state,
        "currentVersion": current,
        "version": version,
        "progress": progress,
        "message": message,
        "canInstall": _can_install(),
    }


def _manual_check_worker():
    try:
        result = _query_remote_version()
        if not result["ok"]:
            _write_status(
                state="error",
                message=result["error"] or "check_failed",
                progress=0,
            )
            return
        update = result["update"]
        if not update:
            _write_status(state="uptodate", version="", progress=0, message="")
            return
        version = str(update.get("version") or "")
        _write_status(state="downloading", version=version, progress=0, message="")
        path = _download_setup(
            version,
            update.get("md5"),
            on_progress=lambda pct: _write_status(progress=pct),
        )
        if path:
            _write_status(state="ready", version=version, progress=100, message="")
        else:
            _write_status(state="error", message="download_failed", progress=0)
    except Exception as e:
        print("手动检查更新失败：", e)
        _write_status(state="error", message=str(e), progress=0)


def start_manual_check() -> dict:
    with _status_lock:
        busy = _status["state"] in ("checking", "downloading")
        if not busy:
            _status.update(state="checking", version="", progress=0, message="")
    if not busy:
        threading.Thread(
            target=_manual_check_worker,
            name="manual_update_check",
            daemon=True,
        ).start()
    return get_update_status()


def _discard_pending(setup_path: str):
    for target in (setup_path, _pending_path()):
        try:
            if target and os.path.isfile(target):
                os.remove(target)
        except OSError as e:
            print("清理已安装的更新包失败：", e)


def _ready_setup():
    pending_file = _pending_path()
    if not os.path.isfile(pending_file):
        return None
    try:
        pending = read_json_to_dict(pending_file, True)
    except Exception as e:
        print("读取待安装更新失败：", e)
        return None
    version = str(pending.get("appVersion") or "")
    expected = str(pending.get("md5") or "").strip().lower()
    file_name = pending.get("fileName") or f"{SETUP_PREFIX}{version}.exe"
    path = os.path.join(_updates_dir(), file_name)
    current = _current_app_version()
    if version and current and not versionUtils.largerThan(version, current):
        _discard_pending(path)
        return None
    if not version or not current:
        return None
    if not os.path.isfile(path) or not expected or _file_md5(path) != expected:
        print("待安装更新无效，已忽略", path)
        return None
    return path


def _spawn_setup(args):
    popen_kwargs = {
        "close_fds": True,
        "stdin": subprocess.DEVNULL,
        "stdout": subprocess.DEVNULL,
        "stderr": subprocess.DEVNULL,
    }
    try:
        subprocess.Popen(args, creationflags=_DETACHED_FLAGS, **popen_kwargs)
        return True
    except OSError as e:
        print("脱离作业启动安装包失败，改为普通启动：", e)
    try:
        subprocess.Popen(args, creationflags=subprocess.CREATE_NEW_PROCESS_GROUP, **popen_kwargs)
        return True
    except Exception as e:
        print("启动安装包失败：", e)
        return False


# 有已校验的新安装包时拉起静默安装。调用方必须随后退出当前进程。
def launch_pending_setup(relaunch: bool = True) -> bool:
    if isDev or not getattr(sys, "frozen", False):
        return False
    setup = _ready_setup()
    if not setup:
        return False
    install_dir = os.path.dirname(os.path.abspath(sys.executable))
    args = [
        setup,
        "/VERYSILENT",
        "/SUPPRESSMSGBOXES",
        "/NORESTART",
        f"/DIR={install_dir}",
        f"/PID={os.getpid()}",
    ]
    if not relaunch:
        args.append("/NORELAUNCH=1")
    print("启动安装包进行更新", args)
    return _spawn_setup(args)


# 运行中只下载，不替换正在使用的文件
def update_application(main_pid: int, exe_path: str):
    print("更新检查进程", main_pid, exe_path)
    last_version = check_update()
    if last_version is None:
        return
    _download_setup(str(last_version.get("version")), last_version.get("md5"))


# 退出时安装已下载的新版本。relaunch 为 False 时装完不重新打开
def close_update(relaunch: bool = False) -> bool:
    print("启动关闭后更新")
    return launch_pending_setup(relaunch=relaunch)


# 打开程序前安装已下载的新版本，装完会重新打开
def open_update() -> bool:
    print("启动打开前更新")
    return launch_pending_setup(relaunch=True)


def start():
    parent_pid = os.getpid()
    executable_name = os.path.basename(sys.executable)
    exe_path = sys.executable
    print("开启更新", executable_name, " ", parent_pid, sys.executable)
    update_process = multiprocessing.Process(
        target=update_application,
        args=(parent_pid, exe_path),
        name="update_fat_notes",
    )
    update_process.start()


# 加载最新的版本文件
def load_last_version_file():
    print("Start load_last_version_file...")
    try:
        package_path = os.path.abspath("package.json")
        app_version = "1.0.0"
        if os.path.exists(package_path):
            package_info = read_json_to_dict(package_path, True)
            app_version = package_info.get("version") or "1.0.0"

        current_update_version = "0.0.1"
        update_files_dir = os.path.abspath("update_files")
        if os.path.exists(update_files_dir):
            max_version = "0.0.0"
            for file in os.listdir(update_files_dir):
                if file.endswith(".zip"):
                    try:
                        version_str = file[:-4]
                        if versionUtils.largerThan(version_str, max_version):
                            max_version = version_str
                    except Exception:
                        pass
            if max_version != "0.0.0":
                current_update_version = max_version
                print(f"Found local update version: {current_update_version}")

        base_url = configService.get_server_url()
        url = f"{base_url}/api/v1/updates/check"
        print(f"Checking updates from: {url}")
        params = {
            "app_version": app_version,
            "current_update_version": current_update_version,
        }

        resp = requests.get(url, params=params, timeout=10)
        print(f"Update check response code: {resp.status_code}", params, resp.json())
        if resp.status_code == 200:
            download_url = resp.json().get("data").get("update_url")
            print("Update files download_url: ", download_url)

            if download_url:
                update_files_dir = os.path.abspath("update_files")
                os.makedirs(update_files_dir, exist_ok=True)

                url_path = download_url.split("?")[0]
                file_name = os.path.basename(url_path)
                if not file_name or "." not in file_name:
                    file_name = "update.zip"

                save_path = os.path.join(update_files_dir, file_name)
                download_open_file(download_url, save_path, True)
                unzip(save_path, update_files_dir)
                print(f"Update file downloaded and unzipped to {update_files_dir}")
            else:
                print("No download URL found in update response.")
        else:
            print(f"Update check failed with status: {resp.status_code}, content: {resp.text}")
    except Exception as e:
        print(f"load_last_version_file error: {e}")
