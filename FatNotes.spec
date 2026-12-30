# -*- mode: python ; coding: utf-8 -*-
# FatNotes 主程序打包配置（onedir）
# 用法: pyinstaller FatNotes.spec --clean --noconfirm

# 重依赖按需安装，不打入主包（配合 localPyScripts 外置脚本）
EXCLUDES = [
    'torch', 'torchvision', 'torchaudio',
    'paddle', 'paddleocr',
    'opencv-python', 'cv2',
    'onnxruntime', 'scipy', 'matplotlib', 'chromadb',
]

a = Analysis(
    ['src/main.py'],
    pathex=[],
    binaries=[],
    datas=[
        # 前端构建产物（需先执行 npm run build 生成）
        ('dist/static/web', 'dist/static/web'),
        # 多语言文件
        ('src/locales', 'locales'),
        # 窗口 / 任务栏图标（winNative 从 _internal 里加载）
        ('src/assets/app-icon.ico', 'src/assets'),
        # AGPL 要求随分发提供许可证副本
        ('LICENSE', '.'),
    ],
    # 视频播放节点用 tkinter 设置窗口透明度。显式引入后，PyInstaller 才会执行
    # hook-_tkinter，把 init.tcl / tk.tcl 以及 tcl86t.dll、tk86t.dll 打进安装包。
    hiddenimports=[
        'tkinter',
        '_tkinter',
    ],
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=EXCLUDES,
    noarchive=False,
    optimize=0,
)
pyz = PYZ(a.pure)

# 主程序是无控制台窗口。stdio MCP 必须用单独的控制台程序，否则打包后没有标准输入输出。
mcp_a = Analysis(
    ['src/mcp_stdio_server.py'],
    pathex=[],
    binaries=[],
    datas=[],
    hiddenimports=[],
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=EXCLUDES,
    noarchive=False,
    optimize=0,
)
mcp_pyz = PYZ(mcp_a.pure)
mcp_exe = EXE(
    mcp_pyz,
    mcp_a.scripts,
    [],
    exclude_binaries=True,
    name='FatNotesMcp',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=False,
    console=True,
    disable_windowed_traceback=False,
    icon='src/assets/app-icon.ico',
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
)

exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name='FatNotes',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    # 不要压缩引导程序本身。UPX 会改写 exe 资源，资源管理器里的图标会丢成 PyInstaller 默认图标。
    upx=False,
    # 安装后的主程序是窗口程序。console=True 会先弹出黑色控制台，异常时窗口一闪就关。
    console=False,
    disable_windowed_traceback=False,
    icon='src/assets/app-icon.ico',
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
)
coll = COLLECT(
    exe,
    a.binaries,
    a.datas,
    mcp_exe,
    mcp_a.binaries,
    mcp_a.datas,
    strip=False,
    upx=True,
    # UPX 压缩 Tcl/Tk 动态库后，打包程序里 tkinter 会无法初始化。
    upx_exclude=['tcl86t.dll', 'tk86t.dll', '_tkinter.pyd'],
    name='FatNotes',
)
