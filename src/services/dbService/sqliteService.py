import sqlite3
import os
import math
from d_types import Resp,DbInput,FilterInput, QueryInput
from c_types import Data
from dataclasses import asdict
from services import configService,updateService,fileService
from utils import arr,fTime,id,db
from typing import List,Union,Dict
import pandas as pd
from utils.sqlBuilder import SqliteQueryBuilder
from locales import t as i18n_t

FILTER_VALUES_SPLIT = "$[^_^]$_FatLC"

def get_dbs_conf_path():
    return configService.get_dbs_conf_path()

def get_dbs_ingore_path():
   return get_dbs_conf_path()+ "\\" +"sqlite3_dbs"

def get_sqlite3_path(sqlite3Id:str):
   dbDir = get_dbs_ingore_path()
   # sqlite3.connect不会自动创建目录，新工作区首次创建数据表时需确保sqlite3_dbs目录存在
   os.makedirs(dbDir, exist_ok=True)
   return dbDir +"\\"+sqlite3Id+".db"

def get_dbs_csv_path():
   return get_dbs_conf_path()+ "\\" +"sqlite3_csv"

def get_csv_path(sqlite3Id:str,tableName:str):
   return get_dbs_csv_path()+"\\"+sqlite3Id+"\\"+tableName+".csv"

# 创建新的sqlLite数据表
def create_sqlite_db_table(sqlite3Id:str,dbTableName:str):
    conn = sqlite3.connect(get_sqlite3_path(sqlite3Id))
    with conn:
       cur = conn.cursor()
       cur.execute(f"CREATE TABLE IF NOT EXISTS {dbTableName} (ID INTEGER PRIMARY KEY AUTOINCREMENT,P_INDEX REAL NOT NULL);") 

def update_sqlite_db_table_name(sqlite3Id:str,oldName:str,newName):
    conn = sqlite3.connect(get_sqlite3_path(sqlite3Id))
    with conn:
       cur = conn.cursor()
       cur.execute(f"ALTER TABLE {oldName} RENAME TO {newName}")

#删除数据库
def delete_sqlite_db(sqlite3Id:str):
    fileService.remove(get_sqlite3_path(sqlite3Id))    

#删除sqlite数据表
def delete_sqlite_db_table(sqlite3Id:str,tableName:str):
    conn = sqlite3.connect(get_sqlite3_path(sqlite3Id))
    with conn:
       cur = conn.cursor()
       cur.execute(f"DROP TABLE IF EXISTS {tableName}")
    # 删除相关csv文件
    fileService.remove(get_csv_path(sqlite3Id, tableName))

# sqlite添加数据列
def add_sqlite_db_table_col(sqlite3Id:str,tableName:str,col:DbInput.DbCol):
   conn = sqlite3.connect(get_sqlite3_path(sqlite3Id))
   with conn:
     cur = conn.cursor()
     if col.required:
       cur.execute(f"ALTER TABLE {tableName} ADD COLUMN {col.name} {get_sqlite_data_type(col.dataType)} DEFAULT {get_sqlite_data_default_value(col.dataType)}")
     else:
       print("add COlumn   "+tableName+" "+col.name)
       cur.execute(f"ALTER TABLE {tableName} ADD COLUMN {col.name} {get_sqlite_data_type(col.dataType)}")

# sqlite删除数据列
def delete_sqlite_db_table_col(sqlite3Id:str,tableName:str,colName:str):
   delete_sqlite_column(get_sqlite3_path(sqlite3Id),tableName, colName)
   # todo 需要同步csv

# 获取sqlite数据表列信息
def get_sqlite_db_table_cols(sqlite3Id:str,tableName:str):
   conn = sqlite3.connect(get_sqlite3_path(sqlite3Id))
   cols = []
   with conn:
     cur = conn.cursor()
     cur.execute(f"PRAGMA table_info({tableName})")
     columns = cur.fetchall()
     for column in columns:
        # 显示时去掉P_INDEX字段
        if column[1] == "P_INDEX":
            continue
        cols.append({"name":column[1],"dataType":get_fatsql_data_type(column[2]),"required":column[3]==1})
   return cols

