from fastapi import APIRouter
from d_types import Resp,DbInput,DsInput
from typing import Dict
from dataclasses import asdict
from services import configService,updateService,fileService,dbService
from utils import arr,fTime,id,db
from locales import t as i18n_t

#dataSourceService 主要就是解析dataSource数据源，做数据分类整合处理使用


dsApp = APIRouter()

# 获取数据源信息path
def get_ds_path():
    return configService.get_dbs_conf_path()+"\\"+"databaseSources.json"

def get_ds_items():
   sItemsPath = get_ds_path()
   # 新工作区dbs目录下没有databaseSources.json，返回空列表而不是抛FileNotFoundError
   try:
      items = fileService.read_json_to_dict(sItemsPath)
   except FileNotFoundError:
      items = []
   return items

@dsApp.post("/fetchAllDbSources",response_model=Resp)
def fetch_all_db_sources():
    dsItems = get_ds_items()
    return Resp.ok(dsItems)

@dsApp.get("/list",response_model=Resp)
def list_ds():
    """GET 方式获取全部数据源（含 tables / columns）。
    供插件 SDK 的 dataSource.listDs() 调用。"""
    dsItems = get_ds_items()
    return Resp.ok(dsItems)

@dsApp.get("/get/{ds_id}",response_model=Resp)
def get_ds(ds_id:str):
    """GET 方式获取单个数据源（含 tables / columns）。
    供插件 SDK 的 dataSource.getDs(id) 调用。"""
    dsItems = get_ds_items()
    dsItem = arr.find(dsItems,lambda d:d.get("id")==ds_id) if dsItems else None
    if dsItem is None:
        return Resp.fail(i18n_t("errors.data_source_not_found"))
    return Resp.ok(dsItem)

# 保存所有数据源
def save_ds_items(items):
    sItemsPath = get_ds_path()
    fileService.write_json(sItemsPath, items)

# 从数据源组件属性同步数据源
def sync_dbs_from_widget(dsInfo:Dict):
    isNew = id.isNew(dsInfo["id"])
    dsItems = get_ds_items()
    if isNew:
        dsInfo["id"] = id.new()
        dsItems.append(dsInfo)
    else:
        dsItem = arr.find(dsItems,lambda item:item['id'] == dsInfo["id"])
        # 使用dsInfo的属性覆盖dsItem
        for key, value in dsInfo.items():
            # tables不同步，统一更新数据源配置中的tables,数据源卡片中的tables不更新
            if key != "tables":
              dsItem[key] = value
    save_ds_items(dsItems)
    return dsInfo["id"]

# 删除数据源
def delete_ds(id:str):
   dsItems = get_ds_items()
   deleteDsItem = arr.find(dsItems,lambda item:item["id"] == id)
   if not deleteDsItem:
       return False
   dbId = deleteDsItem["dbId"]
   dsTables = deleteDsItem["tables"]
   if dbId and dsTables:
       for dsTable in dsTables:
           dbTableId = dsTable["dbTableId"]
           privateDbTable = dsTable["privateDbTable"]
           if privateDbTable and dbTableId:
               # 删除数据表
               dbService.delete_database_table(DbInput.TableDelete(id=dbTableId,dbId=dbId))

   newDsItems = arr.delete(dsItems,lambda item:item["id"] == id)
   save_ds_items(newDsItems)
   return True


# 删除fatSql数据源表
@dsApp.post("/deleteFatSqlDsTable",response_model=Resp)
def delete_fatsql_ds_table(delete:DsInput.TableDelete):
    dsItems = get_ds_items()
    dsItem = arr.find(dsItems,lambda ds:ds["id"] == delete.dsId)
    if not dsItem:
       return Resp.fail()
    dsTable = arr.find(dsItem['tables'],lambda t:t["id"] == delete.dsTableId)
    if dsTable.get("privateDbTable") == True:
        dbId = dsItem["dbId"]
        dbTableId = dsTable["dbTableId"]
        if dbId and dbTableId:
           #删除数据表
           dbService.delete_database_table(DbInput.TableDelete(id=dbTableId,dbId=dbId))
    return delete_ds_table(delete)

