"""把构建结果写到作者指定的目录，供上传到 GitHub。

目录结构：

    <exportDir>/funcs.json
    <exportDir>/release/<code>_v<version>.zip

release 目录只放安装包，不进入仓库。写入时会在导出目录的 .gitignore 里补上 release/。
"""

import json
import os
import re
import shutil
import tempfile
import zipfile
from typing import Any, Dict, List, Optional

from utils.extensionCatalog.releaseUrl import is_build_code

_INVALID_FILENAME = re.compile(r'[<>:"/\\|?*\x00-\x1f]')
_SKIP_DIRS = {"release", "__pycache__", ".git", "node_modules", ".venv"}


class BuildExportError(Exception):
    pass


_SEMVER_RE = re.compile(r"^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$")


def normalize_version(version: str) -> str:
    text = (version or "").strip()
    if text[:1] in ("v", "V"):
        text = text[1:]
    if _SEMVER_RE.fullmatch(text):
        return text
    return "0.0.1"


def package_filename(
    name: str,
    version: str,
    fallback_id: str = "",
    code: str = "",
) -> str:
    build_code = (code or "").strip()
    if build_code:
        if not is_build_code(build_code):
            raise BuildExportError("build code must contain only English letters and hyphens")
        return f"{build_code}_v{normalize_version(version)}.zip"
    raw = (name or "").strip() or (fallback_id or "").strip() or "extension"
    raw = _INVALID_FILENAME.sub("_", raw)
    raw = re.sub(r"\s+", "_", raw).strip("._ ")
    if not raw:
        raw = "extension"
    raw = raw[:80]
    return f"{raw}_v{normalize_version(version)}.zip"


