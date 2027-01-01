"""Shared helpers for fat-notes unit tests. Does not start the desktop host."""

import sys
from pathlib import Path
from typing import Any, Dict, List, Optional

SRC_DIR = Path(__file__).resolve().parents[1] / "src"
if str(SRC_DIR) not in sys.path:
    sys.path.insert(0, str(SRC_DIR))

from c_types.Flow import Flow  # noqa: E402


POS = {"w": 120, "h": 48, "x": 0, "y": 0}


def make_param(
    param_id: str,
    name: str,
    value: Optional[str] = None,
    data_type: str = "string",
    var_ref: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    payload: Dict[str, Any] = {
        "id": param_id,
        "name": name,
        "dataType": data_type,
        "value": value,
    }
    if var_ref is not None:
        payload["varRef"] = var_ref
        payload["value"] = "$[varRef]&"
    return payload


def make_node(
    node_id: str,
    node_type: str,
    *,
    name: Optional[str] = None,
    in_params: Optional[List[Dict[str, Any]]] = None,
    out_params: Optional[List[Dict[str, Any]]] = None,
    dots: Optional[List[Dict[str, Any]]] = None,
    **extra: Any,
) -> Dict[str, Any]:
    node = {
        "id": node_id,
        "pos": dict(POS),
        "name": name or node_id,
        "type": node_type,
        "dotsDirection": "leftToRight",
        "dots": dots or [],
        "inParams": in_params or [],
        "outParams": out_params or [],
        "description": "",
    }
    node.update(extra)
    return node


def make_line(
    line_id: str,
    from_node_id: str,
    to_node_id: str,
    from_dot_id: str = "out",
    to_dot_id: str = "in",
) -> Dict[str, Any]:
    return {
        "id": line_id,
        "fromNodeId": from_node_id,
        "toNodeId": to_node_id,
        "fromDotId": from_dot_id,
        "toDotId": to_dot_id,
    }


def make_flow(
    nodes: List[Dict[str, Any]],
    lines: List[Dict[str, Any]],
    flow_id: str = "flow-test",
) -> Flow:
    return Flow(id=flow_id, nodes=nodes, lines=lines)