# 删除数据源表
@dsApp.post("/deleteDsTable",response_model=Resp)
def delete_ds_table(delete:DsInput.TableDelete):
    dsItems = get_ds_items()
    dsItem = arr.find(dsItems,lambda ds:ds["id"] == delete.dsId)
    if not dsItem:
        return Resp.fail()
    newDsTables = arr.filter(dsItem['tables'],lambda dsT:dsT["id"] != delete.dsTableId)
    dsItem['tables'] = newDsTables if newDsTables else []
    save_ds_items(dsItems)
    return Resp.ok(dsItems)

# 创建fatSql数据表
@dsApp.post("/createPrivateFatSqlTable",response_model=Resp)
def create_private_fatsql_table(create:DsInput.DsFatSqlTableCreate):
    dsItems = get_ds_items()
    dsItem = arr.find(dsItems,lambda ds:ds["id"] == create.dsId)
    if not dsItem:
        return Resp.fail()
    # 检查数据源表名是否重复
    dsTables = dsItem.get("tables") if dsItem.get("tables") else []
    nameRepeated = arr.find(dsTables,lambda d:d["name"] == create.name)
    if nameRepeated:
        return Resp.fail(i18n_t("errors.duplicate_data_source_table_name"))
    editInput = DbInput.EditDbTable(id=id.newId(),tableName=create.name,dbId=create.dbId,optionDisplayCols=None)
    resp = dbService.save_database_table(editInput)
    if not resp["isOk"]:
      return Resp.fail()
    dbItems = resp["data"]
    dbItem = arr.find(dbItems,lambda dbItem:dbItem["id"] == create.dbId)
    dbTables = dbItem["tables"]
    lastDbTable = dbTables[-1]
    lastDbTableCols = lastDbTable["columns"]
    newDsTable = {
        "id":id.new(),
        "name":create.name,
        "dbTableId":lastDbTable["id"],
        "privateDbTable":True,
        "colType":"dimension",
        "columns":arr.map(lastDbTableCols,lambda col:{"id":id.new(),"name":col['name'],"dbColumnId":col['id']})
    }
    dsTables.append(newDsTable)
    dsItem["tables"] = dsTables
    save_ds_items(dsItems)
    return Resp.ok(dsItems)

# 创建普通数据源表
@dsApp.post("/createDsTable",response_model=Resp)
def create_ds_table(create:DsInput.DsTableCreate):
    dsItems = get_ds_items() 
    dsItem = arr.find(dsItems,lambda ds:ds["id"] == create.dsId)
    if not dsItem:
        return Resp.fail()
    dsTables =  dsItem.get("tables") if dsItem.get("tables") else []
    nameRepeated = arr.find(dsTables,lambda dsT:dsT["name"] == create.name)
    if nameRepeated:
        return Resp.fail(i18n_t("errors.duplicate_data_source_table_name"))
    dbItems = dbService.get_database_items()
    dbItem = arr.find(dbItems,lambda dbItem:dbItem["id"] == create.dbId)
    if not dbItem:
        return Resp.fail(i18n_t("errors.database_not_found"))
    dbTable = arr.find(dbItem["tables"],lambda t:t["id"] == create.dbTableId)
    if not dbTable:
        return Resp.fail(i18n_t("errors.table_not_found"))
    dbTableCols = dbTable.get("columns") if dbTable.get("columns") else []
    newDsTable = {
        "id":id.new(),
        "name":create.name,
        "dbTableId":create.dbTableId,
        "privateDbTable":False,
        "colType":"dimension",
        "columns":arr.map(dbTableCols,lambda col:{"id":id.new(),"name":col['name'],"dbColumnId":col['id']})
    }
    dsTables.append(newDsTable)
    dsItem["tables"] = dsTables
    save_ds_items(dsItems)
    return Resp.ok(dsItems)

# 修改数据源表
@dsApp.post("/updateDsTable",response_model=Resp)
def update_ds_table(update:DsInput.DsTableUpdate):
    dsItems = get_ds_items() 
    dsItem = arr.find(dsItems,lambda ds:ds["id"] == update.dsId)
    if not dsItem:
        return Resp.fail()
    dsTables =  dsItem.get("tables") if dsItem.get("tables") else []
    dsTable = arr.find(dsTables,lambda t:t["id"] == update.dsTableId)
    if not dsTable:
        return Resp.fail()
    nameRepeated = arr.find(dsTables,lambda dsT:dsT["name"] == update.name and dsT["id"]!=update.dsTableId)
    if nameRepeated:
        return Resp.fail(i18n_t("errors.duplicate_data_source_table_name"))
    dsTable['name'] = update.name
    save_ds_items(dsItems)
    return Resp.ok(dsItems)

