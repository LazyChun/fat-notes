import asyncio
import os
import time
from typing import Any, Dict, List, Optional, Tuple, TYPE_CHECKING

import psutil

from .base import BaseNodeExecutor
from ..context.execution_context import ExecutionContext
from ..core.models import ExecutionStatus, NodeExecutionResult, ValidationResult
from locales import t as i18n_t

if TYPE_CHECKING:
    from c_types.Flow import ComputerPerformanceNode


def _norm_str(val: Any) -> str:
    if val is None:
        return ""
    return str(val).strip()


def _unit_to_ms(unit: str) -> Optional[int]:
    u = _norm_str(unit).lower()
    if u == "ms":
        return 1
    if u == "s":
        return 1000
    if u == "m":
        return 60 * 1000
    if u == "h":
        return 60 * 60 * 1000
    if u == "d":
        return 24 * 60 * 60 * 1000
    return None


def _safe_int(val: Any, default: int) -> int:
    try:
        return int(val)
    except Exception:
        return default


def _get_attr(obj: Any, key: str, default: Any = None) -> Any:
    if obj is None:
        return default
    if isinstance(obj, dict):
        return obj.get(key, default)
    return getattr(obj, key, default)


def _group_identity(group: Dict[str, Any]) -> Tuple[Tuple[str, str], ...]:
    items = [(str(k), "" if v is None else str(v)) for k, v in (group or {}).items()]
    items.sort(key=lambda x: x[0])
    return tuple(items)


def _first_number(values: List[str]) -> Optional[float]:
    for v in values or []:
        try:
            return float(str(v))
        except Exception:
            continue
    return None


def _compare_string(op: str, actual: str, expected: str) -> bool:
    a = str(actual or "")
    e = str(expected or "")
    if op == "equal":
        return a == e
    if op == "notEqual":
        return a != e
    if op == "contains":
        return e in a
    if op == "notContains":
        return e not in a
    return False


def _compare_number(op: str, actual: Optional[float], threshold: Optional[float]) -> bool:
    if actual is None or threshold is None:
        return False
    if op == "equal":
        return actual == threshold
    if op == "notEqual":
        return actual != threshold
    if op == "greaterThan":
        return actual > threshold
    if op == "lessThan":
        return actual < threshold
    if op == "greaterOrEqual":
        return actual >= threshold
    if op == "lessOrEqual":
        return actual <= threshold
    return False


class ComputerPerformanceExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "computerPerformance"

    def validate(self, node: "ComputerPerformanceNode") -> ValidationResult:
        errors = []

        raw_n = getattr(node, "relativeTime", None)
        if raw_n is not None:
            try:
                n = int(raw_n)
                if n < 1:
                    errors.append("ComputerPerformanceNode.relativeTime must be >= 1")
            except Exception:
                errors.append(f"Invalid relativeTime: {raw_n}")

        unit = _norm_str(getattr(node, "relativeTimeUnit", None) or "s")
        if _unit_to_ms(unit) is None:
            errors.append(f"Invalid relativeTimeUnit: {unit}")

        metrics = getattr(node, "metrics", None) or []
        if not metrics:
            errors.append("ComputerPerformanceNode.metrics is empty")
        else:
            allowed = {"cpuUsage", "memoryUsage", "diskUsage", "networkUsage"}
            for m in metrics:
                raw_metric_id = _norm_str(_get_attr(m, "metricId", None))
                fallback_id = _norm_str(_get_attr(m, "id", None))
                metric_key = raw_metric_id or fallback_id
                if not metric_key:
                    errors.append("ComputerPerformanceNode.metrics contains empty metricId")
                    continue
                if metric_key not in allowed:
                    errors.append(f"Invalid metricId: {metric_key}")

        return ValidationResult(valid=len(errors) == 0, errors=errors)

    async def execute(
        self,
        node: "ComputerPerformanceNode",
        context: ExecutionContext,
    ) -> NodeExecutionResult:
        started = time.time()
        inputs: Dict[str, Any] = {}

        try:
            raw_n = context.resolve_value(getattr(node, "relativeTime", None))
            n = _safe_int(raw_n, 1)
            n = max(1, n)

            raw_unit = context.resolve_value(getattr(node, "relativeTimeUnit", None))
            unit = _norm_str(raw_unit or "s") or "s"
            unit_ms = _unit_to_ms(unit)
            if unit_ms is None:
                raise ValueError(i18n_t("errors.invalid_relativetimeunit", detail=unit))
            step_ms = unit_ms
            window_ms = int(n * step_ms)

            metrics = getattr(node, "metrics", None) or []
            groups_cfg = getattr(node, "groups", None) or []
            group_keys = [
                _norm_str(_get_attr(g, "groupKey", None))
                for g in groups_cfg
                if _norm_str(_get_attr(g, "groupKey", None))
            ]

            mode = self._select_group_mode(group_keys)
            warnings: List[str] = []

            inputs = {
                "relativeTime": n,
                "relativeTimeUnit": unit,
                "metrics": metrics,
                "groups": group_keys,
            }

            metric_specs: List[Tuple[Any, str, str]] = []
            used_metric_ids: Dict[str, int] = {}
            for m in metrics or []:
                raw_metric_id = _norm_str(_get_attr(m, "metricId", None) or _get_attr(m, "id", None))
                if not raw_metric_id:
                    continue
                n_used = used_metric_ids.get(raw_metric_id, 0) + 1
                used_metric_ids[raw_metric_id] = n_used
                out_key = raw_metric_id if n_used == 1 else f"{raw_metric_id}_{n_used}"
                metric_specs.append((m, raw_metric_id, out_key))

            series: List[Dict[str, Any]] = []
            values_map: Dict[Tuple[Tuple[str, str], ...], Dict[str, List[float]]] = {}
            group_meta_map: Dict[Tuple[Tuple[str, str], ...], Dict[str, Any]] = {}
            first_ts_ms: Optional[int] = None
            last_ts_ms: Optional[int] = None

            process_groups: Optional[List[Tuple[psutil.Process, Dict[str, Any]]]] = None
            if mode == "process":
                process_groups = self._init_process_groups(group_keys, warnings)

            prev_net_total: Optional[psutil._common.snetio] = None
            prev_net_pernic: Optional[Dict[str, psutil._common.snetio]] = None
            prev_net_t = None

            if mode == "system":
                try:
                    psutil.cpu_percent(interval=None)
                except Exception:
                    pass

            for i in range(n):
                if i > 0 and step_ms > 0:
                    await asyncio.sleep(step_ms / 1000.0)

                ts_ms = int(time.time() * 1000)
                if first_ts_ms is None:
                    first_ts_ms = ts_ms
                last_ts_ms = ts_ms

                if mode == "system":
                    groups = [({}, {})]
                elif mode == "disk":
                    groups = [(g, {}) for g in self._list_disk_groups(group_keys, warnings)]
                elif mode == "nic":
                    groups = [(g, {}) for g in self._list_nic_groups(group_keys, warnings)]
                else:
                    groups = [(meta, {"proc": proc}) for (proc, meta) in (process_groups or [])]

                if mode in ("system", "nic"):
                    net_snapshot = None
                    try:
                        net_snapshot = psutil.net_io_counters(pernic=(mode == "nic"))
                    except Exception:
                        net_snapshot = None

                    now_t = time.time()
                    delta_s = None
                    if prev_net_t is not None:
                        delta_s = max(0.001, now_t - prev_net_t)

                    if mode == "system":
                        if isinstance(net_snapshot, psutil._common.snetio):
                            prev_net_total = prev_net_total or net_snapshot
                            prev_net_t = prev_net_t or now_t
                        elif net_snapshot is None:
                            prev_net_total = prev_net_total

                    if mode == "nic":
                        if isinstance(net_snapshot, dict):
                            prev_net_pernic = prev_net_pernic or net_snapshot
                            prev_net_t = prev_net_t or now_t
                        elif net_snapshot is None:
                            prev_net_pernic = prev_net_pernic

                    sample = self._sample_values(
                        mode=mode,
                        metrics=metrics,
                        groups=groups,
                        ts_ms=ts_ms,
                        net_snapshot=net_snapshot,
                        prev_net_total=prev_net_total,
                        prev_net_pernic=prev_net_pernic,
                        delta_s=delta_s,
                        warnings=warnings,
                    )

                    if mode == "system" and isinstance(net_snapshot, psutil._common.snetio):
                        prev_net_total = net_snapshot
                        prev_net_t = now_t
                    if mode == "nic" and isinstance(net_snapshot, dict):
                        prev_net_pernic = net_snapshot
                        prev_net_t = now_t
                else:
                    sample = self._sample_values(
                        mode=mode,
                        metrics=metrics,
                        groups=groups,
                        ts_ms=ts_ms,
                        net_snapshot=None,
                        prev_net_total=None,
                        prev_net_pernic=None,
                        delta_s=None,
                        warnings=warnings,
                    )

                for group_meta, metric_values in sample:
                    group_id = _group_identity(group_meta)
                    group_meta_map[group_id] = group_meta
                    bucket = values_map.setdefault(group_id, {})

                    point: Dict[str, Any] = {
                        "timestamp": ts_ms,
                        "group": group_meta,
                    }

                    has_any = False
                    for m, raw_metric_id, out_key in metric_specs:
                        val = metric_values.get(raw_metric_id)
                        keep = self._metric_passes_filters(
                            metric=m,
                            value=val,
                            group_meta=group_meta,
                            context=context,
                        )
                        if not keep:
                            continue
                        if val is None:
                            continue
                        point[out_key] = val
                        bucket.setdefault(out_key, []).append(float(val))
                        has_any = True

                    if has_any:
                        series.append(point)

            aggregates = []
            metric_outputs: Dict[str, List[Dict[str, Any]]] = {
                out_key: [] for (_, _, out_key) in metric_specs
            }
            for group_id, metric_map in values_map.items():
                group_meta = group_meta_map.get(group_id) or {}
                item: Dict[str, Any] = {"group": group_meta}
                for m, _, out_key in metric_specs:
                    agg = _norm_str(_get_attr(m, "aggregate", None) or "last") or "last"
                    vals = metric_map.get(out_key) or []
                    value = self._aggregate(agg, vals)
                    item[out_key] = {"aggregate": agg, "value": value}
                    metric_outputs.setdefault(out_key, []).append(
                        {
                            **(group_meta or {}),
                            "value": value,
                        }
                    )
                aggregates.append(item)

            start_time_ms = first_ts_ms if first_ts_ms is not None else int(time.time() * 1000)
            end_time_ms = last_ts_ms if last_ts_ms is not None else start_time_ms

            output_obj = {
                "windowMs": window_ms,
                "stepMs": step_ms,
                "startTime": start_time_ms,
                "endTime": end_time_ms,
                **metric_outputs,
                "series": series,
                "aggregates": aggregates,
                "raw": {"warnings": warnings},
            }

            outputs = {
                "output": output_obj,
                "time_used(ms)": int((time.time() - started) * 1000),
            }

            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs=outputs,
                inputs=inputs,
            )
        except Exception as e:
            return self.handle_error(e, node, context, inputs)

    @staticmethod
    def _select_group_mode(group_keys: List[str]) -> str:
        key_set = {str(k) for k in (group_keys or []) if str(k)}
        if "processId" in key_set or "processName" in key_set:
            return "process"
        if "diskMount" in key_set:
            return "disk"
        if "nicName" in key_set:
            return "nic"
        return "system"

    @staticmethod
    def _init_process_groups(
        group_keys: List[str],
        warnings: List[str],
    ) -> List[Tuple[psutil.Process, Dict[str, Any]]]:
        groups: List[Tuple[psutil.Process, Dict[str, Any]]] = []
        want_pid = "processId" in set(group_keys or [])
        want_name = "processName" in set(group_keys or [])
        try:
            procs = list(psutil.process_iter(attrs=["pid", "name"]))
        except Exception as e:
            warnings.append(f"process list unavailable: {e}")
            return []

        for p in procs:
            try:
                meta: Dict[str, Any] = {}
                if want_pid:
                    meta["processId"] = int(getattr(p, "pid", 0) or 0)
                if want_name:
                    meta["processName"] = _norm_str(p.info.get("name") if hasattr(p, "info") else None)
                if not meta:
                    meta = {"processId": int(getattr(p, "pid", 0) or 0)}
                try:
                    p.cpu_percent(interval=None)
                except Exception:
                    pass
                groups.append((p, meta))
            except Exception:
                continue
        return groups

    @staticmethod
    def _list_disk_groups(group_keys: List[str], warnings: List[str]) -> List[Dict[str, Any]]:
        out = []
        try:
            parts = psutil.disk_partitions(all=False)
        except Exception as e:
            warnings.append(f"disk partitions unavailable: {e}")
            return []
        for part in parts:
            mount = _norm_str(getattr(part, "mountpoint", None))
            if not mount:
                continue
            out.append({"diskMount": mount})
        return out

    @staticmethod
    def _list_nic_groups(group_keys: List[str], warnings: List[str]) -> List[Dict[str, Any]]:
        out = []
        try:
            counters = psutil.net_io_counters(pernic=True)
        except Exception as e:
            warnings.append(f"net io counters unavailable: {e}")
            return []
        if not isinstance(counters, dict):
            return []
        for nic in counters.keys():
            name = _norm_str(nic)
            if not name:
                continue
            out.append({"nicName": name})
        return out

    @staticmethod
    def _sample_values(
        mode: str,
        metrics: List[Any],
        groups: List[Tuple[Dict[str, Any], Dict[str, Any]]],
        ts_ms: int,
        net_snapshot: Any,
        prev_net_total: Any,
        prev_net_pernic: Any,
        delta_s: Optional[float],
        warnings: List[str],
    ) -> List[Tuple[Dict[str, Any], Dict[str, Optional[float]]]]:
        metric_ids = set()
        for m in metrics or []:
            metric_key = _norm_str(_get_attr(m, "metricId", None) or _get_attr(m, "id", None))
            if metric_key:
                metric_ids.add(metric_key)

        results: List[Tuple[Dict[str, Any], Dict[str, Optional[float]]]] = []

        if mode == "system":
            values: Dict[str, Optional[float]] = {}
            if "cpuUsage" in metric_ids:
                try:
                    values["cpuUsage"] = float(psutil.cpu_percent(interval=0.1))
                except Exception as e:
                    warnings.append(f"cpuUsage failed: {e}")
                    values["cpuUsage"] = None
            if "memoryUsage" in metric_ids:
                try:
                    values["memoryUsage"] = float(psutil.virtual_memory().percent)
                except Exception as e:
                    warnings.append(f"memoryUsage failed: {e}")
                    values["memoryUsage"] = None
            if "diskUsage" in metric_ids:
                values["diskUsage"] = ComputerPerformanceExecutor._system_disk_usage(warnings)
            if "networkUsage" in metric_ids:
                values["networkUsage"] = ComputerPerformanceExecutor._system_network_usage(
                    net_snapshot=net_snapshot,
                    prev_net=prev_net_total,
                    delta_s=delta_s,
                    warnings=warnings,
                )
            results.append(({}, values))
            return results

        for group_meta, extra in groups:
            values: Dict[str, Optional[float]] = {}

            if mode == "process":
                proc = extra.get("proc")
                if proc is None:
                    continue
                if "cpuUsage" in metric_ids:
                    try:
                        values["cpuUsage"] = float(proc.cpu_percent(interval=None))
                    except Exception:
                        values["cpuUsage"] = None
                if "memoryUsage" in metric_ids:
                    try:
                        values["memoryUsage"] = float(proc.memory_percent())
                    except Exception:
                        values["memoryUsage"] = None

            if mode == "disk":
                mount = _norm_str(group_meta.get("diskMount"))
                if "diskUsage" in metric_ids and mount:
                    try:
                        values["diskUsage"] = float(psutil.disk_usage(mount).percent)
                    except Exception:
                        values["diskUsage"] = None

            if mode == "nic":
                nic_name = _norm_str(group_meta.get("nicName"))
                if "networkUsage" in metric_ids and nic_name:
                    values["networkUsage"] = ComputerPerformanceExecutor._nic_network_usage(
                        nic_name=nic_name,
                        net_snapshot=net_snapshot,
                        prev_net=prev_net_pernic,
                        delta_s=delta_s,
                    )

            results.append((group_meta, values))

        return results

    @staticmethod
    def _system_disk_usage(warnings: List[str]) -> Optional[float]:
        try:
            parts = psutil.disk_partitions(all=False)
        except Exception as e:
            warnings.append(f"diskUsage failed: {e}")
            parts = []

        total = 0
        used = 0
        for part in parts:
            mount = _norm_str(getattr(part, "mountpoint", None))
            if not mount:
                continue
            try:
                usage = psutil.disk_usage(mount)
                total += int(getattr(usage, "total", 0) or 0)
                used += int(getattr(usage, "used", 0) or 0)
            except Exception:
                continue

        if total > 0:
            return float(used * 100.0 / total)

        try:
            usage = psutil.disk_usage(os.getcwd())
            return float(getattr(usage, "percent", 0.0) or 0.0)
        except Exception:
            return None

    @staticmethod
    def _system_network_usage(
        net_snapshot: Any,
        prev_net: Any,
        delta_s: Optional[float],
        warnings: List[str],
    ) -> Optional[float]:
        if delta_s is None or delta_s <= 0:
            return 0.0
        if not isinstance(net_snapshot, psutil._common.snetio) or not isinstance(prev_net, psutil._common.snetio):
            return 0.0
        try:
            cur = float(getattr(net_snapshot, "bytes_sent", 0) or 0) + float(
                getattr(net_snapshot, "bytes_recv", 0) or 0
            )
            prev = float(getattr(prev_net, "bytes_sent", 0) or 0) + float(getattr(prev_net, "bytes_recv", 0) or 0)
            return float((cur - prev) / delta_s)
        except Exception as e:
            warnings.append(f"networkUsage failed: {e}")
            return None

    @staticmethod
    def _nic_network_usage(
        nic_name: str,
        net_snapshot: Any,
        prev_net: Any,
        delta_s: Optional[float],
    ) -> Optional[float]:
        if delta_s is None or delta_s <= 0:
            return 0.0
        if not isinstance(net_snapshot, dict) or not isinstance(prev_net, dict):
            return 0.0
        cur = net_snapshot.get(nic_name)
        prev = prev_net.get(nic_name)
        if cur is None or prev is None:
            return 0.0
        try:
            cur_total = float(getattr(cur, "bytes_sent", 0) or 0) + float(getattr(cur, "bytes_recv", 0) or 0)
            prev_total = float(getattr(prev, "bytes_sent", 0) or 0) + float(getattr(prev, "bytes_recv", 0) or 0)
            return float((cur_total - prev_total) / delta_s)
        except Exception:
            return None

    @staticmethod
    def _metric_passes_filters(
        metric: Any,
        value: Optional[float],
        group_meta: Dict[str, Any],
        context: ExecutionContext,
    ) -> bool:
        filters = _get_attr(metric, "filters", None) or []
        if not filters:
            return True
        logic = _norm_str(_get_attr(metric, "filterLogic", None) or "and").lower()
        use_or = logic == "or"

        def _single(f: Any) -> bool:
            key = _norm_str(_get_attr(f, "key", None))
            op = _norm_str(_get_attr(f, "operator", None) or "equal")
            raw_vals = _get_attr(f, "value", None) or []
            vals = []
            for v in raw_vals:
                resolved = context.resolve_value(v)
                vals.append("" if resolved is None else str(resolved))

            if key == "value":
                if op in {"equal", "notEqual"}:
                    if value is None:
                        return False
                    expected_numbers = []
                    for s in vals:
                        try:
                            expected_numbers.append(float(s))
                        except Exception:
                            continue
                    if not expected_numbers:
                        return False
                    if op == "equal":
                        return any(value == t for t in expected_numbers)
                    return all(value != t for t in expected_numbers)

                threshold = _first_number(vals)
                return _compare_number(op, value, threshold)

            if key == "processName":
                actual = _norm_str(group_meta.get("processName"))
                if not vals:
                    return False
                if op in {"equal", "notEqual", "contains", "notContains"}:
                    if op == "notEqual":
                        return all(actual != v for v in vals)
                    if op == "notContains":
                        return all(v not in actual for v in vals)
                    return any(_compare_string(op, actual, v) for v in vals)
                return False

            if key == "processId":
                actual = _norm_str(group_meta.get("processId"))
                if not vals:
                    return False
                if op == "equal":
                    return any(actual == _norm_str(v) for v in vals)
                if op == "notEqual":
                    return all(actual != _norm_str(v) for v in vals)
                if op == "contains":
                    return any(_norm_str(v) in actual for v in vals)
                if op == "notContains":
                    return all(_norm_str(v) not in actual for v in vals)
                return False

            return True

        results = [_single(f) for f in filters]
        return any(results) if use_or else all(results)

    @staticmethod
    def _aggregate(agg: str, values: List[float]) -> Optional[float]:
        if not values:
            return None
        a = _norm_str(agg).lower()
        if a == "last":
            return float(values[-1])
        if a == "avg":
            return float(sum(values) / len(values))
        if a == "max":
            return float(max(values))
        if a == "min":
            return float(min(values))
        if a == "sum":
            return float(sum(values))
        return float(values[-1])
