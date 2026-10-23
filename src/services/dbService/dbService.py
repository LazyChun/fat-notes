import sqlite3
import pymysql 
import psycopg2
import math
from fastapi import APIRouter
from d_types import Resp,DbInput,QueryInput
from services import configService,updateService,fileService
from utils import arr,fTime,id,db
from dbutils.pooled_db import PooledDB
from typing import Dict
from .sqliteService import delete_sqlite_db,create_sqlite_db_table,update_sqlite_db_table_name,get_sqlite_db_table_cols,delete_sqlite_db_table_col,add_sqlite_db_table_col,delete_sqlite_db_table,query_sqlite_db_table_data,get_sqlite3_path
from . import sqliteService
from .import mysqlService
from .import mariaDbService
from .import postgreSqlService
from .import timescaleDbService
from locales import t as i18n_t

dbApp = APIRouter()

# 数据库连接池map
POOP_MAP:Dict[str,PooledDB] = {}


def get_dbs_conf_path():
    return configService.get_dbs_conf_path()

def get_database_items():
   itemsPath = get_dbs_conf_path() +"\\"+"items.json"
   # 新工作区dbs目录下没有items.json，返回空列表而不是抛FileNotFoundError
   try:
      items = fileService.read_json_to_dict(itemsPath)
   except FileNotFoundError:
      items = []
   return items

# 保存数据
def save_data_items(items):
   itemsPath = get_dbs_conf_path() +"\\"+"items.json"
   fileService.write_json(itemsPath,items)

def sgn(x):
   if x > 0:
      return 1
   elif x < 0:
      return -1
   return 0

def absent(value,y):
   if value == None:
      return y
   return value

# 定义一个创建连接的函数
def sqlite3_connection_creator(dbPath):
    def create_sqlite3_connection():
      conn = sqlite3.connect(dbPath)
      # sqlite自定义三角函数
      conn.create_function('ACOS',1,math.acos )
      conn.create_function('ACOSH',1,math.acosh )
      conn.create_function('ASIN',1,math.asin )
      conn.create_function('ASINH',1,math.asinh )
      conn.create_function('ATAN',1,math.atan )
      conn.create_function('ATANH',1,math.atanh )
      conn.create_function('COS',1,math.cos )
      conn.create_function('COSH',1,math.cosh )
      conn.create_function('SIN',1,math.sin )
      conn.create_function('SINH',1,math.sinh )
      conn.create_function('TAN',1,math.tan )
      conn.create_function('TANH',1,math.tanh )
      conn.create_function('EXPONENT',2, math.pow)
      conn.create_function('LOG2',1,math.log2)
      conn.create_function('LOG10',1,math.log10)
      conn.create_function('SGN',1,sgn)
      conn.create_function('ABSENT',2,absent)
      return conn
    return create_sqlite3_connection

# 查找所有数据库
@dbApp.post("/fetchAllDatabases",response_model=Resp)
def fetch_all_databases():
   itemsPath = get_dbs_conf_path() +"\\"+"items.json"
   items = fileService.read_json_to_dict(itemsPath)
   return Resp.ok(items)

# 保存数据库
@dbApp.post("/saveDatabaseItem",response_model=Resp)
def save_database_item(input:DbInput.DbItem):
   isNew = id.isNew(input.id)
   dbItems = get_database_items()
   if isNew:
     newItem = input.model_dump()
     newItem["id"] = id.new()
     # 检查名称是否重复
     sameNameItem = arr.find(dbItems,lambda item:item['name'] == input.name)
     if sameNameItem is not None:
        return Resp.fail(i18n_t("errors.this_database_name_is_already_in_use"))
     dbItems.append(newItem)
     connect_successed = test_connect(input)
     if not connect_successed:
        return Resp.fail(i18n_t("errors.database_connection_failed_please_check_the_sett"))
     save_data_items(dbItems)
     # 创建sqlite3数据库
     #create_sqlite_db(input.sqlite3Id,input.name)
   else:
     editItem = arr.find(dbItems, lambda item:item["id"] == input.id)
     sameNameItem = arr.find(dbItems,lambda item:item['name'] == input.name and item['id'] != input.id)
     # 检查名称是否重复
     if sameNameItem is not None:
        return Resp.fail(i18n_t("errors.this_database_name_is_already_in_use"))
     editItem["name"] = input.name
     editItem["dbIp"] = input.dbIp
     editItem["dbPort"] = input.dbPort
     editItem["dbUsername"] = input.dbUsername
     editItem["dbPassword"] = input.dbPassword
     connect_successed = test_connect(input)
     if not connect_successed:
        return Resp.fail(i18n_t("errors.database_connection_failed_please_check_the_sett"))
     save_data_items(dbItems)
   return Resp.ok()


