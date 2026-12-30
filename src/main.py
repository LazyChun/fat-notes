import sys
import asyncio
import secrets

# 确保在导入任何可能初始化事件循环的库之前设置策略
if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())

from locales import bind_locale, reset_locale, t as i18n_t

import uvicorn.server
import uuid
import os
import base64
import re
import traceback
import webview
import webview.window        
from services import configService, updateService, pluginService
from time import sleep
from webview import Window
from fastapi import FastAPI, HTTPException, Request, staticfiles
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import uvicorn
import webview.localization
import multiprocessing
import signal
import sys
import subprocess
import threading
import ctypes
from ctypes import wintypes
from bottle import Bottle,static_file,TEMPLATE_PATH,request as bRequest,response as bResponse,BaseRequest,HTTPResponse

# 整页导出的图片会转成 data URL，超长仪表需要比普通截图更大的请求体
BaseRequest.MEMFILE_MAX = 256 * 1024 * 1024
from webview.platforms.winforms import BrowserView
from utils import winNative
from utils import fileDropBridge
from utils.apiSecurity import (
    API_AUTH_COOKIE,
    API_TOKEN_ENV,
    get_allowed_ui_origins,
    is_http_request_authorized,
    publish_api_token_file,
)
from d_types import Resp
import socket
import requests
from services.layoutService.layoutService import  layoutApp
from services.blocksboardService.blocksboardService import blocksApp
from services.bookService.bookService import bookApp
from services.blockService.blockService import blockApp
from services.messageService import msgApp
from services.dbService import dbApp
from services.dsService import dsApp
from services.queryService import queryApp
from services.mutationService import mutationApp
from services.unitService import unitApp
from services.actionService.actionService import actionApp
from services.flowService.flowService import flowApp
from services.fileRefService.fileRefService import fileRefApp
from services.ocrService.ocrService import init_ocr_engines, ocrApp
from services.aiService.aiService import aiApp, init_ai_conf
from services.ttsService.ttsService import ttsApp
from services.asrService.asrService import asrApp
from services.mcpService.mcpService import mcpApp
from services.knowledgeBaseService.knowledgeBaseService import knowledgeBaseApp
from services.memoryService.memoryService import memoryApp
from services.skillService.skillService import skillApp
from services.agentService.agentService import agentApp
from services.brainService.fatAgentService import fatAgentService
from services.systemService import systemService
from services.systemService.systemService import systemApp
from services.systemDataService.systemDataService import systemDataApp
from services.componentConfService.componentConfService import componentConfApp
from services.funcService.funcService import funcApp
from services.extensionService import extensionApp
from services.extensionService import bespokePluginApp
from services.extensionService import pluginBackendApp
from services.searchService.searchService import searchApp
from services.cacheService.cacheService import cacheApp
from services.clipboardService.clipboardService import clipboardApp
from services.terminalService import terminalApp
from services.codeBlockService import codeBlockApp
from services.assetService.assetService import assetApp, start_asset_watchers, stop_asset_watchers
from services.runService.runService import runApp
#后端fastApi服务器
app = FastAPI()
# 仅允许当前本机 UI 服务跨域访问 API - By AICode
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_allowed_ui_origins(),
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=[
        "Accept",
        "Accept-Language",
        "Content-Language",
        "Content-Type",
        "Authorization",
        "X-Fat-Api-Token",
        "X-From-Agent",
        "X-Locale",
    ],
)


# 拦截除健康检查和预检外的请求并验证进程级令牌 - By AICode
@app.middleware("http")
async def api_auth_middleware(request: Request, call_next):
    if request.method == "OPTIONS" or request.url.path == "/":
        return await call_next(request)
    if not is_http_request_authorized(request.cookies, request.headers):
        return JSONResponse(status_code=401, content={"detail": "Unauthorized"})
    return await call_next(request)

@app.middleware("http")
async def locale_middleware(request: Request, call_next):
    raw = request.headers.get("x-locale") or request.headers.get("accept-language") or ""
    token = bind_locale(raw)
    try:
        return await call_next(request)
    finally:
        reset_locale(token)

@app.exception_handler(HTTPException)
async def localized_http_exception(request: Request, exc: HTTPException):
    detail = exc.detail
    if isinstance(detail, str):
        detail = i18n_t(detail)
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": detail},
        headers=getattr(exc, "headers", None),
    )

#ui服务器
uiServer = Bottle()

app.include_router(layoutApp,prefix='/app/layout',tags=["布局配置"])
app.include_router(blocksApp,prefix='/app/board',tags=["组件面板"])
app.include_router(blockApp,prefix='/app/block',tags=["块"])
app.include_router(bookApp,prefix='/app/book',tags=["书籍"])
app.include_router(msgApp,prefix='/app/msg',tags=["即时消息"])
app.include_router(dbApp,prefix='/app/db',tags=["数据库"])
app.include_router(dsApp,prefix='/app/ds',tags=["数据源"])
app.include_router(queryApp,prefix='/app/query',tags=["数据查询"])
app.include_router(mutationApp,prefix='/app/mutation',tags=["数据更新"])
app.include_router(unitApp,prefix='/app/unit',tags=["单位管理"])
app.include_router(actionApp,prefix="/app/action",tags=["事件处理"])
app.include_router(flowApp,prefix="/app/flow",tags=["工作流"])
app.include_router(fileRefApp,prefix="/app/fileRef",tags=["文件引用"])
app.include_router(ocrApp,prefix="/app/ocr",tags=["文字识别"])
app.include_router(mcpApp,prefix="/app/mcp",tags=["MCP"])
app.include_router(knowledgeBaseApp,prefix="/app/ai",tags=["知识库"])
app.include_router(aiApp,prefix="/app/ai",tags=["AI"])
app.include_router(ttsApp,prefix="/app/tts",tags=["TTS"])
app.include_router(asrApp,prefix="/app/asr",tags=["ASR"])
app.include_router(memoryApp,prefix="/app/ai",tags=["AI"])
app.include_router(skillApp,prefix="/app/ai",tags=["AI"])
app.include_router(agentApp,prefix="/app/ai",tags=["AI"])
app.include_router(assetApp,prefix="/app/asset",tags=["资源管理"])
app.include_router(systemApp,prefix="/app/system",tags=["系统"])
app.include_router(systemDataApp,prefix="/app/systemData",tags=["系统数据"])
app.include_router(componentConfApp,prefix="/app/componentConf",tags=["组件配置"])
app.include_router(funcApp,prefix="/app/func",tags=["功能"])
app.include_router(extensionApp,prefix="/app/extension",tags=["扩展中心"])
app.include_router(bespokePluginApp,prefix="/app/bespokePlugin",tags=["高级插件"])
app.include_router(pluginBackendApp,prefix="/app/pluginBackend",tags=["插件后端"])
app.include_router(searchApp,prefix="/app/search",tags=["搜索"])
app.include_router(cacheApp,prefix="/app/cache",tags=["缓存"])
app.include_router(clipboardApp,prefix="/app/clipboard",tags=["剪切板"])
app.include_router(terminalApp,prefix="/app/terminal",tags=["终端"])
app.include_router(codeBlockApp,prefix="/app/codeBlock",tags=["代码卡片"])
app.include_router(fatAgentService,prefix="/app/agent",tags=["AI Agent"])
app.include_router(runApp,prefix='/app/run',tags=["运行管理"])

