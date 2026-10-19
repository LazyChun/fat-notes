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

@REM Update program packing
pyinstaller update.spec --clean --noconfirm
if %ERRORLEVEL% neq 0 (
     echo pack update.exe fail!!
     exit /b 1
)
echo pack update.exe success!!

@REM Add update program to the package
echo add update.exe to FatNotes
python ./scripts/pack_update.py
if %ERRORLEVEL% neq 0 (
     echo add update.exe to FatNotes fail!!
     exit /b 1
)
echo update.exe added

echo pack success!!!!!!