from fastapi import APIRouter,Request
import os
from typing import Union
from services import configService,updateService,fileService,messageService,dsService,flowService,blockService
from services.extensionService import bespokePluginService
from d_types import Resp,LayoutInput,Infos,BoardInput
from utils import arr,fTime,agentHooks,block as blockUtils
from pydash import collections,clone_deep
import uuid
from locales import t as i18n_t

blocksApp = APIRouter()

def get_book_path():
    book_path = configService.get_current_opening_book()
    return book_path

def get_files_info_path():
    return get_book_path()+"/files.json"

def get_files_folder_path():
    return get_book_path()+"/fatFiles"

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

def _ensure_list(v):
    if isinstance(v, list):
        return v
    return []

def _map_board_for_output(board: dict, out_board_id: str):
    if not isinstance(board, dict):
        return board
    blockUtils.normalize_board(board)
    board["id"] = out_board_id
    blocks = blockUtils.get_blocks(board)
    for w in blocks:
        if isinstance(w, dict):
            w["boardId"] = out_board_id
    blockUtils.set_blocks(board, blocks)
    return board

def _map_board_for_store(board: dict, store_board_id: str):
    if not isinstance(board, dict):
        return board
    blockUtils.normalize_board(board)
    board["id"] = store_board_id
    blocks = blockUtils.get_blocks(board)
    for w in blocks:
        if isinstance(w, dict):
            w["boardId"] = store_board_id
    blockUtils.set_blocks(board, blocks)
    return board

def _touch_plugin_updated_time(plugin_id: str):
    plugins_root = configService.get_plugins_path()
    plugin_dir = os.path.normpath(os.path.join(plugins_root, plugin_id))
    app_path = os.path.normpath(os.path.join(plugin_dir, "app.json"))
    now = fTime.now()
    try:
        app_detail = fileService.read_json_to_dict(app_path, True)
    except Exception:
        app_detail = None
    if isinstance(app_detail, dict):
        app_detail["lastUpdatedTime"] = now
        try:
            fileService.write_json(app_path, app_detail)
        except Exception:
            pass
    index_path = os.path.normpath(os.path.join(plugins_root, "apps.json"))
    try:
        apps_index = fileService.read_json_to_dict(index_path, True)
    except Exception:
        apps_index = None
    if isinstance(apps_index, list):
        updated = False
        for it in apps_index:
            if isinstance(it, dict) and str(it.get("id") or "").strip() == plugin_id:
                it["lastUpdatedTime"] = now
                updated = True
        if updated:
            try:
                fileService.write_json(index_path, apps_index)
            except Exception:
                pass

def get_files_info():
    try:
     return fileService.read_json_to_dict(get_files_info_path())
    except FileNotFoundError as e:
     # 如果读取不到新建一个空文件信息列表
     fileService.write_json(get_files_info_path(),[])
     return []
    except Exception as e:
     print("error",e)
     return []

# 新建文件
@blocksApp.post("/createBoard",response_model=Resp)
@agentHooks.refresh_resource("refresh_catalogs")
async def create_board(input:BoardInput.BoardCreateInput, request: Request):
    name = input.name
    parentId = input.parentId
    activeCatalog = input.activeCatalog
    # 空字符串视为无父级（根级文件）
    if parentId is not None and not str(parentId).strip():
        parentId = None
    # 新建文件名 （随机uuid名称）
    id = uuid.uuid4().__str__()
    fileName = id+".json"
    # 检查pid是否存在
    filesInfo = get_files_info()

    if parentId is not None:
        if not arr.find(filesInfo,lambda item:item['id'] == parentId):
            return Resp.fail(i18n_t("errors.parent_file_not_found"))
    
    newBoard = { "id":id, 
                 "parentId":parentId,
                 "name":name,
                 "type":input.type,
                 "version":'0.01',
                 "blocks":[],
                 "createTime":fTime.now(),
                 "lastUpdatedTime":fTime.now()
                 }
    newFileInfo = {"id":id,"parentId":parentId,"name":name}
    if activeCatalog:
      arr.insert_after(filesInfo,newFileInfo,lambda item:item['id'] == activeCatalog)
    else:
      filesInfo.append(newFileInfo)
    try:
     fileService.write_json(get_files_info_path(),filesInfo)
     fileService.write_json(get_files_folder_path()+"/"+fileName,newBoard)   
    except Exception as e:
     print("error",e)
     return Resp.fail(i18n_t("errors.failed_to_load_layout_settings"))
    return  Resp.ok(newBoard)