@app.on_event("startup")
async def init_services_on_startup():
  print("init_services_on_startup triggered")
  # 确保当前工作区基础目录结构存在（首次启动/工作区目录缺失时自动初始化）
  try:
      configService.ensure_current_book()
  except Exception as _e:
      print(f"ensure_workspace_folders failed: {_e}")
  try:
      # OCR 引擎预热可能触发 fat-ai-base 插件按需启动（首装含 pip install
      # 重型包，耗时可达小时级），放后台执行；get_ocr_cache 有懒初始化
      # 兜底，晚就绪不影响正确性
      loop = asyncio.get_running_loop()
      loop.run_in_executor(None, init_ocr_engines)
      init_ai_conf()
      # ffmpeg 首次准备可能下载数十 MB，放到后台；播放/转码仍走
      # ensure_ffmpeg_installed 按需等待同一次安装，不阻塞 GET / 就绪
      loop.run_in_executor(None, pluginService.warmup_ffmpeg)
      await asyncio.to_thread(start_asset_watchers)
      # 异步启动更新检查，不阻塞主线程
      # Register the running loop with the plugin backend service so plugin
      # stdout/stderr logs captured in subprocess reader threads can be
      # broadcast to connected frontend clients via the /app/msg WebSocket.
      try:
          from services.extensionService import pluginBackendService as _pbs
          _pbs.set_main_loop(loop)
      except Exception as _e:
          print(f"set_main_loop failed: {_e}")
      # 延迟5秒执行，避免启动竞争，且确保日志可见
      loop.call_later(5, lambda: loop.run_in_executor(None, updateService.load_last_version_file))
      # 启动 run 定时调度器
      try:
          from services.runService.runService import start_scheduler
          await start_scheduler()
      except Exception as _e:
          print(f"start_scheduler failed: {_e}")
  except Exception as e:
      print(f"init_services_on_startup error: {e}")

@app.on_event("shutdown")
async def shutdown_services():
  try:
      await asyncio.to_thread(stop_asset_watchers)
      from services.runService.runService import stop_scheduler
      await stop_scheduler()
      # FastAPI 停止或热重载时一并停止所有插件后端子进程，防止旧子进程残留抢锁 - By AICode
      from services.extensionService import pluginBackendService as _pbs
      await asyncio.to_thread(_pbs.stop_all)
  except Exception as e:
      print(f"shutdown_services error: {e}")

@app.get("/")
def read_root():
  return {"Hello": "World"}

# 是否时开发模式
isDev = os.getenv('PY_MODE') == 'dev'

# index html绝对路径
absolute_path = os.path.abspath('dist/static/web/')
if(isDev == False):
   absolute_path = os.path.abspath('_internal/dist/static/web/')
# 兜底: 打包目录不存在(如未设 PY_MODE=dev 直接启动)时退回开发目录, 避免首页 404
if not os.path.isfile(os.path.join(absolute_path, 'index.html')):
   absolute_path = os.path.abspath('dist/static/web/')
absolute_path_index = os.path.abspath('dist/static/web/index.html')

# fastApi进程名称
fast_api_process_name = "[fat_note_server]"

# 运行时实际使用的后端端口（start_application 启动时解析，被占用时自动切换；用于注入到前端页面）
runtime_server_port = configService.DEFAULT_SERVER_PORT
# 运行时实际使用的 UI 端口（新建窗口时复用同一 UI 服务，避免再起 Bottle）
runtime_ui_port = configService.DEFAULT_UI_SERVER_PORT


_WINDOW_UID_RE = re.compile(r"^(master|child_[0-9a-fA-F]+)$")


def _sanitize_window_uid(raw) -> str:
  uid = str(raw or "").strip()
  return uid if _WINDOW_UID_RE.match(uid) else "master"


def _bind_window_lifecycle(window: Window):
  """窗口显示后应用原生样式，并兜底注入 window uid。"""
  fileDropBridge.attach(window)
  uid = _sanitize_window_uid(getattr(window, "uid", None) or "master")

  def on_shown():
    winNative.apply(window)

  def on_loaded():
    # HTML 已通过 ?windowUid= 注入；此处再写一次，防止 SPA 重载丢失
    try:
      window.evaluate_js(f'window.__FAT_WINDOW_UID__ = "{uid}";')
    except Exception as e:
      print(f"[ERROR] inject window uid failed: {e}")

  window.events.shown += on_shown
  window.events.loaded += on_loaded


