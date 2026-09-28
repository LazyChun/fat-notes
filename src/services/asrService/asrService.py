import base64
import copy
import json
import os
import time
import urllib.parse
from typing import Any, Dict, List

from fastapi import APIRouter
import requests

from c_types import Ai
from d_types import Resp
from services import configService, fileService
from utils import id as idUtils
from locales import t as i18n_t

asrApp = APIRouter()

# 实际后端地址（端口由主进程启动时注入环境变量，被占用时会自动切换）
_DEFAULT_AUDIO_BASE_URL = f"http://localhost:{configService.get_runtime_server_port()}"


def _get_ai_conf_path() -> str:
    return configService.get_ai_conf_path()


def _ensure_parent_dir(path: str) -> None:
    parent = os.path.dirname(path)
    if parent:
        os.makedirs(parent, exist_ok=True)


def _read_ai_conf_raw() -> Dict[str, Any]:
    path = _get_ai_conf_path()
    try:
        return fileService.read_json_to_dict(path)
    except FileNotFoundError:
        return {}


def _write_ai_conf(conf: Dict[str, Any]) -> None:
    path = _get_ai_conf_path()
    _ensure_parent_dir(path)
    fileService.write_json(path, conf)


def _normalize_asrs(asrs: Any) -> tuple[List[Dict[str, Any]], bool]:
    changed = False
    if not isinstance(asrs, list):
        asrs = []
        changed = True

    items: List[Dict[str, Any]] = [a for a in asrs if isinstance(a, dict)]
    if len(items) != len(asrs):
        changed = True

    default_items = [a for a in items if a.get("isDefault")]
    if not items:
        return [], changed
    if not default_items:
        items[0]["isDefault"] = True
        changed = True
    elif len(default_items) > 1:
        first = default_items[0]
        for a in items:
            if a is not first and a.get("isDefault"):
                a["isDefault"] = False
                changed = True

    return items, changed


def _load_asrs() -> List[Dict[str, Any]]:
    ai_conf = _read_ai_conf_raw()
    if not isinstance(ai_conf, dict):
        normalized, _ = _normalize_asrs([])
        return normalized
    asrs = ai_conf.get("asrs")
    normalized, changed = _normalize_asrs(asrs)
    if changed:
        ai_conf["asrs"] = normalized
        _write_ai_conf(ai_conf)
    return normalized


def _save_asrs(asrs: List[Dict[str, Any]]) -> None:
    conf = _read_ai_conf_raw()
    if not isinstance(conf, dict):
        conf = {}
    normalized, _ = _normalize_asrs(asrs)
    conf["asrs"] = normalized
    _write_ai_conf(conf)

def _to_str_headers(headers: Any) -> Dict[str, str]:
    if not isinstance(headers, dict):
        return {}
    out: Dict[str, str] = {}
    for k, v in headers.items():
        if k is None:
            continue
        out[str(k)] = "" if v is None else str(v)
    return out


def _build_audio_url(audio_file_path: str, base_url: str | None = None) -> str:
    base = str(base_url or "").strip().rstrip("/")
    if not base:
        base = _DEFAULT_AUDIO_BASE_URL
    ref_key = urllib.parse.quote(audio_file_path, safe="")
    return f"{base}/app/fileRef/getAudio?refKey={ref_key}"


def _read_audio_base64(audio_file_path: str) -> str:
    with open(audio_file_path, "rb") as f:
        return base64.b64encode(f.read()).decode("utf-8")


def _is_http_url(value: str) -> bool:
    v = (value or "").strip().lower()
    return v.startswith("http://") or v.startswith("https://")


def _safe_audio_ext(value: str) -> str:
    t = (value or "").strip().lower().lstrip(".")
    if not t:
        return "wav"
    ok = True
    for ch in t:
        if not (ch.isalnum() or ch in {"_"}):
            ok = False
            break
    if not ok or len(t) > 10:
        return "wav"
    return t


def _parse_url_name_ext(url: str) -> tuple[str, str]:
    try:
        parsed = urllib.parse.urlparse(url)
        base = os.path.basename(parsed.path or "") or "audio"
    except Exception:
        base = "audio"
    ext = os.path.splitext(base)[1].lstrip(".").lower()
    ext = _safe_audio_ext(ext)
    return base, ext


