# 版本号对比方法
def largerThan(v1:str,v2:str):
    v1Splits = v1.split(".")
    v2Splits = v2.split(".")
    for i in range(3):
           v1Value = int(v1Splits[i])
           v2Value = int(v2Splits[i])
           if v1Value > v2Value:
                 return True
    return False

def lessThan(v1:str,v2:str):
    if v1 == v2:
         return False
    return not largerThan(v1,v2)     