def create_child_window():
  """在 GUI 循环已启动后创建新窗口（复用已有 UI HTTP 服务）。"""
  port = runtime_ui_port or int(os.environ.get("FAT_UI_PORT") or 0)
  if not port:
    raise RuntimeError("UI port is not ready")
  # 先占位拿到 uid，再导航到带 windowUid 的正式地址，确保前端关闭时能命中本窗口
  window = webview.create_window(
    "FatNotes",
    html="<!DOCTYPE html><html><head></head><body></body></html>",
    width=1220,
    height=806,
    min_size=(960, 600),
    frameless=True,
    resizable=True,
    draggable=False,
    easy_drag=False,
  )
  if window is None:
    return None
  uid = _sanitize_window_uid(window.uid)
  _bind_window_lifecycle(window)
  try:
    window.load_url(f"http://127.0.0.1:{port}/?windowUid={uid}")
  except Exception as e:
    print(f"[ERROR] load child window url failed: {e}")
  return window


# 监听窗口事件
def reload(window:Window):
    indexHtmlContent = ''
    while True:
        # 这里可以添加检测到新内容的逻辑，例如检测文件修改时间等
        sleep(2)  # 假设每2秒检查一次
        try:
         with open(absolute_path_index,'r') as f:
            content = f.read()
            if indexHtmlContent and indexHtmlContent != content:
                # 如果发现有新内容
                
                #window.load_url(url+"?refresh="+ str(uuid.uuid4()))    # 加载新的网页内容
                window.load_url("/"+"?refresh="+ str(uuid.uuid4()))    # 加载新的网页内容
            indexHtmlContent = content
        except:
           print("load page error, retry...")

# 检查端口是否可用
def is_port_available(port):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        try:
            s.bind(('127.0.0.1', port))
            return True
        except:
            return False

# 从指定端口开始查找可用端口（连续尝试均失败时由系统随机分配）
def find_available_port(start_port):
    for port in range(start_port, start_port + 200):
        if is_port_available(port):
            return port
    # 兜底：由系统随机分配可用端口
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(('127.0.0.1', 0))
        return s.getsockname()[1]

# 检查FastAPI服务器是否就绪
def wait_for_server(port, timeout=30):
    """等待FastAPI服务器启动完成"""
    import time
    start_time = time.time()
    url = f"http://127.0.0.1:{port}/"
    
    while time.time() - start_time < timeout:
        try:
            response = requests.get(url, timeout=1)
            if response.status_code == 200:
                print(f"FastAPI server is ready on port {port}")
                return True
        except:
            pass
        sleep(0.1)
    
    print(f"Warning: FastAPI server did not respond within {timeout} seconds")
    return False

# 启动fastApi
def start_fast_api(port):
    if sys.platform == "win32":
        asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())
        
    if(isDev):
      uvicorn.run("main:app", host="127.0.0.1", port=port, reload=True, loop="asyncio")
    else:
      uvicorn.run(app,host="127.0.0.1", port= port, loop="asyncio")

# 返回注入了后端端口 / 窗口 uid 的 index.html
def serve_index_html():
  try:
      with open(os.path.join(absolute_path, 'index.html'), 'r', encoding='utf-8') as f:
          html = f.read()
      window_uid = "master"
      try:
          window_uid = _sanitize_window_uid(bRequest.query.get("windowUid"))
      except Exception:
          window_uid = "master"
      api_token = str(os.environ.get(API_TOKEN_ENV) or "").strip()
      if not api_token:
          raise RuntimeError("FAT_API_TOKEN is not initialized")
      bResponse.set_cookie(
          API_AUTH_COOKIE,
          api_token,
          path="/",
          httponly=True,
          samesite="strict",
      )
      inject_script = (
          "<script>"
          f"window.__FAT_SERVER_PORT__ = {runtime_server_port};"
          f'window.__FAT_WINDOW_UID__ = "{window_uid}";'
          "</script>"
      )
      if '</head>' in html:
          html = html.replace('</head>', inject_script + '</head>', 1)
      else:
          html = inject_script + html
      return html
  except Exception as e:
      print(f"serve index html with port inject failed: {e}")
      return static_file('index.html',root=absolute_path)

# 首页路由
@uiServer.route('/')
def home():
  return serve_index_html()

# 隐藏窗口
@uiServer.route('/minimizeWindow/<windowUid>')
def hideWindow(windowUid:str):
   hwnd = winNative.get_hwnd(windowUid)
   if hwnd:
      winNative.minimize(hwnd)
      return Resp.ok()
   win = findWindow(windowUid)
   if win is not None:
      win.minimize()
      return Resp.ok()
   print(f"[ERROR] hideWindow: hwnd={hwnd}, window not found for uid={windowUid}")
   return Resp.fail(i18n_t("errors.window_not_found"))

# 最大化窗口（原生最大化，自动适配工作区，不遮挡任务栏）
@uiServer.route('/maximizeWindow/<windowUid>')
def fullWindow(windowUid:str):
   hwnd = winNative.get_hwnd(windowUid)
   if hwnd:
      winNative.maximize(hwnd)
      return Resp.ok()
   win = findWindow(windowUid)
   if win is not None:
      win.maximize()
      return Resp.ok()
   print(f"[ERROR] maximizeWindow: hwnd={hwnd}, window not found for uid={windowUid}")
   return Resp.fail(i18n_t("errors.window_not_found"))

# 大屏：窗口铺满当前显示器
@uiServer.route('/enterBigScreen/<windowUid>')
def enterBigScreen(windowUid:str):
   hwnd = winNative.get_hwnd(windowUid)
   if hwnd and winNative.enter_presentation(hwnd):
      return Resp.ok({"active": True})
   print(f"[ERROR] enterBigScreen: hwnd={hwnd}, window not found for uid={windowUid}")
   return Resp.fail(i18n_t("errors.window_not_found"))

# 退出大屏，恢复进入前的窗口大小
@uiServer.route('/exitBigScreen/<windowUid>')
def exitBigScreen(windowUid:str):
   hwnd = winNative.get_hwnd(windowUid)
   if hwnd and winNative.exit_presentation(hwnd):
      return Resp.ok({"active": False})
   print(f"[ERROR] exitBigScreen: hwnd={hwnd}, window not found for uid={windowUid}")
   return Resp.fail(i18n_t("errors.window_not_found"))

