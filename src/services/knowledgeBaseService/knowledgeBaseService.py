# 知识库service

import os
import json
import mimetypes
import shutil
import sqlite3
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import requests
from fastapi import APIRouter, BackgroundTasks, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse

from c_types import Ai
from d_types import Resp
from services import configService, fileService
from services.localPkgsService.localPkgsService import resident_process
from utils import id as idUtils

knowledgeBaseApp = APIRouter()


def _get_ai_conf_path() -> str:
    return configService.get_ai_conf_path()


def _ensure_parent_dir(path: str) -> None:
    parent = os.path.dirname(path)
    if parent:
        os.makedirs(parent, exist_ok=True)


def _normalize_ai_conf(conf: Any) -> Dict[str, Any]:
    if not isinstance(conf, dict):
        conf = {}

    ocrs = conf.get("ocrs")
    models = conf.get("models")
    knowledge_bases = conf.get("knowledgeBases")

    conf["ocrs"] = ocrs if isinstance(ocrs, list) else []
    conf["models"] = models if isinstance(models, list) else []
    conf["knowledgeBases"] = knowledge_bases if isinstance(knowledge_bases, list) else []
    return conf


def _read_ai_conf_raw() -> Dict[str, Any]:
    path = _get_ai_conf_path()
    try:
        return fileService.read_json_to_dict(path)
    except FileNotFoundError:
        return {}
    except Exception:
        return {}


def _write_ai_conf(conf: Dict[str, Any]) -> None:
    path = _get_ai_conf_path()
    _ensure_parent_dir(path)
    fileService.write_json(path, conf)


def _get_kb_root_path() -> str:
    return configService.get_kb_dbs_path()


def iso_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def normalize_kb_item(item: Dict[str, Any]) -> Dict[str, Any]:
    n = dict(item or {})
    if not n.get("visibility"):
        n["visibility"] = "local"
    if not n.get("status"):
        n["status"] = "ready"

    storage = n.get("storage") if isinstance(n.get("storage"), dict) else {}
    storage_type = storage.get("type") or "vector"
    storage["type"] = storage_type
    if not storage.get("indexName"):
        storage["indexName"] = str(n.get("id") or "")
    if not storage.get("path"):
        kb_id = str(n.get("id") or "")
        storage["path"] = os.path.join(_get_kb_root_path(), kb_id) if kb_id else _get_kb_root_path()
    n["storage"] = storage

    embedding = n.get("embedding") if isinstance(n.get("embedding"), dict) else {}
    n["embedding"] = embedding
    return n


def _load_conf() -> Dict[str, Any]:
    conf = _normalize_ai_conf(_read_ai_conf_raw())
    conf["knowledgeBases"] = [
        normalize_kb_item(k) for k in conf.get("knowledgeBases", []) if isinstance(k, dict)
    ]
    return conf


def _save_conf(conf: Dict[str, Any]) -> None:
    conf = _normalize_ai_conf(conf)
    conf["knowledgeBases"] = [
        normalize_kb_item(k) for k in conf.get("knowledgeBases", []) if isinstance(k, dict)
    ]
    _write_ai_conf(conf)


def _kb_find_by_id(conf: Dict[str, Any], kb_id: str) -> Optional[Dict[str, Any]]:
    for k in conf.get("knowledgeBases", []):
        if isinstance(k, dict) and k.get("id") == kb_id:
            return k
    return None


def _kb_storage_path(kb: Dict[str, Any]) -> str:
    storage = kb.get("storage") if isinstance(kb.get("storage"), dict) else {}
    p = str(storage.get("path") or "").strip()
    if p:
        return p
    kb_id = str(kb.get("id") or "").strip()
    return os.path.join(_get_kb_root_path(), kb_id) if kb_id else _get_kb_root_path()


def _kb_docs_root(kb: Dict[str, Any]) -> str:
    return os.path.join(_kb_storage_path(kb), "docs")


def _kb_vectors_db_path(kb: Dict[str, Any]) -> str:
    base = _kb_storage_path(kb)
    new_path = os.path.join(base, "kb_meta.db")
    if not os.path.exists(new_path):
        legacy_paths = [
            os.path.join(base, "kb_vectors.sqlite3"),
            os.path.join(base, "kb_meta.sqlite3"),
        ]
        for legacy in legacy_paths:
            if not os.path.exists(legacy):
                continue
            try:
                _ensure_parent_dir(new_path)
                os.replace(legacy, new_path)
            except Exception:
                try:
                    shutil.copy2(legacy, new_path)
                except Exception:
                    pass
            break
    return new_path


