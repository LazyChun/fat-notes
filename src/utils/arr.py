from typing import TypeVar,List,Union,Callable
from pydash import collections,arrays

T = TypeVar("T")

# 是否是空数组
def is_empty(arr:Union[List[T],None]):
    if arr == None or len(arr) == 0:
        return True
    return False

# 取数组头一个元素
def head(arr:List[T]):
    return arrays.head(arr)

# 取数最后一个元素
def last(arr:List[T]):
    return arrays.last(arr)

# 是否不是空数组
def is_not_empty(arr:Union[List[T],None]):
    return not is_empty(arr)

# 数组去重
def uniq(arr:List[T]):
    return arrays.uniq(arr)

# 对象数组去重
def uniq_by(arr:List[T],callback):
    return arrays.uniq_by(arr,callback)

# 查找数组中的某个元素
def find(arr:List[T],callback):
    return collections.find(arr,callback)

# 查找数据中的某个元素的位置
def find_index(arr:List[T],callback):
    for i,item in enumerate(arr):
        if callback(item):
            return i
    return -1

def find_last_index(arr:List[T],callback):
    rIndex = find_index(reverse(arr),callback)
    return len(arr) - rIndex -1

# 数列倒置
def reverse(arr:List[T]):
   new_arr = []
   arr_len = len(arr)
   for i in range(arr_len):
       new_arr.append(arr[arr_len-i-1])
   return new_arr

# 找该元素左侧符合要求的元素
def find_in_left(arr:List[T], startIndex:int, match_callback):
    left_arr = arr[:startIndex]
    # 从右到左找到第一个匹配的元素
    return find(reverse(left_arr), match_callback)

# 找该元素右侧符合要求的元素
def find_in_right(arr:List[T], startIndex:int, match_callback):
    right_arr = arr[startIndex+1:]
     # 从左到右找到第一个匹配的元素
    return find(right_arr, match_callback)

# map方法        
def map(arr:List[T],callback):
    return collections.map_(arr,callback)

def every(arr:List[T],callback):
    return collections.every(arr,callback)

# each循环
def each(arr:List[T],callback):
    return collections.for_each(arr,callback)

# 过滤数组中的某些元素
def filter(arr:List[T],callback):
    return collections.filter_(arr,lambda item:callback(item))

# 删除数组中的某个元素
def delete(arr:List[T],callback):
    return collections.filter_(arr,lambda item:not callback(item))

# 数组中包含某些元素
def includes(arr:List[T],id:str):
    return  find(arr, lambda item: item == id or item['id'] == id)

# 在某元素后插入元素
def insert_after(arr:List[T],insertItem:T,callback):
    index = arrays.find_index(arr,lambda item:callback(item))
    arr.insert(index+1,insertItem)
    return arr


# 在某元素前插入元素
def insert_before(arr:List[T],insertItem:T,callback):
    index = arrays.find_index(arr,lambda item:callback(item))
    arr.insert(index,insertItem)
    return arr

# 获取某元素的子元素
def get_children(arr:List[T],parent:T,isParentCallback):
    return collections.filter_(arr,lambda item:isParentCallback(parent,item))

# 获取某元素的所有层级的子元素
def get_all_children(arr:List[T],parent:T,isParentCallback):
    children = get_children(arr,parent, isParentCallback)
    kids = children
    for child in children:
        kids = kids + get_all_children(arr,child, isParentCallback)
    return kids

# 数组尾部插入
def push(arr:List[T],item:T):
    arr.insert(arr.__len__(),item)
    return arr

# 数组头部插入
def unshift(arr:List[T],item:T):
    arr.insert(0,item)
    return arr

# 通过id更新
def update_by_id(arr:List[T],item:T):
    arr = collections.map_(arr,lambda i: item if i["id"]== item["id"] else i)
    return arr

# 找到某属性最大的元素
def max_by(arr:List[T],callback):
    if arr.__len__()==0:
        return None
    maxItem = arr[0]
    for item in arr:
        maxValue = get_callback_value(maxItem,callback)
        itemValue = get_callback_value(item,callback)
        if(itemValue > maxValue):
            maxItem = item
    return maxItem

# 找到某属性最小的元素
def min_by(arr:List[T],callback:Union[str,Callable]):
    if arr.__len__()==0:
        return None
    minItem = arr[0]
    for item in arr:
        minValue = get_callback_value(minItem,callback)
        itemValue = get_callback_value(item,callback)
        if(itemValue < minValue):
            minItem = item
    return minItem