# 修改数据源列名称
@dsApp.post("/editDsTableCol",response_model=Resp)
def edit_ds_table_col(updateCol:DsInput.DsTableColUpdate):
    dsItems = get_ds_items() 
    dsItem = arr.find(dsItems,lambda ds:ds["id"] == updateCol.dsId)
    if not dsItem:
        return Resp.fail()
    dsTables =  dsItem.get("tables") if dsItem.get("tables") else []
    dsTable = arr.find(dsTables,lambda t:t["id"] == updateCol.dsTableId)
    if not dsTable:
        return Resp.fail()
    dsCols = dsTable.get("columns") if dsTable.get("columns") else []
    dsCol = arr.find(dsCols,lambda col:col["id"] == updateCol.dsTableColId)
    if not dsCol:
        return Resp.fail()
    nameRepeated = arr.find(dsCols,lambda dsC:dsC["name"] == updateCol.name and dsC["id"]!=updateCol.dsTableColId)
    if nameRepeated:
        return Resp.fail(i18n_t("errors.duplicate_data_source_column_name"))
    dsCol['name'] = updateCol.name
    if updateCol.colType == 'metric':
        for col in dsCols:
            if col.get('colType') == 'metric':
              col['colType'] = "dimension"
    if updateCol.colType == 'time':
        for col in dsCols:
            if col.get('colType') == 'time':
              col['colType'] = "dimension"
    dsCol['colType'] = updateCol.colType
    dsCol['unit'] = updateCol.unit
    dsCol['precision'] = updateCol.precision
    if updateCol.dsEntity:
        dsCol["dsEntity"] = updateCol.dsEntity.model_dump()
    save_ds_items(dsItems)
    return Resp.ok(dsItems)

# 修改数据源列展示项
@dsApp.post("/updateDsTableCols",response_model=Resp)
def update_ds_table_cols(updateCols:DsInput.DsTableColsUpdate):
    dsItems = get_ds_items()
    dsItem = arr.find(dsItems,lambda ds:ds["id"] == updateCols.dsId)
    if not dsItem:
        return Resp.fail()
    dsTables =  dsItem.get("tables") if dsItem.get("tables") else []
    dsTable = arr.find(dsTables,lambda t:t["id"] == updateCols.dsTableId)
    if not dsTable:
        return Resp.fail()
    # 数据库信息
    dbItems = dbService.get_database_items()
    dbItem = arr.find(dbItems,lambda dbItem:dbItem["id"] == dsItem['dbId'])   
    if not dbItem:
        return Resp.fail(i18n_t("errors.database_not_found"))
    dbTable = arr.find(dbItem["tables"],lambda t:t["id"] == dsTable['dbTableId'])
    if not dbTable:
        return Resp.fail(i18n_t("errors.table_not_found"))
    dbCols = dbTable["columns"]
    dsCols = dsTable.get("columns") if dsTable.get("columns") else []
    existedDsCols = arr.delete(dsCols,lambda dsCol:arr.find(dsCols,lambda uCol:uCol.get('dbColumnId') == dsCol['id']))
    newDsCols = []
    for colId in updateCols.dbColIds:
        dsCol = arr.find(existedDsCols,lambda eDsCol:eDsCol["dbColumnId"] == colId)
        if not dsCol:
            dbCol = arr.find(dbCols,lambda dbCol:dbCol["id"] == colId)
            if dbCol:
             dsCol = {"id":id.new(),"name":dbCol['name'],"dbColumnId":colId, "colType":"dimension"}
        newDsCols.append(dsCol)
    dsTable["columns"] = newDsCols
    save_ds_items(dsItems)
    return Resp.ok(dsItems)

