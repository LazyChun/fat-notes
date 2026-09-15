from datetime import datetime
import re
TIME_FORMAT = '%Y-%m-%d %H:%M:%S'

# 根据startTime,endTime获取粒度
def get_granularity(start_time=None, end_time=None):
    if not start_time or not end_time:
        return 30 * 24 * 60 * 60 * 1000
    

    time_diff = (datetime.fromisoformat(end_time.replace(' ', 'T')) - 
                 datetime.fromisoformat(start_time.replace(' ', 'T'))).total_seconds()
    
    if time_diff <= 30 * 60:
        # 30分钟 15秒
        return 15 * 1000
    elif time_diff <= 3 * 60 * 60:
        # 3小时 1分钟
        return 60 * 1000
    elif time_diff <= 24 * 60 * 60:
        # 1天 10分钟
        return 10 * 60 * 1000
    elif time_diff <= 7 * 24 * 60 * 60:
        # 7天 1小时
        return 60 * 60 * 1000
    elif time_diff <= 14 * 24 * 60 * 60:
        # 14天 6小时
        return 6 * 60 * 60 * 1000
    elif time_diff <= 6 * 30 * 24 * 60 * 60:
        # 6个月 1天
        return 24 * 60 * 60 * 1000
    elif time_diff <= 12 * 30 * 24 * 60 * 60:
        # 一年 2天
        return 2 * 24 * 60 * 60 * 1000
    elif time_diff <= 2 * 12 * 30 * 24 * 60 * 60:
        # 两年 4天
        return 4 * 24 * 60 * 60 * 1000
    elif time_diff <= 5 * 12 * 30 * 24 * 60 * 60:
        # 5年 一周
        return 7 * 24 * 60 * 60 * 1000
    else:
        # 其他 一个月
        return 30 * 24 * 60 * 60 * 1000

# 获取时间毫秒数
def get_time_ms(time, time_unit):
    if time_unit == "ms":
        return time
    elif time_unit == "s":
        return time * 1000
    elif time_unit == "m":
        return time * 1000 * 60
    elif time_unit == "h":
        return time * 1000 * 60 * 60
    elif time_unit == "d":
        return time * 1000 * 60 * 60 * 24
    elif time_unit == "w":
        return time * 1000 * 60 * 60 * 24 * 7
    elif time_unit == "M":
        return time * 1000 * 60 * 60 * 24 * 30
    elif time_unit == "y":
        return time * 1000 * 60 * 60 * 24 * 30 * 12
    return None

# 获取单位时间
def get_unit_time(time_ms):
    # 特定时间值的处理
    if time_ms == 15 * 1000:
        return "15s"
    elif time_ms == 60 * 1000:
        return "1m"
    elif time_ms == 10 * 60 * 1000:
        return "10m"
    elif time_ms == 60 * 60 * 1000:
        return "1h"
    elif time_ms == 6 * 60 * 60 * 1000:
        return "6h"
    elif time_ms == 24 * 60 * 60 * 1000:
        return "1d"
    elif time_ms == 2 * 24 * 60 * 60 * 1000:
        return "2d"
    elif time_ms == 4 * 24 * 60 * 60 * 1000:
        return "4d"
    elif time_ms == 7 * 24 * 60 * 60 * 1000:
        return "1w"
    return "1M"

def get_unit_time_split(time_ms):
    time = get_unit_time(time_ms)
    return get_unit_time_split_by_time(time)

# 转换成秒级别的unix时间戳
def get_unit_time_split_by_time(time):
    match = re.match(r'(\d+)([a-zA-Z]+)', time)
    time,timeUnit = 1,'M'
    if match:
        value = int(match.group(1))
        unit = match.group(2)
        time = value
        timeUnit = unit
    ms = get_time_ms(time, timeUnit)
    return round(ms/1000),'s'

# 获取格式化的当前时间
def formatNow(format:str = TIME_FORMAT):
    # 获取当前时间
    current_time = datetime.now()
    return current_time.strftime(format)

# 获取当前时间的时间搓
def nowTimestamp():
    return datetime.now().timestamp()


# 获取当前取值的时间搓
def nowIntTimestamp():
    return int(nowTimestamp())