def _kb_chroma_path(kb: Dict[str, Any]) -> str:
    return os.path.join(_kb_storage_path(kb), "chroma")


def _run_local_script(
    script: str,
    func: str,
    args: Optional[List[Any]] = None,
    kwargs: Optional[Dict[str, Any]] = None,
) -> Any:
    resp = resident_process.execute_sync(script, func, args=args or [], kwargs=kwargs or {})
    if isinstance(resp, dict) and resp.get("status") == "success":
        return resp.get("result")
    if isinstance(resp, dict) and resp.get("error"):
        raise RuntimeError(str(resp.get("error")))
    raise RuntimeError("local script execution failed")


def _kb_chroma_collection_name() -> str:
    return "kb_chunks"


def _kb_chroma_ensure_collection(kb: Dict[str, Any]) -> None:
    path = _kb_chroma_path(kb)
    os.makedirs(path, exist_ok=True)
    _run_local_script(
        "chromadb_script.py",
        "get_or_create_collection",
        kwargs={"collection_name": _kb_chroma_collection_name(), "persist_directory": path},
    )


def _kb_chroma_delete(kb: Dict[str, Any], where: Optional[Dict[str, Any]] = None) -> None:
    path = _kb_chroma_path(kb)
    os.makedirs(path, exist_ok=True)
    _run_local_script(
        "chromadb_script.py",
        "delete",
        kwargs={
            "collection_name": _kb_chroma_collection_name(),
            "persist_directory": path,
            "where": where,
        },
    )


def _kb_chroma_add(
    kb: Dict[str, Any],
    ids: List[str],
    documents: List[str],
    embeddings: List[List[float]],
    metadatas: List[Dict[str, Any]],
) -> Dict[str, Any]:
    path = _kb_chroma_path(kb)
    os.makedirs(path, exist_ok=True)
    return _run_local_script(
        "chromadb_script.py",
        "add",
        kwargs={
            "collection_name": _kb_chroma_collection_name(),
            "persist_directory": path,
            "ids": ids,
            "documents": documents,
            "embeddings": embeddings,
            "metadatas": metadatas,
        },
    )


def _kb_chroma_query_embeddings(
    kb: Dict[str, Any],
    query_embeddings: List[List[float]],
    n_results: int,
    where: Optional[Dict[str, Any]] = None,
    include: Optional[List[str]] = None,
) -> Dict[str, Any]:
    path = _kb_chroma_path(kb)
    os.makedirs(path, exist_ok=True)
    return _run_local_script(
        "chromadb_script.py",
        "query_embeddings",
        kwargs={
            "collection_name": _kb_chroma_collection_name(),
            "persist_directory": path,
            "query_embeddings": query_embeddings,
            "n_results": int(n_results),
            "where": where,
            "include": include,
        },
    )


def _kb_db_connect(db_path: str) -> sqlite3.Connection:
    parent = os.path.dirname(db_path)
    if parent:
        os.makedirs(parent, exist_ok=True)
    conn = sqlite3.connect(db_path)
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA synchronous=NORMAL")
    return conn