# 刷新连接池
@dbApp.post("/refreshDbPool",response_model=Resp)
def refresh_db_pool():
   items = get_database_items()
   # 首先关闭已移除或已设置为不可用的数据库的连接池，并从连接池map中移除出去
   keys = list(POOP_MAP.keys())
   # 已经移除的连接池key
   removed_keys = arr.filter(keys,lambda key: not arr.find(items,lambda item:item["id"] == key))
   for key in removed_keys:
      remove_pool = POOP_MAP.get(key)
      remove_pool.close()
      del POOP_MAP[key]
   print("items=====>>>>>")
   # 添加新的数据库连接池
   for item in items:
      item_id = item["id"]
      if not arr.includes(keys, item_id):
         new_pool:PooledDB = None
         if item['dbType'] == 'fatsql':
            new_pool = PooledDB(creator=sqlite3_connection_creator(get_sqlite3_path(item['sqlite3Id'])),blocking=True,maxconnections=20)
            
         elif item['dbType'] == 'mysql':
            new_pool = PooledDB(
               creator=pymysql,
               blocking=True,
               maxconnections=20,
               host=item['dbIp'],
               port=int(item['dbPort']),
               user=item['dbUsername'],
               password=item['dbPassword'],
               database=item['name'],  # 假设配置中有dbName字段
               charset='utf8mb4'
            )
         elif item['dbType'] == 'mariadb':
            new_pool = PooledDB(
               creator=pymysql,
               blocking=True,
               maxconnections=20,
               host=item['dbIp'],
               port=int(item['dbPort']),
               user=item['dbUsername'],
               password=item['dbPassword'],
               database=item['name'],  # 假设配置中有dbName字段
               charset='utf8mb4'
            )
         elif item['dbType'] == 'postgresql':
            new_pool = PooledDB(
               creator=psycopg2,
               blocking=True,
               maxconnections=20,
               host=item['dbIp'],
               port=int(item['dbPort']),
               user=item['dbUsername'],
               password=item['dbPassword'],
               database=item['name'],
               connect_timeout=5
            )
         elif item['dbType'] == 'timescaledb':
            new_pool = PooledDB(
               creator=psycopg2,
               blocking=True,
               maxconnections=20,
               host=item['dbIp'],
               port=int(item['dbPort']),
               user=item['dbUsername'],
               password=item['dbPassword'],
               database=item['name'],
               connect_timeout=5
            )
         if new_pool is not None:
            POOP_MAP[item_id] = new_pool        
   return Resp.ok()

# 获取连接池连接
def get_pool_connection(dbId:str):
   pool = POOP_MAP.get(dbId)
   if not pool:
      refresh_db_pool()
   return POOP_MAP[dbId].connection()

# 丢掉指定连接池。插件数据源重注册、库名变更后必须重建，否则仍连旧库。
def drop_db_pool(db_id:str):
   pool = POOP_MAP.pop(db_id, None)
   if pool is not None:
      try:
         pool.close()
      except Exception:
         pass

# 删除数据库
@dbApp.post("/deleteDatabaseItem",response_model=Resp)
def delete_database_item(delete:DbInput.Delete):
   items = get_database_items()
   removed_item = arr.find(items,lambda item:item["id"] == delete.id)
   removed_pool = POOP_MAP.get(removed_item["id"])
   # 如果该数据库在线程池中，从线程池中删除
   if removed_pool:
      removed_pool.close()
      del POOP_MAP[removed_item["id"]]
   # 删除数据库
   if removed_item['dbType']=="fatsql":
      delete_sqlite_db(removed_item['sqlite3Id'])
   new_items = arr.delete(items,lambda item:item["id"] == delete.id)
   save_data_items(new_items)
   return Resp.ok(new_items)

