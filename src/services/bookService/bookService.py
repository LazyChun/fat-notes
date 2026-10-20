from typing import List, Optional

from fastapi import APIRouter,Request
from pydantic import BaseModel
from services import configService,updateService,fileService
from d_types import Resp,LayoutInput,BookInput
from utils import arr
from pydash import collections
from locales import t as i18n_t

class BookChangeReq(BaseModel):
    name: str = ""
    session: Optional[dict] = None


class BookRenameReq(BaseModel):
    oldName: str = ""
    newName: str = ""


class BookReorderReq(BaseModel):
    books: List[str] = []


bookApp = APIRouter()

INIT_CATALOGS_CONF = {
    "activeCatalog":"",
    "expandedCatalogs":[],
    "filesDirectoryExpandedKeys":[]
}

def get_book_infos_path():
   book_url = configService.get_current_opening_book();
   return book_url+"/files.json"

def get_layout_path():
    layout_path = configService.get_last_closed_folder()
    return layout_path+'/confs/layout.json'

# 当前工作区的笔记本列表
@bookApp.post("/list")
def list_books():
    return Resp.ok(configService.list_workspace_books())


# 切换笔记本。离开前的打开页面会记在原来的书里，切回来时恢复。
@bookApp.post("/switch")
def switch_book(req: BookChangeReq):
    result, error = configService.switch_opening_book(req.name, req.session)
    if error == "invalid":
        return Resp.fail("errors.book_name_invalid")
    if error == "not_found":
        return Resp.fail("errors.book_not_found")
    return Resp.ok(result)


# 新建笔记本并切换到这本新书
@bookApp.post("/create")
def create_opening_book(req: BookChangeReq):
    result, error = configService.create_opening_book(req.name, req.session)
    if error == "invalid":
        return Resp.fail("errors.book_name_invalid")
    if error == "exists":
        return Resp.fail("errors.book_already_exists")
    return Resp.ok(result)


# 重命名笔记本
@bookApp.post("/rename")
def rename_book(req: BookRenameReq):
    result, error = configService.rename_opening_book(req.oldName, req.newName)
    if error == "invalid":
        return Resp.fail("errors.book_name_invalid")
    if error == "not_found":
        return Resp.fail("errors.book_not_found")
    if error == "exists":
        return Resp.fail("errors.book_already_exists")
    if error == "rename_failed":
        return Resp.fail("errors.book_rename_failed")
    return Resp.ok(result)


# 删除笔记本
@bookApp.post("/delete")
def delete_book(req: BookChangeReq):
    result, error = configService.delete_opening_book(req.name, req.session)
    if error == "invalid":
        return Resp.fail("errors.book_name_invalid")
    if error == "not_found":
        return Resp.fail("errors.book_not_found")
    if error == "last_book":
        return Resp.fail("errors.book_last_cannot_delete")
    if error == "delete_failed":
        return Resp.fail("errors.book_delete_failed")
    return Resp.ok(result)


# 笔记本排序
@bookApp.post("/reorder")
def reorder_books(req: BookReorderReq):
    result, error = configService.reorder_workspace_books(req.books)
    if error:
        return Resp.fail("errors.book_reorder_failed")
    return Resp.ok(result)


# 新建书籍
@bookApp.post("/createBook")
async def create_book():
    try:
     layout = fileService.read_json_to_dict(get_layout_path())
    except Exception as e:
     print("error",e)
     return Resp.fail(i18n_t("errors.failed_to_load_layout_settings"))
    return  Resp.ok(layout)

# 编辑书籍
@bookApp.post("editBook")
async def edit_book():
   print("good")

# 获取文件信息
def get_files_info():
    try:
     return fileService.read_json_to_dict(get_book_infos_path())
    except Exception as e:
     print("error",e)
     return []

# 查询当前打开数据的书本目录
@bookApp.post("/currentBook/pagInfos",response_model=Resp)
async def page_infos():
    filesInfo = get_files_info()
    return Resp.ok(filesInfo)

# 移动目录位置
@bookApp.post("/moveCatalog",response_model=Resp)
async def move_catalog(moveInput:BookInput.CatalogMove):
   filesInfo = get_files_info()
   targetFileInfo = collections.find(filesInfo,lambda item:item['id'] == moveInput.targetId)
   originalFileInfo = collections.find(filesInfo,lambda item:item['id'] == moveInput.originalId)
   # 校验文件是否存在
   if not targetFileInfo:
      return Resp.fail(i18n_t("errors.target_file_not_found"))
   if not originalFileInfo:
      return Resp.fail(i18n_t("errors.the_dragged_file_does_not_exist"))
   
   # 与目标同级
   if moveInput.dropToGap:
      originalFileInfo["parentId"] =  targetFileInfo["parentId"]
   else:
      originalFileInfo["parentId"] = targetFileInfo["id"]
   # 将源文件移动到目标文件下方
   # 先移除原文件
   filesInfo = collections.filter_(filesInfo,lambda item:item['id'] !=moveInput.originalId )
   if moveInput.dropPostion == -1:
     # 插入到目标文件上方
     arr.insert_before(filesInfo,originalFileInfo,lambda item:item['id'] == targetFileInfo["id"])
   else:
     # 在插入到目标文件下方
     arr.insert_after(filesInfo,originalFileInfo,lambda item:item['id'] == targetFileInfo["id"])
    

   if not filesInfo:
      return Resp.fail(i18n_t("errors.failed_to_move_the_file"))

   # 保存文件信息
   try:
      fileService.write_json(get_book_infos_path(),filesInfo)
   except Exception as e:
      print("error",e)
      return Resp.fail(i18n_t("errors.move_failed"))
   
   return Resp.ok(filesInfo)

# 获取目录展开配置
@bookApp.post("/catalogsConf",response_model=Resp)
def get_catalogs_conf():
    global INIT_CATALOGS_CONF
    conf_path = configService.get_catalogs_conf_path()
    conf = INIT_CATALOGS_CONF
    try:
     conf = fileService.read_json_to_dict(conf_path)
    except FileNotFoundError as e:
     # 没有就新建一个
     fileService.write_json(conf_path,INIT_CATALOGS_CONF)
     conf = fileService.read_json_to_dict(conf_path)
    except Exception as e:
     print("error",e)
    return Resp.ok(conf)

# 编辑目录展开状态
@bookApp.post("/editCatalogsConf",response_model=Resp)
async def edit_catalogs_expand(conf:BookInput.CatalogsConf):
   conf_path = configService.get_catalogs_conf_path()
   try:
    fileService.write_json(conf_path,vars(conf))
   except Exception as e:
    print("error",e)
    return Resp.fail(i18n_t("errors.failed_to_save_directory_settings"))
   return Resp.ok()
   