def search_knowledge_base_passages(
    knowledge_base_ids: List[str],
    query_text: str,
    top_k: int = 5,
) -> Dict[str, Any]:
    kb_ids = [str(x).strip() for x in (knowledge_base_ids or []) if str(x).strip()]
    query = str(query_text or "").strip()
    k = int(top_k or 5)
    k = max(1, min(k, 50))
    if not kb_ids or not query:
        return {"passages": [], "raw": {"provider": "local_chroma", "items": []}}

    conf = _load_conf()
    passages: List[Dict[str, Any]] = []
    errors: List[str] = []
    for kb_id in kb_ids:
        kb = _kb_find_by_id(conf, kb_id)
        if not kb:
            errors.append(f"知识库不存在: {kb_id}")
            continue

        embedding = kb.get("embedding") if isinstance(kb.get("embedding"), dict) else {}
        embed_model_id = str(embedding.get("modelId") or "").strip()
        model = _get_model_by_id(conf, embed_model_id) if embed_model_id else None
        if not model:
            errors.append(f"知识库 {kb_id} Embedding模型未配置")
            continue

        vec = _embed_texts_openai_compat(model, [query])[0]
        q = _kb_chroma_query_embeddings(
            kb,
            query_embeddings=[vec],
            n_results=k,
            where={"kb_id": kb_id},
            include=["documents", "metadatas", "distances"],
        )
        docs = q.get("documents") if isinstance(q, dict) else None
        metas = q.get("metadatas") if isinstance(q, dict) else None
        dists = q.get("distances") if isinstance(q, dict) else None
        docs0 = docs[0] if isinstance(docs, list) and docs else []
        metas0 = metas[0] if isinstance(metas, list) and metas else []
        dists0 = dists[0] if isinstance(dists, list) and dists else []

        for idx, doc in enumerate(docs0):
            meta = metas0[idx] if idx < len(metas0) and isinstance(metas0[idx], dict) else {}
            dist = dists0[idx] if idx < len(dists0) else None
            chunk_index = meta.get("chunk_index")
            chunk_id = "" if chunk_index is None else str(chunk_index)
            doc_id = meta.get("doc_id")
            passage: Dict[str, Any] = {
                "knowledgeBaseId": kb_id,
                "text": "" if doc is None else str(doc),
                "distance": dist,
                "source": {"docId": doc_id, "chunkId": chunk_id},
            }
            passages.append(passage)

    if errors and not passages:
        raise RuntimeError("; ".join(errors))

    return {
        "passages": passages,
        "raw": {"provider": "local_chroma", "items": passages, "errors": errors},
    }


