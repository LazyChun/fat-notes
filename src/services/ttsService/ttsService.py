import os
import subprocess
import json
import sys
import base64
import copy
import uuid
from typing import Any, Dict, List

from fastapi import APIRouter
import requests

from c_types import Ai
from d_types import Resp
from services import configService, fileService
from utils import id as idUtils

ttsApp = APIRouter()

DEFAULT_SYSTEM_TTS_ID = "system_tts"
DEFAULT_SYSTEM_TTS_NAME = "System TTS"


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


def _make_system_tts(extra: Dict[str, Any] | None = None) -> Dict[str, Any]:
    item: Dict[str, Any] = {
        "id": DEFAULT_SYSTEM_TTS_ID,
        "name": DEFAULT_SYSTEM_TTS_NAME,
        "type": "system",
        "isDefault": True,
    }
    if extra and isinstance(extra, dict):
        sys_params = extra.get("sysParams")
        if isinstance(sys_params, dict):
            item["sysParams"] = sys_params
    return item


def _normalize_tts(tts: Any) -> tuple[List[Dict[str, Any]], bool]:
    changed = False
    if not isinstance(tts, list):
        tts = []
        changed = True

    items: List[Dict[str, Any]] = [t for t in tts if isinstance(t, dict)]
    if len(items) != len(tts):
        changed = True

    for it in items:
        t = (it.get("type") or "").lower()
        if t == "local":
            it["type"] = "system"
            changed = True

    system_item = next((t for t in items if t.get("id") == DEFAULT_SYSTEM_TTS_ID), None)
    if not system_item:
        existing_system = next((t for t in items if (t.get("type") or "").lower() == "system"), None)
        items.insert(0, _make_system_tts(existing_system))
        changed = True
    else:
        next_sys = _make_system_tts(system_item)
        for k, v in next_sys.items():
            if system_item.get(k) != v:
                system_item[k] = v
                changed = True
        if "sysParams" in next_sys and system_item.get("sysParams") != next_sys.get("sysParams"):
            system_item["sysParams"] = next_sys.get("sysParams")
            changed = True

    if not items:
        items = [_make_system_tts(None)]
        changed = True

    default_items = [t for t in items if t.get("isDefault")]
    if not default_items:
        sys_item = next((t for t in items if t.get("id") == DEFAULT_SYSTEM_TTS_ID), None)
        if sys_item:
            sys_item["isDefault"] = True
        else:
            items[0]["isDefault"] = True
        changed = True
    elif len(default_items) > 1:
        first = default_items[0]
        for t in items:
            if t is not first and t.get("isDefault"):
                t["isDefault"] = False
                changed = True

    return items, changed


def _load_tts() -> List[Dict[str, Any]]:
    ai_conf = _read_ai_conf_raw()
    if not isinstance(ai_conf, dict):
        normalized, _ = _normalize_tts([])
        return normalized
    tts = ai_conf.get("tts")
    normalized, changed = _normalize_tts(tts)
    if changed:
        ai_conf["tts"] = normalized
        _write_ai_conf(ai_conf)
    return normalized


def _save_tts(tts: List[Dict[str, Any]]) -> None:
    conf = _read_ai_conf_raw()
    if not isinstance(conf, dict):
        conf = {}
    normalized, _ = _normalize_tts(tts)
    conf["tts"] = normalized
    _write_ai_conf(conf)


@ttsApp.get("/getTts", response_model=Resp)
def get_tts():
    return Resp.ok(_load_tts())


@ttsApp.post("/setDefaultTts", response_model=Resp)
def set_default_tts(input: Ai.IdInput):
    tts: List[Dict[str, Any]] = _load_tts()
    item = next((t for t in tts if t.get("id") == input.id), None)
    if not item:
        return Resp.fail("tts不存在")

    for t in tts:
        t["isDefault"] = False
    item["isDefault"] = True

    _save_tts(tts)
    return Resp.ok()