# 保存数据表
@dbApp.post("/saveDbTable",response_model=Resp)
def save_database_table(editTable:DbInput.EditDbTable):
   items = get_database_items()
   dbItem = arr.find(items,lambda item:item["id"] == editTable.dbId)
   if not dbItem:
     return Resp.fail()
   dbTables = dbItem.get("tables")
   if not dbTables:
      dbTables = []
   if id.isNew(editTable.id):
      if dbItem['dbType'] == 'fatsql':
        create_sqlite_db_table(dbItem['sqlite3Id'], editTable.tableName)
      newTable = editTable.model_dump()
      newTable["id"] = id.new()   
      newTable["columns"] = [{"id":id.new(),"name":"ID","dataType":"number","autoCreate":True,"required":True}]
      dbTables.append(newTable)
   else :
      dbTable = arr.find(dbTables,lambda item:item["id"] == editTable.id)   
      if not dbTable:
         return Resp.fail()
      # 保存下拉展示列
      if editTable.optionDisplayCols:
         dbTable["optionDisplayCols"] = editTable.optionDisplayCols 
      if dbItem['dbType'] == 'fatsql':
         if dbTable['tableName'] != editTable.tableName:
           update_sqlite_db_table_name(dbItem['sqlite3Id'],dbTable['tableName'],editTable.tableName)
           dbTable["tableName"] = editTable.tableName
   dbItem["tables"] = dbTables
         
   save_data_items(items)
   return Resp.ok(items)

# 删除数据表
@dbApp.post("/deleteDbTable",response_model=Resp)
def delete_database_table(delete:DbInput.TableDelete):
   items = get_database_items()
   dbItem = arr.find(items,lambda item:item['id'] == delete.dbId)
   if not dbItem:
      return Resp.fail()
   dbTables = dbItem["tables"]
   dbTable = arr.find(dbTables,lambda dbTable:dbTable["id"] == delete.id)
   if not dbTable:
      return Resp.fail()
   # 删除数据表
   if dbItem["dbType"] == "fatsql":
      delete_sqlite_db_table(dbItem["sqlite3Id"],dbTable["tableName"])
   dbTables = arr.delete(dbTables,lambda t:t["id"] == delete.id)
   dbItem["tables"] = dbTables
   save_data_items(items)
   return Resp.ok(items)

# 保存数据源
# def save_db_source(dbs:object):
#    id = dbs["id"]
#    dbsList = fileService.read_json_to_dict(get_dbs_conf_path())
#    exitedDbs = arr.find(dbsList,lambda item:item["id"]==id)
#    if not exitedDbs:
#      arr.push(dbsList,dbs)
#      create_sqlite_db(dbs)
#    else:
#      arr.update_by_id(dbsList, dbs)
#    fileService.write_json(get_dbs_conf_path(), dbsList)
   



 # 获取所有数据列信息
@dbApp.post("/syncDbTableCols",response_model=Resp)
def sync_db_table_cols(table:DbInput.DbTable):
   items = get_database_items()
   dbItem = arr.find(items,lambda item:item['id'] == table.dbId)
   cols = []
   if not dbItem:
      return Resp.fail()
   dbTable = arr.find(dbItem["tables"],lambda t:t['id'] == table.id)
   if not dbTable:
      return Resp.fail()
   if dbItem['dbType'] == 'fatsql':
      cols = get_sqlite_db_table_cols(dbItem["sqlite3Id"],dbTable["tableName"])
      # 同步数据列
      dbCols = dbTable["columns"] if dbTable.get("columns") else []
      dbCols = arr.filter(dbCols,lambda dbCol:arr.find(cols,lambda col:col.get("name") == dbCol["name"]))
      for col in cols:
       if not arr.find(dbCols, lambda dbCol:dbCol["name"] == col["name"]):
         dbCols.append({
            "id":id.new(),
            "name":col["name"],
            "dbType":col["dataType"],
            "required":col["required"]
         })
      dbTable["columns"] = dbCols
   elif dbItem['dbType'] == 'mysql':
      mysqlService.sync_db(dbItem)
   elif dbItem['dbType'] == 'mariadb':
      mariaDbService.sync_db(dbItem)

   save_data_items(items)      
   return Resp.ok(items)

# 同步数据
@dbApp.post("/syncDb",response_model=Resp)
def sync_db(sync:DbInput.Sync):
   items = get_database_items()
   dbItem = arr.find(items,lambda item:item['id'] == sync.id)
   if not dbItem:
      return Resp.fail()
   if dbItem['dbType'] == 'mysql':
      mysqlService.sync_db(dbItem)
   elif dbItem['dbType'] == "mariadb":
      mariaDbService.sync_db(dbItem)
   elif dbItem['dbType'] == 'postgresql':
      postgreSqlService.sync_db(dbItem)
   elif dbItem['dbType'] == 'timescaledb':
      timescaleDbService.sync_db(dbItem)
   save_data_items(items)  
   return Resp.ok(items)