def _download_url_to_audio_cache(url: str, ext: str) -> str | None:
    base_dir = os.path.join(configService.get_default_audios_path(), "asrDownloads")
    os.makedirs(base_dir, exist_ok=True)
    target = os.path.join(base_dir, f"{idUtils.new()}.{_safe_audio_ext(ext)}")
    return fileService.download_open_file(url, target, False)


def _inject_placeholders(value: Any, mapping: Dict[str, str]) -> Any:
    if value is None:
        return None
    if isinstance(value, str):
        s = value
        for k, v in mapping.items():
            s = s.replace(f"{{{{{k}}}}}", v)
        return s
    if isinstance(value, list):
        return [_inject_placeholders(v, mapping) for v in value]
    if isinstance(value, tuple):
        return [_inject_placeholders(v, mapping) for v in value]
    if isinstance(value, dict):
        out: Dict[str, Any] = {}
        for k, v in value.items():
            out[str(k)] = _inject_placeholders(v, mapping)
        return out
    return value


def _extract_task_id(payload: Any) -> str:
    if not isinstance(payload, dict):
        return ""
    keys = ["taskId", "task_id", "jobId", "job_id", "id", "requestId", "request_id"]
    for k in keys:
        v = payload.get(k)
        if isinstance(v, (str, int)) and str(v).strip():
            return str(v).strip()
    data = payload.get("data")
    if isinstance(data, dict):
        for k in keys:
            v = data.get(k)
            if isinstance(v, (str, int)) and str(v).strip():
                return str(v).strip()
    result = payload.get("result")
    if isinstance(result, dict):
        for k in keys:
            v = result.get(k)
            if isinstance(v, (str, int)) and str(v).strip():
                return str(v).strip()
    resp = payload.get("resp")
    if isinstance(resp, dict):
        for k in keys:
            v = resp.get(k)
            if isinstance(v, (str, int)) and str(v).strip():
                return str(v).strip()
    return ""


def _extract_text(payload: Any) -> str:
    if payload is None:
        return ""
    if isinstance(payload, str):
        return payload.strip()
    if not isinstance(payload, dict):
        return str(payload).strip()

    candidates = [
        payload.get("text"),
        payload.get("transcript"),
        payload.get("result"),
        payload.get("data"),
        payload.get("resp"),
    ]
    for c in candidates:
        if isinstance(c, str) and c.strip():
            return c.strip()
        if isinstance(c, dict):
            for k in ("text", "transcript", "result", "content"):
                v = c.get(k)
                if isinstance(v, str) and v.strip():
                    return v.strip()

    alts = payload.get("alternatives")
    if isinstance(alts, list) and alts:
        first = alts[0]
        if isinstance(first, dict):
            v = first.get("text") or first.get("transcript")
            if isinstance(v, str) and v.strip():
                return v.strip()
        if isinstance(first, str) and first.strip():
            return first.strip()

    return ""


def _is_done(payload: Any) -> bool:
    if not isinstance(payload, dict):
        return bool(_extract_text(payload))
    status = str(payload.get("status") or payload.get("state") or "").strip().lower()
    if status in {"done", "completed", "success", "succeeded", "finished"}:
        return True
    if isinstance(payload.get("finished"), bool) and payload.get("finished") is True:
        return True
    if isinstance(payload.get("done"), bool) and payload.get("done") is True:
        return True

    resp = payload.get("resp")
    if isinstance(resp, dict):
        status = str(resp.get("status") or resp.get("state") or "").strip().lower()
        if status in {"done", "completed", "success", "succeeded", "finished"}:
            return True
        if isinstance(resp.get("finished"), bool) and resp.get("finished") is True:
            return True
        if isinstance(resp.get("done"), bool) and resp.get("done") is True:
            return True

    return bool(_extract_text(payload))