# 还原窗口
@uiServer.route('/restore/<windowUid>')
def restoreWindow(windowUid:str):
   hwnd = winNative.get_hwnd(windowUid)
   if hwnd:
      winNative.restore(hwnd)
      return Resp.ok()
   win = findWindow(windowUid)
   if win is not None:
      win.restore()
      return Resp.ok()
   print(f"[ERROR] restoreWindow: hwnd={hwnd}, window not found for uid={windowUid}")
   return Resp.fail(i18n_t("errors.window_not_found"))

# 查询窗口状态（前端同步最大化/还原按钮图标）
@uiServer.route('/windowState/<windowUid>')
def windowState(windowUid:str):
   hwnd = winNative.get_hwnd(windowUid)
   if hwnd:
      return Resp.ok({
         "maximized": winNative.is_maximized(hwnd),
         "minimized": winNative.is_minimized(hwnd),
      })
   return Resp.ok({"maximized": False, "minimized": False})

# 查找窗口（优先从 BrowserView.instances 获取，兼容多线程/多进程场景）
def findWindow(windowUid:str):
  # 方式1: 遍历 webview.windows
  for win in webview.windows:
       if getattr(win, "uid", None) == windowUid:
         return win
  # 单窗口兜底: uid 不匹配时返回唯一窗口
  if len(webview.windows) == 1:
     return webview.windows[0]
  # 方式2: 从 BrowserView.instances 获取 (Bottle 线程中 webview.windows 可能不可用)
  try:
      instances = winNative.BrowserView.instances if winNative.BrowserView else {}
      if windowUid in instances:
          return instances[windowUid]
      if len(instances) == 1:
          return next(iter(instances.values()))
  except Exception as e:
      print(f"findWindow via BrowserView failed: {e}")
  return None

# 窗口诊断 (排查窗口路由问题)
@uiServer.route('/winDebug')
def winDebug():
   return Resp.ok({
      "windows": [getattr(w, "uid", "?") for w in webview.windows],
      "instances": list(winNative.BrowserView.instances.keys()) if winNative.BrowserView else None,
      "hwnd": winNative.get_hwnd("master"),
   })

systemService.register_ui_routes(uiServer, findWindow, Resp, bRequest)

# 选择文件夹
@uiServer.route('/selectFolder/<windowUid>')
def selectFolder(windowUid:str):
   win = findWindow(windowUid)
   if win is None:
      return {"code": 300, "message": i18n_t("errors.window_not_found"), "data": {}, "isOk": False}
   result = win.create_file_dialog(webview.FOLDER_DIALOG)
   if result and len(result) > 0:
      return {"code": 200, "message": "success", "data": {"path": result[0]}, "isOk": True}
   return {"code": 200, "message": "success", "data": {}, "isOk": True}

@uiServer.route('/selectFile/<windowUid>')
def selectFile(windowUid:str):
   win = findWindow(windowUid)
   if win is None:
      return {"code": 300, "message": i18n_t("errors.window_not_found"), "data": {}, "isOk": False}
   result = win.create_file_dialog(webview.OPEN_DIALOG)
   if result and len(result) > 0:
      return {"code": 200, "message": "success", "data": {"path": result[0]}, "isOk": True}
   return {"code": 200, "message": "success", "data": {}, "isOk": True}


@uiServer.route('/selectZipFile/<windowUid>')
def selectZipFile(windowUid:str):
   win = findWindow(windowUid)
   if win is None:
      return {"code": 300, "message": i18n_t("errors.window_not_found"), "data": {}, "isOk": False}
   try:
      result = win.create_file_dialog(webview.OPEN_DIALOG, file_types=('Zip (*.zip)',))
   except TypeError:
      result = win.create_file_dialog(webview.OPEN_DIALOG)
   if result and len(result) > 0:
      return {"code": 200, "message": "success", "data": {"path": result[0]}, "isOk": True}
   return {"code": 200, "message": "success", "data": {}, "isOk": True}


# 通用文件多选对话框（支持类型过滤）—— FastAPI 子进程没有 pywebview 窗口对象，
# 需弹原生对话框时通过 HTTP 回调到 UI 进程执行本路由（见 dialogService.pick_files）。
@uiServer.route('/pickFilesDialog/<windowUid>', method='POST')
def pickFilesDialog(windowUid:str):
   win = findWindow(windowUid)
   if win is None:
      return {"code": 300, "message": i18n_t("errors.window_not_found"), "data": {}, "isOk": False}
   try:
      body = bRequest.json or {}
   except Exception:
      body = {}
   multiple = bool(body.get("multiple", True))
   # 复用 dialogService 的过滤器转换（[desc, extensions] → pywebview file_types 元组）
   from services.dialogService import dialogService as _dlgService
   file_types = _dlgService._build_filter_string(body.get("filters"))
   try:
      if file_types:
         result = win.create_file_dialog(webview.OPEN_DIALOG, allow_multiple=multiple, file_types=file_types)
      else:
         result = win.create_file_dialog(webview.OPEN_DIALOG, allow_multiple=multiple)
   except TypeError:
      # 兼容旧版 pywebview：不支持 allow_multiple / file_types 组合时退化为单选
      result = win.create_file_dialog(webview.OPEN_DIALOG)
   except Exception as e:
      return {"code": 500, "message": str(e), "data": {}, "isOk": False}
   paths = []
   if result:
      if isinstance(result, str):
         result = [result]
      paths = [os.path.normpath(str(p)) for p in result]
   return {"code": 200, "message": "success", "data": {"paths": paths, "cancelled": not paths}, "isOk": True}


