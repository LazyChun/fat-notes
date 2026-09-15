
import os
import psutil
import platform

# 获取当前电脑最大线程数
def get_max_threads():
    """
    获取当前电脑支持的最大线程数
    
    Returns:
        int: 系统CPU核心数，如果无法获取则返回1
    """
    try:
        # 获取系统CPU核心数
        cpu_count = os.cpu_count()
        # 如果获取失败，返回默认值1
        return cpu_count if cpu_count is not None else 1
    except Exception:
        # 异常情况下返回默认值1
        return 1

# 获取当前电脑可用线程数 未被占用的线程
def get_max_aviable_threads():
    """
    获取当前电脑可用的线程数（未被占用的线程）
    
    Returns:
        int: 可用线程数，基于CPU使用率计算
    """
    try:
        # 获取总CPU核心数
        total_cores = get_max_threads()
        
        # 获取当前CPU使用率（百分比）
        cpu_percent = psutil.cpu_percent(interval=0.1)
        
        # 计算可用线程数
        # 假设每个核心的使用率代表该核心的繁忙程度
        # 可用线程数 = 总核心数 * (1 - CPU使用率/100)
        available_threads = int(total_cores * (1 - cpu_percent / 100))
        
        # 确保至少返回1个可用线程
        return max(1, available_threads)
        
    except Exception:
        # 异常情况下返回1个可用线程
        return 1

def get_installed_browsers():
    """
    获取系统已安装的浏览器列表
    Returns:
        list: 浏览器名称列表, e.g. ["Chrome", "Edge", "Firefox"]
    """
    browsers = []
    system = platform.system()
    
    if system == "Windows":
        import winreg
        try:
            # 检查 HKEY_LOCAL_MACHINE
            with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\Clients\StartMenuInternet") as key:
                try:
                    i = 0
                    while True:
                        subkey_name = winreg.EnumKey(key, i)
                        try:
                            with winreg.OpenKey(key, subkey_name) as subkey:
                                name, _ = winreg.QueryValueEx(subkey, None)
                                browsers.append(name)
                        except WindowsError:
                            pass
                        i += 1
                except WindowsError:
                    pass
        except WindowsError:
            pass

        try:
            # 检查 HKEY_CURRENT_USER
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"SOFTWARE\Clients\StartMenuInternet") as key:
                try:
                    i = 0
                    while True:
                        subkey_name = winreg.EnumKey(key, i)
                        try:
                            with winreg.OpenKey(key, subkey_name) as subkey:
                                name, _ = winreg.QueryValueEx(subkey, None)
                                if name not in browsers:
                                    browsers.append(name)
                        except WindowsError:
                            pass
                        i += 1
                except WindowsError:
                    pass
        except WindowsError:
            pass
            
    # 简单的名称映射和过滤
    result = []
    for b in browsers:
        lower_b = b.lower()
        if "chrome" in lower_b:
            if "Chrome" not in result: result.append("Chrome")
        elif "edge" in lower_b:
            if "Edge" not in result: result.append("Edge")
        elif "firefox" in lower_b:
            if "Firefox" not in result: result.append("Firefox")
    
    # 默认添加一些常见浏览器，如果检测失败
    if not result:
        # 尝试通过路径检测
        if system == "Windows":
            if os.path.exists(r"C:\Program Files\Google\Chrome\Application\chrome.exe") or \
               os.path.exists(r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"):
                if "Chrome" not in result: result.append("Chrome")
            if os.path.exists(r"C:\Program Files\Mozilla Firefox\firefox.exe") or \
               os.path.exists(r"C:\Program Files (x86)\Mozilla Firefox\firefox.exe"):
                if "Firefox" not in result: result.append("Firefox")
            if os.path.exists(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"):
                if "Edge" not in result: result.append("Edge")

    return result
