# 数据连接池 用户缓存常用的连接
from typing import List,Union,Dict
from c_types.DbConnection import Sqlite3Conn
from utils import arr
from pydash import collections
from sqlite3 import Connection

SQLITE3_MAX_CONNS_COUNT = 20



class Sqlite3Pool:
    
    conns:List[Sqlite3Conn] = [] 

    # 添加连接进入连接池
    def add(self,id:str,conn:Connection):
        if arr.find(self.conns,lambda item:item.id == id):
            return
        
        newConn = Sqlite3Conn(id=id,conn=conn)
        newConn.priority = arr.max_by(self.conns,"priority").priority+1
        if(self.conns.__len__()>=SQLITE3_MAX_CONNS_COUNT):
            minPriority = arr.min_by(self.conns,"priority")
            newConns = collections.filter_(self.conns,lambda item:item.id != minPriority.id)
            minPriority.conn.close()
            self.conns = newConns + newConn
        else:
          self.conns = self.conns+ newConn

    # 在连接池中获取连接
    def get_conn(self,id:str):
        conn = arr.find(self.conns,lambda item:item.id == id)
        if(conn):
            return conn.conn
        return None
    
    def __init__(self)->None:
       pass

sqlite3 = Sqlite3Pool()