# 通用另存为对话框（仅选路径，不写文件）—— FastAPI 子进程回调 UI 进程使用。
# 见 dialogService.pick_save_path / save_file。
@uiServer.route('/saveFileDialog/<windowUid>', method='POST')
def saveFileDialog(windowUid: str):
   win = findWindow(windowUid)
   if win is None:
      return {"code": 300, "message": i18n_t("errors.window_not_found"), "data": {}, "isOk": False}
   try:
      body = bRequest.json or {}
   except Exception:
      body = {}
   from services.dialogService import dialogService as _dlgService
   filename = _dlgService._sanitize_save_filename(body.get("filename"))
   filters = body.get("filters")
   file_types = _dlgService._build_filter_string(filters)
   save_dir = _dlgService._default_save_directory()
   try:
      kwargs = {
         "directory": save_dir,
         "save_filename": filename,
      }
      if file_types:
         kwargs["file_types"] = file_types
      result = win.create_file_dialog(_dlgService._save_dialog_type(), **kwargs)
   except TypeError:
      try:
         result = win.create_file_dialog(
            _dlgService._save_dialog_type(),
            save_filename=filename,
         )
      except Exception as e:
         return {"code": 500, "message": str(e), "data": {}, "isOk": False}
   except Exception as e:
      return {"code": 500, "message": str(e), "data": {}, "isOk": False}
   if not result:
      return {"code": 200, "message": "success", "data": {"path": None, "cancelled": True}, "isOk": True}
   path = result[0] if not isinstance(result, str) else result
   path = _dlgService._ensure_save_extension(os.path.normpath(str(path)), filters)
   return {"code": 200, "message": "success", "data": {"path": path, "cancelled": False}, "isOk": True}


def _png_save_name(raw_name):
   name = os.path.basename(str(raw_name or "").replace("\\", "/")).strip()
   name = re.sub(r'[<>:"/\\|?*\x00-\x1f]', "_", name).strip(" .") or "screenshot"
   if not name.lower().endswith(".png"):
      name += ".png"
   return name


def _ensure_png_path(path):
   if not str(path).lower().endswith(".png"):
      return str(path) + ".png"
   return path


# 把页面截图保存为 PNG。保存类型限定为 png，避免系统对话框按“所有文件”丢掉后缀
@uiServer.route('/saveScreenshot/<windowUid>', method='POST')
def saveScreenshot(windowUid: str):
   win = findWindow(windowUid)
   if win is None:
      return Resp.fail("errors.window_not_found")
   body = bRequest.json or {}
   filename = _png_save_name(body.get("filename"))
   data = str(body.get("data") or "")
   payload = data.split(",", 1)[-1].strip()
   if not payload:
      return Resp.fail("errors.screenshot_failed")
   try:
      image_bytes = base64.b64decode(payload)
   except Exception:
      return Resp.fail("errors.screenshot_failed")
   if not image_bytes:
      return Resp.fail("errors.screenshot_failed")
   try:
      result = win.create_file_dialog(
         _save_dialog_type(),
         save_filename=filename,
         file_types=("PNG (*.png)",),
      )
   except Exception:
      return Resp.fail("errors.screenshot_failed")
   if not result:
      return {"code": 200, "message": "success", "data": {"cancelled": True}, "isOk": True}
   path = _ensure_png_path(result[0] if not isinstance(result, str) else result)
   try:
      folder = os.path.dirname(path)
      if folder:
         os.makedirs(folder, exist_ok=True)
      with open(path, "wb") as image_file:
         image_file.write(image_bytes)
   except Exception:
      return Resp.fail("errors.screenshot_failed")
   return {"code": 200, "message": "success", "data": {"path": path}, "isOk": True}


def _export_save_name(raw_name, ext):
   name = os.path.basename(str(raw_name or "").replace("\\", "/")).strip()
   name = re.sub(r'[<>:"/\\|?*\x00-\x1f]', "_", name).strip(" .") or "export"
   lower = name.lower()
   if lower.endswith(".png") or lower.endswith(".pdf"):
      name = name.rsplit(".", 1)[0]
   return name + ext


def _ensure_export_path(path, ext):
   if not str(path).lower().endswith(ext):
      return str(path) + ext
   return path


def _export_error_detail(exc):
   text = f"{type(exc).__name__}: {exc}".replace("%", "％")
   return text[:180]


# 旧版 pywebview 用 SAVE_DIALOG，新版才有 FileDialog.SAVE
def _save_dialog_type():
   file_dialog = getattr(webview, "FileDialog", None)
   if file_dialog is not None and hasattr(file_dialog, "SAVE"):
      return file_dialog.SAVE
   return webview.SAVE_DIALOG


# 把当前仪表文件保存为 PNG 或 PDF。保存类型按所选格式限定
@uiServer.route('/saveFileExport/<windowUid>', method='POST')
def saveFileExport(windowUid: str):
   win = findWindow(windowUid)
   if win is None:
      return Resp.fail("errors.window_not_found")
   body = bRequest.json or {}
   fmt = str(body.get("format") or "").strip().lower()
   if fmt not in ("png", "pdf"):
      return Resp.fail("errors.file_export_failed", detail="invalid format")
   ext = "." + fmt
   filename = _export_save_name(body.get("filename"), ext)
   data = str(body.get("data") or "")
   payload = data.split(",", 1)[-1].strip()
   if not payload:
      return Resp.fail("errors.file_export_failed", detail="empty image")
   try:
      image_bytes = base64.b64decode(payload)
   except Exception as exc:
      return Resp.fail("errors.file_export_failed", detail=_export_error_detail(exc))
   if not image_bytes:
      return Resp.fail("errors.file_export_failed", detail="empty image")
   file_bytes = image_bytes
   if fmt == "pdf":
      try:
         from utils.boardExport import png_bytes_to_pdf
         file_bytes = png_bytes_to_pdf(image_bytes)
      except Exception as exc:
         traceback.print_exc()
         return Resp.fail("errors.file_export_failed", detail=_export_error_detail(exc))
      if not file_bytes:
         return Resp.fail("errors.file_export_failed", detail="empty pdf")
   file_types = ("PDF (*.pdf)",) if fmt == "pdf" else ("PNG (*.png)",)
   save_dir = os.path.expanduser("~")
   if not os.path.isdir(save_dir):
      save_dir = os.environ.get("USERPROFILE") or os.getcwd()
   try:
      result = win.create_file_dialog(
         _save_dialog_type(),
         directory=save_dir,
         save_filename=filename,
         file_types=file_types,
      )
   except Exception as exc:
      traceback.print_exc()
      return Resp.fail("errors.file_export_failed", detail=_export_error_detail(exc))
   if not result:
      return {"code": 200, "message": "success", "data": {"cancelled": True}, "isOk": True}
   path = _ensure_export_path(result[0] if not isinstance(result, str) else result, ext)
   try:
      folder = os.path.dirname(path)
      if folder:
         os.makedirs(folder, exist_ok=True)
      with open(path, "wb") as export_file:
         export_file.write(file_bytes)
   except Exception as exc:
      traceback.print_exc()
      return Resp.fail("errors.file_export_failed", detail=_export_error_detail(exc))
   return {"code": 200, "message": "success", "data": {"path": path}, "isOk": True}