@ttsApp.post("/addTts", response_model=Resp)
def add_tts(input: Ai.TtsItem):
    tts: List[Dict[str, Any]] = _load_tts()
    if not idUtils.isNew(input.id) and any(t.get("id") == input.id for t in tts):
        return Resp.fail("tts已存在")

    item = input.model_dump()
    if idUtils.isNew(item.get("id", "")):
        item["id"] = idUtils.new()

    if item.get("isDefault"):
        for t in tts:
            t["isDefault"] = False

    tts.append(item)
    _save_tts(tts)
    return Resp.ok(item)


@ttsApp.post("/editTts", response_model=Resp)
def edit_tts(input: Ai.TtsItem):
    tts: List[Dict[str, Any]] = _load_tts()
    item = next((t for t in tts if t.get("id") == input.id), None)
    if not item:
        return Resp.fail("tts不存在")

    next_item = input.model_dump()

    if item.get("id") == DEFAULT_SYSTEM_TTS_ID:
        sys_params = next_item.get("sysParams")
        if isinstance(sys_params, dict):
            item["sysParams"] = sys_params
        _save_tts(tts)
        return Resp.ok(item)

    if next_item.get("isDefault"):
        for t in tts:
            t["isDefault"] = False
        next_item["isDefault"] = True
    elif item.get("isDefault") and not next_item.get("isDefault"):
        pass

    for k, v in next_item.items():
        item[k] = v

    _save_tts(tts)
    return Resp.ok(item)


@ttsApp.post("/deleteTts", response_model=Resp)
def delete_tts(input: Ai.IdInput):
    tts: List[Dict[str, Any]] = _load_tts()
    if input.id == DEFAULT_SYSTEM_TTS_ID:
        return Resp.fail("系统tts不允许删除")
    existed = next((t for t in tts if t.get("id") == input.id), None)
    if not existed:
        return Resp.fail("tts不存在")

    was_default = bool(existed.get("isDefault"))
    tts = [t for t in tts if t.get("id") != input.id]
    if was_default:
        for t in tts:
            t["isDefault"] = False

    _save_tts(tts)
    return Resp.ok()


@ttsApp.post("/reorderTts", response_model=Resp)
def reorder_tts(input: Ai.IdListInput):
    tts: List[Dict[str, Any]] = _load_tts()
    id_map = {t.get("id"): t for t in tts}
    new_tts = []
    for id in input.ids:
        if id in id_map:
            new_tts.append(id_map[id])
            del id_map[id]
    for t in tts:
        if t.get("id") in id_map:
            new_tts.append(t)

    _save_tts(new_tts)
    return Resp.ok()


def _apply_pyttsx3_params(engine: Any, sys_params: Dict[str, Any] | None) -> None:
    params = sys_params if isinstance(sys_params, dict) else {}

    if "rate" in params:
        try:
            engine.setProperty("rate", int(params.get("rate")))
        except Exception:
            pass
    if "volume" in params:
        try:
            v = float(params.get("volume"))
            if v < 0:
                v = 0
            if v > 1:
                v = 1
            engine.setProperty("volume", v)
        except Exception:
            pass
    if "voice" in params:
        try:
            voice = params.get("voice")
            if isinstance(voice, str) and voice:
                engine.setProperty("voice", voice)
        except Exception:
            pass


def _speak_with_pyttsx3(
    text: str,
    sys_params: Dict[str, Any] | None,
    audio_file_path: str | None = None,
    auto_play: bool = True,
) -> tuple[bool, str]:
    try:
        runner_path = os.path.join(os.path.dirname(__file__), "tts_runner.py")
        payload = {
            "text": text,
            "sys_params": sys_params,
            "audio_file_path": audio_file_path,
            "auto_play": auto_play
        }
        
        # Use the same python interpreter
        process = subprocess.Popen(
            [sys.executable, runner_path],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            encoding='utf-8' 
        )
        
        stdout, stderr = process.communicate(input=json.dumps(payload))
        
        if process.returncode != 0:
            return False, f"TTS process failed with code {process.returncode}: {stderr}"
            
        try:
            result = json.loads(stdout)
            if result.get("success"):
                return True, ""
            else:
                return False, result.get("error") or "Unknown error in TTS runner"
        except json.JSONDecodeError:
            return False, f"Invalid response from TTS runner: {stdout} (stderr: {stderr})"
            
    except Exception as e:
        return False, f"Failed to execute TTS runner: {str(e)}"


