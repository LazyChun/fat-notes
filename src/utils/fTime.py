import arrow

# 默认时间格式
TIME_FORMAT = 'YYYY-MM-DD HH:mm:ss'

# 当前时间
def now():
    n = arrow.now()
    formatted_time = n.format(TIME_FORMAT)
    return formatted_time