_OFFICE_EXPORTS = {
   "xlsx": ("Excel (*.xlsx)", ".xlsx"),
   "docx": ("Word (*.docx)", ".docx"),
   "pptx": ("PowerPoint (*.pptx)", ".pptx"),
   "pdf": ("PDF (*.pdf)", ".pdf"),
}


def _office_export_name(raw_name, ext):
   name = os.path.basename(str(raw_name or "").replace("\\", "/")).strip()
   name = re.sub(r'[<>:"/\\|?*\x00-\x1f]', "_", name).strip(" .") or "export"
   lower = name.lower()
   for known in (
      ".xlsx", ".xls", ".xlsm", ".csv",
      ".docx", ".doc",
      ".pptx", ".ppt",
      ".pdf", ".json", ".fatppt", ".pptl",
   ):
      if lower.endswith(known):
         name = name[: -len(known)]
         break
   name = name.strip(" .") or "export"
   return name + ext


def _write_office_export(path, fmt, payload, encoding):
   from utils import office
   if encoding == "json" and fmt == "docx":
      if not office.write_docx_from_document_data(path, payload):
         raise ValueError("invalid docx content")
      return
   if encoding == "json" and fmt == "pptx":
      if not office.write_pptx_from_document_data(path, payload):
         raise ValueError("invalid pptx content")
      return
   with open(path, "wb") as export_file:
      export_file.write(payload)


# 把 Excel / Word / PPT / PDF 卡片导出为对应办公文件
@uiServer.route('/saveOfficeFile/<windowUid>', method='POST')
def saveOfficeFile(windowUid: str):
   win = findWindow(windowUid)
   if win is None:
      return Resp.fail("errors.window_not_found")
   body = bRequest.json or {}
   fmt = str(body.get("format") or "").strip().lower()
   spec = _OFFICE_EXPORTS.get(fmt)
   if spec is None:
      return Resp.fail("errors.file_export_failed", detail="invalid format")
   file_label, ext = spec
   encoding = str(body.get("encoding") or "binary").strip().lower()
   if encoding not in ("binary", "json"):
      encoding = "binary"
   filename = _office_export_name(body.get("filename"), ext)
   data = str(body.get("data") or "")
   payload_text = data.split(",", 1)[-1].strip()
   if not payload_text:
      return Resp.fail("errors.file_export_failed", detail="empty file")
   try:
      payload = base64.b64decode(payload_text)
   except Exception as exc:
      return Resp.fail("errors.file_export_failed", detail=_export_error_detail(exc))
   if not payload:
      return Resp.fail("errors.file_export_failed", detail="empty file")
   save_dir = os.path.expanduser("~")
   if not os.path.isdir(save_dir):
      save_dir = os.environ.get("USERPROFILE") or os.getcwd()
   try:
      result = win.create_file_dialog(
         _save_dialog_type(),
         directory=save_dir,
         save_filename=filename,
         file_types=(file_label,),
      )
   except Exception as exc:
      traceback.print_exc()
      return Resp.fail("errors.file_export_failed", detail=_export_error_detail(exc))
   if not result:
      return {"code": 200, "message": "success", "data": {"cancelled": True}, "isOk": True}
   path = _ensure_export_path(result[0] if not isinstance(result, str) else result, ext)
   try:
      folder = os.path.dirname(path)
      if folder:
         os.makedirs(folder, exist_ok=True)
      _write_office_export(path, fmt, payload, encoding)
   except Exception as exc:
      traceback.print_exc()
      return Resp.fail("errors.file_export_failed", detail=_export_error_detail(exc))
   return {"code": 200, "message": "success", "data": {"path": path}, "isOk": True}


# 扩展插件静态文件（优先于通用捕获路由）
# 允许浏览器通过 /extensions/<path> 加载高级插件的 remoteEntry.js 及其他 chunk
@uiServer.route('/extensions/bespokePluginsDev/<plugin_id>/<sub_path:path>')
def bespokePluginDevStaticFiles(plugin_id: str, sub_path: str):
    # 开发模式下，直接从用户配置的 devPath 目录加载插件产物（dist/）。
    try:
        from services.extensionService.bespokePluginService import get_dev_path
    except Exception:
        return Resp.fail(i18n_t("errors.dev_service_unavailable"))
    info = get_dev_path(plugin_id)
    if not info.get("devMode"):
        return Resp.fail(i18n_t("errors.dev_mode_disabled"))
    devRoot = info.get("devPath") or ""
    if not devRoot or not os.path.isdir(devRoot):
        return Resp.fail(i18n_t("errors.dev_path_not_found"))
    normalized = sub_path.replace('/', os.sep).replace('\\', os.sep)
    parts = [p for p in normalized.split(os.sep) if p and p != '.']
    # Strip virtual cache-busting path segments before resolving the real dev file - AgentCode
    if parts and parts[0].startswith("__fat_dev_"):
        parts.pop(0)
    if not parts:
        return Resp.fail(i18n_t("errors.path_required"))
    fName = parts.pop()
    subRoot = os.path.normpath(os.path.join(devRoot, *parts)) if parts else devRoot
    # 安全检查：防止跳出 dev 目录
    try:
        if os.path.commonpath([os.path.abspath(devRoot), os.path.abspath(subRoot)]) != os.path.abspath(devRoot):
            return Resp.fail(i18n_t("errors.forbidden"))
    except Exception:
        return Resp.fail(i18n_t("errors.forbidden"))
    response = static_file(fName, root=subRoot)
    # Dev plugin assets must always be revalidated because chunk names can be stable - AgentCode
    try:
        response.set_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        response.set_header("Pragma", "no-cache")
        response.set_header("Expires", "0")
    except Exception:
        pass
    return response


