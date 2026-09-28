import re
from typing import Any, Dict, List, Optional, Set, Tuple, TYPE_CHECKING

from py_expression_eval import Parser

from .base import BaseNodeExecutor
from ..context.execution_context import ExecutionContext
from ..core.models import ExecutionStatus, NodeExecutionResult, ValidationResult
from locales import t as i18n_t

if TYPE_CHECKING:
    from c_types.Flow import ExpressionNode, ExpressionVar, ExpressionEquation


_DOLLAR_VAR_PATTERN = re.compile(r"\$([A-Za-z_][A-Za-z0-9_]*)")
_IDENTIFIER_PATTERN = re.compile(r"\b[A-Za-z_][A-Za-z0-9_]*\b")


def _get_attr(obj: Any, key: str, default: Any = None) -> Any:
    if obj is None:
        return default
    if isinstance(obj, dict):
        return obj.get(key, default)
    return getattr(obj, key, default)


def _normalize_value_type(value_type: Any) -> str:
    return str(value_type or "var").strip().lower() or "var"


def _as_number(value: Any) -> float:
    if value is None:
        raise ValueError(i18n_t("errors.input_value_is_none"))
    if isinstance(value, bool):
        return float(int(value))
    if isinstance(value, (int, float)):
        return float(value)
    if isinstance(value, str):
        s = value.strip()
        if not s:
            raise ValueError(i18n_t("errors.empty_numeric_string"))
        return float(s)
    raise ValueError(i18n_t("errors.unsupported_numeric_value", detail=type(value)))


def _normalize_solution_value(value: Any) -> float:
    x = _as_number(value)
    if abs(x) < 1e-15:
        return 0.0
    r = round(x)
    if abs(x - r) <= 1e-9 * max(1.0, abs(x)):
        return float(r)
    for denom in (2, 4, 5, 10, 20, 25, 50, 100):
        q = round(x * denom) / denom
        if abs(x - q) <= 1e-9 * max(1.0, abs(x)):
            return float(q)
    return float(round(x, 12))


def _strip_dollar(expr: str) -> str:
    if not expr or "$" not in expr:
        return expr
    return _DOLLAR_VAR_PATTERN.sub(lambda m: m.group(1), expr)


def _parse_expression_vars(parser: Parser, expr: str) -> List[str]:
    parsed = parser.parse(expr)
    vars_list = parsed.variables()
    return [v for v in vars_list if isinstance(v, str)]


def _safe_eval(parser: Parser, expr: str, vars_by_name: Dict[str, Any]) -> float:
    rendered = _strip_dollar(expr or "")
    rendered = str(rendered).strip()
    if not rendered:
        raise ValueError(i18n_t("errors.expression_is_empty"))
    used_vars = _parse_expression_vars(parser, rendered)
    env: Dict[str, Any] = {}
    for k in used_vars:
        if k not in vars_by_name:
            raise ValueError(i18n_t("errors.undefined_variable", detail=k))
        env[k] = _as_number(vars_by_name[k])
    val = parser.parse(rendered).evaluate(env)
    return _as_number(val)


def _solve_linear_single_unknown(
    parser: Parser,
    expr: str,
    unknown: str,
    vars_by_name: Dict[str, Any],
) -> float:
    base_env: Dict[str, Any] = {}
    used_vars = _parse_expression_vars(parser, expr)
    for k in used_vars:
        if k == unknown:
            continue
        if k not in vars_by_name:
            raise ValueError(i18n_t("errors.undefined_variable", detail=k))
        base_env[k] = _as_number(vars_by_name[k])

    def f(x: float) -> float:
        env = dict(base_env)
        env[unknown] = float(x)
        return _as_number(parser.parse(expr).evaluate(env))

    y0 = f(0.0)
    y1 = f(1.0)
    a = y1 - y0
    b = y0
    if abs(a) < 1e-12:
        raise ValueError(i18n_t("errors.equation_has_zero_coefficient_for_unknown"))

    y2 = f(2.0)
    expected_y2 = 2.0 * a + b
    tol = 1e-6 * max(1.0, abs(y2), abs(expected_y2))
    if abs(y2 - expected_y2) > tol:
        raise ValueError(i18n_t("errors.equation_is_not_linear_in_the_unknown_variable"))

    return (-b) / a


