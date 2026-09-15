import uuid
def new():
    return uuid.uuid4().__str__().replace('-','')

# 获取固定长度的uuid
def custom(len:int):
    # 生成标准的UUID
    raw_uuid = uuid.uuid4().hex
    # 计算需要截断的位数
    truncate_chars = len(raw_uuid) - len
    # 截断UUID
    fixed_length_uuid = raw_uuid[:truncate_chars] if truncate_chars > 0 else raw_uuid
    return fixed_length_uuid.replace('-','')

# 是否是新建的item的id
def isNew(id:str):
    return id == "new"

#
def newId():
    return "new"