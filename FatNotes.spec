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
    ],
    hiddenimports=[],
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=EXCLUDES,
    noarchive=False,
    optimize=0,
)
pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name='FatNotes',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,
    console=True,
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
)
coll = COLLECT(
    exe,
    a.binaries,
    a.datas,
    strip=False,
    upx=True,
    upx_exclude=[],
    name='FatNotes',
)