def _split_equation(text: str) -> Tuple[str, str]:
    if text is None:
        raise ValueError(i18n_t("errors.equation_is_empty"))
    s = str(text).strip()
    if not s:
        raise ValueError(i18n_t("errors.equation_is_empty"))
    if s.count("=") != 1:
        raise ValueError(i18n_t("errors.equation_must_contain_exactly_one"))
    left, right = s.split("=", 1)
    left_s = left.strip()
    right_s = right.strip()
    if not left_s or not right_s:
        raise ValueError(i18n_t("errors.equation_side_is_empty"))
    return left_s, right_s


def _build_alias_to_canonical(expr_vars: List[Any]) -> Tuple[Dict[str, str], Dict[str, Set[str]]]:
    alias_to_canonical: Dict[str, str] = {}
    canonical_to_aliases: Dict[str, Set[str]] = {}
    for ev in expr_vars:
        if _normalize_value_type(_get_attr(ev, "valueType", "var")) != "equation":
            continue
        canonical = _get_attr(ev, "name", None)
        if not canonical or not str(canonical).strip():
            continue
        canonical_str = str(canonical).strip()
        aliases: Set[str] = {canonical_str}

        index_name = _get_attr(ev, "indexName", None)
        if index_name and str(index_name).strip():
            aliases.add(str(index_name).strip())

        canonical_to_aliases.setdefault(canonical_str, set()).update(aliases)
        for a in aliases:
            alias_to_canonical[str(a)] = canonical_str

    return alias_to_canonical, canonical_to_aliases


def _replace_var_aliases(expr: str, alias_to_canonical: Dict[str, str]) -> str:
    if not expr or not alias_to_canonical:
        return expr

    def repl(match: re.Match[str]) -> str:
        token = match.group(0)
        return alias_to_canonical.get(token, token)

    return _IDENTIFIER_PATTERN.sub(repl, expr)


def _max_abs(values: List[float]) -> float:
    if not values:
        return 0.0
    m = 0.0
    for v in values:
        av = abs(float(v))
        if av > m:
            m = av
    return m


def _solve_linear_system(a: List[List[float]], b: List[float]) -> Optional[List[float]]:
    n = len(a)
    if n == 0 or len(b) != n or any(len(row) != n for row in a):
        return None

    m = [list(map(float, row)) + [float(bi)] for row, bi in zip(a, b)]

    for col in range(n):
        pivot = col
        pivot_val = abs(m[col][col])
        for r in range(col + 1, n):
            v = abs(m[r][col])
            if v > pivot_val:
                pivot = r
                pivot_val = v
        if pivot_val < 1e-14:
            return None
        if pivot != col:
            m[col], m[pivot] = m[pivot], m[col]

        inv = 1.0 / m[col][col]
        for c in range(col, n + 1):
            m[col][c] *= inv

        for r in range(n):
            if r == col:
                continue
            factor = m[r][col]
            if abs(factor) < 1e-18:
                continue
            for c in range(col, n + 1):
                m[r][c] -= factor * m[col][c]

    return [m[i][n] for i in range(n)]


_NUMBER_PATTERN = re.compile(r"(?<![A-Za-z_])[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?")


def _extract_numeric_literals(texts: List[str]) -> List[float]:
    out: List[float] = []
    seen: Set[str] = set()
    for t in texts:
        for m in _NUMBER_PATTERN.finditer(str(t or "")):
            s = m.group(0)
            if s in seen:
                continue
            seen.add(s)
            try:
                out.append(float(s))
            except Exception:
                continue
    return out


def _generate_initial_guesses(
    unknowns: List[str],
    vars_by_name: Dict[str, Any],
    numeric_hints: List[float],
) -> List[List[float]]:
    n = len(unknowns)
    if n == 0:
        return []

    guesses: List[List[float]] = []

    base: List[float] = []
    for name in unknowns:
        if name in vars_by_name:
            try:
                base.append(_as_number(vars_by_name[name]))
                continue
            except Exception:
                pass
        base.append(1.0)
    guesses.append(base)

    guesses.append([1.0 for _ in range(n)])
    guesses.append([0.0 for _ in range(n)])

    hints = [h for h in numeric_hints if abs(h) <= 1e6]
    for h in hints:
        guesses.append([float(h) for _ in range(n)])
        for i in range(n):
            v = [1.0 for _ in range(n)]
            v[i] = float(h)
            guesses.append(v)

    if n == 2:
        for h in hints:
            guesses.append([float(h), 1.0])
            guesses.append([1.0, float(h)])
            guesses.append([float(-h), 1.0])
            guesses.append([1.0, float(-h)])
            guesses.append([float(h), 0.0])
            guesses.append([0.0, float(h)])

        limited = hints[:6]
        for i in range(len(limited)):
            for j in range(len(limited)):
                guesses.append([float(limited[i]), float(limited[j])])

    deduped: List[List[float]] = []
    seen_keys: Set[Tuple[int, ...]] = set()
    for g in guesses:
        key = tuple(int(round(v * 1e9)) for v in g)
        if key in seen_keys:
            continue
        seen_keys.add(key)
        deduped.append(g)
    return deduped


