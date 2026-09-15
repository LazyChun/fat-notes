import psycopg2
from typing import Dict,List,Union
from utils import arr,id,db
from d_types import Resp,DbInput,FilterInput,QueryInput
from c_types import Data
from utils.sqlBuilder import TimescaleDBQueryBuilder

# 测试timescaleDb连接是否成功
def test_connection(dbName:str, ipAddress:str, port:str, username:str, password:str):
    try:
        # 首先尝试连接到默认数据库（通常是postgres）
        connection = psycopg2.connect(
            host=ipAddress,
            port=int(port),
            user=username,
            password=password,
            dbname="postgres",  # 连接到默认数据库
            connect_timeout=5  # 设置连接超时时间为5秒
        )
        connection.autocommit = True
        
        # 创建游标对象
        cursor = connection.cursor()
        
        # 检查指定的数据库是否存在
        cursor.execute("SELECT datname FROM pg_database WHERE datname = %s", (dbName,))
        database_exists = cursor.fetchone() is not None
        
        # 关闭游标和连接
        cursor.close()
        connection.close()
        
        if not database_exists:
            print(f"数据库 '{dbName}' 不存在")
            return False
            
        # 尝试连接到指定的数据库
        connection = psycopg2.connect(
            host=ipAddress,
            port=int(port),
            user=username,
            password=password,
            dbname=dbName,
            connect_timeout=5
        )
        
        # 检查是否为TimescaleDB
        cursor = connection.cursor()
        cursor.execute("SELECT EXISTS(SELECT 1 FROM pg_extension WHERE extname = 'timescaledb')")
        is_timescale = cursor.fetchone()[0]
        
        cursor.close()
        connection.close()
        
        if not is_timescale:
            print(f"数据库 '{dbName}' 不是TimescaleDB实例")
            return False
            
        return True
        
    except Exception as e:
        # 连接失败，返回False
        print(f"TimescaleDB连接失败: {str(e)}")
        return False

# 获取数据库dbName的所有表信息和列信息
def get_timescale_db_infos(dbName:str, ipAddress:str, port:str, username:str, password:str):
    try:
        # 建立数据库连接
        connection = psycopg2.connect(
            host=ipAddress,
            port=int(port),
            user=username,
            password=password,
            dbname=dbName,  # 指定要连接的数据库
            connect_timeout=5
        )
        
        # 创建游标对象
        cursor = connection.cursor()
        
       # 获取所有表名（排除系统表）
        cursor.execute("""
            SELECT table_name 
            FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_type = 'BASE TABLE'
            ORDER BY table_name
        """)
        tables = [table[0] for table in cursor.fetchall()]
        print(f"在public模式下找到了 {len(tables)} 个表",cursor.fetchall())
        
        # 如果没有找到表，可能是查询条件太严格，尝试放宽条件
        if not tables:
            cursor.execute("""
                SELECT table_name 
                FROM information_schema.tables 
                WHERE table_schema = '_timescaledb_catalog'
                ORDER BY table_name
            """)
            tables = [table[0] for table in cursor.fetchall()]
            print(f"放宽条件后在public模式下找到了 {len(tables)} 个表")
        
        # 获取所有hypertable信息
        try:
            cursor.execute("""
                SELECT h.table_name
                FROM _timescaledb_catalog.hypertable h
                WHERE h.schema_name = 'public'
            """)
            hypertables = {ht[0]: True for ht in cursor.fetchall()}
            print(f"找到了 {len(hypertables)} 个hypertable")
        except Exception as e:
            print(f"获取hypertable信息失败: {str(e)}")
            hypertables = {}
        
        # 存储所有表和列信息的字典
        db_info = {
            "database": dbName,
            "tables": []  # 使用数组形式
        }
        
        # 遍历每个表，获取其列信息
        for table in tables:
            try:
                # 获取表的列信息
                cursor.execute("""
                    SELECT column_name, data_type, is_nullable, column_default
                    FROM information_schema.columns 
                    WHERE table_schema = 'public' AND table_name = %s
                    ORDER BY ordinal_position
                """, (table,))
                columns_info = cursor.fetchall()
                
                # 处理列信息
                columns = []
                for column in columns_info:
                    column_data = {
                        "name": column[0],
                        "type": column[1],
                        "null": "YES" if column[2] == "YES" else "NO",
                        "default": column[3],
                        "comment": ""  # 默认为空
                    }
                    
                    # 检查是否为主键
                    try:
                        cursor.execute("""
                            SELECT a.attname
                            FROM pg_index i
                            JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
                            JOIN pg_class c ON c.oid = i.indrelid
                            JOIN pg_namespace n ON n.oid = c.relnamespace
                            WHERE n.nspname = 'public' AND c.relname = %s
                            AND i.indisprimary
                        """, (table,))
                        primary_keys = [pk[0] for pk in cursor.fetchall()]
                        column_data["key"] = "PRI" if column[0] in primary_keys else ""
                    except Exception as e:
                        print(f"获取主键信息失败: {str(e)}")
                        column_data["key"] = ""
                    
                    columns.append(column_data)
                
                # 获取表的注释信息
                table_comment = ""
                try:
                    cursor.execute("""
                        SELECT pg_catalog.obj_description(
                            pg_catalog.pg_class.oid, 'pg_class'
                        )
                        FROM pg_catalog.pg_class
                        JOIN pg_catalog.pg_namespace ON pg_catalog.pg_namespace.oid = pg_catalog.pg_class.relnamespace
                        WHERE pg_catalog.pg_namespace.nspname = 'public'
                        AND pg_catalog.pg_class.relname = %s
                    """, (table,))
                    comment_result = cursor.fetchone()
                    if comment_result and comment_result[0]:
                        table_comment = comment_result[0]
                except Exception as e:
                    print(f"获取表注释失败: {str(e)}")
                
                # 检查是否为hypertable
                is_hypertable = table in hypertables
                
                # 如果是hypertable，获取时间维度列
                time_column = None
                if is_hypertable:
                    try:
                        cursor.execute("""
                            SELECT d.column_name
                            FROM _timescaledb_catalog.hypertable h
                            JOIN _timescaledb_catalog.dimension d ON h.id = d.hypertable_id
                            WHERE h.table_name = %s AND h.schema_name = 'public' AND d.num_slices IS NULL
                        """, (table,))
                        time_dim_result = cursor.fetchone()
                        if time_dim_result:
                            time_column = time_dim_result[0]
                    except Exception as e:
                        print(f"获取时间维度列失败: {str(e)}")
                
                # 将表信息添加到结果中（作为数组元素）
                table_info = {
                    "name": table,
                    "comment": table_comment,
                    "columns": columns,
                    "is_hypertable": is_hypertable
                }
                
                if time_column:
                    table_info["time_column"] = time_column
                    
                db_info["tables"].append(table_info)  # 添加到数组中
                
            except Exception as e:
                print(f"处理表 {table} 时出错: {str(e)}")
                continue
        
        # 关闭游标和连接
        cursor.close()
        connection.close()
        
        return db_info
        
    except Exception as e:
        print(f"获取TimescaleDB数据库信息失败: {str(e)}")
        return None