@uiServer.route('/extensions/<ext_path:path>')
def extensionStaticFiles(ext_path: str):
    rootPath = configService.get_extensions_path()
    normalized = ext_path.replace('/', os.sep).replace('\\', os.sep)
    parts = [p for p in normalized.split(os.sep) if p]
    if not parts:
        return Resp.fail(i18n_t("errors.path_required"))
    fName = parts.pop()
    subRoot = os.path.normpath(os.path.join(rootPath, *parts)) if parts else rootPath
    # 安全检查：防止跳出 extensions 目录
    try:
        if os.path.commonpath([os.path.abspath(rootPath), os.path.abspath(subRoot)]) != os.path.abspath(rootPath):
            return Resp.fail(i18n_t("errors.forbidden"))
    except Exception:
        return Resp.fail(i18n_t("errors.forbidden"))
    return static_file(fName, root=subRoot)

# 新建窗口（前端菜单 / Ctrl+Shift+N）
# 注意：必须注册在 `/<filename:path>` 通配静态路由之前，否则会被当成静态文件 404
@uiServer.route('/newWindow')
def newWindow():
  def _create():
    try:
      create_child_window()
    except Exception as e:
      print(f"[ERROR] newWindow failed: {e}")
  # pywebview 要求在非 MainThread 创建后续窗口才会立刻显示
  threading.Thread(target=_create, daemon=True).start()
  return Resp.ok()

def _exit_for_installer():
  """安装包已拉起。结束子进程后立刻退出，让安装程序替换文件。"""
  global fastApiProcess
  if fastApiProcess is not None:
      try:
          fastApiProcess.terminate()
          fastApiProcess.join(timeout=5)
      except Exception:
          pass
      fastApiProcess = None
  os._exit(0)

# 关闭当前窗口；若已是最后一个窗口则退出应用
@uiServer.route('/closeWindow/<windowUid>')
def closeWindow(windowUid:str):
  target_uid = _sanitize_window_uid(windowUid)

  def _close():
    # 只从 webview.windows 取 Window 对象（BrowserView.instances 不能 destroy）
    win = None
    for w in list(webview.windows):
      if getattr(w, "uid", None) == target_uid:
        win = w
        break
    if win is None:
      print(
        f"[ERROR] closeWindow: window not found uid={target_uid}, "
        f"windows={[getattr(w, 'uid', None) for w in webview.windows]}"
      )
      return
    try:
      # 只剩一个窗口时走完整退出，保证子进程/更新进程一并收尾
      if len(webview.windows) <= 1:
        for w in list(webview.windows):
          try:
            w.destroy()
          except Exception:
            pass
        if not isDev:
          if updateService.close_update(False):
            _exit_for_installer()
          sys.exit()
        return
      win.destroy()
    except Exception as e:
      print(f"[ERROR] closeWindow failed: {e}")

  # 与新建窗口一致，放到后台线程执行，避免阻塞 UI/Bottle
  threading.Thread(target=_close, daemon=True).start()
  return Resp.ok()

# 关闭应用
@uiServer.route('/closeApplication')
def closeApplication():
   for win in webview.windows:
       win.destroy()
   if not isDev:
    if updateService.close_update(False):
      _exit_for_installer()
    sys.exit()

# 重启应用（切换工作区等需要全量重载的场景使用）
@uiServer.route('/restartApplication')
def restartApplication():
   do_restart_application()

# 静态文件路径（通配路由放最后，避免吞掉上面的 API）
@uiServer.route('/<filename:path>')
def staticFiles(filename:str):
  if filename == "index.html":
      return serve_index_html()
  pathSplits = filename.split("/")
  fName = pathSplits.pop()
  rootPath = absolute_path+"\\"+"\\".join(pathSplits,)
  return static_file(fName,root= rootPath)

def do_restart_application():
   global fastApiProcess
   for win in webview.windows:
       try:
           win.destroy()
       except Exception:
           pass
   # 终止FastAPI子进程，释放端口后再重启，避免新实例端口漂移
   if fastApiProcess is not None:
       try:
           fastApiProcess.terminate()
           fastApiProcess.join(timeout=5)
       except Exception:
           pass
       fastApiProcess = None
   if not isDev:
       try:
           # 有已下载的安装包时静默覆盖并重新打开，不再和 execv 抢文件
           if updateService.close_update(True):
               _exit_for_installer()
       except Exception:
           pass
   # 替换当前进程映像重启应用；打包(frozen)场景 sys.executable 即exe自身
   python = sys.executable
   if getattr(sys, 'frozen', False):
       args = [python] + sys.argv[1:]
   else:
       args = [python, os.path.abspath(sys.argv[0])] + sys.argv[1:]
   try:
       os.execv(python, args)
   except Exception as e:
       print(f"restartApplication execv failed: {e}, fallback to exit")
       sys.exit()    

# 获取文件
@uiServer.route('/getFile/<filename:path>')
def getFile(filename:str):
   rootPath = absolute_path+"\\"
   return static_file(filename,root= rootPath)

def handleMainExit(fastApiProcess:multiprocessing.Process):
   fastApiProcess.close()
   sys.exit()


# 启动程序
# FastAPI子进程句柄（全局保存，供重启应用时终止释放端口）
fastApiProcess = None