# 查询数据库数据
def query_sqlite_db_table_data(sqlite3Id:str,tableName:str,pagination:FilterInput.Pagination,filterItems:List[FilterInput.FilterItem]):
   conn = sqlite3.connect(get_sqlite3_path(sqlite3Id))
   count = 0
   items = [] 
   #cols = get_sqlite_db_table_cols(sqlite3Id,tableName)
   with conn:
      ensure_sqlite_id_column(conn, tableName)
      sql, count_sql, params = db.filter_to_sql(tableName,pagination,filterItems,True)
      print("sql=====>>>",sql,params)
      cur = conn.cursor()
      cur.execute(sql,params)
      rows = cur.fetchall()
      # 获取字段名
      column_names = [description[0] for description in cur.description]
      cur.execute(count_sql, params[:len(params) - 2])  # 去掉分页参数
      count = cur.fetchone()[0]
      # 将每一行转换为字典
      for row in rows:
            row_dict = dict(zip(column_names, row))  # 将字段名和值组合成字典
            items.append(row_dict)

   return Data.QueryResult(count,items)

# 查询数据库实例选项
def query_sqlite_db_table_options(sqlite3Id:str,tableName:str,pagination:FilterInput.Pagination,cols:List[str],searchText:str):
   conn = sqlite3.connect(get_sqlite3_path(sqlite3Id))
   count = 0
   items = [] 
   with conn:
       data_sql, data_params, count_sql, count_params = db.search_items_to_sql(tableName,pagination,cols, searchText)
       cur = conn.cursor()
       cur.execute(data_sql,data_params)
       rows = cur.fetchall()  
       # 获取字段名
       column_names = [description[0] for description in cur.description]
       # 将每一行转换为字典
       for row in rows:
            row_dict = dict(zip(column_names, row))  # 将字段名和值组合成字典
            items.append(row_dict)
       cur.execute(count_sql, count_params)  # 去掉分页参数
       count = cur.fetchone()[0]
   return Data.QueryResult(count,items)

def query_display_items(sqlite3Id:str,tableName:str,ids:List[int]):
    conn = sqlite3.connect(get_sqlite3_path(sqlite3Id))
    items = [] 
    with conn:
        sql = db.display_sql(tableName,ids)
        cur = conn.cursor()
        cur.execute(sql)
        rows = cur.fetchall()
        # 获取字段名
        column_names = [description[0] for description in cur.description]
        # 将每一行转换为字典
        for row in rows:
            row_dict = dict(zip(column_names, row))  # 将字段名和值组合成字典
            items.append(row_dict)
    return items

# 将普通类型装换为sqlite数据类型
def get_sqlite_data_type(dataType:str):
   if dataType == "number":
      return "NUMERIC"
   if dataType == "boolean":
      return "INTEGER"
   return "TEXT"

# 获取默认值
def get_sqlite_data_default_value(dataType:str):
   if dataType == "number":
      return 0
   if dataType == "boolean":
      return 1
   return "文本"

# 将sqlite数据类型装换为普通类
def get_fatsql_data_type(sqliteDataType:str):
    if sqliteDataType == "INT":
        return "number"
    return "string"


# sqlite3数据库转csv，用于git存储
def sqlite3_to_csv(sqlite3Id:str):
   pass

# csv 转为sqlite3，用户查询
def csv_to_sqlite3(sqlite3Id:str):
   pass

def _quote_ident(name: str) -> str:
    return '"' + str(name).replace('"', '""') + '"'

def _column_ddl(col) -> str:
    """按 PRAGMA table_info 还原列定义，保留 ID 的自增主键。"""
    name = col[1]
    col_type = col[2] or ""
    notnull = col[3] == 1
    default = col[4]
    pk = col[5]
    if str(name).lower() == "id" or (pk and "INT" in col_type.upper()):
        return f"{_quote_ident(name)} INTEGER PRIMARY KEY AUTOINCREMENT"
    parts = [_quote_ident(name)]
    if col_type:
        parts.append(col_type)
    if notnull:
        parts.append("NOT NULL")
    if default is not None:
        parts.append(f"DEFAULT {default}")
    return " ".join(parts)

def _lookup_id_column(cursor, table_name: str):
    cursor.execute(f"PRAGMA table_info({_quote_ident(table_name)})")
    for col in cursor.fetchall():
        if str(col[1]).lower() == "id":
            return col
    return None