# 创建数据列
@dbApp.post("/addDbTableCol",response_model=Resp)
def add_db_table_col(col:DbInput.DbCol):
   items = get_database_items()
   dbItem = arr.find(items,lambda item:item['id'] == col.dbId)
   if not dbItem:
      return Resp.fail()
   dbTable = arr.find(dbItem["tables"],lambda t:t['id'] == col.dbTableId)
   if not dbTable:
      return Resp.fail()
   if dbItem["dbType"] == 'fatsql':
      add_sqlite_db_table_col(dbItem["sqlite3Id"],dbTable["tableName"], col)
   columns = dbTable["columns"] if dbTable["columns"] else []
   newCol = {"id":col.id,"name":col.name,"autoCreate":col.autoCreate,"dataType":col.dataType,"required":col.required}
   if arr.find(["entity","tags"],lambda v:v == col.dataType):
      newCol["entity"] = col.entity.model_dump()
   columns.append(newCol)
   dbTable["columns"] = columns
   save_data_items(items)
   return Resp.ok(items)

# 修改数据列
@dbApp.post("/editDbTableCol",response_model=Resp)
def edit_db_table_col(col:DbInput.DbCol):
   items = get_database_items()
   dbItem = arr.find(items,lambda item:item['id'] == col.dbId)
   if not dbItem:
      return Resp.fail()
   dbTable = arr.find(dbItem["tables"],lambda t:t['id'] == col.dbTableId)
   if not dbTable:
      return Resp.fail()
   columns = dbTable["columns"] if dbTable.get("columns") else []

   column = arr.find(columns,lambda c:c["id"] == col.id)
   if not column:
      return Resp.fail(i18n_t("errors.column_not_found"))
   edit_successed = False
   if col.entity:
      column["entity"] = col.entity.model_dump()
   if col.dataType != column["dataType"]:
      column["dataType"] = col.dataType
   if dbItem["dbType"] == "fatsql":
      if column["name"] != col.name:
        update_successed = sqliteService.update_sqlite_column_name(get_sqlite3_path(dbItem['sqlite3Id']),dbTable['tableName'],column["name"],col.name)
        if update_successed:
            column["name"] = col.name
        save_data_items(items)
        edit_successed = True
   else:
      save_data_items(items)
      edit_successed = True       
   if edit_successed:
      return Resp.ok(items)
   else:
      return Resp.fail()   
   
# 删除数据列
@dbApp.post("/deleteDbTableCol",response_model=Resp)
def delete_db_table_col(delete:DbInput.DbColDelete):
   items = get_database_items()
   dbItem = arr.find(items,lambda item:item['id'] == delete.dbId)
   if not dbItem:
      return Resp.fail()
   dbTable = arr.find(dbItem["tables"],lambda t:t['id'] == delete.dbTableId)
   if not dbTable:
      return Resp.fail()
   columns = dbTable["columns"] if dbTable["columns"] else []
   if not columns:
      return Resp.fail()
   column = arr.find(columns,lambda col:col["id"] == delete.id)
   if not column:
      return Resp.fail()
   if dbItem["dbType"] == 'fatsql':
      delete_sqlite_db_table_col(dbItem["sqlite3Id"],dbTable["tableName"],column["name"])
   columns = arr.filter(columns,lambda col:col["id"] != delete.id)
   dbTable["columns"] = columns
   save_data_items(items)
   return Resp.ok(items)
  
# 查询数据库数据
@dbApp.post("/queryDbTableData",response_model=Resp)
def query_db_table_data(filter:DbInput.DbTableFilter):
   items = get_database_items()
   dbItem = arr.find(items,lambda item:item['id'] == filter.dbId)
   if not dbItem:
      return Resp.fail()
   dbTable = arr.find(dbItem["tables"],lambda t:t['id'] == filter.dbTableId)
   if not dbTable:
      return Resp.fail()
   result = {}
   if dbItem["dbType"] == "fatsql":
      result = query_sqlite_db_table_data(dbItem['sqlite3Id'],dbTable['tableName'],filter.pagination,filter.items)
   elif dbItem["dbType"] == "mysql":
      result = mysqlService.query_mysql_table_data(get_pool_connection(filter.dbId),dbTable['tableName'],filter.pagination,filter.items)
   elif dbItem["dbType"] == "mariadb":
      result = mariaDbService.query_mariadb_table_data(get_pool_connection(filter.dbId),dbTable['tableName'],filter.pagination,filter.items)
   elif dbItem["dbType"] == "postgresql":
      result = postgreSqlService.query_postgresql_table_data(get_pool_connection(filter.dbId),dbTable['tableName'],filter.pagination,filter.items)
   elif dbItem["dbType"] == "timescaledb":
      result = timescaleDbService.query_timescaledb_table_data(get_pool_connection(filter.dbId),dbTable['tableName'],filter.pagination,filter.items)
   result = result.model_dump()
   return Resp.ok(result)

