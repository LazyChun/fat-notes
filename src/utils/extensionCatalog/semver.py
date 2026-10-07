import re
from typing import Optional, Tuple

VersionTuple = Tuple[int, int, int]

_VERSION_RE = re.compile(
    r"^v?(?P<major>0|[1-9]\d*)\.(?P<minor>0|[1-9]\d*)\.(?P<patch>0|[1-9]\d*)"
    r"(?P<pre>-[0-9A-Za-z.-]+)?(?P<build>\+[0-9A-Za-z.-]+)?$"
)
_RANGE_TOKEN_RE = re.compile(
    r"(>=|<=|>|<|=|\^|~)?\s*(v?(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*))"
)


def strip_v(tag: str) -> str:
    text = str(tag or "").strip()
    if text[:1] in ("v", "V") and len(text) > 1 and text[1].isdigit():
        return text[1:]
    return text


def parse_version(tag: str) -> Optional[VersionTuple]:
    body = strip_v(tag)
    matched = _VERSION_RE.match(body)
    if not matched or matched.group("pre"):
        return None
    return (
        int(matched.group("major")),
        int(matched.group("minor")),
        int(matched.group("patch")),
    )


def _cmp(left: VersionTuple, right: VersionTuple) -> int:
    if left > right:
        return 1
    if left < right:
        return -1
    return 0


def _satisfies_comparator(version: VersionTuple, op: str, bound: VersionTuple) -> bool:
    order = _cmp(version, bound)
    if op == "=":
        return order == 0
    if op == ">":
        return order > 0
    if op == ">=":
        return order >= 0
    if op == "<":
        return order < 0
    if op == "<=":
        return order <= 0
    if op == "^":
        if bound[0] > 0:
            upper = (bound[0] + 1, 0, 0)
        elif bound[1] > 0:
            upper = (0, bound[1] + 1, 0)
        else:
            upper = (0, 0, bound[2] + 1)
        return version >= bound and version < upper
    if op == "~":
        upper = (bound[0], bound[1] + 1, 0)
        return version >= bound and version < upper
    raise ValueError(op)


def _eval_and_clause(version: VersionTuple, clause: str) -> bool:
    tokens = list(_RANGE_TOKEN_RE.finditer(clause))
    if not tokens:
        raise ValueError("empty range")
    leftover = clause
    for token in tokens:
        leftover = leftover.replace(token.group(0), "", 1)
    if leftover.strip():
        raise ValueError("invalid range")
    for token in tokens:
        op = token.group(1) or "="
        bound = parse_version(token.group(2))
        if bound is None:
            raise ValueError("invalid range")
        if not _satisfies_comparator(version, op, bound):
            return False
    return True


def satisfies(version: str, expr: str) -> bool:
    """semver 范围是否包含 version。范围为空或无法解析时视为不限制。"""
    raw = str(expr or "").strip()
    if not raw or raw in ("*", "x", "X"):
        return True
    parsed = parse_version(version)
    if parsed is None:
        return True
    try:
        clauses = re.split(r"\s*\|\|\s*", raw)
        if not clauses or any(not clause.strip() for clause in clauses):
            return True
        return any(_eval_and_clause(parsed, clause.strip()) for clause in clauses)
    except Exception:
        return True