# 编辑文件
@blocksApp.post("/editBoard",response_model=Resp)
@agentHooks.refresh_resource("refresh_catalogs")
async def edit_board(input:BoardInput.BoardInput, request: Request):
    parsed = _parse_plugin_board_id(input.id)
    if parsed:
        plugin_id, board_name = parsed
        file_path = _get_plugin_board_path(plugin_id, board_name)
        try:
            edit_file = fileService.read_json_to_dict(file_path, True)
        except Exception:
            edit_file = {}
        if not isinstance(edit_file, dict):
            edit_file = {}
        edit_file["name"] = input.name
        edit_file["type"] = input.type
        if not edit_file.get("version"):
            edit_file["version"] = "0.01"
        if not edit_file.get("createTime"):
            edit_file["createTime"] = fTime.now()
        edit_file["lastUpdatedTime"] = fTime.now()
        oBlocks = blockUtils.get_blocks(edit_file)
        newBlocks = arr.map(input.blocks,lambda w:w.model_dump())
        for w in newBlocks:
            oW = arr.find(oBlocks,lambda o:o.get("id")==w.get("id"))
            if oW:
                w["createTime"] = oW.get("createTime")
                w["lastUpdatedTime"] = oW.get("lastUpdatedTime")
                w["actions"] = oW.get("actions")
                w["lines"] = oW.get("lines")
                w["linkLines"] = oW.get("linkLines")
            blockUtils.normalize_block(w)
        blockUtils.set_blocks(edit_file, newBlocks)
        edit_file = _map_board_for_store(edit_file, board_name)
        try:
            os.makedirs(os.path.dirname(file_path), exist_ok=True)
            fileService.write_json(file_path, edit_file)
            blockService.sync_blocks(blockUtils.get_blocks(edit_file) or [])
            _touch_plugin_updated_time(plugin_id)
            edited_file = fileService.read_json_to_dict(file_path)
            if isinstance(edited_file, dict):
                edited_file = _map_board_for_output(edited_file, input.id)
            return Resp.ok(edited_file)
        except Exception as e:
            print("error",e)
            return Resp.fail(i18n_t("errors.edit_failed"))
    filesInfo = get_files_info()
    editFileInfo = arr.find(filesInfo,lambda item:item["id"] == input.id)
    
    if not editFileInfo:
       return Resp.fail(i18n_t("errors.edit_failed_file_not_found"))
    fileName = editFileInfo.get("id")+".json"
    editFile = fileService.read_json_to_dict(get_files_folder_path()+"/"+fileName)
    editFile["name"] = input.name
    editFile["lastUpdatedTime"] = fTime.now()
    editFile["type"] = input.type
    blockUtils.normalize_board(editFile)
    oBlocks = blockUtils.get_blocks(editFile)
    newBlocks = arr.map(input.blocks,lambda w:w.model_dump())
    for w in newBlocks:
       oW = arr.find(oBlocks,lambda o:o.get("id")==w.get("id"))
       if oW:
           w["createTime"] = oW.get("createTime")
           w["lastUpdatedTime"] = oW.get("lastUpdatedTime")
           w["actions"] = oW.get("actions")
           w["lines"] = oW.get("lines")
           w["linkLines"] = oW.get("linkLines")
       blockUtils.normalize_block(w)
    blockUtils.set_blocks(editFile, newBlocks)
    editFileInfo["name"] = input.name
    try:
     fileService.write_json(get_files_info_path(),filesInfo)
     fileService.write_json(get_files_folder_path()+"/"+fileName,editFile)
     blockService.sync_blocks(newBlocks)
     editedFile = fileService.read_json_to_dict(get_files_folder_path()+"/"+fileName)
     if isinstance(editedFile, dict):
         blockUtils.normalize_board(editedFile)
     return Resp.ok(editedFile)
    except Exception as e:
     print("error",e)
     return Resp.fail(i18n_t("errors.edit_failed"))

# 重命名文件
@blocksApp.post("/renameBoard",response_model=Resp)
@agentHooks.refresh_resource("refresh_catalogs")
async def rename_board(input:BoardInput.Rename, request: Request):
    filesInfo = get_files_info()
    editFileInfo = arr.find(filesInfo,lambda item:item["id"] == input.id)
    if not editFileInfo:
       return Resp.fail(i18n_t("errors.rename_failed_file_not_found"))
    fileName = editFileInfo["id"]+".json"
    editFile = fileService.read_json_to_dict(get_files_folder_path()+"/"+fileName)
    editFileInfo["name"] = input.name
    editFile["name"] = input.name
    editFile["lastUpdatedTime"] = fTime.now()
    try:
     fileService.write_json(get_files_info_path(),filesInfo)
     fileService.write_json(get_files_folder_path()+"/"+fileName,editFile)
     editedFile = fileService.read_json_to_dict(get_files_folder_path()+"/"+fileName)
     return Resp.ok(editedFile)
    except Exception as e:
     print("error",e)
     return Resp.fail(i18n_t("errors.rename_failed"))  

