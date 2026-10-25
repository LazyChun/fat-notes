from fastapi import APIRouter,Request,HTTPException
from fastapi.responses import StreamingResponse
import asyncio
import json
import os
import re
import shutil
import subprocess
from typing import Any, Dict, Optional
from pydantic import BaseModel
from d_types import Resp,FlowInput
from c_types import Flow
from engine.BlockFlowEngine import BlockFlowEngine
from engine.flow.events.emitter import FlowEventType
from services import fileService, configService,blocksboardService
from services.llmService.llmService import llm_provider
from services.agentService.agentService import agent_tool_provider
from utils import arr, computer, block as blockUtils
from utils.extensionCatalog.buildExport import BuildExportError
from utils.extensionCatalog.exportDirStore import export_if_configured
from .selector_tool import run_selector_tool
from .codeAi import GenerateCodeInput, generate_code_by_ai
from locales import t as i18n_t

# flow流程执行service
flowApp = APIRouter()

_ffmpeg_audio_formats_cache = {}
_ffmpeg_video_formats_cache = {}
_ffmpeg_image_formats_cache = {}

def _find_ffmpeg_path() -> str:
    try:
        from engine.flow.executors.play_audio_executor import PlayAudioExecutor

        p = PlayAudioExecutor()._fetch_ffmpeg_via_plugin_service()
        if p and os.path.exists(p):
            return os.path.normpath(p)
    except Exception:
        pass

    found = shutil.which("ffmpeg")
    if found and os.path.exists(found):
        return os.path.normpath(found)
    if os.name == "nt":
        found_exe = shutil.which("ffmpeg.exe")
        if found_exe and os.path.exists(found_exe):
            return os.path.normpath(found_exe)
    return ""

_ffmpeg_formats_line_re = re.compile(r"^\s*([D\.])([E\.])\s+(\S+)\s+")

def _list_ffmpeg_audio_formats(ffmpeg_path: str):
    if not ffmpeg_path or not os.path.exists(ffmpeg_path):
        return []

    try:
        proc = subprocess.run(
            [ffmpeg_path, "-hide_banner", "-formats"],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            check=False,
        )
        text_out = f"{proc.stdout or ''}\n{proc.stderr or ''}"
    except Exception:
        return []

    formats = set()
    for line in (text_out or "").splitlines():
        m = _ffmpeg_formats_line_re.match(line)
        if not m:
            continue
        _d, e, names = m.groups()
        if e != "E":
            continue
        for n in (names or "").split(","):
            s = (n or "").strip().lower()
            if s:
                formats.add(s)
    return sorted(formats)

@flowApp.get("/ffmpegAudioFormats", response_model=Resp)
def get_ffmpeg_audio_formats():
    ffmpeg_path = _find_ffmpeg_path()
    if not ffmpeg_path:
        return Resp.ok([])
    cached = _ffmpeg_audio_formats_cache.get(ffmpeg_path)
    if cached is not None:
        return Resp.ok(cached)
    formats = _list_ffmpeg_audio_formats(ffmpeg_path)
    _ffmpeg_audio_formats_cache[ffmpeg_path] = formats
    return Resp.ok(formats)


@flowApp.get("/ffmpegVideoFormats", response_model=Resp)
def get_ffmpeg_video_formats():
    ffmpeg_path = _find_ffmpeg_path()
    if not ffmpeg_path:
        return Resp.ok([])
    cached = _ffmpeg_video_formats_cache.get(ffmpeg_path)
    if cached is not None:
        return Resp.ok(cached)
    formats = _list_ffmpeg_audio_formats(ffmpeg_path)
    _ffmpeg_video_formats_cache[ffmpeg_path] = formats
    return Resp.ok(formats)


@flowApp.get("/ffmpegImageFormats", response_model=Resp)
def get_ffmpeg_image_formats():
    ffmpeg_path = _find_ffmpeg_path()
    if not ffmpeg_path:
        return Resp.ok([])
    cached = _ffmpeg_image_formats_cache.get(ffmpeg_path)
    if cached is not None:
        return Resp.ok(cached)
    formats = _list_ffmpeg_audio_formats(ffmpeg_path)
    _ffmpeg_image_formats_cache[ffmpeg_path] = formats
    return Resp.ok(formats)

@flowApp.get("/installedBrowsers",response_model=Resp)
def get_installed_browsers():
    browsers = computer.get_installed_browsers()
    return Resp.ok(browsers)

class StartSelectorInput(BaseModel):
    url: str = ""