def _newton_solve_system(
    parser: Parser,
    equation_exprs: List[str],
    unknowns: List[str],
    vars_by_name: Dict[str, Any],
    x0: List[float],
) -> Optional[List[float]]:
    if len(equation_exprs) != len(unknowns) or len(x0) != len(unknowns):
        return None

    eq_objs = [parser.parse(expr) for expr in equation_exprs]
    used_vars: Set[str] = set()
    for obj in eq_objs:
        for v in obj.variables():
            if isinstance(v, str):
                used_vars.add(v)

    unknown_set = set(unknowns)
    base_env: Dict[str, Any] = {}
    for k in used_vars:
        if k in unknown_set:
            continue
        if k not in vars_by_name:
            raise ValueError(i18n_t("errors.undefined_variable", detail=k))
        base_env[k] = _as_number(vars_by_name[k])

    def eval_f(x: List[float]) -> List[float]:
        env = dict(base_env)
        for name, val in zip(unknowns, x):
            env[name] = float(val)
        out: List[float] = []
        for obj in eq_objs:
            out.append(_as_number(obj.evaluate(env)))
        return out

    x = [float(v) for v in x0]
    max_iter = 60
    tol = 1e-9

    try:
        f = eval_f(x)
    except Exception:
        return None

    for _ in range(max_iter):
        fnorm = _max_abs(f)
        if fnorm <= tol:
            return x

        n = len(unknowns)
        j: List[List[float]] = [[0.0 for _ in range(n)] for _ in range(n)]
        for col in range(n):
            delta = 1e-6 * max(1.0, abs(x[col]))
            x2 = list(x)
            x2[col] += delta
            try:
                f2 = eval_f(x2)
            except Exception:
                return None
            for row in range(n):
                j[row][col] = (f2[row] - f[row]) / delta

        dx = _solve_linear_system(j, [-v for v in f])
        if dx is None:
            return None

        alpha = 1.0
        accepted = False
        while alpha >= 1e-4:
            x_try = [xi + alpha * dxi for xi, dxi in zip(x, dx)]
            try:
                f_try = eval_f(x_try)
            except Exception:
                alpha *= 0.5
                continue
            if _max_abs(f_try) < fnorm:
                x = x_try
                f = f_try
                accepted = True
                break
            alpha *= 0.5

        if not accepted:
            return None

    return None


def _try_solve_linear_equation_system(
    parser: Parser,
    equation_exprs: List[str],
    unknowns: List[str],
    vars_by_name: Dict[str, Any],
) -> Optional[List[float]]:
    n = len(unknowns)
    if n == 0 or len(equation_exprs) != n:
        return None

    eq_objs = [parser.parse(expr) for expr in equation_exprs]
    used_vars: Set[str] = set()
    for obj in eq_objs:
        for v in obj.variables():
            if isinstance(v, str):
                used_vars.add(v)

    unknown_set = set(unknowns)
    base_env: Dict[str, Any] = {}
    for k in used_vars:
        if k in unknown_set:
            continue
        if k not in vars_by_name:
            raise ValueError(i18n_t("errors.undefined_variable", detail=k))
        base_env[k] = _as_number(vars_by_name[k])

    def eval_obj(obj, x: List[float]) -> float:
        env = dict(base_env)
        for name, val in zip(unknowns, x):
            env[name] = float(val)
        return _as_number(obj.evaluate(env))

    def is_close(a: float, b: float) -> bool:
        return abs(a - b) <= 1e-7 * max(1.0, abs(a), abs(b))

    zero = [0.0 for _ in range(n)]

    a_mat: List[List[float]] = []
    b_vec: List[float] = []
    for obj in eq_objs:
        b0 = eval_obj(obj, zero)
        coeffs: List[float] = [0.0 for _ in range(n)]

        unit_vals: List[float] = []
        for j in range(n):
            x1 = [0.0 for _ in range(n)]
            x1[j] = 1.0
            f1 = eval_obj(obj, x1)
            aj = f1 - b0
            coeffs[j] = aj
            unit_vals.append(f1)

            x2 = [0.0 for _ in range(n)]
            x2[j] = 2.0
            f2 = eval_obj(obj, x2)
            if not is_close(f2, 2.0 * aj + b0):
                return None

        for j in range(n):
            for k in range(j + 1, n):
                x12 = [0.0 for _ in range(n)]
                x12[j] = 1.0
                x12[k] = 1.0
                f12 = eval_obj(obj, x12)
                expected = (unit_vals[j] - b0) + (unit_vals[k] - b0) + b0
                if not is_close(f12, expected):
                    return None

        a_mat.append(coeffs)
        b_vec.append(-b0)

    sol = _solve_linear_system(a_mat, b_vec)
    return sol


