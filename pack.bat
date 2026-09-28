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
     exit /b 0
)
echo web pack success

@REM Update version information
echo update app version
python ./scripts/pack_version.py
if %ERRORLEVEL% neq 0 (
     echo update version fail!!
     exit /b 0
)
echo version updated


@REM Python packing  
echo py pack start
pyinstaller --add-data dist/static/web;./dist/static/web --add-data src/locales;locales --name FatNotes ./src/main.py --clean --noconfirm --exclude-module torch --exclude-module torchvision --exclude-module torchaudio --exclude-module paddle --exclude-module paddleocr --exclude-module opencv-python --exclude-module cv2 --exclude-module onnxruntime --exclude-module scipy --exclude-module matplotlib --exclude-module chromadb
if %ERRORLEVEL% neq 0 (
     echo pack fail!!
     exit /b 0
)
echo pack FatNotes success!!

@REM Update program packing
pyinstaller --onefile --name update ./src/update.py --clean --noconfirm
if %ERRORLEVEL% neq 0 (
     echo pack update.exe fail!!
     exit /b 0
)
echo pack update.exe success!!

@REM Add update program to the package
echo add update.exe to FatNotes
python ./scripts/pack_update.py
if %ERRORLEVEL% neq 0 (
     echo add update.exe to FatNotes fail!!
     exit /b 0
)
echo update.exe added

echo pack success!!!!!!