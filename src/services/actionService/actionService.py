### 处理事件相关的内容
from enums import WidgetType
from fastapi import APIRouter
from d_types import Resp,ActionInput
from services import blocksboardService, messageService, fileService, configService
from c_types import Action
from utils import id,arr,time,block as blockUtils

from concurrent.futures import ThreadPoolExecutor
from typing import List,Union,Dict,Optional,Any
import asyncio
import os
import logging
from c_types import Flow
from engine.BlockFlowEngine import BlockFlowEngine
from services.llmService.llmService import llm_provider
from services.agentService.agentService import agent_tool_provider
from locales import t as i18n_t

actionApp = APIRouter()
logger = logging.getLogger(__name__)

# 创建线程池，用来执行阻塞IO任务（如文件读取）
# 增加线程数以支持更多并发IO，使用 min(32, cpu*4) 策略
pool = ThreadPoolExecutor(max_workers=min(32, (os.cpu_count() or 1) * 4))

# 限制同时运行的 job 数量，防止内存耗尽
job_semaphore = asyncio.Semaphore(100)

MAX_ACTION_JOBS = 500
ACTION_JOB_TTL_SECONDS = 60 * 60

# 事件触发类型
TRIGGER_TYPES = [
    # （卡片类型，触发方式）
    (WidgetType.TREND,"clickTrendDot"),
    (WidgetType.TREND,"clickTrendLine"),
    (WidgetType.LINE,"clickTrendDot"),
    (WidgetType.LINE,"clickTrendLine"),
    (WidgetType.TABLE,"clickRow"),
    (WidgetType.RANK,"clickRow"),
    (WidgetType.RATIO,"clickRatio"),
    (WidgetType.PIE,"clickRatio"),
    (WidgetType.NUMBER,"clickWidget"),
    (WidgetType.DIAL,"clickDial"),
    (WidgetType.HONEYCOMB,"clickHoneycomb"),
    (WidgetType.PIC,"clickPic"),
    (WidgetType.PIC,"dbClickPic"),
    (WidgetType.BUTTON,"onClick"),
    (WidgetType.BUTTON,"onDbClick"),
    (WidgetType.INPUT,"onChange"),
    (WidgetType.INPUT,"onBlur"),
    (WidgetType.SELECT,"onChange"),
    (WidgetType.SELECT,"onSelect"),
    (WidgetType.SELECT,"onBlur"),
    (WidgetType.MULIT_SELECT,"onChange"),
    (WidgetType.MULIT_SELECT,"onSelect"),
    (WidgetType.MULIT_SELECT,"onBlur"),
    (WidgetType.RADIO,"onClick"),
    (WidgetType.CHECKBOX,"onClick"),
    (WidgetType.SWITCH,"onClick"),
    (WidgetType.SLIDER,"onChange"),
    (WidgetType.SLIDER,"onChangeComplete"),
    (WidgetType.SCORE,"onChange"),
    (WidgetType.SCORE,"onHoverChange"),
    (WidgetType.RATE,"onChange"),
    (WidgetType.RATE,"onHoverChange"),
    (WidgetType.FILTER,"onChange"),
    (WidgetType.TIME_FILTER,"onChange"),
    (WidgetType.VARIABLE,"onChange"),
    (WidgetType.THINK,"output"),
    (WidgetType.CODE,"output"),
    (WidgetType.TERMINAL,"output"),
    (WidgetType.ETL_DAG,"output"),
    (WidgetType.SCREEN_TASK,"output"),
    (WidgetType.CLOCK,"onTick"),
]

# 优化查找性能
TRIGGER_TYPE_SET = {t[1] for t in TRIGGER_TYPES}

ACTION_JOBS =  Action.JobLines(type="action")

_FLOW_ENGINE: Optional[BlockFlowEngine] = None

def _get_flow_engine() -> BlockFlowEngine:
    global _FLOW_ENGINE
    if _FLOW_ENGINE is None:
        _FLOW_ENGINE = BlockFlowEngine({"llm_provider": llm_provider, "agent_tool_provider": agent_tool_provider})
    return _FLOW_ENGINE