# fatsql添加数据列
@dsApp.post("/addFatSqlDsCol",response_model=Resp)
def add_fatsql_ds_col(add:DsInput.DsTableFatSqlCol):
    dsItems = get_ds_items()
    dsItem = arr.find(dsItems,lambda ds:ds["id"] == add.dsId)
    if not dsItem:
        return Resp.fail()
    dsTables =  dsItem.get("tables") if dsItem.get("tables") else []
    dsTable = arr.find(dsTables,lambda t:t["id"] == add.dsTableId)
    if not dsTable:
        return Resp.fail()
    # 数据库信息
    dbItems = dbService.get_database_items()
    dbItem = arr.find(dbItems,lambda dbItem:dbItem["id"] == dsItem['dbId'])   
    if not dbItem:
        return Resp.fail(i18n_t("errors.database_not_found"))
    dbTable = arr.find(dbItem["tables"],lambda t:t["id"] == dsTable['dbTableId'])
    if not dbTable:
        return Resp.fail(i18n_t("errors.table_not_found"))
    colId = id.new()
    input = DbInput.DbCol(id=colId,dbId=dbItem["id"],dbTableId=dbTable["id"],name=add.name,autoCreate=add.autoCreate,dataType=add.dataType,required=add.required,entity=add.entity)
    resp = dbService.add_db_table_col(input)    
    if resp["isOk"]:
       dsTable["columns"].append({"id":id.new(),"name":add.name,"dbColumnId": colId,"colType":add.colType,"unit":add.unit,"precision":add.precision})
       save_ds_items(dsItems)
    return Resp.ok(dsItems)

# fatsql删除数据列
@dsApp.post("/deleteFatSqlDsCol",response_model=Resp)
def delete_fatsql_ds_col(delete:DsInput.DsColDelete):
    dsItems = get_ds_items()
    dsItem = arr.find(dsItems,lambda ds:ds["id"] == delete.dsId)
    if not dsItem:
        return Resp.fail()
    dsTables =  dsItem.get("tables") if dsItem.get("tables") else []
    dsTable = arr.find(dsTables,lambda t:t["id"] == delete.dsTableId)
    if not dsTable:
        return Resp.fail()
    dsCols = dsTable.get("columns") if dsTable.get("columns") else []
    dsCol = arr.find(dsCols,lambda dsCol:dsCol["id"] == delete.dsColId)
    if not dsCol:
        return Resp.fail()
    deleteInput = DbInput.DbColDelete(id=dsCol["dbColumnId"],dbId=dsItem['dbId'],dbTableId=dsTable['dbTableId'])
    dbService.delete_db_table_col(deleteInput)
    save_ds_items(dsItems)
    return Resp.ok(dsItems)
 
# fatsql编辑数据列
@dsApp.post("/editFatSqlDsCol",response_model=Resp)
def edit_fatsql_ds_col(edit:DsInput.DsTableFatSqlCol):
    dsItems = get_ds_items()
    dsItem = arr.find(dsItems,lambda ds:ds["id"] == edit.dsId)
    if not dsItem:
        return Resp.fail()
    dsTables =  dsItem.get("tables") if dsItem.get("tables") else []
    dsTable = arr.find(dsTables,lambda t:t["id"] == edit.dsTableId)
    if not dsTable:
        return Resp.fail()
    dsCols = dsTable.get("columns") if dsTable.get("columns") else []
    dsCol = arr.find(dsCols,lambda dsCol:dsCol["id"] == edit.dsColId)
    if not dsCol:
        return Resp.fail()
    # 检查名称是否重复
    nameReplated = arr.find(dsCols,lambda dsCol:dsCol['name'] == edit.name and dsCol["id"] != edit.dsColId)
    if nameReplated:
        return Resp.fail(i18n_t("errors.this_name_duplicates_another_column"))
    # 数据库信息
    dbItems = dbService.get_database_items()
    dbItem = arr.find(dbItems,lambda dbItem:dbItem["id"] == dsItem['dbId'])   
    if not dbItem:
        return Resp.fail(i18n_t("errors.database_not_found"))
    dbTable = arr.find(dbItem["tables"],lambda t:t["id"] == dsTable['dbTableId'])
    if not dbTable:
        return Resp.fail(i18n_t("errors.table_not_found"))
    input = DbInput.DbCol(id=dsCol["dbColumnId"],dbId=dbItem["id"],dbTableId=dbTable["id"],name=edit.name,autoCreate=edit.autoCreate,dataType=edit.dataType,required=edit.required,entity=edit.entity)
    resp = dbService.edit_db_table_col(input)    
    if resp["isOk"]:
      dsCol['name'] = edit.name 
      save_ds_items(dsItems)
    return Resp.ok(dsItems)