# 属性查询下拉接口
@dbApp.post("/querySelectOptions",response_model=Resp)
def query_select_options(options:DbInput.DbSelectOptions):
   items = get_database_items()
   dbItem = arr.find(items,lambda item:item['id'] == options.dbId)
   if not dbItem:
      return Resp.fail()
   dbTable = arr.find(dbItem["tables"],lambda t:t['id'] == options.dbTableId)
   if not dbTable:
      return Resp.fail()
   result = {}
   if dbItem["dbType"] == "fatsql":
      result = sqliteService.query_sqlite_db_table_options(dbItem['sqlite3Id'],dbTable['tableName'],options.pagination,options.cols,options.searchText)
   elif dbItem["dbType"] == "mysql":
      result = mysqlService.query_mysql_db_table_options(get_pool_connection(options.dbId),dbTable['tableName'],options.pagination,options.cols,options.searchText)
   elif dbItem["dbType"] == "mariadb":
      result = mariaDbService.query_mariadb_table_options(get_pool_connection(options.dbId),dbTable['tableName'],options.pagination,options.cols,options.searchText)
   elif dbItem["dbType"] =="postgresql":
      result = postgreSqlService.query_postgresql_db_table_options(get_pool_connection(options.dbId),dbTable['tableName'],options.pagination,options.cols,options.searchText)
   elif dbItem["dbType"] =="timescaledb":
      result = timescaleDbService.query_timescale_db_table_options(get_pool_connection(options.dbId),dbTable['tableName'],options.pagination,options.cols,options.searchText)
 
   result = result.model_dump()
   return Resp.ok(result)

def _quote_ident(name:str, db_type:str):
   if not name or any(ch in name for ch in ('`', '"', "'", ';', '\\', '\n', '\r', '\x00')):
      return ""
   if db_type in ("postgresql", "timescaledb"):
      return '"' + name + '"'
   return "`" + name + "`"

def _cell_text(value):
   if value is None:
      return None
   if isinstance(value, (bytes, bytearray)):
      text = value.decode("utf-8", "replace").strip()
   else:
      text = str(value).strip()
   if not text:
      return None
   if len(text) > 200:
      text = text[:200]
   return text

def _query_distinct_rows(db_item, sql):
   db_type = db_item.get("dbType")
   if db_type == "fatsql":
      conn = sqlite3.connect(get_sqlite3_path(db_item["sqlite3Id"]))
      try:
         cur = conn.cursor()
         cur.execute(sql)
         return cur.fetchall()
      finally:
         conn.close()
   conn = get_pool_connection(db_item["id"])
   try:
      with conn.cursor() as cursor:
         cursor.execute(sql)
         return cursor.fetchall()
   finally:
      try:
         conn.close()
      except Exception:
         pass

# 查询某一列去重后的值，供过滤器下拉使用
@dbApp.post("/queryDistinctValues",response_model=Resp)
def query_distinct_values(query:DbInput.DbDistinctQuery):
   items = get_database_items()
   db_item = arr.find(items, lambda item:item["id"] == query.dbId)
   if not db_item:
      return Resp.fail()
   db_table = arr.find(db_item.get("tables") or [], lambda t:t["id"] == query.dbTableId)
   if not db_table:
      return Resp.fail()
   column = arr.find(db_table.get("columns") or [], lambda c:c.get("name") == query.column)
   if not column:
      return Resp.fail()
   db_type = db_item.get("dbType") or ""
   quoted_table = _quote_ident(db_table.get("tableName") or "", db_type)
   quoted_col = _quote_ident(column.get("name") or "", db_type)
   if not quoted_table or not quoted_col:
      return Resp.fail()
   sql = f"SELECT DISTINCT {quoted_col} AS v FROM {quoted_table} WHERE {quoted_col} IS NOT NULL LIMIT 500"
   try:
      rows = _query_distinct_rows(db_item, sql)
   except Exception as exc:
      print(f"distinct query failed: {exc}")
      return Resp.ok([])
   values = []
   seen = set()
   for row in rows or []:
      raw = row.get("v") if isinstance(row, dict) else row[0]
      text = _cell_text(raw)
      if text is None or text in seen:
         continue
      seen.add(text)
      values.append(text)
   return Resp.ok(values)

