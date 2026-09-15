from sqlite3 import Connection
class Sqlite3Conn:
    # 数据库名称 （数据库唯一标识）
    id:str
    # 数据库在连接池中的优先级 越高清除出连接池的概率越低
    priority:int
    # 连接
    conn:Connection
    def __init__(self,id:str,conn:Connection)->None:
       self.id = id
       self.conn = conn
       self.priority = 1
       