from typing import Union

class Info:
    # id
    id:str
    #名称
    name:str
    def __init__(self,id:str,name:str):
         self.id = id
         self.name = name

# 文件单项信息
class FileInfo(Info):
     # 父级id
     parentId:str
     def __init__(self,id:str,name:str,parentId: Union[str, None] ):
          self.parentId = parentId
          super().__init__(id,name)
          


    