def _kb_db_init(conn: sqlite3.Connection) -> None:
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS kb_documents (
            id TEXT PRIMARY KEY,
            kb_id TEXT NOT NULL,
            file_name TEXT NOT NULL,
            storage_path TEXT NOT NULL,
            mime_type TEXT,
            file_size INTEGER,
            status TEXT,
            error TEXT,
            created_at TEXT,
            updated_at TEXT,
            chunk_count INTEGER,
            embedding_model_id TEXT
        )
        """
    )
    conn.commit()


def _kb_doc_row_to_dict(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        "id": row[0],
        "kbId": row[1],
        "fileName": row[2],
        "mimeType": row[3],
        "fileSize": row[4],
        "status": row[5],
        "error": row[6],
        "createdAt": row[7],
        "updatedAt": row[8],
        "chunkCount": row[9],
        "embeddingModelId": row[10],
    }


def _read_text_file(path: str) -> str:
    for enc in ("utf-8", "utf-8-sig", "gb18030"):
        try:
            with open(path, "r", encoding=enc) as f:
                return f.read()
        except Exception:
            continue
    with open(path, "rb") as f:
        return f.read().decode("utf-8", errors="ignore")


def _extract_text_from_file(path: str) -> str:
    ext = os.path.splitext(path)[1].lower()
    if ext in (".txt", ".md", ".json", ".csv", ".log"):
        return _read_text_file(path)

    if ext in (".xlsx", ".xlsm", ".xls"):
        import pandas as pd

        xls = pd.ExcelFile(path)
        parts: List[str] = []
        for sheet in xls.sheet_names:
            df = xls.parse(sheet)
            parts.append(f"[{sheet}]")
            parts.append(df.fillna("").to_csv(index=False, sep="\t"))
        return "\n".join(parts)

    if ext == ".pdf":
        from pypdf import PdfReader

        reader = PdfReader(path)
        parts = []
        for page in reader.pages:
            parts.append(page.extract_text() or "")
        return "\n".join(parts)

    if ext in (".docx",):
        from docx import Document

        doc = Document(path)
        return "\n".join((p.text or "") for p in doc.paragraphs)

    if ext in (".pptx",):
        from pptx import Presentation

        prs = Presentation(path)
        parts = []
        for slide in prs.slides:
            for shape in slide.shapes:
                text = getattr(shape, "text", None)
                if text:
                    parts.append(str(text))
        return "\n".join(parts)

    raise ValueError(f"不支持的文件类型: {ext or 'unknown'}")


def _normalize_whitespace(text: str) -> str:
    return " ".join((text or "").replace("\r", "\n").split())


def _chunk_text(text: str, chunk_size: int, chunk_overlap: int) -> List[str]:
    t = _normalize_whitespace(text)
    if not t:
        return []
    size = max(int(chunk_size or 800), 1)
    overlap = max(int(chunk_overlap or 0), 0)
    if overlap >= size:
        overlap = max(size - 1, 0)
    step = max(size - overlap, 1)
    chunks: List[str] = []
    i = 0
    while i < len(t):
        chunks.append(t[i : i + size])
        i += step
    return chunks


def _is_ark_base_url(base_url: str) -> bool:
    u = (base_url or "").strip().lower()
    return "ark.cn-beijing.volces.com/api/v3" in u or "volces.com/api/v3" in u


def _safe_json_preview(obj: Any) -> str:
    try:
        s = json.dumps(obj, ensure_ascii=False)
    except Exception:
        s = str(obj)
    s = (s or "").strip()
    if len(s) > 800:
        return s[:800] + "…"
    return s


def _extract_api_error_message(data: Any) -> Optional[str]:
    if not isinstance(data, dict):
        return None
    err = data.get("error")
    if isinstance(err, dict):
        msg = err.get("message")
        if msg:
            return str(msg)
        return _safe_json_preview(err)
    if err is not None:
        return _safe_json_preview(err)
    return None


def _strip_embeddings_suffix(url: str) -> str:
    u = (url or "").strip().rstrip("/")
    lower = u.lower()
    if lower.endswith("/embeddings/multimodal"):
        return u[: -len("/embeddings/multimodal")].rstrip("/")
    if lower.endswith("/embeddings"):
        return u[: -len("/embeddings")].rstrip("/")
    return u


def _pick_embedding_endpoint(base_url: str, model_name: str) -> List[str]:
    url = (base_url or "").strip().rstrip("/")
    if not url:
        return []
    lower = url.lower()
    if lower.endswith("/embeddings/multimodal"):
        base = _strip_embeddings_suffix(url)
        return [url, f"{base}/embeddings"]
    if lower.endswith("/embeddings"):
        base = _strip_embeddings_suffix(url)
        return [url, f"{base}/embeddings/multimodal"]

    if _is_ark_base_url(url):
        prefer_mm = "vision" in (model_name or "").lower() or "multimodal" in (model_name or "").lower()
        if prefer_mm:
            return [f"{url}/embeddings/multimodal", f"{url}/embeddings"]
        return [f"{url}/embeddings", f"{url}/embeddings/multimodal"]

    if url.endswith("/v1"):
        return [f"{url}/embeddings"]
    return [f"{url}/v1/embeddings", f"{url}/embeddings"]


def _embed_texts_openai_compat(model: Dict[str, Any], inputs: List[str]) -> List[List[float]]:
    base_url = str(model.get("url") or "").strip()
    api_key = str(model.get("apiKey") or "").strip()
    model_name = str(model.get("model") or model.get("name") or "").strip()
    if not base_url:
        raise ValueError("Embedding 模型 url 为空")
    if not model_name:
        raise ValueError("Embedding 模型 model 为空")

    custom_params = model.get("customParams")
    provider_tag = ""
    if isinstance(custom_params, dict):
        provider_tag = str(custom_params.get("provider") or "").strip().lower()
    use_ark = provider_tag in {"volc_ark", "ark"} or _is_ark_base_url(base_url)
    if use_ark and not api_key:
        api_key = str(os.getenv("ARK_API_KEY") or "").strip()

    endpoints = _pick_embedding_endpoint(base_url, model_name)
    headers = {"Content-Type": "application/json"}
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"

    last_err: Optional[Exception] = None
    for endpoint in endpoints:
        try:
            lower_ep = endpoint.lower()
            if lower_ep.endswith("/embeddings/multimodal"):
                vectors: List[List[float]] = []
                for txt in inputs:
                    resp = requests.post(
                        endpoint,
                        headers=headers,
                        json={"model": model_name, "input": [{"type": "text", "text": txt}]},
                        timeout=60,
                    )
                    if not resp.ok:
                        try:
                            err_json = resp.json()
                            err = err_json.get("error") if isinstance(err_json, dict) else None
                            msg = err.get("message") if isinstance(err, dict) else None
                            raise ValueError(msg or resp.text or f"HTTP {resp.status_code}")
                        except Exception as inner:
                            raise ValueError(str(inner) or resp.text or f"HTTP {resp.status_code}")
                    data = resp.json()

                    err_msg = _extract_api_error_message(data)
                    if err_msg:
                        raise ValueError(err_msg)

                    items: Any = data.get("data") if isinstance(data, dict) else None
                    first: Any = None
                    if isinstance(items, list) and items:
                        first = items[0]
                    elif isinstance(items, dict):
                        first = items
                    elif isinstance(data, dict) and data.get("embedding") is not None:
                        first = data

                    first_dict = first if isinstance(first, dict) else {}
                    emb = first_dict.get("embedding") or first_dict.get("vector") or first_dict.get("data")
                    if not isinstance(emb, list):
                        raise ValueError(f"Embedding 响应格式错误: {_safe_json_preview(data)}")
                    vectors.append([float(x) for x in emb])
                if len(vectors) != len(inputs):
                    raise ValueError("Embedding 数量不匹配")
                return vectors

            resp = requests.post(
                endpoint,
                headers=headers,
                json={"model": model_name, "input": inputs},
                timeout=60,
            )
            if not resp.ok:
                try:
                    err_json = resp.json()
                    err = err_json.get("error") if isinstance(err_json, dict) else None
                    msg = err.get("message") if isinstance(err, dict) else None
                    raise ValueError(msg or resp.text or f"HTTP {resp.status_code}")
                except Exception as inner:
                    raise ValueError(str(inner) or resp.text or f"HTTP {resp.status_code}")

            data = resp.json()
            err_msg = _extract_api_error_message(data)
            if err_msg:
                raise ValueError(err_msg)

            items: Any = data.get("data") if isinstance(data, dict) else None
            if isinstance(items, dict):
                items = [items]
            if not isinstance(items, list):
                if isinstance(data, dict) and data.get("embedding") is not None:
                    items = [data]
                else:
                    raise ValueError(f"Embedding 响应格式错误: {_safe_json_preview(data)}")
            vectors: List[List[float]] = []
            for it in items:
                item = it if isinstance(it, dict) else {}
                emb = item.get("embedding") or item.get("vector") or item.get("data")
                if not isinstance(emb, list):
                    raise ValueError(f"Embedding 响应格式错误: {_safe_json_preview(data)}")
                vectors.append([float(x) for x in emb])
            if len(vectors) != len(inputs):
                raise ValueError("Embedding 数量不匹配")
            return vectors
        except Exception as e:
            last_err = e
            continue
    if last_err:
        raise last_err
    raise ValueError("Embedding 请求失败")


def _get_model_by_id(conf: Dict[str, Any], model_id: str) -> Optional[Dict[str, Any]]:
    for m in conf.get("models", []):
        if isinstance(m, dict) and m.get("id") == model_id:
            return m
    return None


def _kb_doc_folder(kb: Dict[str, Any], doc_id: str) -> str:
    return os.path.join(_kb_docs_root(kb), doc_id)


def _kb_delete_doc_files(kb: Dict[str, Any], doc_id: str) -> None:
    folder = _kb_doc_folder(kb, doc_id)
    if not os.path.isdir(folder):
        return
    for root, dirs, files in os.walk(folder, topdown=False):
        for name in files:
            try:
                os.remove(os.path.join(root, name))
            except Exception:
                pass
        for name in dirs:
            try:
                os.rmdir(os.path.join(root, name))
            except Exception:
                pass
    try:
        os.rmdir(folder)
    except Exception:
        pass


def _kb_update_doc_status(conn: sqlite3.Connection, doc_id: str, status: str, error: Optional[str]) -> None:
    now = iso_now()
    conn.execute(
        "UPDATE kb_documents SET status=?, error=?, updated_at=? WHERE id=?",
        (status, error, now, doc_id),
    )
    conn.commit()


def _kb_reset_doc_for_reindex(conn: sqlite3.Connection, doc_id: str) -> None:
    now = iso_now()
    conn.execute(
        "UPDATE kb_documents SET status=?, error=?, updated_at=?, chunk_count=?, embedding_model_id=? WHERE id=?",
        ("queued", None, now, 0, None, doc_id),
    )
    conn.commit()


def _process_kb_doc(kb_id: str, doc_id: str) -> None:
    conf = _load_conf()
    kb = _kb_find_by_id(conf, kb_id)
    if not kb:
        return

    db_path = _kb_vectors_db_path(kb)
    conn = _kb_db_connect(db_path)
    try:
        _kb_db_init(conn)
        row = conn.execute(
            "SELECT storage_path FROM kb_documents WHERE id=? AND kb_id=?",
            (doc_id, kb_id),
        ).fetchone()
        if not row:
            return
        file_path = str(row[0] or "")
        if not file_path or not os.path.exists(file_path):
            _kb_update_doc_status(conn, doc_id, "error", "文件不存在")
            return

        _kb_update_doc_status(conn, doc_id, "processing", None)

        text = _extract_text_from_file(file_path)
        if not _normalize_whitespace(text):
            _kb_update_doc_status(conn, doc_id, "error", "未提取到文本")
            return

        chunking = kb.get("chunking") if isinstance(kb.get("chunking"), dict) else {}
        chunk_size = int(chunking.get("chunkSize") or 800)
        chunk_overlap = int(chunking.get("chunkOverlap") or 100)
        chunks = _chunk_text(text, chunk_size, chunk_overlap)
        if not chunks:
            _kb_update_doc_status(conn, doc_id, "error", "未生成切分片段")
            return

        embedding = kb.get("embedding") if isinstance(kb.get("embedding"), dict) else {}
        embed_model_id = str(embedding.get("modelId") or "").strip()
        model = _get_model_by_id(conf, embed_model_id) if embed_model_id else None
        if not model:
            _kb_update_doc_status(conn, doc_id, "error", "Embedding模型未配置")
            return

        batch_size = int(embedding.get("batchSize") or 16)
        batch_size = max(min(batch_size, 128), 1)

        try:
            _kb_chroma_delete(kb, where={"doc_id": doc_id})
        except Exception:
            pass

        created_at = iso_now()
        inserted = 0
        for i in range(0, len(chunks), batch_size):
            batch = chunks[i : i + batch_size]
            vectors = _embed_texts_openai_compat(model, batch)
            ids: List[str] = []
            metadatas: List[Dict[str, Any]] = []
            embeddings: List[List[float]] = []
            docs: List[str] = []
            for j, (txt, vec) in enumerate(zip(batch, vectors)):
                ids.append(idUtils.new())
                docs.append(txt)
                embeddings.append(vec)
                metadatas.append(
                    {
                        "kb_id": kb_id,
                        "doc_id": doc_id,
                        "chunk_index": i + j,
                        "created_at": created_at,
                        "embedding_model_id": embed_model_id,
                    }
                )
            if ids:
                _kb_chroma_add(kb, ids=ids, documents=docs, embeddings=embeddings, metadatas=metadatas)
                inserted += len(ids)
        conn.execute(
            "UPDATE kb_documents SET status=?, error=?, updated_at=?, chunk_count=?, embedding_model_id=? WHERE id=?",
            ("ready", None, iso_now(), inserted, embed_model_id, doc_id),
        )
        conn.commit()
    except Exception as e:
        try:
            _kb_update_doc_status(conn, doc_id, "error", str(e))
        except Exception:
            pass
    finally:
        conn.close()


@knowledgeBaseApp.get("/getKnowledgeBases", response_model=Resp)
def get_knowledge_bases():
    conf = _load_conf()
    kbs = [
        normalize_kb_item(k) for k in conf.get("knowledgeBases", []) if isinstance(k, dict)
    ]
    return Resp.ok(kbs)


@knowledgeBaseApp.post("/addKnowledgeBase", response_model=Resp)
def add_knowledge_base(input: Ai.KnowledgeBaseItem):
    conf = _load_conf()
    kbs: List[Dict[str, Any]] = conf.get("knowledgeBases", [])

    if any(k.get("id") == input.id for k in kbs):
        return Resp.fail("知识库已存在")

    item = input.model_dump()
    if idUtils.isNew(item.get("id", "")):
        item["id"] = idUtils.new()

    item = normalize_kb_item(item)
    item["createdAt"] = item.get("createdAt") or iso_now()
    item["updatedAt"] = iso_now()

    kbs.append(item)
    conf["knowledgeBases"] = kbs
    _save_conf(conf)
    return Resp.ok(item)


@knowledgeBaseApp.post("/editKnowledgeBase", response_model=Resp)
def edit_knowledge_base(input: Ai.KnowledgeBaseItem):
    conf = _load_conf()
    kbs: List[Dict[str, Any]] = conf.get("knowledgeBases", [])

    item = next((k for k in kbs if k.get("id") == input.id), None)
    if not item:
        return Resp.fail("知识库不存在")

    next_item = normalize_kb_item(input.model_dump())
    next_item["createdAt"] = item.get("createdAt") or next_item.get("createdAt") or iso_now()
    next_item["updatedAt"] = iso_now()

    for k, v in next_item.items():
        item[k] = v

    conf["knowledgeBases"] = kbs
    _save_conf(conf)
    return Resp.ok(item)


@knowledgeBaseApp.post("/deleteKnowledgeBase", response_model=Resp)
def delete_knowledge_base(input: Ai.IdInput):
    conf = _load_conf()
    kbs: List[Dict[str, Any]] = conf.get("knowledgeBases", [])
    existed = next((k for k in kbs if k.get("id") == input.id), None)
    if not existed:
        return Resp.fail("知识库不存在")
    kbs = [k for k in kbs if k.get("id") != input.id]
    conf["knowledgeBases"] = kbs
    _save_conf(conf)
    return Resp.ok()


@knowledgeBaseApp.post("/reorderKnowledgeBases", response_model=Resp)
def reorder_knowledge_bases(input: Ai.IdListInput):
    conf = _load_conf()
    kbs: List[Dict[str, Any]] = conf.get("knowledgeBases", [])
    id_map = {k.get("id"): k for k in kbs}
    new_kbs = []
    for id in input.ids:
        if id in id_map:
            new_kbs.append(id_map[id])
            del id_map[id]
    for k in kbs:
        if k.get("id") in id_map:
            new_kbs.append(k)
    conf["knowledgeBases"] = new_kbs
    _save_conf(conf)
    return Resp.ok()


@knowledgeBaseApp.post("/getKnowledgeBaseDocs", response_model=Resp)
def get_kb_docs(input: Ai.KnowledgeBaseDocListInput):
    kb_id = (input.kbId or "").strip()
    if not kb_id:
        return Resp.fail("知识库不存在")

    conf = _load_conf()
    kb = _kb_find_by_id(conf, kb_id)
    if not kb:
        return Resp.fail("知识库不存在")

    db_path = _kb_vectors_db_path(kb)
    conn = _kb_db_connect(db_path)
    conn.row_factory = sqlite3.Row
    try:
        _kb_db_init(conn)
        rows = conn.execute(
            """
            SELECT id, kb_id, file_name, mime_type, file_size, status, error,
                   created_at, updated_at, chunk_count, embedding_model_id
            FROM kb_documents
            WHERE kb_id=?
            ORDER BY created_at DESC
            """,
            (kb_id,),
        ).fetchall()
        return Resp.ok([_kb_doc_row_to_dict(r) for r in rows])
    finally:
        conn.close()


@knowledgeBaseApp.post("/uploadKnowledgeBaseDoc", response_model=Resp)
async def upload_kb_doc(
    background_tasks: BackgroundTasks,
    kbId: str = Form(...),
    file: UploadFile = File(...),
):
    kb_id = (kbId or "").strip()
    if not kb_id:
        return Resp.fail("知识库不存在")
    if not file or not file.filename:
        return Resp.fail("上传失败")

    conf = _load_conf()
    kb = _kb_find_by_id(conf, kb_id)
    if not kb:
        return Resp.fail("知识库不存在")

    content = await file.read()
    if not content:
        return Resp.fail("上传失败")

    doc_id = idUtils.new()
    safe_name = os.path.basename(str(file.filename))
    if not safe_name:
        safe_name = "file"

    doc_folder = _kb_doc_folder(kb, doc_id)
    os.makedirs(doc_folder, exist_ok=True)
    storage_path = os.path.join(doc_folder, safe_name)
    with open(storage_path, "wb") as f:
        f.write(content)

    mime_type = file.content_type or mimetypes.guess_type(safe_name)[0] or ""
    file_size = len(content)
    now = iso_now()

    db_path = _kb_vectors_db_path(kb)
    conn = _kb_db_connect(db_path)
    try:
        _kb_db_init(conn)
        conn.execute(
            """
            INSERT INTO kb_documents
              (id, kb_id, file_name, storage_path, mime_type, file_size, status, error, created_at, updated_at, chunk_count, embedding_model_id)
            VALUES
              (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                doc_id,
                kb_id,
                safe_name,
                storage_path,
                mime_type,
                file_size,
                "queued",
                None,
                now,
                now,
                0,
                None,
            ),
        )
        conn.commit()
    finally:
        conn.close()

    background_tasks.add_task(_process_kb_doc, kb_id, doc_id)

    return Resp.ok(
        {
            "id": doc_id,
            "kbId": kb_id,
            "fileName": safe_name,
            "mimeType": mime_type,
            "fileSize": file_size,
            "status": "queued",
            "error": None,
            "createdAt": now,
            "updatedAt": now,
            "chunkCount": 0,
            "embeddingModelId": None,
        }
    )