# 数据库下拉反选接口
@dbApp.post("/displayItems",response_model=Resp)
def query_display_items(display:DbInput.DbDisplayFilter):
   items = get_database_items()
   dbItem = arr.find(items,lambda item:item['id'] == display.dbId)
   if not dbItem:
      return Resp.fail()
   dbTable = arr.find(dbItem["tables"],lambda t:t['id'] == display.dbTableId)
   if not dbTable:
      return Resp.fail()
   items = []
   primaryCol = arr.find(dbTable["columns"],lambda c:c["primary"] == True)
   if dbItem["dbType"] == "fatsql":
      items = sqliteService.query_display_items(dbItem['sqlite3Id'],dbTable['tableName'],display.ids)
   elif dbItem["dbType"] == "mysql":
      items = mysqlService.query_display_items(get_pool_connection(display.dbId),dbTable['tableName'],display.ids,primaryCol.get("name"))
   elif dbItem["dbType"] == "mariadb":
      items = mariaDbService.query_display_items(get_pool_connection(display.dbId),dbTable['tableName'],display.ids,primaryCol.get("name"))
   elif dbItem["dbType"] == "postgresql":
      items = postgreSqlService.query_display_items(get_pool_connection(display.dbId),dbTable['tableName'],display.ids,primaryCol.get("name"))
   elif dbItem["dbType"] == "timescaledb":
      items = timescaleDbService.query_display_items(get_pool_connection(display.dbId),dbTable['tableName'],display.ids,primaryCol.get("name"))
   return Resp.ok(items)

# 修改列名
# @dbApp.post("updateDbTableColName",response_model=Resp)
# def update_col_name(update:DbInput.DbTableColUpdate):
#    if update.colName == update.newColName:
#       return Resp.fail()
#    items = get_database_items()
#    dbItem = arr.find(items,lambda item:item['id'] == update.dbId)
#    if not dbItem:
#       return Resp.fail()
#    dbTable = arr.find(dbItem["tables"],lambda t:t['id'] == update.dbTableId)
#    if not dbTable:
#       return Resp.fail()
#    if arr.find(dbTable["columns"],lambda col:col["name"] == update.newColName):
#       return Resp.fail()
#    update_successed = False
#    if dbItem["dbType"] == "fatsql":
#       update_successed =sqliteService.update_sqlite_column_name(get_sqlite3_path(dbItem['sqlite3Id']),dbTable['tableName'],update.colName,update.newColName)
#    if update_successed:
#       update_col = dbTable["columns"],lambda col:col["name"] == update.colName
#       update_col["name"] = update.newColName
#       save_data_items(items)
#    return Resp.ok(items)

# 更新行
@dbApp.post("/updateDbTableRow",response_model=Resp)
def update_row(rowUpdate:DbInput.DbTableRowUpdate):
   items = get_database_items()
   dbItem = arr.find(items,lambda item:item['id'] == rowUpdate.dbId)
   if not dbItem:
      return Resp.fail()
   dbTable = arr.find(dbItem["tables"],lambda t:t['id'] == rowUpdate.dbTableId)
   if not dbTable:
      return Resp.fail()
   update_successed = False
   if dbItem["dbType"] == "fatsql":
      update_successed = sqliteService.update_sqlite_row(get_sqlite3_path(dbItem['sqlite3Id']),dbTable['tableName'],rowUpdate.id,rowUpdate.params)
   elif dbItem["dbType"] == "mysql":
      update_successed = mysqlService.update_row(get_pool_connection(rowUpdate.dbId),dbTable['tableName'],rowUpdate.id,rowUpdate.params)
   elif dbItem["dbType"] == "mariadb":
      pass
   elif dbItem["dbType"] == "postgresql":
      pass
   elif dbItem["dbType"] == "timescaledb":
      pass

   if not update_successed:
      return Resp.fail()
   return Resp.ok()

# 批量新增行
@dbApp.post("/addDbTableRows",response_model=Resp)
def add_rows(add:DbInput.DbTableRowsAdd):
  items = get_database_items()
  dbItem = arr.find(items,lambda item:item['id'] == add.dbId)
  if not dbItem:
      return Resp.fail()
  dbTable = arr.find(dbItem["tables"],lambda t:t['id'] == add.dbTableId)
  if not dbTable:
      return Resp.fail()
  update_successed = False
  if dbItem["dbType"] == "fatsql":
     if add.targetRowId and add.insertType:
        if add.insertType =='before':
           update_successed = sqliteService.add_sqlite_rows_before(get_sqlite3_path(dbItem['sqlite3Id']),dbTable['tableName'],add.newItems,add.targetRowId)
        else:
           update_successed = sqliteService.add_sqlite_rows_after(get_sqlite3_path(dbItem['sqlite3Id']),dbTable['tableName'],add.newItems,add.targetRowId)    
     else: 
        update_successed = sqliteService.add_sqlite_rows(get_sqlite3_path(dbItem['sqlite3Id']),dbTable['tableName'],add.newItems)
  elif dbItem["dbType"] == 'mysql':
     update_successed = mysqlService.add_rows(get_pool_connection(add.dbId),dbTable['tableName'],add.newItems)
  elif dbItem["dbType"] == 'mariadb':
     update_successed = mariaDbService.add_rows(get_pool_connection(add.dbId),dbTable['tableName'],add.newItems)
  elif dbItem['dbType'] == 'postgresql':
     update_successed = postgreSqlService.add_rows(get_pool_connection(add.dbId),dbTable['tableName'],add.newItems)
  elif dbItem['dbType'] == 'timescaledb':
     update_successed = timescaleDbService.add_rows(get_pool_connection(add.dbId),dbTable['tableName'],add.newItems)  
  if not update_successed:
      return Resp.fail()
  
  if isinstance(update_successed, list):
      return Resp.ok({"ids": update_successed})
      
  return Resp.ok()

