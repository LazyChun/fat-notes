from services import configService,updateService,fileService
from fastapi import APIRouter,Request
from d_types import Resp,LayoutInput
from dataclasses import asdict

layoutApp = APIRouter()

def get_layout_path():
    layout_path = configService.get_last_closed_folder()
    return layout_path+'/confs/layout.json'

# 读取布局配置
@layoutApp.get("/getLayout")
async def read_layout_config():
    try:
     layout = fileService.read_json_to_dict(get_layout_path())
    except Exception as e:
     print("error",e)
     return Resp.fail("查询布局配置失败")
    return  Resp.ok(layout)

# 保持布局配置
@layoutApp.post("/saveLayout",response_model=Resp) 
async def save_layout_config(input:LayoutInput):
    try:
     fileService.write_json(get_layout_path(),input.dict())
    except Exception as e:
     print("error",e)
     return Resp.fail("保持配置失败")    
    return Resp.ok()

# 获取隐藏的ActivityBar菜单项
@layoutApp.get("/getHiddenActivityBarMenus")
async def get_hidden_activity_bar_menus():
    try:
        hidden_menus = configService.get_hidden_activity_bar_menus()
    except Exception as e:
        print("error", e)
        return Resp.fail("查询隐藏菜单配置失败")
    return Resp.ok(hidden_menus)

# 保存隐藏的ActivityBar菜单项
@layoutApp.post("/saveHiddenActivityBarMenus", response_model=Resp)
async def save_hidden_activity_bar_menus(hidden_menus: list):
    try:
        configService.set_hidden_activity_bar_menus(hidden_menus)
    except Exception as e:
        print("error", e)
        return Resp.fail("保存隐藏菜单配置失败")
    return Resp.ok()

# 获取ActivityBar菜单项排序
@layoutApp.get("/getActivityBarMenuOrder")
async def get_activity_bar_menu_order():
    try:
        menu_order = configService.get_activity_bar_menu_order()
    except Exception as e:
        print("error", e)
        return Resp.fail("查询菜单排序配置失败")
    return Resp.ok(menu_order)

# 保存ActivityBar菜单项排序
@layoutApp.post("/saveActivityBarMenuOrder", response_model=Resp)
async def save_activity_bar_menu_order(menu_order: list):
    try:
        configService.set_activity_bar_menu_order(menu_order)
    except Exception as e:
        print("error", e)
        return Resp.fail("保存菜单排序配置失败")
    return Resp.ok()
