from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Request
from pydantic import BaseModel, Field
from d_types import Resp, BlockInput
from services import configService,updateService,fileService,dsService,flowService
from services.extensionService import bespokePluginService
from utils import arr,fTime,office,block as blockUtils,agentHooks
from pydash import collections,clone_deep
import uuid
import os
import base64
import json
from locales import t as i18n_t

blockApp = APIRouter()

def get_book_path():
    book_path = configService.get_current_opening_book()
    return book_path

def _get_files_folder_path():
    return get_book_path() + "/fatFiles"

def _parse_plugin_board_id(board_id: str):
    if not isinstance(board_id, str):
        return None
    prefix = "plugin:"
    if not board_id.startswith(prefix):
        return None
    rest = board_id[len(prefix):]
    parts = rest.split(":", 1)
    if len(parts) != 2:
        return None
    plugin_id = str(parts[0] or "").strip()
    board_name = str(parts[1] or "").strip()
    if not plugin_id or not board_name:
        return None
    return plugin_id, board_name

def _get_plugin_board_path(plugin_id: str, board_name: str) -> str:
    if bespokePluginService.is_bespoke_plugin(plugin_id):
        return bespokePluginService.get_bespoke_plugin_board_file_path(
            plugin_id, board_name
        )
    plugins_root = configService.get_plugins_path()
    return os.path.normpath(os.path.join(plugins_root, plugin_id, "files", f"{board_name}.json"))

def _resolve_board_file_path(board_id: str):
    parsed = _parse_plugin_board_id(board_id)
    if parsed:
        plugin_id, board_name = parsed
        return _get_plugin_board_path(plugin_id, board_name), board_name, plugin_id
    return _get_files_folder_path() + "/" + board_id + ".json", board_id, None

def _ensure_list(v):
    if isinstance(v, list):
        return v
    return []

def _map_blocks_board_id(blocks, board_id: str):
    for w in _ensure_list(blocks):
        if isinstance(w, dict):
            w["boardId"] = board_id

def _read_board_file(board_id: str):
    filePath, store_board_id, plugin_id = _resolve_board_file_path(board_id)
    try:
        boardFile = fileService.read_json_to_dict(filePath)
    except FileNotFoundError:
        if plugin_id:
            boardFile = {
                "id": store_board_id,
                "name": store_board_id,
                "type": "dashboard",
                "version": "0.01",
                "blocks": [],
                "createTime": fTime.now(),
                "lastUpdatedTime": fTime.now(),
            }
        else:
            return None, filePath, store_board_id, plugin_id
    except Exception as e:
        print("error", e)
        return None, filePath, store_board_id, plugin_id

    if not isinstance(boardFile, dict):
        boardFile = {}

    blockUtils.normalize_board(boardFile)
    blocks = blockUtils.get_blocks(boardFile)
    if not isinstance(blocks, list):
        blockUtils.set_blocks(boardFile, [])
        boardFile["lastUpdatedTime"] = fTime.now()
        try:
            fileService.write_json(filePath, boardFile)
        except Exception as e:
            print("error", e)

    if plugin_id:
        _map_blocks_board_id(blockUtils.get_blocks(boardFile), store_board_id)
        boardFile["id"] = store_board_id

    return boardFile, filePath, store_board_id, plugin_id


@blockApp.post("/readExcelFile", response_model=Resp)
async def read_excel_file(request: Request):
    try:
        body = await request.json()
    except Exception:
        return Resp.fail(i18n_t("errors.invalid_parameters"))
    file_path = str((body or {}).get("filePath") or "").strip()
    if not file_path:
        return Resp.fail(i18n_t("errors.file_path_cannot_be_empty"))
    abs_path = fileService.get_absolute_path(file_path, True)
    if not os.path.isfile(abs_path):
        return Resp.fail(i18n_t("errors.file_not_found"))
    lower_path = abs_path.lower()
    try:
        if lower_path.endswith(".docx"):
            file_bytes = office.extract_text_from_docx(abs_path).encode("utf-8")
        elif lower_path.endswith(".doc"):
            file_bytes = office.extract_text_from_doc(abs_path).encode("utf-8")
        elif lower_path.endswith(".pptx"):
            file_bytes = office.extract_document_from_pptx(abs_path).encode("utf-8")
        else:
            with open(abs_path, "rb") as f:
                file_bytes = f.read()
    except Exception as e:
        import traceback
        traceback.print_exc()
        return Resp.fail(i18n_t("errors.failed_to_read_file_2", detail=str(e)))
    if not file_bytes:
        return Resp.fail(i18n_t("errors.file_content_is_empty"))
    encoded = base64.b64encode(file_bytes).decode("utf-8")
    return Resp.ok({
        "base64": encoded,
        "filePath": abs_path,
        "fileName": os.path.basename(abs_path)
    })

