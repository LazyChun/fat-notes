import pymysql
from typing import Dict,List,Union
from utils import arr,id,db
from c_types import Data
from d_types import Resp,DbInput,FilterInput,QueryInput
from utils.sqlBuilder import MysqlQueryBuilder

# 测试mariaDB连接是否成功
def test_connection(dbName:str, ipAddress:str, port:str, username:str, password:str):
    try:
        # 尝试建立数据库连接
        connection = pymysql.connect(
            host=ipAddress,
            port=int(port),
            user=username,
            password=password,
            connect_timeout=5  # 设置连接超时时间为5秒
        )
        
        # 创建游标对象
        cursor = connection.cursor()
        
        # 执行SQL查询检查数据库是否存在
        cursor.execute("SHOW DATABASES")
        databases = [db[0] for db in cursor.fetchall()]
        
        # 关闭游标和连接
        cursor.close()
        connection.close()
        
        # 检查指定的数据库是否存在
        if dbName in databases:
            return True
        else:
            print(f"数据库 '{dbName}' 不存在")
            return False
            
    except Exception as e:
        # 连接失败，返回False
        print(f"MariaDB连接失败: {str(e)}")
        return False

# 获取数据库dbName的所有表信息和列信息
def get_mariadb_db_infos(dbName:str, ipAddress:str, port:str, username:str, password:str):
    try:
        # 建立数据库连接
        connection = pymysql.connect(
            host=ipAddress,
            port=int(port),
            user=username,
            password=password,
            database=dbName,  # 指定要连接的数据库
            connect_timeout=5
        )
        
        # 创建游标对象
        cursor = connection.cursor()
        
        # 获取所有表名
        cursor.execute("SHOW TABLES")
        tables = [table[0] for table in cursor.fetchall()]
        
        # 存储所有表和列信息的字典
        db_info = {
            "database": dbName,
            "tables": []  # 使用数组形式
        }
        
        # 遍历每个表，获取其列信息
        for table in tables:
            cursor.execute(f"DESCRIBE `{table}`")
            columns_info = cursor.fetchall()
            
            # 处理列信息
            columns = []
            for column in columns_info:
                column_data = {
                    "name": column[0],
                    "type": column[1],
                    "null": column[2],
                    "key": column[3],
                    "default": column[4],
                    "extra": column[5]
                }
                columns.append(column_data)
            
            # 获取表的注释信息
            cursor.execute(f"SELECT table_comment FROM information_schema.tables WHERE table_schema = '{dbName}' AND table_name = '{table}'")
            table_comment = cursor.fetchone()[0]
            
            # 将表信息添加到结果中（作为数组元素）
            table_info = {
                "name": table,
                "comment": table_comment,
                "columns": columns
            }
            db_info["tables"].append(table_info)  # 添加到数组中
        
        # 关闭游标和连接
        cursor.close()
        connection.close()
        
        return db_info
        
    except Exception as e:
        print(f"获取MariaDB数据库信息失败: {str(e)}")
        return None    