def start_application():
   global runtime_server_port, runtime_ui_port, fastApiProcess
   if __name__ == "__main__":
     # 防止打包成exe后，程序在多进程下重复启动
     multiprocessing.freeze_support()
     # 已下载的新版本在拉起界面前静默安装，装完由安装包重新打开
     if updateService.open_update():
          print("已启动安装包，退出当前进程")
          sys.exit(0)


     # 解析后端服务端口：配置为 -1 表示自动（使用默认端口）；端口被占用时自动切换可用端口
     configured_port = configService.get_server_port()
     desired_port = configService.DEFAULT_SERVER_PORT if configured_port <= 0 else configured_port
     if is_port_available(desired_port):
        actual_port = desired_port
     else:
        actual_port = find_available_port(desired_port + 1)
        print(f"[port] 端口 {desired_port} 已被占用, 自动使用端口 {actual_port} 启动")
     runtime_server_port = actual_port
     # 通过环境变量把实际端口传递给 FastAPI 子进程（供后端服务读取）
     os.environ["FAT_SERVER_PORT"] = str(actual_port)
     os.environ["FAT_SERVER_DESIRED_PORT"] = str(desired_port)

     # 解析UI服务器端口：配置为 -1 表示自动（使用默认端口）；端口被占用时自动切换可用端口
     configured_ui_port = configService.get_ui_port()
     desired_ui_port = configService.DEFAULT_UI_SERVER_PORT if configured_ui_port <= 0 else configured_ui_port
     if is_port_available(desired_ui_port):
        ui_port = desired_ui_port
     else:
        ui_port = find_available_port(desired_ui_port + 1)
        print(f"[port] UI服务器端口 {desired_ui_port} 已被占用, 自动使用端口 {ui_port} 启动")
     runtime_ui_port = ui_port
     # 通过环境变量把实际端口传递给 FastAPI 子进程（供 portInfo 接口读取）
     os.environ["FAT_UI_PORT"] = str(ui_port)
     os.environ["FAT_UI_DESIRED_PORT"] = str(desired_ui_port)
     # 每次应用启动生成独立令牌，供 UI Cookie 与本地 API 进程共享 - By AICode
     os.environ[API_TOKEN_ENV] = secrets.token_urlsafe(32)
     # 发布端口隔离的运行时令牌，供独立启动的本机 MCP 桥鉴权 - By AICode
     publish_api_token_file(actual_port)
     # 写出通用 MCP 客户端配置。打包后指向 FatNotesMcp.exe，开发时指向当前 Python。
     try:
         from mcp_stdio_server import publish_mcp_client_config
         published = publish_mcp_client_config(f"http://127.0.0.1:{actual_port}")
         print(f"[mcp] 客户端配置已写入 {published}")
     except Exception as exc:
         print(f"[mcp] 写入客户端配置失败: {exc}")

     # 启动fastApi服务
     fastApiProcess = multiprocessing.Process(target=start_fast_api,args=(actual_port,),name=fast_api_process_name)
     if not isDev:
       fastApiProcess.daemon = True
       # 启动更新进程
       updateService.start()
     fastApiProcess.start()
     #signal.signal(signal.SIGTERM,lambda signum, frame: handleMainExit(fastApiProcess))
     signal.signal(signal.SIGTERM,lambda signum, frame: sys.exit())

     # 等待FastAPI服务器启动完成
     # print("Waiting for FastAPI server to start...")
     # wait_for_server(actual_port)

     # 播放视频时画面会挡住主窗口。WebView2 默认把被挡住的页面当成不可见并中止
     # 正在进行的 fetch，流程测试的 SSE 就会报 TypeError: network error。开发和安装后都关掉这个行为。
     _occlusion = "--disable-features=CalculateNativeWinOcclusion --disable-backgrounding-occluded-windows"
     _browser_args = os.environ.get("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", "")
     if "CalculateNativeWinOcclusion" not in _browser_args:
         os.environ["WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS"] = (_browser_args + " " + _occlusion).strip()

     # 创建启动窗口 (frameless + winNative 原生边框方案, 拖拽走 WebView2 app-region)
     winNative.prepare()
     fileDropBridge.install()
     window = webview.create_window('FatNotes',url=uiServer, width=1220,height=806, min_size=(960,600), frameless= True, resizable=True, draggable=False,easy_drag=False, http_port=ui_port)
     _bind_window_lifecycle(window)

     if isDev:
       webview.start(reload,window, debug=True)
     else:
       webview.start(args=(window,), debug=False)

     # 主窗口退出后清理 FastAPI 子进程，避免残留后台轮询 - By AICode
     if fastApiProcess is not None:
       try:
         fastApiProcess.terminate()
         fastApiProcess.join(timeout=5)
       except Exception:
         pass
       fastApiProcess = None


def restart_application():
    # 重启应用：终止子进程后通过 execv 替换进程映像，避免旧FastAPI进程占用端口
    do_restart_application()

class _LocalePlugin:
    api = 2

    def apply(self, callback, route):
        def wrapper(*args, **kwargs):
            raw = ""
            try:
                raw = bRequest.get_header("X-Locale") or bRequest.get_header("Accept-Language") or ""
            except Exception:
                raw = ""
            token = bind_locale(raw)
            try:
                return callback(*args, **kwargs)
            finally:
                reset_locale(token)
        return wrapper


class _LocalApiAuthPlugin:
    api = 2

    # 为 UI 服务中的窗口控制与文件对话框路由增加同一套令牌校验 - By AICode
    def apply(self, callback, route):
        if route.rule == "/":
            return callback

        # 在执行敏感 UI 路由前验证 Cookie 或内部请求头 - By AICode
        def wrapper(*args, **kwargs):
            if not is_http_request_authorized(bRequest.cookies, bRequest.headers):
                return HTTPResponse(
                    status=401,
                    body='{"detail":"Unauthorized"}',
                    content_type="application/json",
                )
            return callback(*args, **kwargs)

        return wrapper


uiServer.install(_LocalApiAuthPlugin())
uiServer.install(_LocalePlugin())

# 启动应用程序
start_application()

#second_window = webview.create_window('Second window', 'https://woot.fi')
