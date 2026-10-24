# -*- coding: utf-8 -*-
"""Windows 原生窗口行为 (VSCode 同款):

- WS_THICKFRAME | WS_SYSMENU | WS_MINIMIZEBOX | WS_MAXIMIZEBOX, 去掉 WS_CAPTION
  -> 任务栏图标点击可最小化/还原、Aero Snap、原生隐形边框 resize、1px 边框、无标题栏
- WM_GETMINMAXINFO -> 最大化/贴边时客户区正好贴合工作区, 边框厚度藏到屏幕外
- WM_NCCALCSIZE -> 裁掉顶部非客户区边框 (否则 DWM 把 7px 顶边框画成可见白条;
  代价: 上边缘无法拖拽 resize, 其余 7 个方向正常)
- WebView2 IsNonClientRegionSupportEnabled + CSS -webkit-app-region:drag
  -> 标题栏原生拖拽移动、双击最大化/还原、最大化后拖拽自动还原、右键系统菜单

注意: 不要对该方案做 WM_NCCALCSIZE=0 的"纯无边框"改造 —— WebView2 的输入窗口
(Chrome_WidgetWin_1) 在 msedgewebview2.exe 进程中, 无法跨进程子类化, 边框 resize
会因此失效。保留原生边框即可免费获得全部原生行为。
"""
import sys
import os
import ctypes
from ctypes import wintypes

_DEBUG = bool(os.environ.get("WINNATIVE_DEBUG"))
_DEBUG_LOG = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "_winnative_debug.log")


def _dbg(msg):
    if not _DEBUG:
        return
    line = f"[winNative] {msg}"
    print(line, flush=True)
    try:
        with open(_DEBUG_LOG, "a", encoding="utf-8") as f:
            f.write(line + "\n")
    except Exception:
        pass

if sys.platform == "win32":
    # 先导入 winforms 平台 (内部执行 clr.AddReference), 才能 from System import ...
    from webview.platforms.winforms import BrowserView
    from System import Action

user32 = ctypes.windll.user32 if sys.platform == "win32" else None

GWL_STYLE = -16
GWL_WNDPROC = -4
WS_THICKFRAME = 0x00040000
WS_SYSMENU = 0x00080000
WS_MINIMIZEBOX = 0x00020000
WS_MAXIMIZEBOX = 0x00010000
WS_CAPTION = 0x00C00000
SWP_NOMOVE = 0x0002
SWP_NOSIZE = 0x0001
SWP_NOZORDER = 0x0004
SWP_FRAMECHANGED = 0x0020
WM_GETMINMAXINFO = 0x0024
WM_WINDOWPOSCHANGING = 0x0046
WM_NCCALCSIZE = 0x0083
SM_CXSIZEFRAME = 32
SM_CYSIZEFRAME = 33
SM_CXPADDEDBORDER = 92
SM_CXICON = 11
SM_CXSMICON = 49
SW_MAXIMIZE = 3
SW_RESTORE = 9
SW_MINIMIZE = 6
WM_SETICON = 0x0080
ICON_SMALL = 0
ICON_BIG = 1
IMAGE_ICON = 1
LR_LOADFROMFILE = 0x0010

WNDPROC = ctypes.WINFUNCTYPE(
    ctypes.c_longlong, wintypes.HWND, ctypes.c_uint, wintypes.WPARAM, wintypes.LPARAM
)