@knowledgeBaseApp.post("/deleteKnowledgeBaseDoc", response_model=Resp)
def delete_kb_doc(input: Ai.KnowledgeBaseDocIdInput):
    kb_id = (input.kbId or "").strip()
    doc_id = (input.docId or "").strip()
    if not kb_id or not doc_id:
        return Resp.fail("参数错误")

    conf = _load_conf()
    kb = _kb_find_by_id(conf, kb_id)
    if not kb:
        return Resp.fail("知识库不存在")

    db_path = _kb_vectors_db_path(kb)
    conn = _kb_db_connect(db_path)
    try:
        _kb_db_init(conn)
        existed = conn.execute(
            "SELECT id FROM kb_documents WHERE id=? AND kb_id=?",
            (doc_id, kb_id),
        ).fetchone()
        if not existed:
            return Resp.fail("文档不存在")

        try:
            _kb_chroma_delete(kb, where={"doc_id": doc_id})
        except Exception:
            pass
        conn.execute("DELETE FROM kb_documents WHERE id=? AND kb_id=?", (doc_id, kb_id))
        conn.commit()
    finally:
        conn.close()

    _kb_delete_doc_files(kb, doc_id)
    return Resp.ok()


@knowledgeBaseApp.post("/reindexKnowledgeBaseDoc", response_model=Resp)
def reindex_kb_doc(background_tasks: BackgroundTasks, input: Ai.KnowledgeBaseDocIdInput):
    kb_id = (input.kbId or "").strip()
    doc_id = (input.docId or "").strip()
    if not kb_id or not doc_id:
        return Resp.fail("参数错误")

    conf = _load_conf()
    kb = _kb_find_by_id(conf, kb_id)
    if not kb:
        return Resp.fail("知识库不存在")

    db_path = _kb_vectors_db_path(kb)
    conn = _kb_db_connect(db_path)
    try:
        _kb_db_init(conn)
        existed = conn.execute(
            "SELECT id, storage_path FROM kb_documents WHERE id=? AND kb_id=?",
            (doc_id, kb_id),
        ).fetchone()
        if not existed:
            return Resp.fail("文档不存在")

        storage_path = str(existed[1] or "")
        if not storage_path or not os.path.exists(storage_path):
            _kb_update_doc_status(conn, doc_id, "error", "文件不存在")
            return Resp.fail("文件不存在")

        embedding = kb.get("embedding") if isinstance(kb.get("embedding"), dict) else {}
        embed_model_id = str(embedding.get("modelId") or "").strip()
        model = _get_model_by_id(conf, embed_model_id) if embed_model_id else None
        if not model:
            _kb_update_doc_status(conn, doc_id, "error", "Embedding模型未配置")
            return Resp.fail("Embedding模型未配置")

        try:
            _embed_texts_openai_compat(model, ["ping"])
        except Exception as e:
            msg = f"Embedding模型不可用({embed_model_id}): {str(e)}"
            _kb_update_doc_status(conn, doc_id, "error", msg)
            return Resp.fail(msg)

        try:
            _kb_chroma_ensure_collection(kb)
        except Exception as e:
            _kb_update_doc_status(conn, doc_id, "error", str(e))
            return Resp.fail(str(e))

        _kb_reset_doc_for_reindex(conn, doc_id)
    finally:
        conn.close()

    background_tasks.add_task(_process_kb_doc, kb_id, doc_id)
    return Resp.ok()