@flowApp.post("/startWebElementSelector", response_model=Resp)
def start_selector(input: StartSelectorInput):
    try:
        selector = run_selector_tool(input.url)
        if selector:
            return Resp.ok({"selector": selector})
        return Resp.fail(i18n_t("errors.no_element_selected"))
    except Exception as e:
        print(f"Error starting selector: {e}")
        return Resp.fail(i18n_t("errors.error_starting_selector", detail=str(e)))

@flowApp.post("/ececteFlow",response_model=Resp)
async def execte_flow(exceteInput:FlowInput.Execte):
    pass


#保存flows
def save_flows(flowItems = []):
    itemsPath = configService.get_flows_conf_path()
    fileService.write_json(itemsPath,flowItems)

# 获取flows
def get_flows():
    itemsPath = configService.get_flows_conf_path()
    try:
        items = fileService.read_json_to_dict(itemsPath)
        return items
    except FileNotFoundError:
        os.makedirs(os.path.dirname(itemsPath), exist_ok=True)
        fileService.write_json(itemsPath, [])
        return []
    except Exception:
        return []

@flowApp.post("/getFlows",response_model=Resp)
async def all_flow():
    return Resp.ok(get_flows() or [])

class FlowLoadInput(BaseModel):
    flowId: str

@flowApp.post("/getFlowById",response_model=Resp)
async def get_flow_by_id(input: FlowLoadInput):
    flowDict = _load_flow_by_id(input.flowId)
    if not flowDict:
        return Resp.fail(i18n_t("errors.flow_not_found"))
    return Resp.ok(flowDict)

class FlowTestRunInput(BaseModel):
    flowId: Optional[str] = None
    flow: Optional[dict] = None
    inputs: dict = None


class FlowExecuteInput(BaseModel):
    flowId: Optional[str] = None
    flow: Optional[dict] = None
    inputs: dict = None

def _migrate_flow_asr_audio_oss_path(flow_dict: dict):
    if not isinstance(flow_dict, dict):
        return flow_dict
    nodes = flow_dict.get("nodes")
    if not isinstance(nodes, list):
        return flow_dict
    for n in nodes:
        if not isinstance(n, dict):
            continue
        if n.get("type") != "asr":
            continue
        
        # 1. Migrate property
        audio_oss = n.get("audioOSSPath")
        if not isinstance(audio_oss, str) or not audio_oss.strip():
            legacy = n.get("audioPath")
            if isinstance(legacy, str):
                s = legacy.strip()
                low = s.lower()
                if low.startswith("http://") or low.startswith("https://"):
                    n["audioOSSPath"] = s
        if "audioPath" in n:
            del n["audioPath"]

        # 2. Clean inParams
        in_params = n.get("inParams")
        if isinstance(in_params, list):
            new_params = []
            for p in in_params:
                if not isinstance(p, dict):
                    new_params.append(p)
                    continue
                name = str(p.get("name") or p.get("fieldKey") or "").strip()
                if name in ("audioPath", "audioOSSPath"):
                    continue
                new_params.append(p)
            n["inParams"] = new_params

    return flow_dict

def _get_book_path():
    return configService.get_current_opening_book()

def _get_files_info_path():
    return os.path.join(_get_book_path(), "files.json")

def _get_files_folder_path():
    return os.path.join(_get_book_path(), "fatFiles")

def _get_flow_from_widget(widget: dict):
    return blockUtils.get_flow_from_block(widget)

def _iter_book_paths():
    yielded = set()
    try:
        current = os.path.normpath(configService.get_current_opening_book())
    except Exception:
        current = ""
    if current and current not in yielded:
        yielded.add(current)
        yield current

    try:
        books_root = os.path.normpath(os.path.join(configService.get_last_closed_folder(), "books"))
        if os.path.isdir(books_root):
            for name in os.listdir(books_root):
                p = os.path.normpath(os.path.join(books_root, name))
                if p in yielded:
                    continue
                if os.path.isdir(p):
                    yielded.add(p)
                    yield p
    except Exception:
        return

def _read_board_from_book(book_path: str, board_id: str):
    boardFilePath = os.path.join(book_path, "fatFiles", f"{board_id}.json")
    return fileService.read_json_to_dict(boardFilePath)

def _read_files_info_from_book(book_path: str):
    return fileService.read_json_to_dict(os.path.join(book_path, "files.json")) or []