# 批量删除行
@dbApp.post("/deleteDbTableRows",response_model=Resp)
def delete_rows(delete:DbInput.DbTableRowsDelete):
  items = get_database_items()
  dbItem = arr.find(items,lambda item:item['id'] == delete.dbId)
  if not dbItem:
      return Resp.fail()
  dbTable = arr.find(dbItem["tables"],lambda t:t['id'] == delete.dbTableId)
  if not dbTable:
      return Resp.fail()
  update_successed = False
  if dbItem["dbType"] == "fatsql":
    update_successed = sqliteService.delete_sqlite_rows(get_sqlite3_path(dbItem['sqlite3Id']),dbTable['tableName'],delete.ids)
  elif dbItem["dbType"] == "mysql":
    update_successed = mysqlService.delete_mysql_rows(get_pool_connection(delete.dbId),dbTable['tableName'],delete.ids)
  elif dbItem["dbType"] == "mariadb":
    update_successed = mariaDbService.delete_mariadb_rows(get_pool_connection(delete.dbId),dbTable['tableName'],delete.ids)
  elif dbItem["dbType"] == "postgresql":
    update_successed = postgreSqlService.delete_postgresql_rows(get_pool_connection(delete.dbId),dbTable['tableName'],delete.ids)
  elif dbItem["dbType"] == "timescaledb":
    update_successed = timescaleDbService.delete_timescaledb_rows(get_pool_connection(delete.dbId),dbTable['tableName'],delete.ids)
  if not update_successed:
      return Resp.fail()
  return Resp.ok()

# 批量导出数据
@dbApp.post("/exportDbTableRows",response_model=Resp)
def export_rows(export:DbInput.DbTableRowsExport):
  items = get_database_items()
  dbItem = arr.find(items,lambda item:item['id'] == export.dbId)
  if not dbItem:
      return Resp.fail()
  dbTable = arr.find(dbItem["tables"],lambda t:t['id'] == export.dbTableId)
  if not dbTable:
      return Resp.fail()
  update_successed = ''
  if dbItem["dbType"] == "fatsql":
     update_successed = sqliteService.export_db_table_rows(dbItem['sqlite3Id'],dbTable['tableName'],export.exportType,pagination=export.pagination,items=export.items)
  if not update_successed:
      return Resp.fail()
  return Resp.ok({"fileName":update_successed})

# 保存展示表头
@dbApp.post("/saveHideTableCols",response_model=Resp)
def save_display_table_cols(cols:DbInput.DbTableHideCols):
  items = get_database_items()
  dbItem = arr.find(items,lambda item:item['id'] == cols.dbId)
  if not dbItem:
      return Resp.fail()
  dbTable = arr.find(dbItem["tables"],lambda t:t['id'] == cols.dbTableId)
  if not dbTable:
      return Resp.fail()
  dbTable["dbHiddenColumns"] = cols.colIds
  save_data_items(items)
  return Resp.ok(items)