@knowledgeBaseApp.get("/downloadKnowledgeBaseDoc")
def download_kb_doc(kbId: str, docId: str):
    kb_id = (kbId or "").strip()
    doc_id = (docId or "").strip()
    if not kb_id or not doc_id:
        raise HTTPException(status_code=404)

    conf = _load_conf()
    kb = _kb_find_by_id(conf, kb_id)
    if not kb:
        raise HTTPException(status_code=404)

    db_path = _kb_vectors_db_path(kb)
    conn = _kb_db_connect(db_path)
    conn.row_factory = sqlite3.Row
    try:
        _kb_db_init(conn)
        row = conn.execute(
            "SELECT file_name, storage_path, mime_type FROM kb_documents WHERE id=? AND kb_id=?",
            (doc_id, kb_id),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404)
        file_name = str(row[0] or "")
        storage_path = str(row[1] or "")
        mime_type = str(row[2] or "") or mimetypes.guess_type(file_name)[0] or "application/octet-stream"
    finally:
        conn.close()

    docs_root = os.path.abspath(_kb_docs_root(kb))
    target = os.path.abspath(storage_path)
    if not target or not os.path.exists(target):
        raise HTTPException(status_code=404)
    if os.path.commonpath([docs_root, target]) != docs_root:
        raise HTTPException(status_code=403)

    return FileResponse(target, media_type=mime_type, filename=file_name)