def _solve_equation_system(
    parser: Parser,
    equation_exprs: List[str],
    unknowns: List[str],
    vars_by_name: Dict[str, Any],
) -> Dict[str, float]:
    linear_sol = _try_solve_linear_equation_system(parser, equation_exprs, unknowns, vars_by_name)
    if linear_sol is not None:
        return {name: _normalize_solution_value(val) for name, val in zip(unknowns, linear_sol)}
    hints = _extract_numeric_literals(equation_exprs)
    guesses = _generate_initial_guesses(unknowns, vars_by_name, hints)
    for g in guesses:
        sol = _newton_solve_system(parser, equation_exprs, unknowns, vars_by_name, g)
        if sol is None:
            continue
        return {name: _normalize_solution_value(val) for name, val in zip(unknowns, sol)}
    raise ValueError(i18n_t("errors.failed_to_solve_equation_system"))


class ExpressionExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "expression"

    def __init__(self):
        self._parser = Parser()
        if "round" in self._parser.ops1:
            del self._parser.ops1["round"]
        self._parser.functions["round"] = round

    def validate(self, node: "ExpressionNode") -> ValidationResult:
        errors: List[str] = []

        expr_vars = _get_attr(node, "expressionVars", None) or []
        equations = _get_attr(node, "equations", None) or []

        if not expr_vars:
            errors.append("expressionVars is empty")

        seen_names: Set[str] = set()
        for ev in expr_vars:
            ev_id = _get_attr(ev, "id", None)
            ev_name = _get_attr(ev, "name", None)
            vt = _normalize_value_type(_get_attr(ev, "valueType", "var"))
            if not ev_id:
                errors.append("expressionVar.id is empty")
            if not ev_name:
                errors.append("expressionVar.name is empty")
            else:
                if ev_name in seen_names:
                    errors.append(f"Duplicate expressionVar.name: {ev_name}")
                seen_names.add(ev_name)
            if vt == "var":
                ev_value = _get_attr(ev, "value", None)
                if not ev_value or not str(ev_value).strip():
                    errors.append(f"expressionVar.value is empty: {ev_name or ev_id}")

        if (len(expr_vars) + len(equations)) > 20:
            errors.append("expressionVars + equations exceeds 20")

        return ValidationResult(valid=len(errors) == 0, errors=errors)

    async def execute(self, node: "ExpressionNode", context: ExecutionContext) -> NodeExecutionResult:
        log_inputs: Dict[str, Any] = {}
        try:
            inputs = self.prepare_inputs(node, context)
            inputs_by_name: Dict[str, Any] = {}
            for p in _get_attr(node, "inParams", None) or []:
                p_id = _get_attr(p, "id", None)
                p_name = _get_attr(p, "name", None)
                if not p_id or not p_name:
                    continue
                if p_id in inputs:
                    inputs_by_name[str(p_name)] = inputs[p_id]

            log_inputs = dict(inputs_by_name)
            var_values: Dict[str, Any] = dict(inputs_by_name)

            computed: Dict[str, Any] = {}
            expr_vars = _get_attr(node, "expressionVars", None) or []

            for ev in expr_vars:
                vt = _normalize_value_type(_get_attr(ev, "valueType", "var"))
                if vt != "var":
                    continue
                ev_id = _get_attr(ev, "id", None)
                if not ev_id:
                    continue
                expr = _get_attr(ev, "value", None) or ""
                val = _safe_eval(self._parser, str(expr), var_values)
                computed[ev_id] = val
                ev_name = _get_attr(ev, "name", None)
                if ev_name:
                    var_values[str(ev_name)] = val
                ev_index = _get_attr(ev, "indexName", None)
                if ev_index:
                    var_values[str(ev_index)] = val

            alias_to_canonical, canonical_to_aliases = _build_alias_to_canonical(expr_vars)
            unknown_candidates: Set[str] = set(canonical_to_aliases.keys())

            solved: Dict[str, float] = {}
            equations = _get_attr(node, "equations", None) or []
            equation_exprs: List[str] = []
            for eq in equations:
                eq_value = _get_attr(eq, "value", None)
                if not eq_value or not str(eq_value).strip():
                    continue
                left_raw, right_raw = _split_equation(str(eq_value))
                left = _replace_var_aliases(_strip_dollar(left_raw), alias_to_canonical)
                right = _replace_var_aliases(_strip_dollar(right_raw), alias_to_canonical)
                equation_exprs.append(f"({left})-({right})")

            solved_equations: List[bool] = [False for _ in equation_exprs]
            while True:
                progressed = False
                for i, expr in enumerate(equation_exprs):
                    if solved_equations[i]:
                        continue
                    used_vars = _parse_expression_vars(self._parser, expr)
                    unknowns = [v for v in used_vars if v in unknown_candidates and v not in solved]
                    if len(unknowns) != 1:
                        continue
                    unknown = unknowns[0]
                    try:
                        x_val = _solve_linear_single_unknown(self._parser, expr, unknown, var_values)
                    except Exception:
                        continue
                    solved[unknown] = _normalize_solution_value(x_val)
                    for alias in canonical_to_aliases.get(unknown, {unknown}):
                        var_values[str(alias)] = solved[unknown]
                    solved_equations[i] = True
                    progressed = True
                if not progressed:
                    break

            remaining_indices = [i for i, done in enumerate(solved_equations) if not done]
            if remaining_indices:
                remaining_exprs = [equation_exprs[i] for i in remaining_indices]
                remaining_unknown_set: Set[str] = set()
                for expr in remaining_exprs:
                    used_vars = _parse_expression_vars(self._parser, expr)
                    for v in used_vars:
                        if v in unknown_candidates and v not in solved:
                            remaining_unknown_set.add(v)

                unknown_order: List[str] = []
                for ev in expr_vars:
                    if _normalize_value_type(_get_attr(ev, "valueType", "var")) != "equation":
                        continue
                    name = _get_attr(ev, "name", None)
                    if not name or not str(name).strip():
                        continue
                    canon = alias_to_canonical.get(str(name).strip(), str(name).strip())
                    if canon in remaining_unknown_set and canon not in unknown_order:
                        unknown_order.append(canon)
                for v in sorted(remaining_unknown_set):
                    if v not in unknown_order:
                        unknown_order.append(v)

                if len(unknown_order) != len(remaining_exprs):
                    raise ValueError(i18n_t("errors.equation_system_must_have_the_same_number_of_equ"))

                system_solved = _solve_equation_system(self._parser, remaining_exprs, unknown_order, var_values)
                for unknown, x_val in system_solved.items():
                    solved[unknown] = _normalize_solution_value(x_val)
                    for alias in canonical_to_aliases.get(unknown, {unknown}):
                        var_values[str(alias)] = solved[unknown]

            for ev in expr_vars:
                vt = _normalize_value_type(_get_attr(ev, "valueType", "var"))
                if vt != "equation":
                    continue
                ev_id = _get_attr(ev, "id", None)
                ev_name = _get_attr(ev, "name", None)
                if not ev_id:
                    continue
                if ev_name and str(ev_name) in solved:
                    computed[ev_id] = float(solved[str(ev_name)])
                else:
                    computed[ev_id] = 0.0

            outputs = self.build_outputs(node, computed)
            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs=outputs,
                inputs=log_inputs,
                logs=["Expression executed successfully"],
            )
        except Exception as e:
            return self.handle_error(e, node, context, log_inputs)