def _to_str_headers(value: Any) -> Dict[str, str]:
    out: Dict[str, str] = {}
    if not isinstance(value, dict):
        return out
    for k, v in value.items():
        if k is None:
            continue
        out[str(k)] = "" if v is None else str(v)
    return out


def _inject_text_placeholders(value: Any, text: str) -> Any:
    if value is None:
        return None
    if isinstance(value, str):
        s = value
        if s == "$text" or s == "${text}" or s == "{{text}}":
            return text
        if "{{text}}" in s:
            s = s.replace("{{text}}", text)
        if "${text}" in s:
            s = s.replace("${text}", text)
        if "$text" in s:
            s = s.replace("$text", text)
        return s
    if isinstance(value, list):
        return [_inject_text_placeholders(v, text) for v in value]
    if isinstance(value, tuple):
        return [_inject_text_placeholders(v, text) for v in value]
    if isinstance(value, dict):
        out: Dict[str, Any] = {}
        for k, v in value.items():
            out[str(k)] = _inject_text_placeholders(v, text)
        return out
    return value


def _guess_audio_ext(body: Dict[str, Any], fallback_path: str | None) -> str:
    encoding = ""
    audio = body.get("audio") if isinstance(body, dict) else None
    if isinstance(audio, dict):
        encoding = str(audio.get("encoding") or "").strip().lower()
    mapping = {
        "mp3": "mp3",
        "wav": "wav",
        "pcm": "pcm",
        "ogg_opus": "ogg",
        "ogg": "ogg",
    }
    if encoding and encoding in mapping:
        return mapping[encoding]
    if fallback_path:
        ext = os.path.splitext(fallback_path)[1].lstrip(".").lower()
        if ext:
            return ext
    return "wav"


def _adjust_audio_file_path(audio_file_path: str | None, desired_ext: str) -> str | None:
    p = (audio_file_path or "").strip()
    if not p:
        return None
    base, ext = os.path.splitext(p)
    cur_ext = ext.lstrip(".").lower()
    want = (desired_ext or "").strip().lstrip(".").lower()
    if not want:
        return p
    if cur_ext == want:
        return p
    return f"{base}.{want}"


def _strip_audio_field(payload: Any) -> Any:
    if not isinstance(payload, dict):
        return payload
    out = copy.deepcopy(payload)
    data = out.get("data")
    if isinstance(data, str) and data:
        out["data"] = f"<<base64:{len(data)}>>"
        return out
    if isinstance(data, dict):
        for k in ("audio", "speech", "binary", "content", "data"):
            v = data.get(k)
            if isinstance(v, str) and v:
                data[k] = f"<<base64:{len(v)}>>"
                break
        out["data"] = data
    return out


def _extract_audio_bytes(payload: Any) -> tuple[bytes | None, str]:
    if isinstance(payload, (bytes, bytearray)):
        return bytes(payload), ""
    if not isinstance(payload, dict):
        return None, "TTS 响应不是 JSON，且没有音频二进制内容"
    audio_b64: str | None = None
    data = payload.get("data")
    if isinstance(data, str) and data.strip():
        audio_b64 = data.strip()
    elif isinstance(data, dict):
        for k in ("audio", "speech", "binary", "content", "data"):
            v = data.get(k)
            if isinstance(v, str) and v.strip():
                audio_b64 = v.strip()
                break
    if not audio_b64:
        for k in ("audio", "speech"):
            v = payload.get(k)
            if isinstance(v, str) and v.strip():
                audio_b64 = v.strip()
                break
    if not audio_b64:
        return None, "TTS 响应中未找到 base64 音频字段（data / data.audio / audio / speech）"
    try:
        return base64.b64decode(audio_b64), ""
    except Exception as e:
        return None, f"base64 解码失败：{str(e)}"