# 同步所有数据表信息
def sync_db(dbItem:Dict):
    dbName = dbItem['name']
    ipAddress = dbItem['dbIp']
    port = dbItem['dbPort']
    username = dbItem['dbUsername']
    password = dbItem['dbPassword']
    dbInfo = get_timescale_db_infos(dbName, ipAddress, port, username, password)
    print("dbInfo=====>>>G", dbInfo)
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
                    existedCol["originalDataType"] =timescale_db_type_to_db_type(col["type"])
                    if existedCol["originalDataType"] == "number" and existedCol.get("dataType") == "entity" or existedCol["originalDataType"] == "string" and existedCol.get("dataType") == "tags":
                        print("ignore existed col dataType")
                    else:
                        existedCol["dataType"] = timescale_db_type_to_db_type(col["type"])
                    if col["null"] == 'NO':
                        existedCol["required"] = True
                    else:
                        existedCol["required"] = False
                    if col["key"] == "PRI":
                        existedCol["autoCreate"] = True
                        existedCol["primary"] = True
                    else:
                        existedCol["autoCreate"] = False
                        existedCol["primary"] = False
                    newCols.append(existedCol)
                else:
                    newCol = {
                              "id":id.new(),
                              "dbType":timescale_db_type_to_db_type(col["type"]),
                              "originalDataType":timescale_db_type_to_db_type(col["type"]),
                              "name":col["name"],
                              "required": True if col["null"] == 'NO' else False,
                              "autoCreate":True if col["key"] == "PRI" else False,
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
                        "dbType":timescale_db_type_to_db_type(col["type"]),
                        "originalDataType":timescale_db_type_to_db_type(col["type"]),
                        "name":col["name"],
                        "required": True if col["null"] == 'NO' else False,
                        "autoCreate":True if col["key"] == "PRI" else False,
                        "primary":True if col["key"] == "PRI" else False
                         }
             newCols.append(newCol)
             newTable["columns"] = newCols
             newTables.append(newTable)
    dbItem["tables"] = newTables 


# 查询数据库数据
def query_timescaledb_table_data(conn, tableName:str, pagination:FilterInput.Pagination, filterItems:List[FilterInput.FilterItem]):
    count = 0
    items = [] 
    
    # 使用传入的连接对象
    with conn.cursor() as cur:
        # 使用db工具生成SQL语句和参数，指定使用PostgreSQL参数格式
        sql, count_sql, params = db.filter_to_sql(tableName, pagination, filterItems, False)
        
        # 将SQL中的 ? 替换为 %s (PostgreSQL的参数占位符)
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
            print(f"TimescaleDB查询执行错误: {str(e)}")
            print(f"SQL: {sql}")
            print(f"参数: {params}")
            raise
    
    return Data.QueryResult(count, items)