def _load_flow_by_id(flowId: str):
    flows = get_flows() or []
    flowMeta = arr.find(flows, lambda f: f.get("id") == flowId)
    if flowMeta:
        boardId = flowMeta.get("boardId")
        widgetId = flowMeta.get("blockId")
        if boardId and widgetId:
            for book_path in _iter_book_paths():
                try:
                    board = _read_board_from_book(book_path, boardId)
                except Exception:
                    continue
                if isinstance(board, dict):
                    blockUtils.normalize_board(board)
                widget = arr.find(blockUtils.get_blocks(board), lambda w: w.get("id") == widgetId)
                flow = _get_flow_from_widget(widget)
                if flow and flow.get("id") == flowId:
                    return flow

    for book_path in _iter_book_paths():
        try:
            filesInfo = _read_files_info_from_book(book_path)
        except Exception:
            filesInfo = []

        for info in filesInfo:
            boardId = info.get("id")
            if not boardId:
                continue
            try:
                board = _read_board_from_book(book_path, boardId)
            except Exception:
                continue
            if isinstance(board, dict):
                blockUtils.normalize_board(board)
            widgets = blockUtils.get_blocks(board)
            for w in widgets:
                flow = _get_flow_from_widget(w)
                if flow and flow.get("id") == flowId:
                    return flow

    return None


def _resolve_flow_dict(flow_id: Optional[str] = None, flow_dict: Optional[dict] = None):
    if isinstance(flow_dict, dict):
        return flow_dict
    if flow_id:
        return _load_flow_by_id(flow_id)
    return None


def _build_flow_engine():
    return BlockFlowEngine({
        "llm_provider": llm_provider,
        "agent_tool_provider": agent_tool_provider
    })


@flowApp.post("/execute", response_model=Resp)
async def execute_flow(input: FlowExecuteInput):
    flow_dict = _resolve_flow_dict(input.flowId, input.flow)
    if not flow_dict:
        return Resp.fail(i18n_t("errors.flow_not_found"))

    _migrate_flow_asr_audio_oss_path(flow_dict)

    try:
        flow = Flow.Flow(**flow_dict)
        engine = _build_flow_engine()
        result = await engine.execute(flow, inputs=input.inputs or {})
        return Resp.ok({
            "session_id": result.session_id,
            "success": result.success,
            "outputs": result.outputs,
            "error": i18n_t(result.error) if isinstance(result.error, str) else result.error,
            "duration_ms": result.duration_ms,
            "execution_path": result.execution_path,
        })
    except Exception as e:
        return Resp.fail(str(e))

@flowApp.post("/runFlowTest") 
async def runFlowTest(input: FlowTestRunInput):
    flowDict = _resolve_flow_dict(input.flowId, input.flow)
    if not flowDict:
        raise HTTPException(status_code=404, detail=i18n_t("errors.flow_not_found"))

    _migrate_flow_asr_audio_oss_path(flowDict)
    flow = Flow.Flow(**flowDict)
    print("flow====>>>",flow)
    engine = _build_flow_engine()
    queue = asyncio.Queue()

    async def event_handler(event):
        await queue.put(event)
        
    # Subscribe to all events
    for event_type in FlowEventType:
        engine.on_event(event_type, event_handler)
        
    # Start execution in background
    session_id = await engine.execute_async(flow, inputs=input.inputs)
    
    async def event_generator():
        try:
            # Yield padding to flush buffer
            yield b": " + (b" " * 2048) + b"\n\n"
            while True:
                try:
                    event = await asyncio.wait_for(queue.get(), timeout=1.0)
                except asyncio.TimeoutError:
                    yield b": ping\n\n"
                    continue
                # Format as SSE
                event_data = event.data
                if isinstance(event_data, dict) and isinstance(event_data.get("error"), str):
                    event_data = dict(event_data)
                    event_data["error"] = i18n_t(event_data["error"])
                data = {
                    "type": event.type.value,
                    "session_id": event.session_id,
                    "timestamp": event.timestamp,
                    "data": event_data
                }
                payload = f"data: {json.dumps(data, ensure_ascii=False)}\n\n"
                yield payload.encode("utf-8")
                # Ensure flush and yield control
                await asyncio.sleep(0.01)
                
                if event.type in [FlowEventType.FLOW_END, FlowEventType.FLOW_ERROR, FlowEventType.FLOW_CANCEL]:
                    break
        except asyncio.CancelledError:
            await engine.cancel(session_id)
            raise

    headers = {
        "Cache-Control": "no-cache",
        "Connection": "keep-alive",
        "X-Accel-Buffering": "no",
        "Content-Type": "text/event-stream",
    }
    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers=headers
    )