# 64 位下必须声明签名, 否则指针被截断为 int32 导致 CallWindowProcW 访问冲突
if sys.platform == "win32":
    user32.SetWindowLongPtrW.restype = ctypes.c_longlong
    user32.SetWindowLongPtrW.argtypes = [wintypes.HWND, ctypes.c_int, ctypes.c_void_p]
    user32.CallWindowProcW.restype = ctypes.c_longlong
    user32.CallWindowProcW.argtypes = [
        ctypes.c_void_p, wintypes.HWND, ctypes.c_uint, wintypes.WPARAM, wintypes.LPARAM,
    ]
    user32.GetWindowLongW.restype = ctypes.c_long
    user32.GetWindowLongW.argtypes = [wintypes.HWND, ctypes.c_int]
    user32.GetDpiForWindow.restype = wintypes.UINT
    user32.GetDpiForWindow.argtypes = [wintypes.HWND]
    user32.GetSystemMetricsForDpi.restype = ctypes.c_int
    user32.GetSystemMetricsForDpi.argtypes = [ctypes.c_int, wintypes.UINT]
    user32.SetWindowLongW.restype = ctypes.c_long
    user32.SetWindowLongW.argtypes = [wintypes.HWND, ctypes.c_int, ctypes.c_long]
    # 独立函数原型, 不要改写 user32.SendMessageW.argtypes, 否则会破坏 pywebview - AgentCode
    _LoadImageW = ctypes.WINFUNCTYPE(
        ctypes.c_void_p,
        ctypes.c_void_p, wintypes.LPCWSTR, ctypes.c_uint,
        ctypes.c_int, ctypes.c_int, ctypes.c_uint,
    )(("LoadImageW", user32))
    _SendMessageW = ctypes.WINFUNCTYPE(
        ctypes.c_ssize_t,
        ctypes.c_void_p, ctypes.c_uint, ctypes.c_size_t, ctypes.c_void_p,
    )(("SendMessageW", user32))
    _SetAppUserModelID = ctypes.WINFUNCTYPE(
        ctypes.HRESULT, wintypes.LPCWSTR
    )(("SetCurrentProcessExplicitAppUserModelID", ctypes.windll.shell32))
else:
    _LoadImageW = None
    _SendMessageW = None
    _SetAppUserModelID = None


class _MINMAXINFO(ctypes.Structure):
    _fields_ = [
        ("ptReserved", wintypes.POINT),
        ("ptMaxSize", wintypes.POINT),
        ("ptMaxPosition", wintypes.POINT),
        ("ptMinTrackSize", wintypes.POINT),
        ("ptMaxTrackSize", wintypes.POINT),
    ]


class _MONITORINFO(ctypes.Structure):
    _fields_ = [
        ("cbSize", wintypes.DWORD),
        ("rcMonitor", wintypes.RECT),
        ("rcWork", wintypes.RECT),
        ("dwFlags", wintypes.DWORD),
    ]


class _WINDOWPOS(ctypes.Structure):
    _fields_ = [
        ("hwnd", wintypes.HWND),
        ("hwndInsertAfter", wintypes.HWND),
        ("x", ctypes.c_int),
        ("y", ctypes.c_int),
        ("cx", ctypes.c_int),
        ("cy", ctypes.c_int),
        ("flags", wintypes.UINT),
    ]


class _NCCALCPARAMS(ctypes.Structure):
    _fields_ = [
        ("rgrc", wintypes.RECT * 3),
        ("lppos", ctypes.POINTER(_WINDOWPOS)),
    ]


# 保存窗口过程引用, 防止被 GC 回收
_old_procs = {}
_new_procs = {}
# 大屏展示中的窗口。这些窗口最大化时铺满整个显示器（含任务栏）
_presentation_hwnds = set()
_presentation_was_zoomed = {}
# 保存 HICON, 防止被回收后任务栏图标变回默认 - AgentCode
_icon_handles = []


def _frame_border(hwnd):
    """单边框厚度估算 (含不可见 padding), 失败时退回 7px"""
    try:
        dpi = user32.GetDpiForWindow(hwnd)
        fx = user32.GetSystemMetricsForDpi(SM_CXSIZEFRAME, dpi) + user32.GetSystemMetricsForDpi(
            SM_CXPADDEDBORDER, dpi
        )
        fy = user32.GetSystemMetricsForDpi(SM_CYSIZEFRAME, dpi) + user32.GetSystemMetricsForDpi(
            SM_CXPADDEDBORDER, dpi
        )
        return fx, fy
    except Exception:
        return 7, 7


def _nc_border(hwnd):
    """实测非客户区厚度, 返回 (左右, 上, 下)。顶部被 WM_NCCALCSIZE 裁为 0,
    因此垂直差值全部是下边框"""
    try:
        wr = wintypes.RECT()
        cr = wintypes.RECT()
        user32.GetWindowRect(hwnd, ctypes.byref(wr))
        user32.GetClientRect(hwnd, ctypes.byref(cr))
        cli_w, cli_h = cr.right - cr.left, cr.bottom - cr.top
        fx = ((wr.right - wr.left) - cli_w) // 2
        fy = (wr.bottom - wr.top) - cli_h  # top=0, 垂直差值全为下边框
        # 最小化等瞬态下客户区为 0, 测量值失真, 仅接受合理范围
        if cli_w > 100 and cli_h > 100 and 0 < fx <= 32 and 0 < fy <= 32:
            return fx, 0, fy
    except Exception:
        pass
    fx, fy = _frame_border(hwnd)
    return fx, 0, fy