# timescale_db类型转化为dbType类型
def timescale_db_type_to_db_type(postgresType:str):
    # 将类型转为小写以便于匹配
    type_lower = postgresType.lower()
    
    # 数值类型
    if any(num_type in type_lower for num_type in ["int", "serial", "numeric", "decimal", "real", "double", "money"]):
        return "number"
    
    # 日期和时间类型 - TimescaleDB特别关注这些类型
    elif any(date_type in type_lower for date_type in ["date", "time", "timestamp", "interval", "timestamptz"]):
        return "date"
    
    # 布尔类型
    elif type_lower == "boolean" or type_lower == "bool":
        return "boolean"
    
    # 二进制类型
    elif any(bin_type in type_lower for bin_type in ["bytea", "blob", "binary"]):
        return "binary"
    
    # JSON类型
    elif "json" in type_lower:
        return "json"
    
    # 数组类型
    elif "[]" in type_lower or type_lower.startswith("array"):
        return "array"
    
    # UUID类型
    elif type_lower == "uuid":
        return "uuid"
    
    # 几何类型
    elif any(geo_type in type_lower for geo_type in ["point", "line", "polygon", "circle", "box"]):
        return "geometry"
    
    # 网络地址类型
    elif any(net_type in type_lower for net_type in ["inet", "cidr", "macaddr"]):
        return "network"
    
    # TimescaleDB特有的连续聚合类型
    elif "continuous_agg" in type_lower:
        return "timeseries_aggregate"
    
    # 默认为字符串类型
    else:
        return "string"

# 批量删除数据
def delete_timescaledb_rows(conn, table_name: str, ids: List[int]):
    try:
        # 使用传入的连接对象
        with conn.cursor() as cursor:
            # 构建SQL语句，使用IN子句批量删除
            placeholders = ','.join(['%s'] * len(ids))
            sql = f'DELETE FROM "{table_name}" WHERE id IN ({placeholders})'
            
            # 执行删除操作
            cursor.execute(sql, ids)
            affected_rows = cursor.rowcount
            
            # 提交事务
            conn.commit()
            
            print(f"成功从表 {table_name} 中删除 {affected_rows} 条记录")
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
            
            # 构建SQL插入语句，TimescaleDB中表名和列名使用双引号
            columns_str = ', '.join([f'"{col}"' for col in columns])
            
            # 构建值占位符
            placeholders = ', '.join(['%s'] * len(columns))
            
            # 完整SQL语句
            sql = f'INSERT INTO "{table_name}" ({columns_str}) VALUES ({placeholders})'
            
            # 准备批量插入的数据
            values = []
            for row in new_rows:
                # 确保每行数据按照列的顺序排列
                row_values = [row.get(col) for col in columns]
                values.append(row_values)
            
            # 执行批量插入
            cursor.executemany(sql, values)
            
            # 提交事务
            conn.commit()
            
            print(f"成功向表 {table_name} 中插入 {len(new_rows)} 条记录")
            return True
            
    except Exception as e:
        # 发生错误时回滚事务
        conn.rollback()
        print(f"插入数据失败: {str(e)}")
        print(f"表名: {table_name}")
        print(f"数据行数: {len(new_rows) if new_rows else 0}")
        return False

def query_display_items(conn, tableName: str, ids: Union[List[int], List[str]], idKey: str = "id"):
    try:
        # 使用传入的连接对象
        with conn.cursor() as cursor:
            # 获取查询SQL
            sql = db.display_sql(tableName, ids, idKey)
            
            # 将SQL中的 ? 替换为 %s (PostgreSQL的参数占位符)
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
        print(f"ID字段: {idKey}")
        return []

# 查询数据库实例选项
def query_timescale_db_table_options(conn, tableName: str, pagination: FilterInput.Pagination, cols: List[str], searchText: str):
    try:
        # 使用传入的连接对象
        with conn.cursor() as cursor:
            # 使用db工具生成SQL语句和参数
            data_sql, data_params, count_sql, count_params = db.search_items_to_sql(tableName, pagination, cols, searchText)
            
            # 将SQL中的 ? 替换为 %s (PostgreSQL的参数占位符)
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
        print(f"TimescaleDB查询选项失败: {str(e)}")
        print(f"表名: {tableName}")
        print(f"搜索文本: {searchText}")
        print(f"搜索列: {cols}")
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
  
  sqlBuilder = TimescaleDBQueryBuilder(dsTable,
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
  
  print("create timescale sql ============>>>>>>>",sql, params)
  print("rows================>>>>AGGG",rows)
  print("cols================>>>>AGGG",rowCols)
  return rowCols,rows