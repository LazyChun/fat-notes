from fastapi import APIRouter,Request
from services import configService,updateService,fileService
from d_types import Resp,LayoutInput,BookInput
from utils import arr
from pydash import collections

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

# 新建书籍
@bookApp.post("/createBook")
async def create_book():
    try:
     layout = fileService.read_json_to_dict(get_layout_path())
    except Exception as e:
     print("error",e)
     return Resp.fail("查询布局配置失败")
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
      return Resp.fail("目标文件不存在")
   if not originalFileInfo:
      return Resp.fail("拖动的文件不存在")
   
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
      return Resp.fail("文件移动失败")

   # 保存文件信息
   try:
      fileService.write_json(get_book_infos_path(),filesInfo)
   except Exception as e:
      print("error",e)
      return Resp.fail("移动失败")
   
   return Resp.ok(filesInfo)

# 获取目录展开配置
@bookApp.post("/catalogsConf",response_model=Resp)
def get_catalogs_conf():
    global INIT_CATALOGS_CONF
    conf_path = configService.get_catalogs_conf_path()
    conf = INIT_CATALOGS_CONF
    try:
     conf = fileService.read_json_to_dict(conf_path)
    except FileExistsError as e:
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
    return Resp.fail("保存目录配置失败")
   return Resp.ok()
   