def _make_proc(hwnd):
    def proc(h, msg, w, l):
        old = _old_procs.get(hwnd)
        if msg == WM_NCCALCSIZE and w:
            # wParam=TRUE: rgrc[0] 进参为窗口矩形, 默认处理后变为客户矩形(四边各裁边框)
            # 先走默认拿到左右/下边框的精确裁剪, 再把客户区顶部还原到窗口顶 -> 裁掉顶部可见边框
            # (顶部保留非客户区时 DWM 会把这 7px 画成可见白条; 代价: 失去上边缘拖拽 resize)
            top = _NCCALCPARAMS.from_address(l).rgrc[0].top
            res = user32.CallWindowProcW(old, h, msg, w, l)
            _NCCALCPARAMS.from_address(l).rgrc[0].top = top
            return res
        if msg == WM_GETMINMAXINFO:
            # 先走默认处理 (WinForms 会在此应用 MinimumSize -> ptMinTrackSize)
            res = user32.CallWindowProcW(old, h, msg, w, l)
            hmon = user32.MonitorFromWindow(h, 2)
            mi = _MONITORINFO()
            mi.cbSize = ctypes.sizeof(_MONITORINFO)
            if user32.GetMonitorInfoW(hmon, ctypes.byref(mi)):
                fx, ftop, fbot = _nc_border(h)
                mmi = _MINMAXINFO.from_address(l)
                if int(hwnd) in _presentation_hwnds:
                    # 大屏模式盖住整个显示器，任务栏一并遮住
                    mon_w = mi.rcMonitor.right - mi.rcMonitor.left
                    mon_h = mi.rcMonitor.bottom - mi.rcMonitor.top
                    mmi.ptMaxPosition.x = -fx
                    mmi.ptMaxPosition.y = -ftop
                    mmi.ptMaxSize.x = mon_w + 2 * fx
                    mmi.ptMaxSize.y = mon_h + ftop + fbot
                    mmi.ptMaxTrackSize.x = mmi.ptMaxSize.x
                    mmi.ptMaxTrackSize.y = mmi.ptMaxSize.y
                else:
                    # 边框厚度藏到屏幕外, 客户区正好 = 工作区
                    mmi.ptMaxPosition.x = mi.rcWork.left - mi.rcMonitor.left - fx
                    mmi.ptMaxPosition.y = mi.rcWork.top - mi.rcMonitor.top - ftop
                    mmi.ptMaxSize.x = (mi.rcWork.right - mi.rcWork.left) + 2 * fx
                    mmi.ptMaxSize.y = (mi.rcWork.bottom - mi.rcWork.top) + ftop + fbot
                _dbg(
                    f"MINMAXINFO fx={fx} ftop={ftop} fbot={fbot} "
                    f"maxPos=({mmi.ptMaxPosition.x},{mmi.ptMaxPosition.y}) "
                    f"maxSize=({mmi.ptMaxSize.x},{mmi.ptMaxSize.y})"
                )
            return res
        if msg == WM_WINDOWPOSCHANGING:
            wp = _WINDOWPOS.from_address(l)
            if (
                not (wp.flags & SWP_NOSIZE)
                and wp.cx > 0
                and wp.cy > 0
                and not user32.IsZoomed(hwnd)
                and not user32.IsIconic(hwnd)
            ):
                # WinForms bug: 从最大化/最小化还原后, 把窗口重设为"当前客户区大小",
                # 每轮丢失 2x 边框厚度。特征: 目标尺寸 == 当前客户区 且 比当前窗口小 -> 取消
                wr = wintypes.RECT()
                cr = wintypes.RECT()
                user32.GetWindowRect(hwnd, ctypes.byref(wr))
                user32.GetClientRect(hwnd, ctypes.byref(cr))
                win_w, win_h = wr.right - wr.left, wr.bottom - wr.top
                cli_w, cli_h = cr.right - cr.left, cr.bottom - cr.top
                if wp.cx == cli_w and wp.cy == cli_h and wp.cx < win_w and wp.cy < win_h:
                    _dbg(f"cancel rogue resize {wp.cx}x{wp.cy} (win={win_w}x{win_h})")
                    wp.flags |= SWP_NOSIZE
        return user32.CallWindowProcW(old, h, msg, w, l)

    return WNDPROC(proc)