def _do_request(method: str, url: str, headers: Dict[str, str], body: Any) -> tuple[int, Any, Dict[str, Any], str]:
    m = (method or "post").strip().lower() or "post"
    u = (url or "").strip()
    if not u:
        return 0, None, {}, "url为空"

    timeout_s = 60
    try:
        if m in {"get", "head", "delete"}:
            resp = requests.request(m, u, params=body if isinstance(body, dict) else None, headers=headers, timeout=timeout_s)
        else:
            resp = requests.request(m, u, json=body, headers=headers, timeout=timeout_s)
    except Exception as e:
        return 0, None, {}, str(e)

    content_type = (resp.headers.get("Content-Type") or "").lower()
    payload: Any
    if "application/json" in content_type:
        try:
            payload = resp.json()
        except Exception:
            payload = resp.text
    else:
        payload = resp.text

    meta: Dict[str, Any] = {"status": resp.status_code, "headers": dict(resp.headers), "url": u, "method": m}
    return resp.status_code, payload, meta, ""


def recognize(input: Ai.AsrRecognizeInput, base_url: str | None = None) -> Dict[str, Any]:
    asrs: List[Dict[str, Any]] = _load_asrs()
    asr_id = str(input.asrId or "").strip()
    item = None
    if asr_id:
        item = next((a for a in asrs if a.get("id") == asr_id), None)
    if not item:
        item = next((a for a in asrs if a.get("isDefault")), None)
    if not item and asrs:
        item = asrs[0]
    if not item:
        return {"isOk": False, "message": i18n_t("errors.asr_config_not_found"), "data": {}}

    used_asr_id = str(item.get("id") or "").strip()
    audio_input = str(input.audioFilePath or "").strip()
    if not audio_input:
        return {"isOk": False, "message": i18n_t("errors.audio_file_path_cannot_be_empty"), "data": {}}
    audio_file_path = ""
    audio_file_name = ""
    audio_file_ext = ""
    audio_url = ""
    audio_b64 = ""

    if _is_http_url(audio_input):
        audio_url = audio_input
        audio_file_name, audio_file_ext = _parse_url_name_ext(audio_input)
        cached = _download_url_to_audio_cache(audio_input, audio_file_ext)
        if cached:
            try:
                audio_b64 = _read_audio_base64(cached)
            except Exception:
                audio_b64 = ""
    else:
        audio_file_path = audio_input
        if not os.path.isabs(audio_file_path):
            audio_file_path = os.path.abspath(audio_file_path)
        if not os.path.exists(audio_file_path) or not os.path.isfile(audio_file_path):
            return {"isOk": False, "message": i18n_t("errors.audio_file_not_found", detail=audio_file_path), "data": {}}

        audio_url = _build_audio_url(audio_file_path, base_url)
        audio_file_name = os.path.basename(audio_file_path)
        audio_file_ext = os.path.splitext(audio_file_path)[1].lstrip(".").lower()
        try:
            audio_b64 = _read_audio_base64(audio_file_path)
        except Exception:
            audio_b64 = ""

    params = input.params if isinstance(input.params, dict) else {}
    mapping: Dict[str, str] = {
        "audioUrl": audio_url,
        "audioBase64": audio_b64,
        "audioFilePath": audio_input,
        "audioFileName": audio_file_name,
        "audioFileExt": _safe_audio_ext(audio_file_ext),
        "audioOSSPath": audio_url, # Alias for compatibility
        "audioPath": audio_url,    # Alias for compatibility
    }

    url = str(item.get("url") or "").strip()
    method = str(item.get("method") or "post").strip().lower() or "post"
    headers: Dict[str, str] = {"Content-Type": "application/json"}
    headers.update(_to_str_headers(item.get("headers")))
    body_conf = item.get("body")
    base_body = body_conf if isinstance(body_conf, dict) else {}
    body = _inject_placeholders(copy.deepcopy(base_body), mapping)
    if isinstance(body, dict) and params:
        # Avoid overwriting body fields if they are already set
        for k, v in params.items():
            if k not in body:
                body[k] = v
            elif body[k] is None:
                body[k] = v
            elif isinstance(body[k], dict) and isinstance(v, dict):
                body[k] = {**v, **body[k]}

    if "openspeech.bytedance.com" in url or "volcengine.com" in url:
        # Auto-fill Authorization header for Volcengine (Doubao)
        if isinstance(body, dict):
            app = body.get("app")
            if isinstance(app, dict):
                auth = app.get("token")
                if auth and isinstance(auth, str):
                    if not headers.get("Authorization"):
                        headers["Authorization"] = f"Bearer; {auth}"

        # Auto-fill audio field if missing
        if isinstance(body, dict):
            if "audio" not in body:
                body["audio"] = {
                    "url": audio_url,
                    "format": _safe_audio_ext(audio_file_ext)
                }
            elif isinstance(body["audio"], dict):
                if "url" not in body["audio"] or not body["audio"]["url"]:
                    body["audio"]["url"] = audio_url
                if "format" not in body["audio"] or not body["audio"]["format"]:
                    body["audio"]["format"] = _safe_audio_ext(audio_file_ext)

    submit_status, submit_payload, submit_meta, submit_err = _do_request(method, url, headers, body)
    raw: Dict[str, Any] = {"submit": {**submit_meta, "body": body, "response": submit_payload}}

    if submit_err:
        return {"isOk": False, "message": i18n_t("errors.asr_request_failed_body", detail=submit_err, extra=json.dumps(body, ensure_ascii=False)[:500]), "data": {"raw": raw}}
    if submit_status < 200 or submit_status >= 300:
        preview = submit_payload if isinstance(submit_payload, str) else json.dumps(submit_payload, ensure_ascii=False)[:2000]
        return {"isOk": False, "message": i18n_t("errors.asr_request_failed_http_body", detail=submit_status, extra=preview, more=json.dumps(body, ensure_ascii=False)[:500]), "data": {"raw": raw}}

    query_url = str(item.get("queryUrl") or "").strip()
    if not query_url:
        text = _extract_text(submit_payload)
        if not text:
            preview = submit_payload if isinstance(submit_payload, str) else json.dumps(submit_payload, ensure_ascii=False)[:2000]
            return {"isOk": False, "message": i18n_t("errors.could_not_read_text_from_the_asr_response", detail=preview), "data": {"raw": raw}}
        return {"isOk": True, "data": {"asrId": used_asr_id, "text": text, "raw": raw}}

    task_id = _extract_task_id(submit_payload)
    if not task_id:
        preview = submit_payload if isinstance(submit_payload, str) else json.dumps(submit_payload, ensure_ascii=False)[:2000]
        return {"isOk": False, "message": i18n_t("errors.could_not_read_taskid_from_the_asr_submit_respon", detail=preview), "data": {"raw": raw}}

    query_headers: Dict[str, str] = {"Content-Type": "application/json"}
    query_headers.update(_to_str_headers(item.get("queryHeaders")))
    query_method = str(item.get("queryMethod") or "post").strip().lower() if isinstance(item, dict) else "post"
    if not query_method:
        query_method = "post"

    query_body_conf = item.get("queryBody")
    query_base_body = query_body_conf if isinstance(query_body_conf, dict) else {}
    query_mapping = dict(mapping)
    query_mapping["taskId"] = task_id
    query_mapping["id"] = task_id
    query_mapping["task_id"] = task_id
    query_body = _inject_placeholders(copy.deepcopy(query_base_body), query_mapping)
    if isinstance(query_body, dict):
        if params:
            query_body = {**query_body, **params}
        # Auto-fill id if missing and we have a task_id
        if task_id and "id" not in query_body:
            query_body["id"] = task_id

    start = time.time()
    last_payload: Any = None
    last_meta: Dict[str, Any] = {}
    while True:
        status, payload, meta, err = _do_request(query_method, query_url, query_headers, query_body)
        last_payload, last_meta = payload, meta
        raw["query"] = {**meta, "body": query_body, "response": payload}
        if err:
            return {"isOk": False, "message": i18n_t("errors.asr_query_failed", detail=err), "data": {"raw": raw, "taskId": task_id}}
        if status < 200 or status >= 300:
            preview = payload if isinstance(payload, str) else json.dumps(payload, ensure_ascii=False)[:2000]
            return {"isOk": False, "message": i18n_t("errors.asr_query_failed_http", detail=status, extra=preview), "data": {"raw": raw, "taskId": task_id}}
        if _is_done(payload):
            text = _extract_text(payload)
            if not text:
                preview = payload if isinstance(payload, str) else json.dumps(payload, ensure_ascii=False)[:2000]
                return {"isOk": False, "message": i18n_t("errors.could_not_read_text_from_the_asr_query_response", detail=preview), "data": {"raw": raw, "taskId": task_id}}
            return {"isOk": True, "data": {"asrId": used_asr_id, "taskId": task_id, "text": text, "raw": raw}}

        if time.time() - start > 60:
            preview = last_payload if isinstance(last_payload, str) else json.dumps(last_payload, ensure_ascii=False)[:2000]
            return {"isOk": False, "message": i18n_t("errors.asr_query_timed_out", detail=preview), "data": {"raw": raw, "taskId": task_id}}

        time.sleep(1)