@blockApp.post("/saveExcelFile", response_model=Resp)
async def save_excel_file(request: Request):
    try:
        body = await request.json()
    except Exception:
        return Resp.fail(i18n_t("errors.invalid_parameters"))
    file_path = str((body or {}).get("filePath") or "").strip()
    base64_content = str((body or {}).get("base64") or "").strip()
    if not file_path:
        return Resp.fail(i18n_t("errors.file_path_cannot_be_empty"))
    if not base64_content:
        return Resp.fail(i18n_t("errors.file_content_cannot_be_empty"))
    abs_path = fileService.get_absolute_path(file_path, True)
    try:
        file_bytes = base64.b64decode(base64_content)
    except Exception:
        return Resp.fail(i18n_t("errors.invalid_file_content"))
    try:
        parent_dir = os.path.dirname(abs_path)
        if parent_dir:
            os.makedirs(parent_dir, exist_ok=True)
        lower_path = abs_path.lower()
        if lower_path.endswith(".pptx"):
            if not office.write_pptx_from_document_data(abs_path, file_bytes):
                return Resp.fail(i18n_t("errors.invalid_pptx_content"))
        elif lower_path.endswith(".docx"):
            if not office.write_docx_from_document_data(abs_path, file_bytes):
                return Resp.fail(i18n_t("errors.invalid_docx_content"))
        elif lower_path.endswith(".doc"):
            if not office.write_doc_from_document_data(abs_path, file_bytes):
                return Resp.fail(i18n_t("errors.invalid_docx_content"))
        else:
            with open(abs_path, "wb") as f:
                f.write(file_bytes)
    except Exception as e:
        print("error", e)
        return Resp.fail(i18n_t("errors.failed_to_save_file"))
    return Resp.ok({
        "filePath": abs_path,
        "fileName": os.path.basename(abs_path)
    })

@blockApp.post("/syncExcelDataSource", response_model=Resp)
async def sync_excel_data_source_api(request: Request):
    try:
        body = await request.json()
    except Exception:
        return Resp.fail(i18n_t("errors.invalid_parameters"))
    from services.blockService.excelDataSource import sync_excel_data_source
    return sync_excel_data_source(body or {})

def _dump_block(input: BlockInput.Input):
    payload = input.model_dump()
    blockUtils.normalize_block(payload)
    if payload.get("options") is None:
        payload["options"] = {}
    if payload.get("commonOptions") is None:
        payload["commonOptions"] = {}
    if payload.get("reqParams") is None:
        payload["reqParams"] = {}
    return payload

# 保存组件
@blockApp.post("/addBlock",response_model=Resp)
@agentHooks.refresh_resource("refresh_board")
async def add_block(input:BlockInput.Input, request: Request):
    boardFile, filePath, store_board_id, plugin_id = _read_board_file(input.boardId)
    if not boardFile:
        return Resp.fail(i18n_t("errors.board_file_not_found"))
    blocks = blockUtils.get_blocks(boardFile)
    # 新建卡片id
    id = uuid.uuid4().__str__()
    input.id = id
    newBlock = _dump_block(input)
    now = fTime.now()
    if not newBlock.get("createTime"):
        newBlock["createTime"] = now
    newBlock["lastUpdatedTime"] = now
    if plugin_id:
        newBlock["boardId"] = store_board_id
    # 如果是数据源组件 同步数据源信息到数据源配置
    if newBlock['type'] == 'dbSource':
       dsInfo = blockUtils.get_ds_info(newBlock)
       if dsInfo:
          dsInfo['blockPath'] = [input.boardId,input.id]
          try:
             dsId = dsService.sync_dbs_from_block(dsInfo)
             dsInfo["id"] = dsId
          except Exception as e:
             import traceback
             traceback.print_exc()
             return Resp.fail(i18n_t("errors.failed_to_sync_data_source", detail=str(e)))
    arr.push(blocks, newBlock)
    blockUtils.set_blocks(boardFile, blocks)
    boardFile["lastUpdatedTime"] = fTime.now()
    try:
       fileService.write_json(filePath, boardFile)
    except Exception as e:
       import traceback
       traceback.print_exc()
       return Resp.fail(i18n_t("errors.edit_failed_2", detail=str(e))) 
    if plugin_id:
        outBlock = clone_deep(newBlock)
        outBlock["boardId"] = input.boardId
        return Resp.ok(outBlock)
    return Resp.ok(newBlock)