# 同步所有数据表信息
def sync_db(dbItem:Dict):
    dbName = dbItem['name']
    ipAddress = dbItem['dbIp']
    port = dbItem['dbPort']
    username = dbItem['dbUsername']
    password = dbItem['dbPassword']
    dbInfo = get_mariadb_db_infos(dbName, ipAddress, port, username, password)
    tables = dbInfo["tables"]
    dbTables =  dbItem["tables"] if dbItem.get("tables") else []
    newTables = []
    for table in tables:
        existedTable = arr.find(dbTables,lambda t:t["tableName"] == table["name"])
        if existedTable:
            existedCols = existedTable["columns"] if existedTable.get("columns") else []
            newCols = []
            for col in table["columns"]:
                existedCol = arr.find(existedCols,lambda c:c["name"] == col["name"])
                if existedCol:
                    existedCol["originalDataType"] = maria_db_type_to_db_type(col["type"])
                    if existedCol["originalDataType"] == "number" and existedCol.get("dataType") == "entity" or existedCol["originalDataType"] == "string" and existedCol.get("dataType") == "tags":
                        print("ignore existed col dataType")
                    else:
                        existedCol["dataType"] = maria_db_type_to_db_type(col["type"])
                    if col["null"] == 'NO':
                        existedCol["required"] = True
                    else:
                        existedCol["required"] = False
                    if col["extra"] == "auto_increment":
                        existedCol["autoCreate"] = True
                    else:
                        existedCol["autoCreate"] = False
                    if col["key"] == "PRI":
                        existedCol["primary"] = True 
                    else:
                        existedCol["primary"] = False  
                    newCols.append(existedCol)
                else:
                    newCol = {
                              "id":id.new(),
                              "dbType":maria_db_type_to_db_type(col["type"]),
                              "originalDataType":maria_db_type_to_db_type(col["type"]),
                              "name":col["name"],
                              "required": True if col["null"] == 'NO' else False,
                              "autoCreate":True if col["extra"] == "auto_increment" else False,
                              "primary":True if col["key"] == "PRI" else False
                            }
                    newCols.append(newCol)
            existedTable["columns"] = newCols
            newTables.append(existedTable)
        else:
            newTable = {"id":id.new(),"tableName":table["name"]}
            newCols = []
            for col in table["columns"]:
             newCol = {
                        "id":id.new(),
                        "dbType":maria_db_type_to_db_type(col["type"]),
                        "originalDataType":maria_db_type_to_db_type(col["type"]),
                        "name":col["name"],
                        "required": True if col["null"] == 'NO' else False,
                        "autoCreate":True if col["extra"] == "auto_increment" else False,
                        "primary":True if col["key"] == "PRI" else False
                         }
             newCols.append(newCol)
             newTable["columns"] = newCols
             newTables.append(newTable)
    dbItem["tables"] = newTables 

# 查询数据库数据
def query_mariadb_table_data(conn, tableName:str, pagination:FilterInput.Pagination, filterItems:List[FilterInput.FilterItem]):
    count = 0
    items = [] 
    
    # 使用传入的连接对象
    with conn.cursor() as cur:
        # 使用db工具生成SQL语句和参数，指定使用MySQL参数格式
        sql, count_sql, params = db.filter_to_sql(tableName, pagination, filterItems, False)
        
        # 将SQL中的 ? 替换为 %s (MySQL的参数占位符)
        sql = sql.replace('?', '%s')
        count_sql = count_sql.replace('?', '%s')
        
        print("sql=====>>>", sql, params, count_sql)
        
        try:
            # 执行查询
            cur.execute(sql, params)
            rows = cur.fetchall()
            
            # 获取字段名
            column_names = [description[0] for description in cur.description]
            
            # 执行计数查询，去掉分页参数
            count_params = params
            if pagination:
                count_params = params[:len(params) - 2]  # 只有在有分页参数时才去掉最后两个参数
            
            cur.execute(count_sql, count_params)
            count = cur.fetchone()[0]
            
            # 将每一行转换为字典
            for row in rows:
                row_dict = dict(zip(column_names, row))
                items.append(row_dict)
                
        except Exception as e:
            print(f"MariaDB查询执行错误: {str(e)}")
            print(f"SQL: {sql}")
            print(f"参数: {params}")
            raise
    
    return Data.QueryResult(count, items)

# mariaDb类型转化为dbType类型
def maria_db_type_to_db_type(mariaDbType:str):
    # 将类型转为小写以便于匹配
    type_lower = mariaDbType.lower()
    
    # 数值类型
    if any(num_type in type_lower for num_type in ["int", "bigint", "smallint", "tinyint", "mediumint", "float", "double", "decimal", "numeric"]):
        return "number"
    
    # 日期和时间类型
    elif any(date_type in type_lower for date_type in ["date", "time", "datetime", "timestamp", "year"]):
        return "date"
    
    # 布尔类型
    elif type_lower in ["bool", "boolean"]:
        return "boolean"
    
    # # 二进制类型
    # elif any(bin_type in type_lower for bin_type in ["blob", "binary", "varbinary", "tinyblob", "mediumblob", "longblob"]):
    #     return "binary"
    
    # # JSON类型 (MariaDB 10.2.7及以上版本支持)
    # elif "json" in type_lower:
    #     return "json"
    
    # 默认为字符串类型
    else:
        return "string"