@asrApp.get("/getAsr", response_model=Resp)
def get_asr():
    return Resp.ok(_load_asrs())


@asrApp.post("/setDefaultAsr", response_model=Resp)
def set_default_asr(input: Ai.IdInput):
    asrs: List[Dict[str, Any]] = _load_asrs()
    item = next((a for a in asrs if a.get("id") == input.id), None)
    if not item:
        return Resp.fail(i18n_t("errors.asr_config_not_found"))

    for a in asrs:
        a["isDefault"] = False
    item["isDefault"] = True

    _save_asrs(asrs)
    return Resp.ok()


@asrApp.post("/addAsr", response_model=Resp)
def add_asr(input: Ai.AsrItem):
    asrs: List[Dict[str, Any]] = _load_asrs()
    if not idUtils.isNew(input.id) and any(a.get("id") == input.id for a in asrs):
        return Resp.fail(i18n_t("errors.asr_config_already_exists"))

    item = input.model_dump()
    if idUtils.isNew(item.get("id", "")):
        item["id"] = idUtils.new()

    if item.get("isDefault"):
        for a in asrs:
            a["isDefault"] = False

    asrs.append(item)
    _save_asrs(asrs)
    return Resp.ok(item)


@asrApp.post("/editAsr", response_model=Resp)
def edit_asr(input: Ai.AsrItem):
    asrs: List[Dict[str, Any]] = _load_asrs()
    item = next((a for a in asrs if a.get("id") == input.id), None)
    if not item:
        return Resp.fail(i18n_t("errors.asr_config_not_found"))

    next_item = input.model_dump()
    if next_item.get("isDefault"):
        for a in asrs:
            a["isDefault"] = False
        next_item["isDefault"] = True
    elif item.get("isDefault") and not next_item.get("isDefault"):
        pass

    for k, v in next_item.items():
        item[k] = v

    if not any(bool(a.get("isDefault")) for a in asrs):
        asrs[0]["isDefault"] = True

    _save_asrs(asrs)
    return Resp.ok(item)


