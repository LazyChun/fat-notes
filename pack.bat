@REM ======================================
@REM * @Author: lazychun
@REM * @Date: 2026-09-13 17:41:00
@REM * @Last Modified by:  lazychun
@REM ======================================

@REM Frontend packing
echo web pack start
@REM The call command is used to prevent the console from exiting after executing npm run build
call npm run build
if %ERRORLEVEL% neq 0 (
     echo web pack fail!!
     exit /b 1
)
echo web pack success

@REM Update version information
echo update app version
python ./scripts/pack_version.py
if %ERRORLEVEL% neq 0 (
     echo update version fail!!
     exit /b 1
)
echo version updated


@REM Python packing
echo py pack start
pyinstaller FatNotes.spec --clean --noconfirm
if %ERRORLEVEL% neq 0 (
     echo pack fail!!
     exit /b 1
)
echo pack FatNotes success!!

@REM 把许可证放到安装目录根上，方便用户直接看到
copy /Y LICENSE dist\FatNotes\LICENSE >nul
if %ERRORLEVEL% neq 0 (
     echo copy LICENSE fail!!
     exit /b 1
)

@REM Wrap dist\FatNotes into a single setup exe (manual install / silent update)
echo pack setup start
set "ISCC=%ProgramFiles(x86)%\Inno Setup 6\ISCC.exe"
if not exist "%ISCC%" set "ISCC=%ProgramFiles%\Inno Setup 6\ISCC.exe"
if not exist "%ISCC%" (
     echo Inno Setup 6 not found. Install it from https://jrsoftware.org/isdl.php
     exit /b 1
)
python -c "import json; print(json.load(open('package.json', encoding='utf-8'))['version'])" > "%TEMP%\fatnotes_app_version.txt"
set /p APP_VERSION=<"%TEMP%\fatnotes_app_version.txt"
if "%APP_VERSION%"=="" (
     echo version missing in package.json
     exit /b 1
)
python -c "import pathlib,sys; sys.exit(0 if pathlib.Path(r'installer\FatNotes.iss').read_bytes().startswith(b'\xef\xbb\xbf') else 1)"
if %ERRORLEVEL% neq 0 (
     echo installer\FatNotes.iss must be UTF-8 with BOM, otherwise Chinese setup text is garbled
     exit /b 1
)
"%ISCC%" /DAppVersion=%APP_VERSION% installer\FatNotes.iss
if %ERRORLEVEL% neq 0 (
     echo pack setup fail!!
     exit /b 1
)
echo pack setup success: dist\FatNotes-Setup-%APP_VERSION%.exe

@REM version.json 只写 version 与 md5：仓库根目录和 dist 各一份
echo write release version.json
python ./scripts/pack_release_version.py
if %ERRORLEVEL% neq 0 (
     echo write release version.json fail!!
     exit /b 1
)

echo pack success!!!!!!