def read_board(id:str):
    parsed = _parse_plugin_board_id(id)
    if parsed:
        plugin_id, board_name = parsed
        file_path = _get_plugin_board_path(plugin_id, board_name)
        try:
            fetched_file = fileService.read_json_to_dict(file_path)
        except FileNotFoundError:
            fetched_file = {
                "id": board_name,
                "name": board_name,
                "type": "dashboard",
                "version": "0.01",
                "blocks": [],
                "createTime": fTime.now(),
                "lastUpdatedTime": fTime.now(),
            }
        if isinstance(fetched_file, dict):
            return _map_board_for_output(fetched_file, id)
        return fetched_file
    book_path = configService.get_current_opening_book()
    fileName = id + ".json"
    fetchedFile = fileService.read_json_to_dict(book_path + "/fatFiles/" + fileName)
    if isinstance(fetchedFile, dict):
        blockUtils.normalize_board(fetchedFile)
    return fetchedFile

# 查询文件详情
@blocksApp.post("/fetchBoard",response_model=Resp)
async def fetch_board(input:BoardInput.Fetch):
    fetchedFile = read_board(input.id)
    return Resp.ok(fetchedFile)


# 批量查询文件详情
@blocksApp.post("/fetchBoards",response_model=Resp)
async def fetch_boards(input:BoardInput.BatchFetch):
   fileNames = collections.map_(input.ids,lambda id:id+".json")
   fetchedFiles = []
   for fileName in fileNames:
      fetchedFile = fileService.read_json_to_dict(get_files_folder_path()+"/"+fileName)
      if isinstance(fetchedFile, dict):
          blockUtils.normalize_board(fetchedFile)
      arr.push(fetchedFiles, fetchedFile)
   return Resp.ok(fetchedFiles)

# 克隆文件
@blocksApp.post("/cloneBoard",response_model=Resp)
@agentHooks.refresh_resource("refresh_catalogs")
async def clone_board(input:BoardInput.Clone, request: Request):
    filesInfo = get_files_info()
    editFileInfo = arr.find(filesInfo,lambda item:item["id"] == input.id)
    if not editFileInfo:
       return Resp.fail(i18n_t("errors.clone_failed_file_not_found"))
    fileName = editFileInfo['id']+".json"
    try:
     editFile = fileService.read_json_to_dict(get_files_folder_path()+"/"+fileName)
    except FileNotFoundError:
     editFile = {}
    if not isinstance(editFile, dict):
     editFile = {}
    cloneFile = clone_deep(editFile)
    blockUtils.normalize_board(cloneFile)
    cloneId = uuid.uuid4().__str__()
    # 卡片、流程等 id 重新生成，并把内容中对原文件 id 的引用指向新文件
    cloneBlocks = blockUtils.clone_blocks(blockUtils.get_blocks(cloneFile), {input.id: cloneId})
    blockUtils.set_blocks(cloneFile, cloneBlocks)
    now = fTime.now()
    cloneFile["id"] = cloneId
    cloneFile["parentId"] = editFileInfo.get("parentId")
    cloneFile["name"] = editFileInfo.get("name")
    cloneFile["type"] = cloneFile.get("type") or "dashboard"
    cloneFile["version"] = cloneFile.get("version") or "0.01"
    cloneFile["createTime"] = now
    cloneFile["lastUpdatedTime"] = now
    cloneFileName = cloneId+".json"
    cloneFileInfo = {"id":cloneId,"parentId":cloneFile["parentId"],"name":cloneFile["name"]}
    arr.insert_after(filesInfo,cloneFileInfo,lambda item:item['id'] == input.id) 
    try:
     fileService.write_json(get_files_folder_path()+"/"+cloneFileName,cloneFile)
     fileService.write_json(get_files_info_path(), filesInfo)
     blockService.sync_blocks(cloneBlocks)
     cloneFile = fileService.read_json_to_dict(get_files_folder_path()+"/"+cloneFileName)
     return Resp.ok(cloneFile)
    except Exception as e:
     print("error",e)
     return Resp.fail(i18n_t("errors.clone_failed"))      
    
# 删除文件  如果卡片中有数据源，不允许删除，要给出提示，先删除数据源卡片再删除
@blocksApp.post("/deleteBoard",response_model=Resp)
@agentHooks.refresh_resource("refresh_catalogs")
async def delete_board(input:BoardInput.Delete, request: Request):
    filesInfo = get_files_info()
    delFile = arr.find(filesInfo,lambda item:item["id"] == input.id)
    if not delFile:
       return Resp.fail(i18n_t("errors.delete_failed_file_not_found"))
    removeFilesInfo = arr.get_all_children(filesInfo,delFile,lambda parent,item: item['parentId'] == parent["id"])
    removeIds = collections.map_(removeFilesInfo,lambda item:item["id"])+[input.id]
    try:
       for rId in removeIds:
          fileName = rId+".json"
          fileService.remove(get_files_folder_path()+"/"+fileName,True)   
       filesInfo = collections.filter_(filesInfo,lambda item: not collections.find(removeIds,lambda rId:rId == item["id"]))
       fileService.write_json(get_files_info_path(),filesInfo)
       # 删除相关数据流信息
       flowService.delete_board_flows(input.id)
    except Exception as e:
       print("error",e)
       return Resp.fail(i18n_t("errors.delete_failed")) 
    newFilesInfo = get_files_info()
    return Resp.ok(newFilesInfo)