def _get_funcs_root_dir() -> str:
    funcs_root = str(configService.get_functions_path() or "").strip()
    return os.path.abspath(funcs_root) if funcs_root else ""

def _safe_func_board_path(board_path: Optional[str]) -> str:
    p = str(board_path or "").strip()
    if not p:
        return ""
    funcs_root = _get_funcs_root_dir()
    if not os.path.isabs(p) and funcs_root:
        abs_target = os.path.abspath(os.path.join(funcs_root, p))
    else:
        abs_target = os.path.abspath(p)
    if not os.path.exists(abs_target) or not os.path.isfile(abs_target):
        return ""
    if funcs_root:
        try:
            if os.path.commonpath([funcs_root, abs_target]) != funcs_root:
                return ""
        except Exception:
            return ""
    if not abs_target.lower().endswith(".json"):
        return ""
    return abs_target

def _get_flow_from_widget(widget: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    return blockUtils.get_flow_from_block(widget)

def _is_flow_widget(widget: Dict[str, Any]) -> bool:
    w_type = str(widget.get("type") or "")
    return w_type in (WidgetType.ETL_DAG.value, WidgetType.SCREEN_TASK.value, WidgetType.THINK.value)

def _is_widget_rendered(widget_id: str, rendered_ids: Optional[List[str]]) -> bool:
    if not rendered_ids:
        return False
    return widget_id in rendered_ids

def _is_link_action(action_id:str) -> bool:
    return action_id in ("relate", "filter")

def _event_item_type(action_id:str) -> str:
    return "filter" if action_id == "filter" else "relate"

def _relate_link_line_ids(action: Action.Item) -> set:
    relate = getattr(action, "relate", None)
    if relate is None:
        return set()
    ids = getattr(relate, "linkLineIds", None)
    if ids is None and isinstance(relate, dict):
        ids = relate.get("linkLineIds")
    return {str(item) for item in (ids or []) if item}


def _all_targets_rendered(action_lines: List[Dict[str, Any]], rendered_ids: Optional[List[str]]) -> bool:
    if rendered_ids is None:
        return True
    targets = set()
    for line in action_lines or []:
        wid = blockUtils.get_line_block_id(line, "in")
        if wid:
            targets.add(wid)
    if not targets:
        return True
    return all(t in rendered_ids for t in targets)

def _flow_relate_var_name(in_dim: str, out_dim: str) -> str:
    text = (in_dim or "").strip()
    if text and text != "none" and not (text.startswith("[") and text.endswith("]")):
        return text
    raw = (out_dim or "").strip()
    if raw == "[value]":
        return "value"
    if raw and raw != "none" and not (raw.startswith("[") and raw.endswith("]")):
        return raw
    return "value"

def _build_flow_inputs_from_action_lines(params: Dict[str, Any], pipe_lines: List[Dict[str, Any]]) -> Dict[str, Any]:
    result: Dict[str, Any] = {}
    dims = (params or {}).get("dimensions") or []
    dims_map: Dict[str, Any] = {}
    if isinstance(dims, list):
        for d in dims:
            if not isinstance(d, dict):
                continue
            k = str(d.get("dsColId") or d.get("name") or "").strip()
            if not k:
                continue
            dims_map[k] = d.get("value")
    m_value = (params or {}).get("mValue")
    for line in pipe_lines or []:
        line_in = _get_nested_dict_value(line, "in")
        line_out = _get_nested_dict_value(line, "out")
        if not isinstance(line_in, dict) or not isinstance(line_out, dict):
            continue
        in_dim = str(line_in.get("dimension") or "").strip()
        out_dim = str(line_out.get("dimension") or "").strip()
        key = _flow_relate_var_name(in_dim, out_dim)
        if not key:
            continue
        if out_dim == "[value]":
            value = m_value
        else:
            value = dims_map.get(out_dim)
        result[key] = value
    return result

def _end_output_names(flow_dict: Optional[Dict[str, Any]]) -> List[str]:
    if not isinstance(flow_dict, dict):
        return []
    names: List[str] = []
    for node in flow_dict.get("nodes") or []:
        if not isinstance(node, dict) or node.get("type") != "end":
            continue
        for param in node.get("inParams") or []:
            if not isinstance(param, dict):
                continue
            name = str(param.get("name") or "").strip()
            if name and name not in names:
                names.append(name)
    return names

def _pick_end_outputs(flow_dict: Optional[Dict[str, Any]], outputs: Dict[str, Any]) -> Dict[str, Any]:
    names = _end_output_names(flow_dict)
    if not names:
        return {}
    picked: Dict[str, Any] = {}
    for name in names:
        picked[name] = (outputs or {}).get(name, "")
    return picked

def _build_params_from_flow_outputs(base_params: Dict[str, Any], widget_id: str, outputs: Dict[str, Any]) -> Dict[str, Any]:
    new_params: Dict[str, Any] = dict(base_params or {})
    new_params["serieId"] = widget_id
    dimensions: List[Dict[str, Any]] = []
    for k, v in (outputs or {}).items():
        dim_key = str(k or "").strip()
        if not dim_key:
            continue
        dimensions.append(
            {
                "dsColId": dim_key,
                "name": dim_key,
                "value": "" if v is None else str(v),
                "dsItemId": "",
                "dsTableId": "",
                "dbColName": "",
            }
        )
    new_params["dimensions"] = dimensions
    return new_params

def _get_nested_dict_value(data:Any,*keys:str)->Any:
    cur = data
    for key in keys:
        if not isinstance(cur, dict):
            return None
        cur = cur.get(key)
    return cur

def _set_nested_dict_value(data: Dict, *args: Any) -> None:
    if len(args) < 2:
        return
    keys = args[:-1]
    value = args[-1]
    cur = data
    for key in keys[:-1]:
        if key not in cur or not isinstance(cur.get(key), dict):
            cur[key] = {}
        cur = cur[key]
    cur[keys[-1]] = value

def _cleanup_action_jobs()->None:
    now = time.nowIntTimestamp()
    jobs = ACTION_JOBS.jobs
    if not jobs:
        return
    kept:List[Action.Job] = []
    for job in jobs:
        finishTime = getattr(job, "finishTime", None)
        if finishTime and now - finishTime > ACTION_JOB_TTL_SECONDS:
            continue
        kept.append(job)
    if len(kept) > MAX_ACTION_JOBS:
        kept.sort(key=lambda j: getattr(j, "createTime", 0), reverse=True)
        kept = kept[:MAX_ACTION_JOBS]
    ACTION_JOBS.jobs = kept

# 执行事件
@actionApp.post("/executeAction",response_model=Resp)
async def execute_action(executeInput:ActionInput.Execute):
    action = executeInput.action
    if not (action.actionId in ["relate","filter","update","delete"]):
        return Resp.fail(i18n_t("errors.invalid_event_type"))
    # 装载job
    job = Action.Job(id=id.new(), clientId=executeInput.clientId, status="pending")
    task = Action.UnitTask(id=id.new(),jobId=job.id, clientId=executeInput.clientId, parentId="",status="pending",blockId=executeInput.blockId,boardId=executeInput.boardId)
    task.action = executeInput.action
    task.params = executeInput.params
    task.boardPath = executeInput.boardPath
    task.renderedBlockIds = executeInput.renderedBlockIds
    job.tasks.append(task)
    ACTION_JOBS.jobs.append(job)
    _cleanup_action_jobs()
    # 将任务添加到后台运行
    add_job_to_pool(job.id)
    return Resp.ok()

def add_job_to_pool(id:str):
    job = arr.find(ACTION_JOBS.jobs,lambda j:j.id == id)
    if job:
        job.status = "working"
        # 直接在当前的事件循环中创建异步任务，而不是在线程池中开启新的事件循环
        # 使用 create_task 可以在后台并发执行
        asyncio.create_task(run_job_with_limit(id))

# 包装函数：带信号量限制的运行
async def run_job_with_limit(id: str):
    async with job_semaphore:
        await run_job(id)

# 运行任务
async def run_task(taskId:str,jobId:str):
    job = arr.find(ACTION_JOBS.jobs,lambda j:j.id == jobId)
    if not job:
        return
    task = arr.find(job.tasks,lambda t:t.id == taskId)
    if not task:
        return
    task.exeCount = getattr(task, "exeCount", 0) + 1
    task.status = "working"
    if not task.action:
        task.status = "finished"
        task.errorMsg = "no action"
        return
    board_path = _safe_func_board_path(getattr(task, "boardPath", None))
    cache_key = f"path:{board_path}" if board_path else f"id:{task.boardId}"
    board = arr.find(job.boardsCache,lambda b:b.get("_cacheKey") == cache_key)
    
    # 如果缓存中没有，从磁盘/数据库读取
    if not board:
        try:
          loop = asyncio.get_running_loop()
          if board_path:
              board = await loop.run_in_executor(pool, fileService.read_json_to_dict, board_path, True)
          else:
              # read_board 是同步阻塞操作，使用 run_in_executor 在线程池中执行，避免阻塞主循环
              board = await loop.run_in_executor(pool, blocksboardService.read_board, task.boardId)
          if board:
              if isinstance(board, dict):
                  blockUtils.normalize_board(board)
                  board["_cacheKey"] = cache_key
              job.boardsCache.append(board)
        except Exception as e:
          logger.exception("Error reading board: %s", str(e))
          task.status = "finished"
          task.errorMsg = f"Error reading board: {str(e)}"
          return
          
    if not board:
        task.status = "finished"
        task.errorMsg = "no board"
        return
    widgets = blockUtils.get_blocks(board)
    widget = arr.find(widgets,lambda w:w.get("id") == task.blockId)
    if not widget:
        task.status = "finished"
        task.errorMsg = "no widget"
        return
    lines = widget.get("lines") or []
    actionLines = arr.filter(lines,lambda l:l.get("actionId") == task.action.id)
    # 只保留当前事件仍关联的连接。取消关联后管道可能还留在卡片上，不能继续生效
    if _is_link_action(task.action.actionId):
        allowed_link_line_ids = _relate_link_line_ids(task.action)
        actionLines = arr.filter(
            actionLines, lambda l: l.get("linkLineId") in allowed_link_line_ids
        )
    # 过滤掉已删除维度的连接
    actionLines = filter_lines(actionLines,widget,board)
    
    # 触发事件的board页id
    triggerBoardId = arr.head(job.tasks).boardId
    print("actionLines=================>>>>",actionLines)
    # 如果是可以直接交给前端完成的任务，由前端完成
    if is_front_task(task,triggerBoardId,actionLines):
        await run_front_task(task,actionLines)
        task.frontTask = True
    else:
        await run_backend_task(job, task, board, widget, actionLines)
    
    # 标记任务完成
    task.status = "finished"

# 过滤掉已删除维度的连接
def _line_target_id(line: Dict, widget: Dict) -> str:
    """连接组件下拉看的是 linkLine.toId。管道 in.blockId 可能还指着旧卡片。"""
    link_id = str((line or {}).get("linkLineId") or "")
    if link_id:
        for link in (widget or {}).get("linkLines") or []:
            if not isinstance(link, dict):
                continue
            if str(link.get("id") or "") != link_id:
                continue
            to_id = str(link.get("toId") or "").strip()
            if to_id:
                return to_id
    return str(blockUtils.get_line_block_id(line, "in") or "")

def _align_line_target(line: Dict, widget: Dict) -> Dict:
    target_id = _line_target_id(line, widget)
    if not target_id or not isinstance(line, dict):
        return line
    node = line.get("in")
    if not isinstance(node, dict) or node.get("blockId") == target_id:
        return line
    aligned = dict(line)
    aligned["in"] = dict(node)
    aligned["in"]["blockId"] = target_id
    return aligned

def filter_lines(lines:List[Dict],outWidget:Dict,board:Dict):
    newLines = []
    # 优化查找性能，建立id映射
    widgets = blockUtils.get_blocks(board)
    widgets_map = {w.get("id"): w for w in widgets}

    for raw_line in lines:
        line = _align_line_target(raw_line, outWidget)
        inWidgetId = blockUtils.get_line_block_id(line, "in")
        inWidget = widgets_map.get(inWidgetId)
        if inWidget:
            # 时间过滤器只把查询时间交给目标卡片，连线上没有维度映射
            if str((outWidget or {}).get("type") or "") == WidgetType.TIME_FILTER.value:
                newLines.append(line)
                continue
            outDim = _get_nested_dict_value(line,"out","dimension")
            inDim = _get_nested_dict_value(line,"in","dimension")
            if blockUtils.is_block_dimension(outWidget,outDim,True) and blockUtils.is_block_dimension(inWidget,inDim,True):
                newLines.append(line)
            # 如果不是图表卡片，不需要这样校验维度
            elif not blockUtils.is_chart_block(inWidget.get("type")):
                if not str(inDim or "").strip():
                    _set_nested_dict_value(line,"in","dimension",outDim)
                newLines.append(line)
    return newLines

   
# 运行job
async def run_job(id:str):
    job = arr.find(ACTION_JOBS.jobs,lambda j:j.id == id)
    if not job:
        return
        
    # 使用循环替代递归，避免栈溢出
    try:
        while True:
            tasks = job.tasks
            pendingTasks = arr.filter(tasks,lambda t:t.status == "pending")
            if len(pendingTasks) == 0:
                break
            for task in pendingTasks:
                await run_task(taskId=task.id,jobId=id)
        job.success = all(getattr(t, "errorMsg", None) is None for t in job.tasks)
    except Exception:
        job.success = False
        logger.exception("run_job failed: jobId=%s", id)
    finally:
        job.status = "finished"
        job.finishTime = time.nowIntTimestamp()
        run_job_done(f"Job {id} finished")
        _cleanup_action_jobs()
    return job

# 运行job完成
def run_job_done(response):
    logger.info("run job done %s", response)

# 是否是可呼叫前端执行的action
def is_front_task(task:Action.UnitTask,triggerBoardId:str,actionLines):
    action = task.action
    if not action:
        return False
    if not actionLines:
        return False
    # 优化：使用set查找，O(1)复杂度
    if (
        _is_link_action(action.actionId)
        and action.trigger in TRIGGER_TYPE_SET
        and triggerBoardId == task.boardId
        and _all_targets_rendered(actionLines, getattr(task, "renderedBlockIds", None))
    ):
        return True
    return False

async def run_backend_task(job: Action.Job, task: Action.UnitTask, board: Dict[str, Any], widget: Dict[str, Any], action_lines: List[Dict[str, Any]]):
    action = task.action
    if not action:
        return
    if not _is_link_action(action.actionId):
        return

    rendered_ids: Optional[List[str]] = getattr(task, "renderedBlockIds", None)
    groups = arr.group_by(action_lines or [], lambda l: blockUtils.get_line_block_id(l, "in"))
    for to_widget_id, group_values in (groups or {}).items():
        if not to_widget_id:
            continue
        if rendered_ids is None or _is_widget_rendered(to_widget_id, rendered_ids):
            msg_item = Action.FrontMessageItem(
                boardId=task.boardId,
                fromBlockId=task.blockId,
                toBlockId=to_widget_id,
                actionId=action.id,
            )
            msg_item.type = _event_item_type(action.actionId)
            msg_item.pipeLines = group_values
            msg_item.params = task.params or {}
            front_msg = Action.FrontMessage(type="blockEvent")
            front_msg.items = [msg_item]
            await messageService.sent_msg(task.clientId, front_msg.model_dump())
            continue

        widgets = blockUtils.get_blocks(board or {})
        to_widget = arr.find(widgets, lambda w: w.get("id") == to_widget_id)
        if not to_widget:
            continue

        if not _is_flow_widget(to_widget):
            continue

        flow_dict = _get_flow_from_widget(to_widget)
        if not flow_dict:
            continue

        flow_inputs = _build_flow_inputs_from_action_lines(task.params or {}, group_values)
        try:
            engine = _get_flow_engine()
            flow = Flow.Flow(**flow_dict)
            result = await engine.execute(flow, inputs=flow_inputs)
        except Exception as e:
            logger.exception("run flow widget failed: %s", str(e))
            continue

        raw_outputs = getattr(result, "outputs", None) or {}
        outputs = _pick_end_outputs(flow_dict, raw_outputs)
        has_out_lines = False
        for line in (to_widget.get("lines") or []):
            if blockUtils.get_line_block_id(line, "out") == to_widget_id:
                has_out_lines = True
                break
        if not has_out_lines:
            continue

        actions = to_widget.get("actions") or []
        for a in actions:
            if not isinstance(a, dict):
                continue
            if not a.get("enable", True):
                continue
            if a.get("validError"):
                continue
            if a.get("actionId") not in ["relate", "filter", "update", "delete"]:
                continue
            if a.get("trigger"):
                if a.get("trigger") != "output":
                    continue
            else:
                continue

            child = Action.UnitTask(
                id=id.new(),
                jobId=job.id,
                clientId=task.clientId,
                parentId=task.id,
                status="pending",
                blockId=to_widget_id,
                boardId=task.boardId,
            )
            child.action = Action.Item(**a)
            child.params = _build_params_from_flow_outputs(task.params or {}, to_widget_id, outputs)
            child.boardPath = getattr(task, "boardPath", None)
            child.renderedBlockIds = rendered_ids
            job.tasks.append(child)

# 直接呼叫前端执行task
async def run_front_task(task:Action.UnitTask,actionLines):
    messageItems:List[Action.FrontMessageItem] = []
    # 先按目标组件id进行分组
    try:
        linesGroups = arr.group_by(actionLines,lambda l:blockUtils.get_line_block_id(l, "in"))
        groupsValues = linesGroups.items()
        for blockId, groupValues in groupsValues:
            if not blockId:
                continue
            msgItem = Action.FrontMessageItem(boardId=task.boardId,fromBlockId=task.blockId,toBlockId=blockId,actionId=task.action.id)
            msgItem.type = _event_item_type(task.action.actionId)
            msgItem.pipeLines = groupValues
            msgItem.params = task.params or {}
            messageItems.append(msgItem)
    except Exception as e:
        task.errorMsg = f"build front msg failed: {str(e)}"
        logger.exception("build front msg failed: %s", str(e))
        return
    if not messageItems:
        task.errorMsg = "no front message items"
        return
    frontMsg = Action.FrontMessage(type="blockEvent")
    frontMsg.items = messageItems
    # 发送消息给前端页面
    await messageService.sent_msg(task.clientId,frontMsg.model_dump())


# 修改线程池中的线程数
def change_pool_threads(threadCount:int):
    """
    安全地修改线程池中的线程数
    
    Args:
        threadCount (int): 新的线程数量，必须大于0
        
    Returns:
        bool: 修改是否成功
    """
    global pool
    thread_count = threadCount
    if thread_count <= 0:
        return False
    
    try:
        # 关闭旧的线程池
        # wait=False 避免阻塞当前线程（通常是事件循环）
        pool.shutdown(wait=False)
        # 创建新的线程池
        pool = ThreadPoolExecutor(max_workers=thread_count)
        return True
    except Exception as e:
        logger.exception("修改线程池线程数失败: %s", str(e))
        # 如果失败，确保重新创建一个线程池
        pool = ThreadPoolExecutor(max_workers=10)
        return False
