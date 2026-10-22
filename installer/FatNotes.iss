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
; 程序放在 app 子目录，避免盖住同级的 config.json 和 updates
DefaultDirName={localappdata}\FatNotes\app
UsePreviousAppDir=yes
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
CloseApplications=yes
RestartApplications=no
UninstallDisplayIcon={app}\FatNotes.exe
; 安装包 exe 在资源管理器里显示的图标
SetupIconFile=..\src\assets\app-icon.ico
WizardStyle=modern

[Languages]
Name: "chinesesimp"; MessagesFile: "ChineseSimplified.isl"

; [Code] 的字符串字面量不能写中文，提示语放这里
[CustomMessages]
AppStillRunning=FatNotes 仍在运行，更新已取消。请先退出程序再安装。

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

function OpenProcess(dwDesiredAccess: DWORD; bInheritHandle: Boolean; dwProcessId: DWORD): THandle;
  external 'OpenProcess@kernel32.dll stdcall';
function WaitForSingleObject(hHandle: THandle; dwMilliseconds: DWORD): DWORD;
  external 'WaitForSingleObject@kernel32.dll stdcall';
function CloseHandle(hObject: THandle): Boolean;
  external 'CloseHandle@kernel32.dll stdcall';

function ShouldRelaunch: Boolean;
begin
  Result := ExpandConstant('{param:NORELAUNCH|0}') <> '1';
end;

{ 静默更新时先等主程序退出，否则 exe 和 _internal 仍被占用 }
function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  Pid: DWORD;
  ProcessHandle: THandle;
begin
  Result := '';
  Pid := StrToIntDef(ExpandConstant('{param:PID|0}'), 0);
  if Pid = 0 then
    Exit;
  ProcessHandle := OpenProcess(SYNCHRONIZE, False, Pid);
  if ProcessHandle = 0 then
    Exit;
  try
    if WaitForSingleObject(ProcessHandle, 60000) = WAIT_TIMEOUT then
      Result := CustomMessage('AppStillRunning');
  finally
    CloseHandle(ProcessHandle);
  end;
end;