@asrApp.post("/deleteAsr", response_model=Resp)
def delete_asr(input: Ai.IdInput):
    asrs: List[Dict[str, Any]] = _load_asrs()
    existed = next((a for a in asrs if a.get("id") == input.id), None)
    if not existed:
        return Resp.fail(i18n_t("errors.asr_config_not_found"))

    was_default = bool(existed.get("isDefault"))
    asrs = [a for a in asrs if a.get("id") != input.id]
    if was_default and asrs:
        for a in asrs:
            a["isDefault"] = False
        asrs[0]["isDefault"] = True

    _save_asrs(asrs)
    return Resp.ok()


@asrApp.post("/reorderAsrs", response_model=Resp)
def reorder_asrs(input: Ai.IdListInput):
    asrs: List[Dict[str, Any]] = _load_asrs()
    id_map = {a.get("id"): a for a in asrs}
    new_asrs = []
    for id in input.ids:
        if id in id_map:
            new_asrs.append(id_map[id])
            del id_map[id]
    for a in asrs:
        if a.get("id") in id_map:
            new_asrs.append(a)

    _save_asrs(new_asrs)
    return Resp.ok()


@asrApp.post("/recognize", response_model=Resp)
def recognize_asr(input: Ai.AsrRecognizeInput):
    try:
        resp = recognize(input)
        if not isinstance(resp, dict):
            return Resp.fail(i18n_t("errors.asr_failed"))
        if resp.get("isOk"):
            return Resp.ok(resp.get("data") or {})
        return Resp.fail(str(resp.get("message") or "asr失败"))
    except Exception as e:
        return Resp.fail(str(e))