def get_hwnd(window_uid):
    """获取 pywebview 窗口的 Win32 句柄 (单窗口应用找不到 uid 时兜底用唯一实例)"""
    # 方式1: 从 BrowserView.instances 获取
    try:
        instance = BrowserView.instances.get(window_uid)
        if instance is None and len(BrowserView.instances) == 1:
            instance = next(iter(BrowserView.instances.values()))
        if instance:
            return instance.Handle.ToInt32()
    except Exception as e:
        print(f"winNative.get_hwnd via BrowserView failed: {e}")
    
    # 方式2: 通过窗口标题查找 (Bottle 线程中 webview.windows 可能不可用)
    try:
        def find_by_title(title):
            result = []
            def callback(hwnd, lparam):
                buf = ctypes.create_unicode_buffer(256)
                if user32.GetWindowTextW(hwnd, buf, 256):
                    if title in buf.value:
                        result.append(hwnd)
                return True
            user32.EnumWindows(ctypes.WINFUNCTYPE(ctypes.c_bool, wintypes.HWND, ctypes.c_void_p)(callback), None)
            return result
        
        handles = find_by_title("FatNotes")
        if handles:
            return handles[0]
    except Exception as e:
        print(f"winNative.get_hwnd via EnumWindows failed: {e}")
    
    return None


def is_maximized(hwnd):
    return bool(user32.IsZoomed(hwnd)) if hwnd else False


def is_minimized(hwnd):
    return bool(user32.IsIconic(hwnd)) if hwnd else False


def maximize(hwnd):
    if hwnd:
        user32.ShowWindow(hwnd, SW_MAXIMIZE)


def restore(hwnd):
    if hwnd:
        user32.ShowWindow(hwnd, SW_RESTORE)


def minimize(hwnd):
    if hwnd:
        user32.ShowWindow(hwnd, SW_MINIMIZE)


def enter_presentation(hwnd):
    """进入大屏：窗口最大化并铺满当前显示器。"""
    if not hwnd or user32 is None:
        return False
    key = int(hwnd)
    if key in _presentation_hwnds:
        return True
    _presentation_was_zoomed[key] = bool(user32.IsZoomed(key))
    _presentation_hwnds.add(key)
    # 已经最大化时先还原，再最大化，MINMAXINFO 才会按显示器尺寸重算
    if user32.IsZoomed(key):
        user32.ShowWindow(key, SW_RESTORE)
    user32.ShowWindow(key, SW_MAXIMIZE)
    return True


def exit_presentation(hwnd):
    """退出大屏，回到进入前的最大化或还原状态。"""
    if not hwnd or user32 is None:
        return False
    key = int(hwnd)
    if key not in _presentation_hwnds:
        return True
    was_zoomed = _presentation_was_zoomed.pop(key, False)
    _presentation_hwnds.discard(key)
    user32.ShowWindow(key, SW_RESTORE)
    if was_zoomed:
        user32.ShowWindow(key, SW_MAXIMIZE)
    return True


def _app_icon_path():
    # 解析窗口/任务栏图标路径（开发源码或 PyInstaller 打包目录） - AgentCode
    here = os.path.dirname(os.path.abspath(__file__))
    candidates = [
        os.path.normpath(os.path.join(here, "..", "assets", "app-icon.ico")),
    ]
    if getattr(sys, "frozen", False):
        meipass = getattr(sys, "_MEIPASS", None)
        if meipass:
            candidates.append(os.path.join(meipass, "src", "assets", "app-icon.ico"))
            candidates.append(os.path.join(meipass, "assets", "app-icon.ico"))
        exe_dir = os.path.dirname(sys.executable)
        candidates.append(os.path.join(exe_dir, "_internal", "src", "assets", "app-icon.ico"))
        candidates.append(os.path.join(exe_dir, "src", "assets", "app-icon.ico"))
    for path in candidates:
        if os.path.isfile(path):
            return path
    return None


def _icon_px(hwnd, small=False):
    # 按窗口 DPI 取系统图标边长, 避免高分屏仍加载 32px 显得偏小 - AgentCode
    fallback = 16 if small else 32
    try:
        dpi = user32.GetDpiForWindow(hwnd) or 96
        metric = SM_CXSMICON if small else SM_CXICON
        px = int(user32.GetSystemMetricsForDpi(metric, dpi) or 0)
        if px > 0:
            return px
    except Exception:
        pass
    return fallback


