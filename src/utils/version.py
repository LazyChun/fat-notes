def _parts(version: str):
    parts = []
    for piece in str(version).split("."):
        digits = []
        for ch in piece:
            if ch.isdigit():
                digits.append(ch)
            else:
                break
        if not digits:
            break
        parts.append(int("".join(digits)))
    return parts


def compare(v1: str, v2: str) -> int:
    """大于返回 1，小于返回 -1，相等或无法比较时返回 0。高位更小则不再看低位。"""
    left = _parts(v1)
    right = _parts(v2)
    if not left or not right:
        return 0
    length = max(len(left), len(right))
    for i in range(length):
        lv = left[i] if i < len(left) else 0
        rv = right[i] if i < len(right) else 0
        if lv > rv:
            return 1
        if lv < rv:
            return -1
    return 0


# 版本号对比方法
def largerThan(v1: str, v2: str):
    return compare(v1, v2) > 0


def lessThan(v1: str, v2: str):
    return compare(v1, v2) < 0