def ensure_sqlite_id_column(conn, table_name: str):
    """补上空 ID，并在主键丢失后把 ID 恢复为自增主键。

    删除或重命名列时重建表曾丢掉 PRIMARY KEY，之后插入的行 ID 会是 NULL，
    按 id 删除就匹配不到。
    """
    cur = conn.cursor()
    id_col = _lookup_id_column(cur, table_name)
    if not id_col:
        return
    id_name = id_col[1]
    quoted_table = _quote_ident(table_name)
    quoted_id = _quote_ident(id_name)
    cur.execute(f"SELECT rowid FROM {quoted_table} WHERE {quoted_id} IS NULL ORDER BY rowid")
    missing = cur.fetchall()
    if missing:
        cur.execute(f"SELECT COALESCE(MAX({quoted_id}), 0) FROM {quoted_table}")
        next_id = cur.fetchone()[0] or 0
        for (rowid,) in missing:
            next_id += 1
            cur.execute(
                f"SELECT 1 FROM {quoted_table} WHERE {quoted_id} = ? LIMIT 1",
                (next_id,),
            )
            while cur.fetchone() is not None:
                next_id += 1
                cur.execute(
                    f"SELECT 1 FROM {quoted_table} WHERE {quoted_id} = ? LIMIT 1",
                    (next_id,),
                )
            cur.execute(
                f"UPDATE {quoted_table} SET {quoted_id} = ? WHERE rowid = ?",
                (next_id, rowid),
            )
    if id_col[5]:
        conn.commit()
        return
    cur.execute(f"PRAGMA table_info({quoted_table})")
    columns = cur.fetchall()
    col_names = [col[1] for col in columns]
    col_defs = [_column_ddl(col) for col in columns]
    temp_name = f"{table_name}__idfix"
    quoted_temp = _quote_ident(temp_name)
    cur.execute(f"DROP TABLE IF EXISTS {quoted_temp}")
    cur.execute(f"CREATE TABLE {quoted_temp} ({', '.join(col_defs)})")
    quoted_cols = ", ".join(_quote_ident(name) for name in col_names)
    cur.execute(
        f"INSERT INTO {quoted_temp} ({quoted_cols}) SELECT {quoted_cols} FROM {quoted_table}"
    )
    cur.execute(f"DROP TABLE {quoted_table}")
    cur.execute(f"ALTER TABLE {quoted_temp} RENAME TO {quoted_table}")
    conn.commit()

def _assign_insert_ids(cursor, table_name: str, new_rows: List[Dict]):
    """插入前给没有 ID 的行写上下一个序号。"""
    ensure_sqlite_id_column(cursor.connection, table_name)
    id_col = _lookup_id_column(cursor, table_name)
    if not id_col:
        return
    id_name = id_col[1]
    cursor.execute(
        f"SELECT COALESCE(MAX({_quote_ident(id_name)}), 0) FROM {_quote_ident(table_name)}"
    )
    next_id = cursor.fetchone()[0] or 0
    for row in new_rows:
        existing_key = next((key for key in row.keys() if str(key).lower() == "id"), None)
        if existing_key is None:
            next_id += 1
            row[id_name] = next_id
        elif row[existing_key] is None:
            next_id += 1
            row[existing_key] = next_id

# 删除数据列
def delete_sqlite_column(database_path, table_name, column_to_delete):
    try:
        # 连接到数据库
        conn = sqlite3.connect(database_path)
        cursor = conn.cursor()
        ensure_sqlite_id_column(conn, table_name)
        # 获取原表的列信息
        cursor.execute(f"PRAGMA table_info({table_name})")
        columns = cursor.fetchall()
        column_names = [col[1] for col in columns if col[1] != column_to_delete]
        # 构建新表的创建语句
        new_table_columns = []
        for col in columns:
            if col[1] != column_to_delete:
                new_table_columns.append(_column_ddl(col))
        new_table_columns_str = ", ".join(new_table_columns)
        new_table_name = f"{table_name}_new"
        create_table_query = f"CREATE TABLE {new_table_name} ({new_table_columns_str})"
        cursor.execute(create_table_query)
        # 构建插入数据的语句
        columns_str = ", ".join(column_names)
        values_placeholders = ", ".join(["?"] * len(column_names))
        insert_query = f"INSERT INTO {new_table_name} ({columns_str}) SELECT {columns_str} FROM {table_name}"
        cursor.execute(insert_query)
        # 删除原表
        drop_table_query = f"DROP TABLE {table_name}"
        cursor.execute(drop_table_query)
        # 重命名新表
        rename_table_query = f"ALTER TABLE {new_table_name} RENAME TO {table_name}"
        cursor.execute(rename_table_query)
        # 提交更改
        conn.commit()
        print(f"列 {column_to_delete} 已成功从表 {table_name} 中删除。")
    except sqlite3.Error as e:
        print(f"发生错误: {e}")
    finally:
        if conn:
            conn.close()

