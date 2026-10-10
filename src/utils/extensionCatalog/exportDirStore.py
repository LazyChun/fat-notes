"""各扩展的构建结果导出目录。存在工作区 confs/extensionExportDirs.json。"""

import os
import threading
from typing import Any, Dict, List, Optional

from services import configService, fileService
from utils.extensionCatalog.buildExport import BuildExportError, export_build_package

EXTENSION_TYPES = (
    "app",
    "skill",
    "mcpTool",
    "mcpServer",
    "func",
    "workFlow",
    "bespokePlugin",
    "collection",
)

_lock = threading.Lock()


def _store_path() -> str:
    return os.path.normpath(
        os.path.join(configService.get_last_closed_folder(), "confs", "extensionExportDirs.json")
    )


def _read_store() -> Dict[str, Dict[str, str]]:
    path = _store_path()
    try:
        data = fileService.read_json_to_dict(path, True)
    except FileNotFoundError:
        return {}
    except Exception:
        return {}
    if not isinstance(data, dict):
        return {}
    store: Dict[str, Dict[str, str]] = {}
    for ext_type, mapping in data.items():
        if ext_type not in EXTENSION_TYPES or not isinstance(mapping, dict):
            continue
        cleaned: Dict[str, str] = {}
        for ext_id, directory in mapping.items():
            ext_key = str(ext_id or "").strip()
            dir_text = str(directory or "").strip()
            if ext_key and dir_text:
                cleaned[ext_key] = dir_text
        if cleaned:
            store[str(ext_type)] = cleaned
    return store


def _write_store(store: Dict[str, Dict[str, str]]) -> None:
    fileService.write_json(_store_path(), store)


def normalize_export_dir(raw: Optional[str]) -> str:
    text = str(raw or "").strip().strip('"')
    if not text:
        return ""
    return os.path.normpath(os.path.expanduser(text))


def get_export_dir(extension_type: str, extension_id: str) -> str:
    ext_type = str(extension_type or "").strip()
    ext_id = str(extension_id or "").strip()
    if ext_type not in EXTENSION_TYPES or not ext_id:
        return ""
    with _lock:
        store = _read_store()
    return str((store.get(ext_type) or {}).get(ext_id) or "").strip()


def set_export_dir(extension_type: str, extension_id: str, export_dir: Optional[str]) -> str:
    ext_type = str(extension_type or "").strip()
    ext_id = str(extension_id or "").strip()
    if ext_type not in EXTENSION_TYPES:
        raise ValueError(ext_type or "empty")
    if not ext_id:
        raise ValueError("empty-id")
    directory = normalize_export_dir(export_dir)
    if directory and os.path.exists(directory) and not os.path.isdir(directory):
        raise ValueError(directory)
    with _lock:
        store = _read_store()
        mapping = dict(store.get(ext_type) or {})
        if directory:
            mapping[ext_id] = directory
            store[ext_type] = mapping
        else:
            mapping.pop(ext_id, None)
            if mapping:
                store[ext_type] = mapping
            else:
                store.pop(ext_type, None)
        _write_store(store)
    return directory


def export_if_configured(
    extension_type: str,
    extension_id: str,
    name: str,
    version: str,
    description: str,
    package_dir: str,
    funcs_candidates: Optional[List[str]] = None,
    code: str = "",
) -> Dict[str, Any]:
    export_dir = get_export_dir(extension_type, extension_id)
    if not export_dir:
        return {"exported": False}
    try:
        return export_build_package(
            export_dir,
            extension_type=extension_type,
            extension_id=extension_id,
            name=name,
            version=version or "0.0.1",
            description=description or "",
            package_dir=package_dir,
            funcs_candidates=funcs_candidates,
            code=code,
        )
    except BuildExportError:
        raise
    except Exception as exc:
        raise BuildExportError(str(exc)) from exc