def _set_window_icon(instance, hwnd):
    # 覆盖 pywebview 从 python.exe 抽出的默认图标, 更新任务栏/Alt-Tab - AgentCode
    icon_path = _app_icon_path()
    if not icon_path or _LoadImageW is None or _SendMessageW is None:
        print("[winNative] app icon not found")
        return

    try:
        cx_big = max(32, _icon_px(hwnd, small=False))
        cx_small = max(16, _icon_px(hwnd, small=True))
        hicon_big = _LoadImageW(None, icon_path, IMAGE_ICON, cx_big, cx_big, LR_LOADFROMFILE)
        hicon_small = _LoadImageW(None, icon_path, IMAGE_ICON, cx_small, cx_small, LR_LOADFROMFILE)
        if hicon_big:
            _icon_handles.append(hicon_big)
            _SendMessageW(hwnd, WM_SETICON, ICON_BIG, hicon_big)
        if hicon_small:
            _icon_handles.append(hicon_small)
            _SendMessageW(hwnd, WM_SETICON, ICON_SMALL, hicon_small)
    except Exception as e:
        print(f"[winNative] WM_SETICON failed: {e}")


def _enable_non_client_region_support(instance):
    """在 UI 线程开启 WebView2 非客户区支持 (CSS app-region 生效)"""

    def _set():
        try:
            instance.browser.webview.CoreWebView2.Settings.IsNonClientRegionSupportEnabled = True
            print("[winNative] IsNonClientRegionSupportEnabled = True")
        except Exception as e:
            print(f"[winNative] set IsNonClientRegionSupportEnabled failed: {e}")

    try:
        instance.Invoke(Action(_set))
    except Exception as e:
        print(f"[winNative] invoke failed: {e}")


def prepare():
    # 窗口创建前设置独立 AppUserModelID, 避免任务栏沿用 python.exe 图标 - AgentCode
    if sys.platform != "win32" or _SetAppUserModelID is None:
        return
    try:
        _SetAppUserModelID("FatNotes.App")
    except Exception as e:
        print(f"[winNative] SetCurrentProcessExplicitAppUserModelID failed: {e}")


def apply(window, subclass=True):
    """在窗口 shown 后调用: 应用原生窗口样式 + WebView2 非客户区支持"""
    if sys.platform != "win32":
        return
    try:
        instance = BrowserView.instances[window.uid]
        hwnd = instance.Handle.ToInt32()

        style = user32.GetWindowLongW(hwnd, GWL_STYLE)
        style |= WS_THICKFRAME | WS_SYSMENU | WS_MINIMIZEBOX | WS_MAXIMIZEBOX
        style &= ~WS_CAPTION
        user32.SetWindowLongW(hwnd, GWL_STYLE, style)

        if subclass:
            # 子类化顶层窗口, 处理 WM_GETMINMAXINFO / WM_WINDOWPOSCHANGING / WM_NCCALCSIZE
            # 必须在 FRAMECHANGED 之前安装, 首次非客户区计算才会走我们的 proc (裁掉顶部边框)
            cb = _make_proc(hwnd)
            _new_procs[hwnd] = cb
            old = user32.SetWindowLongPtrW(hwnd, GWL_WNDPROC, ctypes.cast(cb, ctypes.c_void_p))
            _old_procs[hwnd] = old

        user32.SetWindowPos(
            hwnd, None, 0, 0, 0, 0,
            SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_FRAMECHANGED,
        )

        # FRAMECHANGED 之后再设图标, 避免原生样式刷新把图标打回 python.exe - AgentCode
        try:
            _set_window_icon(instance, hwnd)
        except Exception as e:
            print(f"[winNative] set window icon failed: {e}")

        # 尽早订阅 CoreWebView2 就绪事件, 在首次导航提交前开启非客户区支持
        def on_core_ready(sender, args):
            try:
                sender.CoreWebView2.Settings.IsNonClientRegionSupportEnabled = True
                print("[winNative] IsNonClientRegionSupportEnabled set in CoreWebView2InitializationCompleted")
            except Exception as e:
                print(f"[winNative] set in core_ready failed: {e}")

        try:
            instance.browser.webview.CoreWebView2InitializationCompleted += on_core_ready
        except Exception as e:
            print(f"[winNative] subscribe core_ready failed: {e}")

        # 已经初始化完成则直接设置
        _enable_non_client_region_support(instance)
    except Exception as e:
        print(f"[winNative] apply failed: {e}")