# 修改sqlite3数据列名称
def update_sqlite_column_name(database_path, table_name, old_col_name, new_col_name):
    try:
        # 连接到 SQLite 数据库
        conn = sqlite3.connect(database_path)
        cursor = conn.cursor()
        ensure_sqlite_id_column(conn, table_name)

        # 获取原表的表结构
        cursor.execute(f"PRAGMA table_info({table_name})")
        columns = cursor.fetchall()

        # 构建新表的创建语句
        new_columns = []
        for col in columns:
            if col[1] == old_col_name:
                renamed = (col[0], new_col_name, col[2], col[3], col[4], col[5])
                new_columns.append(_column_ddl(renamed))
            else:
                new_columns.append(_column_ddl(col))
        new_table_def = ", ".join(new_columns)
        new_table_name = f"{table_name}_new"
        create_new_table_sql = f"CREATE TABLE {new_table_name} ({new_table_def})"
        cursor.execute(create_new_table_sql)

        # 构建插入数据的 SQL 语句
        old_col_list = [col[1] for col in columns]
        new_col_list = []
        for col in old_col_list:
            if col == old_col_name:
                new_col_list.append(new_col_name)
            else:
                new_col_list.append(col)
        insert_sql = f"INSERT INTO {new_table_name} ({', '.join(new_col_list)}) SELECT {', '.join(old_col_list)} FROM {table_name}"
        cursor.execute(insert_sql)

        # 删除原表
        drop_table_sql = f"DROP TABLE {table_name}"
        cursor.execute(drop_table_sql)

        # 重命名新表为原表的名称
        rename_table_sql = f"ALTER TABLE {new_table_name} RENAME TO {table_name}"
        cursor.execute(rename_table_sql)

        # 提交更改
        conn.commit()
        return True
    except sqlite3.Error as e:
        print(f"发生错误: {e}")
        return False
    finally:
        # 关闭数据库连接
        if conn:
            conn.close()

# 更新数据行
def update_sqlite_row(database_path: str, table_name: str, row_id: int, row_params: Dict):
    """
    更新SQLite数据表中指定行的数据
    
    :param database_path: 数据库文件路径
    :param table_name: 目标表名
    :param row_id: 要更新的行ID
    :param row_params: 要更新的字段键值对（字段名: 新值）
    """
    if not row_params:
        return False

    # 构建SET子句和参数列表
    set_clause = ", ".join([f"{column} = ?" for column in row_params.keys()])
    sql = f"UPDATE {table_name} SET {set_clause} WHERE id = ?"
    
    # 构造参数值列表（需要保持顺序一致）
    values = list(row_params.values()) + [row_id]

    # 连接数据库并执行更新
    conn = sqlite3.connect(database_path)
    update_successed = False
    try:
        cursor = conn.cursor()
        cursor.execute(sql, values)
        conn.commit()
        update_successed = True
    except sqlite3.Error as e:
        print("error",e)
    finally:
        conn.close()
    return update_successed

