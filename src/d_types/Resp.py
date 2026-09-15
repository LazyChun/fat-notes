from pydantic import BaseModel
from typing import Union,List,Any
class Resp(BaseModel):
    code:int = 200
    message:str ='success'
    data:Any = {} 
    isOk:bool = True
    
    def __init__(self,code,message,data={},isOk=True):
        super().__init__(code=code,message=message,data=data,isOk=isOk)

    def ok(data={}):
        return vars(Resp(200,'success',data))
    
    def fail(msg:str='error'):
        return vars(Resp(300,msg,{},False))
    
    
    
    
    