# 编辑组件
@blockApp.post("/editBlock",response_model=Resp)
@agentHooks.refresh_resource("refresh_board")
async def edit_block(input:BlockInput.Input, request: Request):
    boardFile, filePath, store_board_id, plugin_id = _read_board_file(input.boardId)
    if not boardFile:
        return Resp.fail(i18n_t("errors.board_file_not_found"))
    blocks = blockUtils.get_blocks(boardFile)
    editBlock = arr.find(blocks, lambda item: item["id"] == input.id)
    if not editBlock:
        return Resp.fail(i18n_t("errors.edit_failed_component_does_not_exist"))
    payload = _dump_block(input)
    payload.pop("id", None)
    payload.pop("createTime", None)
    editBlock.update(payload)
    editBlock["lastUpdatedTime"] = fTime.now()
    blockUtils.normalize_block(editBlock)
    if plugin_id:
        editBlock["boardId"] = store_board_id

    blockUtils.set_blocks(boardFile, blocks)
    boardFile["lastUpdatedTime"] = fTime.now()
    try:
       fileService.write_json(filePath, boardFile)
       sync_blocks(blocks)
    except Exception as e:
       print("error",e)
       return Resp.fail(i18n_t("errors.edit_failed")) 
    if plugin_id:
        outBlock = clone_deep(editBlock)
        outBlock["boardId"] = input.boardId
        return Resp.ok(outBlock)
    return Resp.ok(editBlock)

# 编辑事件
@blockApp.post("/editActions",response_model=Resp)
async def edit_block_actions(input:BlockInput.ActionsInput):
    boardFile, filePath, store_board_id, plugin_id = _read_board_file(input.boardId)
    if not boardFile:
        return Resp.fail(i18n_t("errors.board_file_not_found"))
    blocks = blockUtils.get_blocks(boardFile)
    editBlock = arr.find(blocks, lambda item: item["id"] == input.id)
    if not editBlock:
        return Resp.fail(i18n_t("errors.failed_to_edit_the_event_component_does_not_exis"))
    editBlock["actions"] = input.actions
    blockUtils.normalize_block(editBlock)
    blockUtils.set_blocks(boardFile, blocks)
    boardFile["lastUpdatedTime"] = fTime.now()
    try:
       fileService.write_json(filePath, boardFile)
    except Exception as e:
       print("error",e)
       return Resp.fail(i18n_t("errors.failed_to_edit_the_event")) 
    if plugin_id:
        outBlock = clone_deep(editBlock)
        outBlock["boardId"] = input.boardId
        return Resp.ok(outBlock)
    return Resp.ok(editBlock)

# 编辑管线
@blockApp.post("/editLines",response_model=Resp)
async def edit_block_lines(input:BlockInput.LinesInput):
    boardFile, filePath, store_board_id, plugin_id = _read_board_file(input.boardId)
    if not boardFile:
        return Resp.fail(i18n_t("errors.board_file_not_found"))
    blocks = blockUtils.get_blocks(boardFile)
    editBlock = arr.find(blocks, lambda item: item["id"] == input.id)
    if not editBlock:
        return Resp.fail(i18n_t("errors.failed_to_edit_the_event_component_does_not_exis"))
    editBlock["lines"] = input.lines
    blockUtils.normalize_block(editBlock)
    blockUtils.set_blocks(boardFile, blocks)
    boardFile["lastUpdatedTime"] = fTime.now()
    try:
       fileService.write_json(filePath, boardFile)
    except Exception as e:
       print("error",e)
       return Resp.fail(i18n_t("errors.failed_to_edit_the_event")) 
    if plugin_id:
        outBlock = clone_deep(editBlock)
        outBlock["boardId"] = input.boardId
        return Resp.ok(outBlock)
    return Resp.ok(editBlock)

# 编辑连接线
@blockApp.post("/editLinkLines",response_model=Resp)
async def edit_block_link_lines(input:BlockInput.LinkLinesInput):
    boardFile, filePath, store_board_id, plugin_id = _read_board_file(input.boardId)
    if not boardFile:
        return Resp.fail(i18n_t("errors.board_file_not_found"))
    blocks = blockUtils.get_blocks(boardFile)
    editBlock = arr.find(blocks, lambda item: item["id"] == input.id)
    if not editBlock:
        return Resp.fail(i18n_t("errors.failed_to_edit_the_event_component_does_not_exis"))
    editBlock["linkLines"] = input.linkLines
    blockUtils.normalize_block(editBlock)
    blockUtils.set_blocks(boardFile, blocks)
    boardFile["lastUpdatedTime"] = fTime.now()
    try:
       fileService.write_json(filePath, boardFile)
    except Exception as e:
       print("error",e)
       return Resp.fail(i18n_t("errors.failed_to_edit_the_event")) 
    if plugin_id:
        outBlock = clone_deep(editBlock)
        outBlock["boardId"] = input.boardId
        return Resp.ok(outBlock)
    return Resp.ok(editBlock)


# 查询触发条件
@blockApp.post("/allActionTriggers",response_model=Resp)
async def all_action_triggers():
    from services import actionService
    oTypes = actionService.TRIGGER_TYPES
    triggers = arr.map(oTypes,lambda item:{"blockType":item[0].value,"trigger":item[1]})
    return Resp.ok(triggers)