# 添加行数据
def add_sqlite_rows(database_path: str, table_name: str, new_rows: List[Dict]):
    """
    批量插入数据到SQLite数据表
    
    :param database_path: 数据库文件路径
    :param table_name: 目标表名
    :param new_rows: 要插入的数据列表，每个字典对应一行数据
    """
    if not new_rows:
        return
    
    # 当前最大的p_index值
    max_p_index= query_max_p_index(database_path,table_name)
    if not max_p_index:
        max_p_index = 0
    arr.each(new_rows,lambda row,index: row.setdefault("P_INDEX",index+max_p_index+1))
       

    # 获取首行的列名作为基准
    columns = list(new_rows[0].keys())
    expected_keys = set(columns)
    
    # 验证所有行的键一致性
    for idx, row in enumerate(new_rows):
        current_keys = set(row.keys())
        if current_keys != expected_keys:
            raise ValueError(i18n_t("errors.row_has_different_fields_expected_actual", detail=idx, extra=expected_keys, more=current_keys))

    # 连接数据库执行操作
    conn = sqlite3.connect(database_path)
    inserted_ids = []
    try:
        cursor = conn.cursor()
        _assign_insert_ids(cursor, table_name, new_rows)
        columns = list(new_rows[0].keys())
        columns_str = ", ".join(columns)
        placeholders = ", ".join(["?"] * len(columns))
        sql = f"INSERT INTO {table_name} ({columns_str}) VALUES ({placeholders})"
        params = [tuple(row[col] for col in columns) for row in new_rows]
        # Use loop to capture all inserted IDs
        for param in params:
            cursor.execute(sql, param)
            if cursor.lastrowid:
                inserted_ids.append(cursor.lastrowid)
        conn.commit()
    except Exception as e:
        conn.rollback()
        raise RuntimeError(i18n_t("errors.database_operation_failed", detail=str(e)))
    finally:
        conn.close()
    return inserted_ids

def query_max_p_index(database_path: str, table_name: str):
    # 连接数据库执行操作
    conn = sqlite3.connect(database_path)
    max_value = 0
    with conn:
        cur = conn.cursor()
        cur.execute(f"SELECT MAX(P_INDEX) FROM {table_name}")
        # 获取结果
        max_value = cur.fetchone()[0]
    return max_value

# 在特定数据前添加行数据
def add_sqlite_rows_before(database_path: str, table_name: str, new_rows: List[Dict], target_row_id: int):
    # 连接到 SQLite 数据库
    conn = sqlite3.connect(database_path)
    cursor = conn.cursor()

    try:
        _assign_insert_ids(cursor, table_name, new_rows)
        # 获取目标行的 P_INDEX 值
        cursor.execute(f"SELECT P_INDEX FROM {table_name} WHERE id = ?", (target_row_id,))
        result = cursor.fetchone()
        if not result:
            raise ValueError(i18n_t("errors.target_row_id_does_not_exist", detail=target_row_id))

        target_p_index = result[0]

        # 更新目标行及其前面的行的 P_INDEX 值
        cursor.execute(f"UPDATE {table_name} SET P_INDEX = P_INDEX + ? WHERE P_INDEX > ?", (len(new_rows)+1, target_p_index))

        # 插入新行
        for i, row in enumerate(arr.reverse(new_rows)):
            new_p_index = target_p_index + i  + 1
            row['P_INDEX'] = new_p_index
            columns = ', '.join(row.keys())
            placeholders = ', '.join('?' * len(row))
            sql = f"INSERT INTO {table_name} ({columns}) VALUES ({placeholders})"
            cursor.execute(sql, list(row.values()))

        # 提交事务
        conn.commit()

    except Exception as e:
        # 发生错误时回滚
        conn.rollback()
        raise RuntimeError(i18n_t("errors.database_operation_failed", detail=str(e)))
    finally:
        # 关闭连接
        conn.close()
    return True

# 在特定数据后添加行数据
def add_sqlite_rows_after(database_path: str, table_name: str, new_rows: List[Dict], target_row_id):
    # 连接到 SQLite 数据库
    conn = sqlite3.connect(database_path)
    cursor = conn.cursor()
    try:
        _assign_insert_ids(cursor, table_name, new_rows)
        # 获取目标行的 P_INDEX 值
        cursor.execute(f"SELECT P_INDEX FROM {table_name} WHERE id = ?", (target_row_id,))
        result = cursor.fetchone()
        if not result:
            raise ValueError(i18n_t("errors.target_row_id_does_not_exist", detail=target_row_id))

        target_p_index = result[0]

        # 更新目标行及其前面的行的 P_INDEX 值
        cursor.execute(f"UPDATE {table_name} SET P_INDEX = P_INDEX + ? WHERE P_INDEX >= ?", (len(new_rows)+1, target_p_index))

        # 插入新行
        for i, row in enumerate(arr.reverse(new_rows)):
            new_p_index = target_p_index + i  
            row['P_INDEX'] = new_p_index
            columns = ', '.join(row.keys())
            placeholders = ', '.join('?' * len(row))
            sql = f"INSERT INTO {table_name} ({columns}) VALUES ({placeholders})"
            cursor.execute(sql, list(row.values()))

        # 提交事务
        conn.commit()

    except Exception as e:
        # 发生错误时回滚
        conn.rollback()
        raise RuntimeError(i18n_t("errors.database_operation_failed", detail=str(e)))
    finally:
        # 关闭连接
        conn.close()
    return True