def get_callback_value(item:T,callback):
    if isinstance(callable,str):
        return item[callback]
    return callback(item)

def group_by(items:List[T],callback):
    return collections.group_by(items,callback)

# 求和
def sum(arr: List[Union[int,float,None,str]]):
    sumValue = 0
    for item in arr:
        if item != None:
            value = float(item)
            sumValue += value
    return sumValue

# 最大值
def max(arr: List[Union[int,float,None,str]]):
    return max_by(arr, lambda v:float(v))

# 最小值
def min(arr: List[Union[int,float,None,str]]):
    return min_by(arr, lambda v:float(v))

# count计数
def count(arr: List[Union[int,float,None,str]]):
    return len(arr)

# countNonNull
def countNonNull(arr: List[Union[int,float,None,str]]):
    noNullValues = filter(arr, lambda v:v!=None)
    return count(noNullValues)

# 平均值
def avg(arr: List[Union[int,float,None,str]]):
    return sum(arr)/count(arr)

# 中位数
def median(lst):
    n = len(lst)
    s = sorted(lst)
    if n % 2 == 1:
        # 如果元素个数是奇数，返回中间的数
        return s[n // 2]
    else:
        # 如果元素个数是偶数，返回中间两个数的平均值
        return (s[n // 2 - 1] + s[n // 2]) / 2

# 数组首尾差值
def diffLastToFirst(arr: List[Union[int,float,None,str]]):
    lastValue = last(arr)
    firstValue = head(arr)
    if not lastValue:
        lastValue = 0
    if not firstValue:
        firstValue = 0
    return float(lastValue) - float(firstValue)
    

# 数组首位差值绝对值
def diffLastToFirstAbs(arr: List[Union[int,float,None,str]]):
    return abs(diffLastToFirst(arr))

# 数组首位差值百分比
def percentDiffLastToFirst(arr: List[Union[int,float,None,str]]):
    diffValue = diffLastToFirst(arr)
    lastValue = last(arr)
    firstValue = head(arr)
    if not lastValue:
        lastValue = 0
    if not firstValue:
        firstValue = 0
    avgValue = (float(firstValue) + float(lastValue)) / 2
    return diffValue / avgValue

# 数组首位差值百分比绝对值
def percentDiffLastToFirstAbs(arr: List[Union[int,float,None,str]]):
    return abs(percentDiffLastToFirst(arr))

# 数组最大值最小值差值
def diffMaxToMin(arr: List[Union[int,float,None,str]]):
    maxValue = max(arr)
    minValue = min(arr)
    if not maxValue:
        maxValue = 0
    if not minValue:
        minValue = 0
    return float(maxValue) - float(minValue)

# 数组最大值最小值差值百分比
def percentMaxDiff(arr: List[Union[int,float,None,str]]):
    diffValue = diffMaxToMin(arr)
    maxValue = max(arr)
    minValue = min(arr)
    if not maxValue:
        maxValue = 0
    if not minValue:
        minValue = 0
    avgValue = (float(minValue) + float(maxValue)) / 2
    return diffValue / avgValue

# 数组最大值最小值差值百分比绝对值
def percentMaxDiffAbs(arr: List[Union[int,float,None,str]]):
    return abs(percentMaxDiff(arr))

# 求数组聚合值
def aggValue(arr:List[Union[int,float,None,str]],agg:str):
    if agg == "avg":
        return avg(arr)
    elif agg == "min":
        return min(arr)
    elif agg == "max":
        return max(arr)
    elif agg == "sum":
        return sum(arr)
    elif agg == "count":
        return count(arr)
    elif agg == "first":
        return head(arr)
    elif agg == "last":
        return last(arr)
    elif agg == "median":
        return median(arr)
    elif agg == "diff":
        return diffLastToFirst(arr)
    elif agg == "diffAbs":
        return diffLastToFirstAbs(arr)
    elif agg == "percentDiff":
        return percentDiffLastToFirst(arr)
    elif agg == "percentDiffAbs":
        return percentDiffLastToFirstAbs(arr)
    elif agg == "countNonNull":
        return countNonNull(arr)
    elif agg == "maxDiff":
        return diffMaxToMin(arr)
    elif agg == "maxPercentDiff":
        return percentMaxDiff(arr)
    elif agg == "percentMaxDiffAbs":
        return percentMaxDiffAbs(arr)
    return None