# 批量删除数据
def delete_mariadb_rows(conn, table_name: str, ids: List[int]):
    try:
        # 使用传入的连接对象
        with conn.cursor() as cursor:
            # 构建SQL语句，使用IN子句批量删除
            placeholders = ', '.join(['%s'] * len(ids))
            sql = f"DELETE FROM `{table_name}` WHERE id IN ({placeholders})"
            
            # 执行删除操作
            result = cursor.execute(sql, ids)
            
            # 提交事务
            conn.commit()
            
            print(f"成功从表 {table_name} 中删除 {result} 条记录")
            return True
            
    except Exception as e:
        # 发生错误时回滚事务
        conn.rollback()
        print(f"删除数据失败: {str(e)}")
        print(f"表名: {table_name}")
        print(f"ID列表: {ids}")
        return False

# 插入数据    
def add_rows(conn, table_name: str, new_rows: List[Dict]):
    try:
        # 使用传入的连接对象
        with conn.cursor() as cursor:
            # 检查是否有数据需要插入
            if not new_rows or len(new_rows) == 0:
                print("没有数据需要插入")
                return True
            
            # 获取第一行数据的所有列名
            columns = list(new_rows[0].keys())
            
            # 构建SQL插入语句
            columns_str = ", ".join([f"`{col}`" for col in columns])
            placeholders = ", ".join(["%s"] * len(columns))
            sql = f"INSERT INTO `{table_name}` ({columns_str}) VALUES ({placeholders})"
            
            # 准备批量插入的数据
            values = []
            for row in new_rows:
                # 确保每行数据按照列的顺序排列
                row_values = [row.get(col) for col in columns]
                values.append(row_values)
            
            # 执行批量插入
            result = cursor.executemany(sql, values)
            
            # 提交事务
            conn.commit()
            
            print(f"成功向表 {table_name} 中插入 {result} 条记录")
            return True
            
    except Exception as e:
        # 发生错误时回滚事务
        conn.rollback()
        print(f"插入数据失败: {str(e)}")
        print(f"表名: {table_name}")
        print(f"数据行数: {len(new_rows) if new_rows else 0}")
        return False

def query_display_items(conn, tableName: str, ids: Union[List[int], List[str]],idKey:str = "id"):
    try:
        # 使用传入的连接对象
        with conn.cursor() as cursor:
            # 获取查询SQL
            sql = db.display_sql(tableName, ids,idKey)
            
            # 将SQL中的 ? 替换为 %s (MySQL的参数占位符)
            sql = sql.replace('?', '%s')
            
            # 执行查询
            cursor.execute(sql)
            rows = cursor.fetchall()
            
            # 获取字段名
            column_names = [description[0] for description in cursor.description]
            
            # 将每一行转换为字典
            result = []
            for row in rows:
                row_dict = dict(zip(column_names, row))
                result.append(row_dict)
            
            return result
            
    except Exception as e:
        print(f"查询显示项失败: {str(e)}")
        print(f"表名: {tableName}")
        print(f"ID列表: {ids}")
        return []

# 查询数据库实例选项
def query_mariadb_table_options(conn, tableName: str, pagination: FilterInput.Pagination, cols: List[str], searchText: str):
    try:
        # 使用传入的连接对象
        with conn.cursor() as cursor:
            # 使用db工具生成SQL语句和参数
            data_sql, data_params, count_sql, count_params = db.search_items_to_sql(tableName, pagination, cols, searchText)
            
            # 将SQL中的 ? 替换为 %s (MySQL的参数占位符)
            data_sql = data_sql.replace('?', '%s')
            count_sql = count_sql.replace('?', '%s')
            
            # 执行数据查询
            cursor.execute(data_sql, data_params)
            rows = cursor.fetchall()
            
            # 获取字段名
            column_names = [description[0] for description in cursor.description]
            
            # 将每一行转换为字典
            items = []
            for row in rows:
                row_dict = dict(zip(column_names, row))
                items.append(row_dict)
            
            # 执行计数查询
            cursor.execute(count_sql, count_params)
            count = cursor.fetchone()[0]
            
            return Data.QueryResult(count, items)
            
    except Exception as e:
        print(f"MySQL查询选项失败: {str(e)}")
        print(f"SQL: {data_sql}")
        print(f"参数: {data_params}")
        return Data.QueryResult(0, [])
    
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
  
  sqlBuilder = MysqlQueryBuilder( dsTable,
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
          rows = list(cursor.fetchall())   
  except Exception as e:
      print(f"queryOne error:{str(e)}")
  
  print("create mariadbsql ============>>>>>>>",sql, params)
  print("rows================>>>>AGGG",rows)
  print("cols================>>>>AGGG",rowCols)
  return rowCols,rows