# 批量删除数据
def delete_sqlite_rows(database_path: str, table_name: str, ids: List[int]):
    """
    批量删除SQLite数据表中的行
    
    :param database_path: 数据库文件路径
    :param table_name: 目标表名
    :param ids: 要删除的行的ID列表
    """
    if not ids:
        return

    # 构建IN子句和参数列表
    placeholders = ", ".join(["?"] * len(ids))
    sql = f"DELETE FROM {table_name} WHERE id IN ({placeholders})"

    # 连接数据库并执行删除
    conn = sqlite3.connect(database_path)
    try:
        cursor = conn.cursor()
        cursor.execute(sql, ids)
        conn.commit()
    except Exception as e:
        conn.rollback()
        raise RuntimeError(i18n_t("errors.database_operation_failed", detail=str(e)))
    finally:
        conn.close()
    return True

# 导出数据
def export_db_table_rows(sqlite3Id: str, table_name: str, export_type:str,pagination:FilterInput.Pagination,items:List[FilterInput.FilterItem]):
    database_path = get_sqlite3_path(sqlite3Id)
    cols = get_sqlite_db_table_cols(sqlite3Id,table_name)
    sql, _count_sql, params = db.filter_to_sql(table_name,pagination,items,cols)
    conn = sqlite3.connect(database_path)
    file_name = f'{table_name}.{export_type}'
    with conn:
        df = pd.read_sql_query(sql, conn,params)
        df = df.drop(columns=["P_INDEX"])
        
        # 将数据导出为 Excel 文件
        output_file = f'{file_name}'
        if export_type == 'xlsx':
          df.to_excel(output_file)
        elif export_type =='json':
          df.to_json(output_file)
        elif export_type =='csv':
          df.to_csv(output_file)
        elif export_type =='xml':
          df.to_xml(output_file)
        elif export_type == 'html':
          df.to_html(output_file)
        elif export_type == 'md':
          df.to_markdown(output_file)
    return file_name      

# 查询query数据
def query_one(conn,
              input:QueryInput.FilterParams,
              queryItem:QueryInput.Query,
              source:Dict,
              dbItem:Dict
              ):
  # 获取参数
  dsTable, dbTable, metricDsCol, timeDsCol, \
  tableName, timeColName, metricColName,\
  interval, intervalUnit, maxDataPoints ,\
  funcs, filters = db.query_params(input,queryItem, source, dbItem)
  
  sqlBuilder = SqliteQueryBuilder(dsTable,
                                  dbTable ,
                                  metricDsCol,
                                  timeDsCol,
                                  tableName,
                                  metricColName,
                                  timeColName,
                                  input.startTime,
                                  input.endTime,
                                  interval,
                                  intervalUnit,
                                  maxDataPoints,
                                  filters,
                                  funcs,
                       
                                  )

  sql,params,rowCols = sqlBuilder.build()
  rows = []
  try:
      with conn.cursor() as cursor:
          cursor.execute(sql, params)
          rows = cursor.fetchall()         
  except Exception as e:
      print(f"queryOne error:{str(e)}")
  
  print("create sql ============>>>>>>>",sql, params)
  print("rows================>>>>AGGG",rows)
  print("cols================>>>>AGGG",rowCols)
  return rowCols,rows

  # 基础查询部分
#   select_clause = []
#   where_clause = []
#   group_by_clause = []
#   order_by_clause = []
#   params = []
  
  # 添加时间范围过滤
#   where_clause.append(f"{timeColName} >= ?")
#   params.append(input.startTime)
#   where_clause.append(f"{timeColName} <= ?")
#   params.append(input.endTime)

  # 处理过滤条件
#   filter_where_clause = db.get_filters_where_clause(filters,params)
#   where_clause = where_clause + filter_where_clause
  
 
  