# 行排序
@dbApp.post("/sortDbTableRows",response_model=Resp)
def rows_sort(sort:DbInput.DbTableRowsSort):
  items = get_database_items()
  dbItem = arr.find(items,lambda item:item['id'] == sort.dbId)
  if not dbItem:
      return Resp.fail()
  dbTable = arr.find(dbItem["tables"],lambda t:t['id'] == sort.dbTableId)
  if not dbTable:
      return Resp.fail()
  items = []
  sort.pagination.pageSize = sort.pagination.pageSize*3
  if sort.pagination.pageSize > 1:
     sort.pagination.pageSize = sort.pagination.pageSize - 1
  if dbItem["dbType"] == 'fatsql':
    result = query_sqlite_db_table_data(dbItem['sqlite3Id'],dbTable['tableName'],sort.pagination,sort.items)
    items = result.items
  target_row_index = arr.find_index(items,lambda item:item["ID"] == sort.targetRowId)
  row_p_index = 0
  target_row = items[target_row_index]
  if not target_row:
     return Resp.fail()
  if sort.position == "before":
     before_row = None
     if target_row_index -1 >= 0:
        before_row = items[target_row_index -1]
     if before_row:
       row_p_index = (before_row["P_INDEX"] + target_row["P_INDEX"])/2
     else:
       row_p_index = target_row["P_INDEX"] + 1 
  else:
     after_row =  None
     if target_row_index + 1 < len(items):
        after_row =  items[target_row_index + 1]
     if after_row:
       row_p_index = (after_row["P_INDEX"] + target_row["P_INDEX"])/2
     else:
       row_p_index = target_row["P_INDEX"] / 2
       
  rowUpdate = DbInput.DbTableRowUpdate(id=sort.moveRowId,dbId=sort.dbId,dbTableId=sort.dbTableId,params={"P_INDEX":row_p_index})
  
  return update_row(rowUpdate)     

# 数据库测试连接， mysql 等
def test_connect(dbItem:DbInput.DbItem):
   if dbItem.dbType == "mysql":
      return mysqlService.test_connection(dbItem.name,dbItem.dbIp,dbItem.dbPort,dbItem.dbUsername,dbItem.dbPassword)
   elif dbItem.dbType == "mariadb":
      return mariaDbService.test_connection(dbItem.name,dbItem.dbIp,dbItem.dbPort,dbItem.dbUsername,dbItem.dbPassword)
   elif dbItem.dbType == "postgresql":
      return postgreSqlService.test_connection(dbItem.name,dbItem.dbIp,dbItem.dbPort,dbItem.dbUsername,dbItem.dbPassword)
   elif dbItem.dbType == "timescaledb":
      return timescaleDbService.test_connection(dbItem.name,dbItem.dbIp,dbItem.dbPort,dbItem.dbUsername,dbItem.dbPassword)
   return True

def query_one(
              input:QueryInput.FilterInput,
              queryItem:QueryInput.Query,
              source:Dict,
              dbItem:Dict):
   conn = get_pool_connection(dbItem.get("id"))
   if dbItem["dbType"] == "fatsql":
     return sqliteService.query_one(conn,input,queryItem,source,dbItem)
   elif dbItem["dbType"] == "mysql":
      return mysqlService.query_one(conn,input,queryItem,source,dbItem)
   elif dbItem["dbType"] == "mariadb":
      return mariaDbService.query_one(conn,input,queryItem,source,dbItem)
   elif dbItem["dbType"] == "postgresql":
      return postgreSqlService.query_one(conn,input,queryItem,source,dbItem)
   elif dbItem["dbType"] == "timescaledb":
      return timescaleDbService.query_one(conn,input,queryItem,source,dbItem)

# 数据表查询 (模式为 table) 统一分发
import logging
from utils.sqlBuilder import TableSqlBuilder

def query_table_one(
              input:QueryInput.FilterInput,
              queryItem:QueryInput.Query,
              source:Dict,
              dbItem:Dict):
   # 根据数据库类型选择参数占位符
   dbType = dbItem.get("dbType")
   placeholder = "?"
   if dbType in ("mysql","mariadb","postgresql","timescaledb"):
       placeholder = "%s"

   # 解析 dsTable / dbTable
   dataConfig = queryItem.dataConfig
   tableConfig = queryItem.tableConfig
   if not dataConfig or not dataConfig.dsTableId or not tableConfig:
       return [], []
   dsTables = source.get("tables") or []
   dsTable = arr.find(dsTables, lambda t: t.get("id") == dataConfig.dsTableId)
   if not dsTable:
       return [], []
   dbTables = dbItem.get("tables") or []
   dbTable = arr.find(dbTables, lambda t: t.get("id") == dsTable.get("dbTableId"))
   if not dbTable:
       return [], []

   builder = TableSqlBuilder(
       dsTable,
       dbTable,
       tableConfig,
       getattr(input, 'startTime', None),
       getattr(input, 'endTime', None),
       placeholder,
   )
   sql, params, rowCols = builder.build()
   rows = []
   conn = get_pool_connection(dbItem.get("id"))
   try:
       with conn.cursor() as cursor:
           cursor.execute(sql, params)
           rows = list(cursor.fetchall())
   except Exception as e:
       logging.error(f"query_table_one error: {str(e)}")
       print(f"query_table_one error: {str(e)}")
   print("create table sql ============>>>>>>>", sql, params)
   return rowCols, rows