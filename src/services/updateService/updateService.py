import multiprocessing
import requests
import os
import sys
import subprocess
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
    try:
        version = read_json_to_dict(web_path("version.json"))
        return str(version.get("version") or "")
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


# 检查是否需要更新。需要更新时返回远程版本信息，否则返回 None
def check_update():
    try:
        print("检查更新")
        current = _current_app_version()
        if not current:
            return None
        version_resp = requests.get(configService.get_remote_version_url(), timeout=15)
        version_resp.raise_for_status()
        version_resp.encoding = "utf-8"
        last_version = version_resp.json()
        remote_version = last_version.get("version")
        if not remote_version:
            return None
        if versionUtils.largerThan(str(remote_version), current):
            return last_version
        return None
    except Exception as e:
        print("检查更新失败：", e)
        return None


def _download_setup(version: str, expected_md5):
    if not expected_md5:
        print("更新信息缺少 md5，已跳过下载")
        return None
    expected = str(expected_md5).strip().lower()
    dest = _setup_path(version)
    if os.path.isfile(dest) and _file_md5(dest) == expected:
        _write_pending(version, expected, os.path.basename(dest))
        print("本地安装包已校验通过", dest)
        return dest

    url = configService.get_remote_last_app_setup_url(version)
    part = dest + ".part"
    print("下载安装包", url)
    try:
        with requests.get(url, stream=True, timeout=(15, 120)) as resp:
            resp.raise_for_status()
            with open(part, "wb") as handle:
                for chunk in resp.iter_content(chunk_size=256 * 1024):
                    if chunk:
                        handle.write(chunk)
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
    return dest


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