def _maybe_auto_play_audio(audio_file_path: str) -> None:
    p = (audio_file_path or "").strip()
    print(f"[TTS] Try playing audio: {p}")
    if not p or not os.path.exists(p):
        print(f"[TTS] File not found: {p}")
        return
    try:
        if sys.platform == "win32":
            # 尝试使用 winsound 播放 wav
            import winsound
            if p.lower().endswith(".wav"):
                print("[TTS] Using winsound (Blocking)...")
                # 改为 SND_SYNC 进行阻塞播放
                winsound.PlaySound(p, winsound.SND_FILENAME | winsound.SND_SYNC)
                return
            
            # 尝试使用 PowerShell 播放 mp3 等
            print("[TTS] Using PowerShell MediaPlayer (Blocking)...")
            safe_p = p.replace("'", "''")
            ps_script = (
                f"$path = '{safe_p}'; "
                "Add-Type -AssemblyName presentationCore; "
                "$mediaPlayer = New-Object System.Windows.Media.MediaPlayer; "
                "$mediaPlayer.Open($path); "
                "$mediaPlayer.Play(); "
                "for($i=0; $i -lt 50; $i++) { "
                "  if($mediaPlayer.NaturalDuration.HasTimeSpan) { break } "
                "  Start-Sleep -Milliseconds 100 "
                "} "
                "if($mediaPlayer.NaturalDuration.HasTimeSpan) { "
                "  Start-Sleep -Seconds ($mediaPlayer.NaturalDuration.TimeSpan.TotalSeconds + 0.5) "
                "} "
            )
            # 使用 call 替代 Popen 以实现阻塞
            subprocess.call(
                ["powershell", "-Command", ps_script], 
                creationflags=subprocess.CREATE_NO_WINDOW if hasattr(subprocess, 'CREATE_NO_WINDOW') else 0
            )
            return

        if sys.platform == "darwin":
            subprocess.Popen(["open", p])
            return
        subprocess.Popen(["xdg-open", p])
    except Exception as e:
        print(f"[TTS] Playback failed: {e}")
        return


def _speak_with_custom_http(
    text: str,
    item: Dict[str, Any],
    audio_file_path: str | None,
    auto_play: bool,
) -> tuple[bool, str, Dict[str, Any], str | None]:
    url = str(item.get("url") or "").strip()
    if not url:
        return False, "自定义 TTS 未配置 url", {}, None
    method = str(item.get("method") or "post").strip().lower() or "post"

    headers: Dict[str, str] = {"Content-Type": "application/json"}
    headers.update(_to_str_headers(item.get("headers")))

    conf_body = item.get("body")
    base_body = conf_body if isinstance(conf_body, dict) else {}
    body = copy.deepcopy(base_body)
    body = _inject_text_placeholders(body, text)

    if "request" not in body and isinstance(body.get("app"), dict) and isinstance(body.get("audio"), dict):
        body["request"] = {}
    if isinstance(body.get("request"), dict):
        req = body["request"]
        if not str(req.get("reqid") or "").strip():
            req["reqid"] = str(uuid.uuid4())
        if not str(req.get("text") or "").strip():
            req["text"] = text
        if not str(req.get("operation") or "").strip():
            req["operation"] = "query"
        if not str(req.get("text_type") or "").strip():
            req["text_type"] = "plain"
        body["request"] = req
    elif not str(body.get("text") or "").strip():
        body["text"] = text

    desired_ext = _guess_audio_ext(body, audio_file_path)
    adjusted_path = _adjust_audio_file_path(audio_file_path, desired_ext)
    if adjusted_path:
        dirname = os.path.dirname(adjusted_path)
        if dirname:
            os.makedirs(dirname, exist_ok=True)

    timeout_s = 60
    try:
        if method in {"get", "head", "delete"}:
            resp = requests.request(method, url, params=body, headers=headers, timeout=timeout_s)
        else:
            resp = requests.request(method, url, json=body, headers=headers, timeout=timeout_s)
    except Exception as e:
        return False, f"自定义 TTS 请求失败：{str(e)}", {}, adjusted_path

    content_type = (resp.headers.get("Content-Type") or "").lower()
    payload: Any
    if "application/json" in content_type:
        try:
            payload = resp.json()
        except Exception:
            payload = resp.text
    else:
        payload = resp.content

    raw_for_return: Dict[str, Any] = {
        "status": resp.status_code,
        "headers": dict(resp.headers),
        "url": url,
        "method": method,
        "body": _strip_audio_field(body),
    }
    if isinstance(payload, dict):
        raw_for_return["response"] = _strip_audio_field(payload)
    elif isinstance(payload, str):
        raw_for_return["responseText"] = payload[:2000]

    if resp.status_code < 200 or resp.status_code >= 300:
        if isinstance(payload, dict):
            msg = payload.get("message") or payload.get("msg") or payload.get("error")
            msg = str(msg or "").strip()
            return False, f"自定义 TTS 请求失败：HTTP {resp.status_code}，{msg or json.dumps(raw_for_return.get('response') or payload, ensure_ascii=False)}", raw_for_return, adjusted_path
        return False, f"自定义 TTS 请求失败：HTTP {resp.status_code}，{str(payload)[:2000]}", raw_for_return, adjusted_path

    audio_bytes, err = _extract_audio_bytes(payload)
    if not audio_bytes:
        return False, f"自定义 TTS 响应解析失败：{err}", raw_for_return, adjusted_path

    if adjusted_path:
        try:
            with open(adjusted_path, "wb") as f:
                f.write(audio_bytes)
        except Exception as e:
            return False, f"音频写入失败：{str(e)}", raw_for_return, adjusted_path

    if auto_play and adjusted_path:
        _maybe_auto_play_audio(adjusted_path)

    return True, "", raw_for_return, adjusted_path


