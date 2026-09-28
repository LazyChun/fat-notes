from __future__ import annotations

import json
import os
import re
import time
from typing import Any, Dict, List, Optional, Tuple, TYPE_CHECKING

import pandas as pd

from .base import BaseNodeExecutor
from ..context.execution_context import ExecutionContext
from ..core.models import ExecutionStatus, NodeExecutionResult
from services.ocrService.ocrService import recognize_text
from locales import t as i18n_t

if TYPE_CHECKING:
    from c_types.Flow import Node


_MULTI_NEWLINE_PATTERN = re.compile(r"\n{3,}")


def _norm_str(v: Any) -> str:
    return "" if v is None else str(v).strip()


def _map_ocr_id_to_type(ocr_id: Optional[str]) -> Optional[str]:
    v = _norm_str(ocr_id).lower()
    if not v:
        return None
    if v in ("windows_ocr", "windows-ocr", "windows"):
        return "system"
    return v


def _to_int(value: Any, default: int) -> int:
    if value is None or isinstance(value, bool):
        return default
    try:
        return int(value)
    except Exception:
        return default


def _clean_text(text: str) -> str:
    s = (text or "").replace("\r\n", "\n").replace("\r", "\n")
    s = "\n".join(line.rstrip() for line in s.split("\n"))
    s = _MULTI_NEWLINE_PATTERN.sub("\n\n", s)
    return s.strip()


def _truncate_text(text: str, max_chars: int) -> Tuple[str, bool, int]:
    src = text or ""
    if max_chars <= 0:
        return src, False, len(src)
    if len(src) <= max_chars:
        return src, False, len(src)
    return src[:max_chars], True, len(src)


def _read_file_bytes(file_path: str, max_bytes: Optional[int]) -> bytes:
    if max_bytes is None or max_bytes <= 0:
        with open(file_path, "rb") as f:
            return f.read()
    with open(file_path, "rb") as f:
        return f.read(max_bytes)


def _read_text_file(file_path: str, max_bytes: Optional[int]) -> str:
    raw = _read_file_bytes(file_path, max_bytes=max_bytes)
    for enc in ("utf-8-sig", "utf-8", "gbk", "gb18030"):
        try:
            return raw.decode(enc)
        except Exception:
            continue
    return raw.decode("utf-8", errors="replace")


def _df_to_text(df: "pd.DataFrame") -> str:
    if df is None or df.empty:
        return ""
    safe_df = df.copy()
    safe_df.columns = [str(c) for c in safe_df.columns]
    return safe_df.to_csv(index=False).strip()


def _df_to_records(df: "pd.DataFrame", max_rows: int) -> List[Dict[str, Any]]:
    if df is None or df.empty:
        return []
    safe_df = df.copy()
    safe_df.columns = [str(c) for c in safe_df.columns]
    if max_rows > 0:
        safe_df = safe_df.head(max_rows)
    return safe_df.fillna("").to_dict(orient="records")


def _split_chunks(text: str, chunk_size: int, max_chunks: int) -> List[Dict[str, Any]]:
    if not text or chunk_size <= 0 or max_chunks <= 0:
        return []
    chunks: List[Dict[str, Any]] = []
    start = 0
    idx = 0
    while start < len(text) and idx < max_chunks:
        end = min(len(text), start + chunk_size)
        chunks.append({"index": idx, "text": text[start:end]})
        start = end
        idx += 1
    return chunks