# 根据卡片类型查询触发条件
@blockApp.post("/actionTriggers",response_model=Resp)
async def action_triggers(input:BlockInput.Trigger):
   from services import actionService
   types = arr.filter(actionService.TRIGGER_TYPES,lambda t:t[0].value == input.blockType)
   triggers = arr.map(types,lambda item:{"blockType":item[0].value,"trigger":item[1]})
   return Resp.ok(triggers)

# 克隆组件
@blockApp.post("/cloneBlock",response_model=Resp)
async def clone_block(clonedInput:BlockInput.Clone):
    board_id = clonedInput.boardId or (clonedInput.inputs[0].boardId if clonedInput.inputs else None)
    if not board_id:
        return Resp.fail(i18n_t("errors.board_file_not_found"))
    boardFile, filePath, store_board_id, plugin_id = _read_board_file(board_id)
    if not boardFile:
        return Resp.fail(i18n_t("errors.board_file_not_found"))
    blocks = blockUtils.get_blocks(boardFile)
    blockIds = collections.map_(blocks,lambda item:item["id"])
    inputIds = collections.map_(clonedInput.inputs,lambda item:item.id)
    # 检查id是否重复
    if arr.find(blockIds,lambda wId:arr.find(inputIds,lambda iId:iId == wId)):
        return Resp.fail(i18n_t("errors.the_cloned_card_id_already_exists"))
    for input in clonedInput.inputs:
        new_w = _dump_block(input)
        if plugin_id:
            new_w["boardId"] = store_board_id
        arr.push(blocks,new_w)
    blockUtils.set_blocks(boardFile, blocks)
    boardFile["lastUpdatedTime"] = fTime.now()
    try:
       fileService.write_json(filePath, boardFile)
    except Exception as e:
       print("error",e)
       return Resp.fail(i18n_t("errors.clone_failed")) 
    return Resp.ok()

# 删除组件
@blockApp.post("/deleteBlock",response_model=Resp)
@agentHooks.refresh_resource("refresh_board")
async def remove_block(input:BlockInput.Delete, request: Request):
    boardFile, filePath, store_board_id, plugin_id = _read_board_file(input.boardId)
    if not boardFile:
        return Resp.fail(i18n_t("errors.board_file_not_found"))
    blocks = blockUtils.get_blocks(boardFile)
    delBlock = arr.find(blocks, lambda item: item["id"] == input.id)
    if not delBlock:
        return Resp.fail(i18n_t("errors.delete_failed_component_does_not_exist"))
    # 有些组件如容器可能存在子组件
    removeBlockIds = blockUtils.get_all_descendant_block_ids(blocks, delBlock) + [input.id]
    
    # 找到要删除的组件中的数据源组件
    dsBlocks = arr.filter(blocks,lambda w:w["type"] == 'dbSource')
    if dsBlocks:
       for w in dsBlocks:
          dsId = blockUtils.get_ds_info(w).get("id", "")
          if dsId:
             dsService.delete_ds(dsId) #删除相关数据源

    newBlocks = collections.filter_(blocks ,lambda item: not collections.find(removeBlockIds,lambda rId:rId == item["id"]))
    blockUtils.set_blocks(boardFile, newBlocks)
    boardFile["lastUpdatedTime"] = fTime.now()
    try:
       fileService.write_json(filePath, boardFile)
       sync_blocks(newBlocks)
    except Exception as e:
       print("error",e)
       return Resp.fail(i18n_t("errors.delete_failed")) 
    return Resp.ok(newBlocks)


class ConfigDocSyncInput(BaseModel):
    pluginId: str = ""
    docs: List[Dict[str, Any]] = Field(default_factory=list)


class ConfigDocQueryInput(BaseModel):
    # 模型只填其中一个时，另一个会以 null 进来。None 按没传处理。
    type: Optional[str] = None
    keyword: Optional[str] = None


@blockApp.post("/syncConfigDocs", response_model=Resp)
def sync_config_docs(input: ConfigDocSyncInput):
    """插件注册或卸载卡片时，同步该插件的配置说明。"""
    from services.blockService.blockConfigDocService import replace_plugin_config_docs
    result = replace_plugin_config_docs(input.pluginId, input.docs)
    if result.get("error"):
        return Resp.fail(str(result.get("error")))
    return Resp.ok(result)


@blockApp.post("/getConfigDoc", response_model=Resp)
def get_config_doc(input: ConfigDocQueryInput):
    """按卡片类型或关键词返回配置说明。都不传时返回目录。"""
    from services.blockService.blockConfigDocService import query_config_docs
    return Resp.ok(query_config_docs(input.type, input.keyword))


# 同步卡片配置信息到一些提取的公共文件
def sync_blocks(blocks):
   # 同步flows
   flowService.sync_flows(blocks)