@ttsApp.post("/speak", response_model=Resp)
def speak(input: Ai.TtsSpeakInput):
    text = (input.text or "").strip()
    if not text:
        return Resp.fail("text不能为空")

    tts: List[Dict[str, Any]] = _load_tts()
    tts_id = input.ttsId
    item = None
    if tts_id:
        item = next((t for t in tts if t.get("id") == tts_id), None)
    if not item:
        item = next((t for t in tts if t.get("isDefault")), None) or next(
            (t for t in tts if t.get("id") == DEFAULT_SYSTEM_TTS_ID), None
        )

    if not item:
        return Resp.fail("tts不存在")
    used_tts_id = str(item.get("id") or "").strip()

    t = (item.get("type") or "").lower()
    if t == "system":
        conf_sys_params = item.get("sysParams") if isinstance(item.get("sysParams"), dict) else None
        input_sys_params = input.sysParams if isinstance(input.sysParams, dict) else None
        if isinstance(conf_sys_params, dict) and isinstance(input_sys_params, dict):
            sys_params = {**conf_sys_params, **input_sys_params}
        else:
            sys_params = input_sys_params if isinstance(input_sys_params, dict) else conf_sys_params
        audio_file_path = str(input.audioFilePath or "").strip()
        audio_file_path = audio_file_path if audio_file_path else None
        auto_play = input.autoPlay is not False
        ok, err = _speak_with_pyttsx3(text, sys_params, audio_file_path, auto_play)
        if not ok:
            return Resp.fail(err or "tts失败")
        data: Dict[str, Any] = {}
        if used_tts_id:
            data["ttsId"] = used_tts_id
        if audio_file_path:
            data["audioFilePath"] = audio_file_path
        return Resp.ok(data)

    if t == "custom":
        audio_file_path = str(input.audioFilePath or "").strip()
        audio_file_path = audio_file_path if audio_file_path else None
        auto_play = input.autoPlay is not False
        ok, err, raw, actual_path = _speak_with_custom_http(text, item, audio_file_path, auto_play)
        if not ok:
            return Resp.fail(err or "tts失败")
        data: Dict[str, Any] = {"raw": raw}
        if used_tts_id:
            data["ttsId"] = used_tts_id
        if actual_path:
            data["audioFilePath"] = actual_path
        return Resp.ok(data)

    return Resp.fail(f"暂不支持该tts类型：{t or '-'}")