class DocumentExtractorExecutor(BaseNodeExecutor):
    @property
    def node_type(self) -> str:
        return "documentExtractor"

    async def execute(self, node: "Node", context: ExecutionContext) -> NodeExecutionResult:
        resolved_inputs: Dict[str, Any] = {}
        try:
            started_at = time.time()
            resolved_inputs = self.prepare_inputs(node, context)

            inputs_by_name: Dict[str, Any] = {}
            for p in getattr(node, "inParams", None) or []:
                p_id = getattr(p, "id", None)
                p_name = getattr(p, "name", None)
                if not p_id or not p_name:
                    continue
                if p_id in resolved_inputs:
                    inputs_by_name[str(p_name)] = resolved_inputs[p_id]
            log_inputs = inputs_by_name if inputs_by_name else resolved_inputs

            file_path = (
                resolved_inputs.get("documentPath")
                or getattr(node, "documentPath", None)
                or resolved_inputs.get("filePath")
                or getattr(node, "filePath", None)
            )
            file_path = context.resolve_value(file_path)
            file_path = _norm_str(file_path)
            if not file_path:
                raise ValueError(i18n_t("errors.documentpath_is_required"))
            if not os.path.exists(file_path) or not os.path.isfile(file_path):
                raise FileNotFoundError(file_path)

            file_name = _norm_str(resolved_inputs.get("fileName")) or os.path.basename(file_path)
            ocr_id = _norm_str(resolved_inputs.get("ocrId") or getattr(node, "ocrId", None)) or None
            ocr_type = _norm_str(resolved_inputs.get("ocrType")) or _map_ocr_id_to_type(ocr_id) or "system"
            ocr_lang = _norm_str(resolved_inputs.get("ocrLang")) or None

            max_chars_raw = getattr(node, "maxChars", None)
            if max_chars_raw is None:
                max_chars_raw = resolved_inputs.get("maxChars")
            max_chars = _to_int(context.resolve_value(max_chars_raw), 5000)
            max_chars = max(1, min(max_chars, 200000))

            chunk_size = 2000
            max_chunks = 50

            ext = os.path.splitext(file_path)[1].lower()
            file_type = (ext[1:] if ext.startswith(".") else ext) or "unknown"

            meta: Dict[str, Any] = {
                "filePath": file_path,
                "documentPath": file_path,
                "fileName": file_name,
                "fileType": file_type,
            }
            if ocr_id:
                meta["ocrId"] = ocr_id

            raw: Dict[str, Any] = {}
            text = ""
            chunks: List[Dict[str, Any]] = []

            if ext in (".txt", ".md", ".log"):
                src = _read_text_file(file_path, max_bytes=None)
                text = _clean_text(src)
                raw = {"encoding": "auto"}
                meta["parser"] = "text"
            elif ext == ".json":
                src = _read_text_file(file_path, max_bytes=None)
                try:
                    obj = json.loads(src)
                    text = json.dumps(obj, ensure_ascii=False, indent=2)
                    raw = {"json": obj}
                except Exception:
                    text = _clean_text(src)
                    raw = {"json": None}
                meta["parser"] = "json"
            elif ext == ".csv":
                df = None
                for enc in ("utf-8-sig", "utf-8", "gbk", "gb18030"):
                    try:
                        df = pd.read_csv(
                            file_path,
                            dtype=str,
                            keep_default_na=False,
                            nrows=200,
                            encoding=enc,
                        )
                        raw["encoding"] = enc
                        break
                    except Exception:
                        continue
                if df is None:
                    df = pd.read_csv(file_path, dtype=str, keep_default_na=False, nrows=200)
                if df.shape[1] > 50:
                    df = df.iloc[:, :50]
                text = _df_to_text(df)
                raw["rows"] = _df_to_records(df, max_rows=200)
                meta["parser"] = "csv"
                meta["rows"] = int(df.shape[0])
                meta["cols"] = int(df.shape[1])
            elif ext in (".xlsx", ".xls"):
                xl = pd.ExcelFile(file_path)
                sheet_names = list(xl.sheet_names or [])[:5]
                sheets_raw: List[Dict[str, Any]] = []
                parts: List[str] = []
                for name in sheet_names:
                    df = xl.parse(name, nrows=200, dtype=str, keep_default_na=False)
                    if df.shape[1] > 50:
                        df = df.iloc[:, :50]
                    sheet_text = _df_to_text(df)
                    if sheet_text:
                        parts.append(f"[{name}]\n{sheet_text}")
                    sheets_raw.append(
                        {
                            "name": str(name),
                            "rows": int(df.shape[0]),
                            "cols": int(df.shape[1]),
                            "data": _df_to_records(df, max_rows=200),
                        }
                    )
                text = _clean_text("\n\n".join(parts))
                raw = {"sheets": sheets_raw}
                meta["parser"] = "excel"
                meta["sheets"] = [s.get("name") for s in sheets_raw]
            elif ext in (".png", ".jpg", ".jpeg", ".bmp", ".gif", ".tiff", ".tif", ".webp"):
                image_bytes = _read_file_bytes(file_path, max_bytes=None)
                engine_used, result = await recognize_text(image_bytes, ocr_type, ocr_lang)
                text = _clean_text(_norm_str(result.get("text")))
                raw = {"engineUsed": engine_used, "result": result}
                meta["parser"] = "ocr"
                meta["ocrEngine"] = engine_used
            elif ext == ".pdf":
                from pypdf import PdfReader

                reader = PdfReader(file_path)
                parts: List[str] = []
                for i, page in enumerate(reader.pages):
                    page_text = _norm_str(page.extract_text())
                    if page_text:
                        parts.append(f"[Page {i + 1}]\n{page_text}")
                text = _clean_text("\n\n".join(parts))
                raw = {"pages": len(reader.pages)}
                meta["parser"] = "pdf"
            elif ext == ".docx":
                from docx import Document

                doc = Document(file_path)
                parts: List[str] = []
                for p in doc.paragraphs:
                    t = _norm_str(getattr(p, "text", None))
                    if t:
                        parts.append(t)
                for table in doc.tables:
                    for row in table.rows:
                        row_texts: List[str] = []
                        for cell in row.cells:
                            t = _norm_str(getattr(cell, "text", None))
                            if t:
                                row_texts.append(t)
                        if row_texts:
                            parts.append("\t".join(row_texts))

                text = _clean_text("\n".join(parts))
                raw = {"paragraphs": len(doc.paragraphs), "tables": len(doc.tables)}
                meta["parser"] = "docx"
            else:
                raise ValueError(i18n_t("errors.unsupported_file_type", detail=ext or file_type))

            text, truncated, original_chars = _truncate_text(text, max_chars)
            text = _clean_text(text)
            chunks = _split_chunks(text, chunk_size=chunk_size, max_chunks=max_chunks)
            meta["truncated"] = truncated
            meta["originalChars"] = original_chars

            duration_ms = int((time.time() - started_at) * 1000)
            result = {
                "text": text,
                "meta": meta,
                "chunks": chunks,
                "raw": raw,
                "time_used(ms)": duration_ms,
            }
            outputs = self.build_outputs(node, result)
            return NodeExecutionResult(
                status=ExecutionStatus.SUCCESS,
                outputs=outputs,
                inputs=log_inputs,
            )
        except Exception as e:
            return self.handle_error(e, node, context, resolved_inputs)
