; FatNotes 安装包
; 本文件必须保存为 UTF-8 with BOM。无 BOM 时 Inno Setup 6.2 按系统 ANSI（中文 Windows 为 GBK）解析，安装界面里的中文会乱码。
; 用户双击：安装界面
; 程序拉起：FatNotes-Setup-x.exe /VERYSILENT /SUPPRESSMSGBOXES /NORESTART /DIR="<安装目录>" /PID=<主进程号>
; 退出时更新且不要重新打开：再加 /NORELAUNCH=1
; 编译：ISCC.exe /DAppVersion=1.0.0 installer\FatNotes.iss

#ifndef AppVersion
  #define AppVersion "1.0.0"
#endif

[Setup]
AppId={{A7B3E1C4-9F2D-4C6A-8E15-2D4F6A8B0C31}}
AppName=FatNotes
AppVersion={#AppVersion}
AppPublisher=FatNotes
AppCopyright=Copyright (C) 2026 lazychun
LicenseFile=..\LICENSE
; 程序放在 app 子目录，避免盖住同级的 config.json 和 updates
DefaultDirName={localappdata}\FatNotes\app
UsePreviousAppDir=yes
; 默认 auto：注册表里已有安装记录时会跳过目录页，重装就改不了位置
DisableDirPage=no
AlwaysShowDirOnReadyPage=yes
DisableWelcomePage=yes
DisableProgramGroupPage=yes
OutputDir=..\dist
OutputBaseFilename=FatNotes-Setup-{#AppVersion}
Compression=lzma2
SolidCompression=yes
ArchitecturesAllowed=x64
ArchitecturesInstallIn64BitMode=x64
; 装到用户目录，静默更新不弹 UAC
PrivilegesRequired=lowest
; 主程序和 multiprocessing 拉起的子进程都占用 FatNotes.exe。
; 只请求关闭时 pywebview 经常不退出，替换 exe 会报 DeleteFile 错误 5（拒绝访问）。
CloseApplications=force
RestartApplications=no
UninstallDisplayIcon={app}\FatNotes.exe
; 安装包 exe 在资源管理器里显示的图标
SetupIconFile=..\src\assets\app-icon.ico
WizardStyle=modern

[Languages]
Name: "chinesesimp"; MessagesFile: "ChineseSimplified.isl"

; [Code] 的字符串字面量不能写中文，提示语放这里
[CustomMessages]
AppStillRunning=FatNotes 仍在运行，安装已取消。请先退出程序再安装。
CloseAppPrompt=FatNotes 正在运行。继续安装会先关闭它，未保存的内容会丢失。是否立即关闭？
CloseAppFailed=无法关闭正在运行的 FatNotes，安装已取消。请先退出程序再安装。

[Files]
Source: "..\dist\FatNotes\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

; 清掉上一版残留的扩展模块，避免新旧文件混在一起
[InstallDelete]
Type: filesandordirs; Name: "{app}\_internal"

[Tasks]
Name: "desktopicon"; Description: "创建桌面快捷方式"; Flags: checkedonce

[Icons]
Name: "{autoprograms}\FatNotes"; Filename: "{app}\FatNotes.exe"
Name: "{autodesktop}\FatNotes"; Filename: "{app}\FatNotes.exe"; Tasks: desktopicon

[Run]
; 手动安装：完成页上的启动勾选
Filename: "{app}\FatNotes.exe"; Description: "启动 FatNotes"; Flags: nowait postinstall skipifsilent
; 静默更新：装完重新打开。/NORELAUNCH=1 时不打开
Filename: "{app}\FatNotes.exe"; Flags: nowait skipifnotsilent; Check: ShouldRelaunch

[Code]
const
  SYNCHRONIZE = $00100000;
  WAIT_TIMEOUT = $00000102;
  { 列出占用目标目录里 FatNotes.exe 的进程号。命令行已按 powershell -Command 转义，且不含花括号 }
  QueryDestProcs = 'Get-CimInstance Win32_Process -Filter (\"Name=''FatNotes.exe'' and ExecutablePath=''\" + $env:FATNOTES_SETUP_DEST.Replace(''\'',''\\'') + \"''\") | Select-Object -ExpandProperty ProcessId | Set-Content -LiteralPath $env:FATNOTES_SETUP_FLAG -Encoding ascii';

function OpenProcess(dwDesiredAccess: DWORD; bInheritHandle: Boolean; dwProcessId: DWORD): THandle;
  external 'OpenProcess@kernel32.dll stdcall';
function WaitForSingleObject(hHandle: THandle; dwMilliseconds: DWORD): DWORD;
  external 'WaitForSingleObject@kernel32.dll stdcall';
function CloseHandle(hObject: THandle): Boolean;
  external 'CloseHandle@kernel32.dll stdcall';
function SetEnvironmentVariable(lpName, lpValue: String): Boolean;
  external 'SetEnvironmentVariableW@kernel32.dll stdcall';

function ShouldRelaunch: Boolean;
begin
  Result := ExpandConstant('{param:NORELAUNCH|0}') <> '1';
end;

function ExecPowerShell(const Command: String): Boolean;
var
  ResultCode: Integer;
begin
  Result := Exec(
    ExpandConstant('{sys}\WindowsPowerShell\v1.0\powershell.exe'),
    '-NoProfile -ExecutionPolicy Bypass -Command "' + Command + '"',
    '', SW_HIDE, ewWaitUntilTerminated, ResultCode) and (ResultCode = 0);
end;

function IsPid(const S: String): Boolean;
var
  I: Integer;
begin
  Result := S <> '';
  for I := 1 to Length(S) do
    if (S[I] < '0') or (S[I] > '9') then
    begin
      Result := False;
      Exit;
    end;
end;

{ 目标目录里正在运行的 FatNotes.exe。换了安装目录时不关闭别的副本 }
function QueryDestPids(var Pids: TArrayOfString): Boolean;
var
  ListFile: String;
  I: Integer;
begin
  SetArrayLength(Pids, 0);
  Result := False;
  if not FileExists(ExpandConstant('{app}\FatNotes.exe')) then
    Exit;
  ListFile := ExpandConstant('{tmp}\fatnotes-pids.txt');
  SetEnvironmentVariable('FATNOTES_SETUP_DEST', ExpandConstant('{app}\FatNotes.exe'));
  SetEnvironmentVariable('FATNOTES_SETUP_FLAG', ListFile);
  DeleteFile(ListFile);
  if not ExecPowerShell(QueryDestProcs) then
    Exit;
  if FileExists(ListFile) then
    LoadStringsFromFile(ListFile, Pids);
  DeleteFile(ListFile);
  for I := 0 to GetArrayLength(Pids) - 1 do
    if IsPid(Trim(Pids[I])) then
    begin
      Result := True;
      Exit;
    end;
end;

procedure KillPids(const Pids: TArrayOfString);
var
  I, ResultCode: Integer;
  Pid: String;
begin
  for I := 0 to GetArrayLength(Pids) - 1 do
  begin
    Pid := Trim(Pids[I]);
    if not IsPid(Pid) then
      Continue;
    { 不用 /T：静默更新时安装包可能仍挂在主进程下面，/T 会把安装包一起杀掉 }
    Exec(ExpandConstant('{sys}\taskkill.exe'), '/F /PID ' + Pid, '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
  end;
end;

{ 静默更新先等主进程自己退出，再清掉仍占用 exe 的子进程。手动安装则询问后关闭 }
function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  Pid: DWORD;
  ProcessHandle: THandle;
  Pids: TArrayOfString;
  I: Integer;
  StillRunning: Boolean;
begin
  Result := '';
  Pid := StrToIntDef(ExpandConstant('{param:PID|0}'), 0);
  if Pid <> 0 then
  begin
    ProcessHandle := OpenProcess(SYNCHRONIZE, False, Pid);
    if ProcessHandle <> 0 then
    begin
      try
        if WaitForSingleObject(ProcessHandle, 60000) = WAIT_TIMEOUT then
        begin
          Result := CustomMessage('AppStillRunning');
          Exit;
        end;
      finally
        CloseHandle(ProcessHandle);
      end;
    end;
  end;

  if not QueryDestPids(Pids) then
    Exit;
  if not WizardSilent then
  begin
    if MsgBox(CustomMessage('CloseAppPrompt'), mbConfirmation, MB_YESNO) <> IDYES then
    begin
      Result := CustomMessage('AppStillRunning');
      Exit;
    end;
  end;

  StillRunning := True;
  I := 0;
  while StillRunning and (I < 10) do
  begin
    KillPids(Pids);
    Sleep(400);
    StillRunning := QueryDestPids(Pids);
    I := I + 1;
  end;
  if StillRunning then
    Result := CustomMessage('CloseAppFailed');
end;