# 同步工作流
def sync_flows(widgets = []):
    # 获取flows
    flows = get_flows()
    # 新流程
    newFlows = []
    # 获取流程组件
    flowWidgets = arr.filter(widgets, lambda w:w.get("type") in ["etlDag","screenTask","think"])
    for w in flowWidgets:
        wFlow = None
        boardId = w.get("boardId")
        widgetId = w.get("id")
        widgetType = w.get("type")
        flowType = None
        wFlow = blockUtils.get_flow_from_block(w)
        if w.get("type") == "etlDag":
           flowType = "etlFlow"
        elif w.get("type") == "screenTask":
           flowType = "screenFlow"
        elif w.get("type") == "think":
           flowType = "thinkFlow"
        if wFlow is not None:
           name = blockUtils.get_title(w)
           aiMarks = w.get("aiMarks") or {}
           aiDescription = aiMarks.get("description")
           if aiDescription is not None:
               aiDescription = str(aiDescription).strip()
           if not aiDescription:
               aiDescription = wFlow.get("description")

           tags = aiMarks.get("tags") or []
           if not isinstance(tags, list):
               tags = []
           tags = [str(t).strip() for t in tags if t is not None and str(t).strip()]
           seen = set()
           uniqTags = []
           for t in tags:
               if t in seen:
                   continue
               uniqTags.append(t)
               seen.add(t)

           newFlow = {"boardId":boardId,"blockId":widgetId,"blockType":widgetType,"flowType":flowType,"id":wFlow.get("id"),"name":name,"description":aiDescription,"tags":uniqTags,"version":wFlow.get("version")}
           newFlows.append(newFlow)
    # 将flows中boardId相同的flows用newFlows替代，如果没有boardId相同的flows,就在flows后面追加newFlows
    if flows is None:
        flows = []
    # 按boardId分组newFlows
    newFlowsByBoardId = {}
    for nf in newFlows:
        bid = nf.get("boardId")
        if bid not in newFlowsByBoardId:
            newFlowsByBoardId[bid] = []
        newFlowsByBoardId[bid].append(nf)
    
    # 处理每个boardId的新流程
    processedBoardIds = set()
    result = []
    for f in flows:
        bid = f.get("boardId")
        if bid in newFlowsByBoardId:
            # 如果该boardId还未处理过，在当前位置插入新流程
            if bid not in processedBoardIds:
                result.extend(newFlowsByBoardId[bid])
                processedBoardIds.add(bid)
            # 跳过旧的流程（已被新流程替代）
        else:
            # 保留不需要替代的流程
            result.append(f)
    
    # 追加没有在flows中找到对应boardId的新流程
    for bid, nfs in newFlowsByBoardId.items():
        if bid not in processedBoardIds:
            result.extend(nfs)
    
    flows = result
    
    save_flows(flows)

# 删除board时，删除相关数据流
def delete_board_flows(boardId:str):
    # 获取flows
    flows = get_flows()
    if flows is None:
        flows = []
    newFlows = arr.filter(flows,lambda f:f.get("boardId") is not boardId)
    if(len(newFlows) != len(flows)):
      save_flows(newFlows)


class BuildFlowInput(BaseModel):
    flowId: str


@flowApp.post("/buildFlow", response_model=Resp)
async def build_flow(input: BuildFlowInput):
    flow_id = str(input.flowId or "").strip()
    if not flow_id:
        return Resp.fail(i18n_t("errors.flow_not_found"))

    flows = get_flows() or []
    meta = next((item for item in flows if isinstance(item, dict) and item.get("id") == flow_id), None)
    if not isinstance(meta, dict):
        return Resp.fail(i18n_t("errors.flow_not_found"))

    flow = _load_flow_by_id(flow_id)
    if not isinstance(flow, dict):
        return Resp.fail(i18n_t("errors.flow_not_found"))

    target_dir = os.path.normpath(
        os.path.join(configService.get_extension_workflows_path(), "local", flow_id)
    )
    os.makedirs(target_dir, exist_ok=True)
    fileService.write_json(os.path.join(target_dir, "flow.json"), flow)

    name = str(meta.get("name") or flow.get("name") or flow_id)
    version = str(meta.get("version") or flow.get("version") or "0.0.1")
    description = str(meta.get("description") or flow.get("description") or "")
    try:
        export_info = export_if_configured(
            extension_type="workFlow",
            extension_id=flow_id,
            name=name,
            version=version,
            description=description,
            package_dir=target_dir,
            funcs_candidates=[os.path.join(target_dir, "funcs.json")],
        )
    except BuildExportError as exc:
        return Resp.fail(i18n_t("errors.failed_to_export_build_result", detail=str(exc)))

    return Resp.ok({"success": True, "export": export_info})


@flowApp.post("/generateCodeByAi", response_model=Resp)
async def generate_code_by_ai_api(input: GenerateCodeInput):
    """用自然语言生成或修改代码节点的源码。"""
    return await generate_code_by_ai(input)