def _feature_id(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", (name or "").lower()).strip("-")
    if not slug or not slug[0].isalnum():
        return "main"
    return slug[:64]


def _fallback_funcs(
    extension_type: str,
    extension_id: str,
    name: str,
    description: str,
) -> Dict[str, Any]:
    title = (name or extension_id or "extension").strip() or "extension"
    desc = (description or title).strip() or title
    match = re.escape(title)[:256] or "extension"
    return {
        "schemaVersion": 1,
        "id": extension_id,
        "type": extension_type,
        "name": title[:80],
        "description": desc[:2000],
        "features": [
            {
                "id": _feature_id(title),
                "name": title[:80],
                "description": desc[:2000],
                "match": match,
            }
        ],
    }


def _is_nested(parent: str, child: str) -> bool:
    parent_abs = os.path.normcase(os.path.abspath(parent))
    child_abs = os.path.normcase(os.path.abspath(child))
    if parent_abs == child_abs:
        return False
    try:
        return os.path.commonpath([parent_abs, child_abs]) == parent_abs
    except ValueError:
        return False


def _same_file(left: str, right: str) -> bool:
    try:
        if os.path.exists(left) and os.path.exists(right):
            return os.path.samefile(left, right)
    except OSError:
        pass
    return os.path.normcase(os.path.abspath(left)) == os.path.normcase(
        os.path.abspath(right)
    )


def _read_funcs_text(path: str) -> Optional[str]:
    try:
        with open(path, "r", encoding="utf-8-sig") as handle:
            text = handle.read()
        data = json.loads(text)
    except (OSError, json.JSONDecodeError, UnicodeError):
        return None
    if not isinstance(data, dict):
        return None
    if text.endswith("\n"):
        return text
    return text + "\n"


def _sync_mirrored_features(
    data: Dict[str, Any],
    previous_name: str,
    previous_description: str,
    name: str,
    description: str,
) -> None:
    """生成 funcs.json 时，能力条目会照抄插件名称和描述。

    只改仍然和旧名称、旧描述一致的条目，手写过的能力说明保留。
    """
    features = data.get("features")
    if not isinstance(features, list) or not previous_name:
        return
    old_matches = {previous_name, re.escape(previous_name)[:256]}
    next_match = re.escape(name)[:256] or "extension"
    for feature in features:
        if not isinstance(feature, dict):
            continue
        if str(feature.get("name") or "").strip() != previous_name:
            continue
        if str(feature.get("description") or "").strip() != previous_description:
            continue
        feature["name"] = name
        feature["description"] = description
        match = str(feature.get("match") or "").strip()
        if not match or match in old_matches:
            feature["match"] = next_match


def _apply_display_fields(data: Dict[str, Any], name: str, description: str) -> None:
    """用这次构建的名称和描述覆盖导出清单。名称空着时不动已有文案。"""
    title = (name or "").strip()[:80]
    if not title:
        return
    desc = (description or "").strip()[:2000]
    previous_name = str(data.get("name") or "").strip()
    previous_description = str(data.get("description") or "").strip()
    data["name"] = title
    data["description"] = desc
    _sync_mirrored_features(data, previous_name, previous_description, title, desc)


def _stamp_package(
    funcs_text: str,
    version: str,
    package_file: str,
    code: str = "",
    name: str = "",
    description: str = "",
) -> str:
    data = json.loads(funcs_text)
    if not isinstance(data, dict):
        raise BuildExportError("funcs.json 必须是 JSON 对象")
    data["version"] = version
    data["packageFile"] = package_file
    build_code = (code or "").strip()
    if build_code:
        data["code"] = build_code
    _apply_display_fields(data, name, description)
    return json.dumps(data, ensure_ascii=False, indent=2) + "\n"


def _resolve_funcs_text(
    export_funcs_path: str,
    candidates: Optional[List[str]],
    fallback: Dict[str, Any],
) -> str:
    for candidate in candidates or []:
        if not candidate or not os.path.isfile(candidate):
            continue
        if _same_file(candidate, export_funcs_path):
            continue
        text = _read_funcs_text(candidate)
        if text:
            return text
    if os.path.isfile(export_funcs_path):
        text = _read_funcs_text(export_funcs_path)
        if text:
            return text
    return json.dumps(fallback, ensure_ascii=False, indent=2) + "\n"


def _ensure_release_gitignored(export_dir: str) -> None:
    path = os.path.join(export_dir, ".gitignore")
    line = "release/"
    try:
        if os.path.isfile(path):
            with open(path, "r", encoding="utf-8") as handle:
                text = handle.read()
            existing = {item.strip().replace("\\", "/") for item in text.splitlines()}
            if line in existing or "release" in existing or "/release/" in existing:
                return
            prefix = "" if text.endswith("\n") or text == "" else "\n"
            with open(path, "a", encoding="utf-8") as handle:
                handle.write(f"{prefix}{line}\n")
            return
        with open(path, "w", encoding="utf-8") as handle:
            handle.write(f"{line}\n")
    except OSError:
        return


def _zip_package(package_dir: str, zip_path: str, funcs_text: str) -> None:
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        for root, dirs, files in os.walk(package_dir):
            dirs[:] = [name for name in dirs if name not in _SKIP_DIRS]
            for filename in files:
                if filename == "funcs.json":
                    continue
                full = os.path.join(root, filename)
                rel = os.path.relpath(full, package_dir).replace("\\", "/")
                try:
                    archive.write(full, rel)
                except OSError:
                    continue
        archive.writestr("funcs.json", funcs_text.encode("utf-8"))


def export_build_package(
    export_dir: str,
    *,
    extension_type: str,
    extension_id: str,
    name: str,
    version: str,
    description: str = "",
    package_dir: str,
    funcs_candidates: Optional[List[str]] = None,
    code: str = "",
) -> Dict[str, Any]:
    target = os.path.abspath(os.path.expanduser((export_dir or "").strip()))
    if not target:
        raise BuildExportError("export directory is empty")
    if os.path.isfile(target):
        raise BuildExportError(f"export directory is a file: {target}")
    package = os.path.abspath(package_dir)
    if not os.path.isdir(package):
        raise BuildExportError(f"build output not found: {package}")
    if os.path.normcase(package) == os.path.normcase(target) or _is_nested(
        package, target
    ) or _is_nested(target, package):
        raise BuildExportError(
            "export directory cannot contain or sit inside the build output"
        )

    try:
        os.makedirs(target, exist_ok=True)
    except OSError as exc:
        raise BuildExportError(str(exc)) from exc

    version_text = normalize_version(version)
    zip_name = package_filename(name, version_text, extension_id, code)
    funcs_path = os.path.join(target, "funcs.json")
    funcs_text = _stamp_package(
        _resolve_funcs_text(
            funcs_path,
            funcs_candidates,
            _fallback_funcs(extension_type, extension_id, name, description),
        ),
        version_text,
        zip_name,
        code,
        name,
        description,
    )
    try:
        with open(funcs_path, "w", encoding="utf-8", newline="\n") as handle:
            handle.write(funcs_text)
    except OSError as exc:
        raise BuildExportError(str(exc)) from exc

    release_dir = os.path.join(target, "release")
    try:
        os.makedirs(release_dir, exist_ok=True)
    except OSError as exc:
        raise BuildExportError(str(exc)) from exc

    zip_path = os.path.join(release_dir, zip_name)
    tmp_path = ""
    try:
        fd, tmp_path = tempfile.mkstemp(suffix=".zip", prefix="fat-export-")
        os.close(fd)
        _zip_package(package, tmp_path, funcs_text)
        if os.path.exists(zip_path):
            os.remove(zip_path)
        shutil.move(tmp_path, zip_path)
        tmp_path = ""
    except OSError as exc:
        raise BuildExportError(str(exc)) from exc
    finally:
        if tmp_path and os.path.exists(tmp_path):
            try:
                os.remove(tmp_path)
            except OSError:
                pass

    _ensure_release_gitignored(target)
    return {
        "exported": True,
        "exportDir": target,
        "funcsJson": funcs_path,
        "package": zip_path,
    }
