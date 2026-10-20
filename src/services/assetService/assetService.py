import os
import json
import uuid
import time
import shutil
import sqlite3
import threading
import mimetypes
from typing import Dict, List, Optional
from fastapi import APIRouter, HTTPException, UploadFile, File, Form
from fastapi.responses import FileResponse
from pydantic import BaseModel
from services import configService
from services.searchService.pinyinMatch import looks_like_latin_query, pinyin_hit
from d_types.AssetInput import CategoryInput, AssetListQuery, AssetUpdateInput, CategoryConfig, AssetMeta, AssetDeleteInput, AssetRenameInput, AssetMoveInput, PasteInput, NewFolderInput
from d_types.Resp import Resp
from locales import t as i18n_t

try:
    from watchdog.events import FileSystemEvent, FileSystemEventHandler
    from watchdog.observers import Observer
    WATCHDOG_AVAILABLE = True
except ImportError:
    FileSystemEvent = object
    FileSystemEventHandler = object
    Observer = None
    WATCHDOG_AVAILABLE = False

assetApp = APIRouter()
_asset_sync_lock = threading.RLock()
_asset_revision_lock = threading.Lock()
_asset_global_revision = 0
_asset_category_revisions: Dict[str, int] = {}

def _guess_file_type(file_path: str) -> str:
    guessed_type, _ = mimetypes.guess_type(file_path)
    return guessed_type or "unknown"

def _get_search_root_dir() -> str:
    install_root = os.path.dirname(configService.get_extensions_path())
    path = os.path.normpath(os.path.join(install_root, "fatSearch"))
    os.makedirs(path, exist_ok=True)
    return path

def _get_assets_db_path() -> str:
    return os.path.normpath(os.path.join(_get_search_root_dir(), "assets.db"))

def _init_db():
    db_path = _get_assets_db_path()
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS asset_index (
            guid VARCHAR PRIMARY KEY,
            file_name VARCHAR NOT NULL,
            file_path VARCHAR NOT NULL,
            file_size INTEGER,
            file_type VARCHAR,
            description TEXT,
            category_id VARCHAR,
            category_path VARCHAR,
            duration REAL,
            tags VARCHAR,
            meta_data TEXT,
            created_at INTEGER,
            updated_at INTEGER
        )
    ''')
    conn.commit()
    conn.close()

_init_db()

def _get_categories_config() -> dict:
    conf_path = configService.get_assets_conf_path()
    if not os.path.exists(conf_path):
        return {"categories": []}
    with open(conf_path, 'r', encoding='utf-8') as f:
        try:
            return json.load(f)
        except json.JSONDecodeError:
            return {"categories": []}

def _save_categories_config(data: dict):
    conf_path = configService.get_assets_conf_path()
    os.makedirs(os.path.dirname(conf_path), exist_ok=True)
    with open(conf_path, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

def _get_categories() -> List[dict]:
    return _get_categories_config().get("categories", [])

def _get_category_by_id(category_id: Optional[str]) -> Optional[dict]:
    if not category_id:
        return None
    for category in _get_categories():
        if category.get("id") == category_id:
            return category
    return None

def _get_category_target_folders(category: dict) -> List[str]:
    folders: List[str] = []
    single_folder = category.get("target_folder")
    if isinstance(single_folder, str) and single_folder.strip():
        folders.append(os.path.normpath(single_folder.strip()))
    multi_folders = category.get("target_folders")
    if isinstance(multi_folders, list):
        for folder in multi_folders:
            if isinstance(folder, str) and folder.strip():
                folders.append(os.path.normpath(folder.strip()))
    return list(dict.fromkeys(folders))

def _is_path_within_root(path: str, root_path: str) -> bool:
    try:
        normalized_path = os.path.abspath(os.path.normpath(path))
        normalized_root = os.path.abspath(os.path.normpath(root_path))
        return os.path.commonpath([normalized_root, normalized_path]) == normalized_root
    except Exception:
        return False

def _resolve_target_folder(category_id: Optional[str], requested_target_folder: Optional[str], allow_first_root_fallback: bool = True) -> Optional[str]:
    category = _get_category_by_id(category_id)
    if not category:
        return None

    folders = _get_category_target_folders(category)
    if not folders:
        return None

    if requested_target_folder and requested_target_folder.strip():
        normalized_target = os.path.abspath(os.path.normpath(requested_target_folder.strip()))
        for root_path in folders:
            if _is_path_within_root(normalized_target, root_path):
                return normalized_target
        return None

    if len(folders) == 1 or allow_first_root_fallback:
        return os.path.abspath(os.path.normpath(folders[0]))

    return None

def _get_asset_revision(category_id: Optional[str] = None) -> int:
    with _asset_revision_lock:
        if category_id:
            return _asset_category_revisions.get(category_id, 0)
        return _asset_global_revision

def _bump_asset_revision(category_ids: List[str]) -> int:
    global _asset_global_revision
    valid_ids = [category_id for category_id in category_ids if category_id]
    with _asset_revision_lock:
        _asset_global_revision += 1
        next_revision = _asset_global_revision
        for category_id in valid_ids:
            _asset_category_revisions[category_id] = next_revision
        return next_revision

def _read_meta(folder_path: str) -> dict:
    # Use folder_name.meta to avoid .meta which might be hidden on some OS but .meta is fine too
    # The design says a.meta in folder a/
    # Let's use `.meta` in the folder to store metadata for all files in that folder
    meta_path = os.path.join(folder_path, ".meta")
    if not os.path.exists(meta_path):
        return {"version": "1.0", "assets": {}}
    try:
        with open(meta_path, 'r', encoding='utf-8') as f:
            return json.load(f)
    except:
        return {"version": "1.0", "assets": {}}

def _write_meta(folder_path: str, data: dict):
    meta_path = os.path.join(folder_path, ".meta")
    payload = json.dumps(data, ensure_ascii=False, indent=2)
    if os.path.exists(meta_path):
        try:
            with open(meta_path, 'r', encoding='utf-8') as f:
                if f.read() == payload:
                    return
        except:
            pass
    with open(meta_path, 'w', encoding='utf-8') as f:
        f.write(payload)

def _sync_category_folders(category: dict) -> int:
    category_id = category.get("id")
    folders = _get_category_target_folders(category)
    if not category_id or not folders:
        return _get_asset_revision(category_id)

    with _asset_sync_lock:
        conn = sqlite3.connect(_get_assets_db_path())
        try:
            for folder_path in folders:
                os.makedirs(folder_path, exist_ok=True)
                _sync_folder(folder_path, category_id, conn)
            conn.commit()
        finally:
            conn.close()
    return _bump_asset_revision([category_id])

def _sync_all_categories() -> int:
    categories = _get_categories()
    if not categories:
        return _get_asset_revision()

    synced_ids: List[str] = []
    with _asset_sync_lock:
        conn = sqlite3.connect(_get_assets_db_path())
        try:
            for cat in categories:
                cat_id = cat.get("id")
                for folder in _get_category_target_folders(cat):
                    _sync_folder(folder, cat_id, conn)
                if cat_id:
                    synced_ids.append(cat_id)
            conn.commit()
        finally:
            conn.close()
    return _bump_asset_revision(synced_ids)

def _should_ignore_file(path: Optional[str]) -> bool:
    if not path:
        return True
    base_name = os.path.basename(path).lower()
    return base_name in {".meta", "thumbs.db", ".ds_store", "desktop.ini"}

class _AssetFolderEventHandler(FileSystemEventHandler):
    def __init__(self, manager: "_AssetWatcherManager"):
        self._manager = manager

    def on_any_event(self, event: FileSystemEvent):
        if getattr(event, "event_type", "") in {"opened", "closed"}:
            return

        paths = [getattr(event, "src_path", None), getattr(event, "dest_path", None)]
        for path in paths:
            if _should_ignore_file(path):
                continue
            self._manager.schedule_sync_for_path(path)

class _AssetWatcherManager:
    def __init__(self):
        self._lock = threading.RLock()
        self._observer: Optional[Observer] = None
        self._watches: Dict[str, object] = {}
        self._path_to_category: Dict[str, str] = {}
        self._pending_timers: Dict[str, threading.Timer] = {}
        self._handler = _AssetFolderEventHandler(self) if WATCHDOG_AVAILABLE else None

    def start(self):
        if not WATCHDOG_AVAILABLE:
            print("asset watcher disabled: watchdog is not installed")
            return
        with self._lock:
            if self._observer and self._observer.is_alive():
                return
            self._observer = Observer()
            self._observer.daemon = True
            self._observer.start()
        self.reload()

    def stop(self):
        with self._lock:
            observer = self._observer
            self._observer = None
            watches = self._watches
            self._watches = {}
            self._path_to_category = {}
            timers = list(self._pending_timers.values())
            self._pending_timers = {}
        for timer in timers:
            timer.cancel()
        if observer:
            observer.stop()
            observer.join(timeout=2)

    def reload(self):
        if not WATCHDOG_AVAILABLE:
            return

        next_mapping: Dict[str, str] = {}
        for category in _get_categories():
            category_id = category.get("id")
            for folder in _get_category_target_folders(category):
                if not category_id or not folder:
                    continue
                os.makedirs(folder, exist_ok=True)
                next_mapping[os.path.normcase(os.path.abspath(folder))] = category_id

        with self._lock:
            observer = self._observer
            if not observer:
                return

            current_paths = set(self._watches.keys())
            next_paths = set(next_mapping.keys())

            for path in current_paths - next_paths:
                watch = self._watches.pop(path, None)
                if watch is not None:
                    observer.unschedule(watch)

            for path in next_paths - current_paths:
                watch = observer.schedule(self._handler, path, recursive=True)
                self._watches[path] = watch

            self._path_to_category = next_mapping

    def schedule_sync_for_path(self, path: str, delay_seconds: float = 0.8):
        category_id = self._find_category_id_by_path(path)
        if category_id:
            self.schedule_sync_for_category(category_id, delay_seconds)

    def schedule_sync_for_category(self, category_id: str, delay_seconds: float = 0.8):
        with self._lock:
            previous_timer = self._pending_timers.pop(category_id, None)
            if previous_timer:
                previous_timer.cancel()
            timer = threading.Timer(delay_seconds, self._run_sync, args=(category_id,))
            timer.daemon = True
            self._pending_timers[category_id] = timer
            timer.start()

    def _run_sync(self, category_id: str):
        with self._lock:
            self._pending_timers.pop(category_id, None)
        category = _get_category_by_id(category_id)
        if category:
            try:
                _sync_category_folders(category)
            except Exception as e:
                print(f"asset watcher sync failed for {category_id}: {e}")

    def _find_category_id_by_path(self, path: str) -> Optional[str]:
        normalized = os.path.normcase(os.path.abspath(path))
        with self._lock:
            matches = [
                (root_path, category_id)
                for root_path, category_id in self._path_to_category.items()
                if normalized == root_path or normalized.startswith(f"{root_path}{os.sep}")
            ]
        if not matches:
            return None
        return max(matches, key=lambda item: len(item[0]))[1]

_asset_watcher_manager = _AssetWatcherManager()

def start_asset_watchers():
    _asset_watcher_manager.start()

def stop_asset_watchers():
    _asset_watcher_manager.stop()

def _reload_asset_watchers():
    _asset_watcher_manager.reload()

@assetApp.post("/categories")
def get_categories():
    data = _get_categories_config()
    return Resp.ok(data.get("categories", []))

@assetApp.post("/category")
@assetApp.put("/category")
def save_category(category: CategoryInput):
    data = _get_categories_config()
    categories = data.get("categories", [])
    
    if not category.id:
        category.id = f"cat_{uuid.uuid4().hex[:8]}"
        categories.append(category.dict())
    else:
        found = False
        for i, cat in enumerate(categories):
            if cat.get("id") == category.id:
                categories[i] = category.dict()
                found = True
                break
        if not found:
            categories.append(category.dict())
            
    data["categories"] = categories
    _save_categories_config(data)
    _sync_category_folders(category.dict())
    _reload_asset_watchers()
    return Resp.ok(category.dict())

class DeleteCategoryInput(BaseModel):
    id: str

@assetApp.post("/category/delete")
def delete_category(input: DeleteCategoryInput):
    id = input.id
    data = _get_categories_config()
    categories = data.get("categories", [])
    data["categories"] = [c for c in categories if c.get("id") != id]
    _save_categories_config(data)
    _reload_asset_watchers()
    return Resp.ok()

def _sync_folder(folder_path: str, category_id: str, conn: sqlite3.Connection):
    if not os.path.exists(folder_path) or not os.path.isdir(folder_path):
        return
    
    meta_data = _read_meta(folder_path)
    assets = meta_data.get("assets", {})
    
    current_files = set()
    cursor = conn.cursor()
    
    for filename in os.listdir(folder_path):
        file_path = os.path.join(folder_path, filename)
        if not _should_ignore_file(file_path):
            current_files.add(filename)
            
            is_dir = os.path.isdir(file_path)
            
            if filename not in assets:
                # Create new meta entry
                stat = os.stat(file_path)
                guid = f"{uuid.uuid4().hex}-{int(time.time())}"
                assets[filename] = {
                    "guid": guid,
                    "description": "",
                    "category_id": category_id,
                    "file_size": 0 if is_dir else stat.st_size,
                    "file_type": "folder" if is_dir else _guess_file_type(file_path),
                    "created_at": int(stat.st_ctime),
                    "tags": []
                }
            
            asset = assets[filename]
            if is_dir:
                asset["file_type"] = "folder"
            elif asset.get("file_type") in (None, "", "unknown", "unknow"):
                asset["file_type"] = _guess_file_type(file_path)
            # Update DB
            cursor.execute('''
                INSERT OR REPLACE INTO asset_index 
                (guid, file_name, file_path, file_size, file_type, description, category_id, created_at, updated_at, tags)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ''', (
                asset.get("guid"), filename, file_path, asset.get("file_size"),
                asset.get("file_type"), asset.get("description"), category_id,
                asset.get("created_at"), int(time.time()),
                json.dumps(asset.get("tags", []))
            ))
            
    # Remove missing files from meta
    to_remove = [f for f in assets if f not in current_files]
    for f in to_remove:
        guid = assets[f].get("guid")
        if guid:
            cursor.execute("DELETE FROM asset_index WHERE guid = ?", (guid,))
        del assets[f]
        
    _write_meta(folder_path, meta_data)
    
    # Recursively sync subfolders
    for filename in os.listdir(folder_path):
        file_path = os.path.join(folder_path, filename)
        if os.path.isdir(file_path):
            _sync_folder(file_path, category_id, conn)

@assetApp.post("/sync")
def sync_assets():
    revision = _sync_all_categories()
    _reload_asset_watchers()
    return Resp.ok({"revision": revision})

class AssetRefreshInput(BaseModel):
    category_id: Optional[str] = None

@assetApp.post("/refresh")
def refresh_assets(input: AssetRefreshInput):
    if input.category_id:
        category = _get_category_by_id(input.category_id)
        if not category:
            return Resp.fail(i18n_t("errors.asset_category_not_found"))
        revision = _sync_category_folders(category)
    else:
        revision = _sync_all_categories()
    _reload_asset_watchers()
    return Resp.ok({"revision": revision})

@assetApp.post("/revision")
def get_assets_revision(input: AssetRefreshInput):
    return Resp.ok({"revision": _get_asset_revision(input.category_id)})

@assetApp.get("/preview")
def preview_asset(filePath: str):
    file_path = (filePath or "").strip()
    if not file_path:
        raise HTTPException(status_code=404)
    if not os.path.isabs(file_path):
        raise HTTPException(status_code=400, detail=i18n_t("errors.filepath_must_be_absolute"))
    if not os.path.exists(file_path) or not os.path.isfile(file_path):
        raise HTTPException(status_code=404)

    media_type = _guess_file_type(file_path)
    return FileResponse(file_path, media_type=media_type)

def _asset_row_to_item(row) -> dict:
    item = dict(row)
    if item.get("tags"):
        try:
            item["tags"] = json.loads(item["tags"])
        except Exception:
            item["tags"] = []
    return item


def _asset_keyword_hit(item: dict, keyword: str) -> bool:
    return bool(
        pinyin_hit(item.get("file_name") or "", keyword)
        or pinyin_hit(item.get("description") or "", keyword)
    )


@assetApp.post("/list")
def list_assets(query: AssetListQuery):
    conn = sqlite3.connect(_get_assets_db_path())
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()

    where_clause = " WHERE 1=1"
    params = []
    keyword = (query.keyword or "").strip()
    # ASCII keyword: skip SQL LIKE (misses Chinese names) and filter with pinyin in Python.
    use_python_pinyin = bool(keyword) and looks_like_latin_query(keyword)

    if keyword and not use_python_pinyin:
        where_clause += " AND (file_name LIKE ? OR description LIKE ?)"
        params.extend([f"%{keyword}%", f"%{keyword}%"])

    if query.category_id:
        where_clause += " AND category_id = ?"
        params.append(query.category_id)

    if getattr(query, "file_type", None):
        type_clauses = []
        for ft in query.file_type:
            type_clauses.append("file_type LIKE ?")
            params.append(f"%{ft}%")
        where_clause += f" AND ({' OR '.join(type_clauses)})"

    if query.tags:
        tag_clauses = []
        for t in query.tags:
            tag_clauses.append("tags LIKE ?")
            params.append(f'%"{t}"%')
        where_clause += f" AND ({' AND '.join(tag_clauses)})"

    if use_python_pinyin:
        sql = "SELECT * FROM asset_index" + where_clause + " ORDER BY created_at DESC"
        cursor.execute(sql, params)
        filtered = [
            item
            for item in (_asset_row_to_item(row) for row in cursor.fetchall())
            if _asset_keyword_hit(item, keyword)
        ]
        total = len(filtered)
        start = max((query.page - 1) * query.page_size, 0)
        result = filtered[start : start + query.page_size]
    else:
        sql = "SELECT * FROM asset_index" + where_clause + " ORDER BY created_at DESC LIMIT ? OFFSET ?"
        list_params = list(params)
        list_params.extend([query.page_size, (query.page - 1) * query.page_size])

        cursor.execute(sql, list_params)
        rows = cursor.fetchall()

        count_sql = "SELECT COUNT(*) FROM asset_index" + where_clause
        cursor.execute(count_sql, params)
        total = cursor.fetchone()[0]

        result = [_asset_row_to_item(row) for row in rows]

    conn.close()
    return Resp.ok({"list": result, "total": total})

@assetApp.put("/{guid}")
def update_asset(guid: str, data: AssetUpdateInput):
    conn = sqlite3.connect(_get_assets_db_path())
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    
    cursor.execute("SELECT file_path FROM asset_index WHERE guid = ?", (guid,))
    row = cursor.fetchone()
    if not row:
        conn.close()
        return Resp.error("Asset not found")
        
    file_path = row["file_path"]
    folder_path = os.path.dirname(file_path)
    filename = os.path.basename(file_path)
    
    meta_data = _read_meta(folder_path)
    assets = meta_data.get("assets", {})
    
    if filename in assets:
        if data.description is not None:
            assets[filename]["description"] = data.description
        if data.tags is not None:
            assets[filename]["tags"] = data.tags
        _write_meta(folder_path, meta_data)
        
    cursor.execute('''
        UPDATE asset_index 
        SET description = COALESCE(?, description), 
            tags = COALESCE(?, tags),
            updated_at = ?
        WHERE guid = ?
    ''', (
        data.description, 
        json.dumps(data.tags) if data.tags is not None else None,
        int(time.time()),
        guid
    ))
    conn.commit()
    conn.close()
    
    return Resp.ok()

@assetApp.post("/upload")
async def upload_asset(category_id: str = Form(...), target_folder: Optional[str] = Form(None), file: UploadFile = File(...)):
    target_folder = _resolve_target_folder(category_id, target_folder, allow_first_root_fallback=False)
            
    if not target_folder:
        return Resp.error("Target folder is invalid or not selected")
        
    os.makedirs(target_folder, exist_ok=True)
    file_path = os.path.join(target_folder, file.filename)
    
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
        
    conn = sqlite3.connect(_get_assets_db_path())
    try:
        _sync_folder(target_folder, category_id, conn)
        conn.commit()
    finally:
        conn.close()
        
    return Resp.ok()

@assetApp.post("/copy")
def copy_asset_to_clipboard(input: AssetDeleteInput):
    conn = sqlite3.connect(_get_assets_db_path())
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    cursor.execute("SELECT file_path FROM asset_index WHERE guid = ?", (input.guid,))
    row = cursor.fetchone()
    conn.close()
    if not row:
        return Resp.error("Asset not found")
    file_path = row["file_path"]
    if not os.path.exists(file_path):
        return Resp.error("File not found")
    try:
        import win32clipboard
        from win32con import CF_HDROP
        import ctypes

        class DROPFILES(ctypes.Structure):
            _fields_ = [
                ("pFiles", ctypes.c_uint),
                ("pt", ctypes.c_long * 2),
                ("fNC", ctypes.c_int),
                ("fWide", ctypes.c_int),
            ]

        pDropFiles = DROPFILES()
        pDropFiles.pFiles = ctypes.sizeof(DROPFILES)
        pDropFiles.fWide = 1

        abs_path = os.path.abspath(file_path)
        files_data = abs_path + "\0\0"
        files_data_encoded = files_data.encode("utf-16le")
        drop_files_buffer = bytes(pDropFiles) + files_data_encoded

        win32clipboard.OpenClipboard()
        try:
            win32clipboard.EmptyClipboard()
            win32clipboard.SetClipboardData(CF_HDROP, drop_files_buffer)
        finally:
            win32clipboard.CloseClipboard()
    except ImportError:
        import pyperclip
        pyperclip.copy(file_path)
    return Resp.ok()

@assetApp.post("/delete")
def delete_asset(input: AssetDeleteInput):
    conn = sqlite3.connect(_get_assets_db_path())
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    
    cursor.execute("SELECT file_path, category_id FROM asset_index WHERE guid = ?", (input.guid,))
    row = cursor.fetchone()
    if not row:
        conn.close()
        return Resp.error("Asset not found")
    
    file_path = row["file_path"]
    category_id = row["category_id"]
    folder_path = os.path.dirname(file_path)
    filename = os.path.basename(file_path)
    
    if os.path.exists(file_path):
        if os.path.isdir(file_path):
            import shutil
            shutil.rmtree(file_path)
            # Remove all children from asset_index
            cursor.execute("DELETE FROM asset_index WHERE file_path LIKE ?", (f"{file_path}{os.sep}%",))
        else:
            os.remove(file_path)
    
    meta_data = _read_meta(folder_path)
    assets = meta_data.get("assets", {})
    if filename in assets:
        del assets[filename]
        _write_meta(folder_path, meta_data)
    
    cursor.execute("DELETE FROM asset_index WHERE guid = ?", (input.guid,))
    conn.commit()
    conn.close()
    
    _bump_asset_revision([category_id] if category_id else [])
    return Resp.ok()

@assetApp.post("/new_folder")
def new_folder(input: NewFolderInput):
    category_id = input.category_id
    target_folder = _resolve_target_folder(category_id, input.target_folder, allow_first_root_fallback=False)
            
    if not target_folder:
        return Resp.error("Target folder is invalid or not selected")
        
    folder_name = input.folder_name.strip()
    if not folder_name:
        return Resp.error("Folder name cannot be empty")
        
    new_dir_path = os.path.join(target_folder, folder_name)
    if os.path.exists(new_dir_path):
        return Resp.error("A folder with this name already exists")
        
    try:
        os.makedirs(new_dir_path, exist_ok=True)
    except Exception as e:
        return Resp.error(f"Failed to create folder: {str(e)}")
        
    conn = sqlite3.connect(_get_assets_db_path())
    try:
        _sync_folder(target_folder, category_id, conn)
        conn.commit()
    finally:
        conn.close()
        
    _bump_asset_revision([category_id])
    return Resp.ok()

@assetApp.post("/paste")
def paste_from_clipboard(input: PasteInput):
    category_id = input.category_id
    target_folder = _resolve_target_folder(category_id, input.target_folder, allow_first_root_fallback=False)
            
    if not target_folder:
        return Resp.error("Target folder is invalid or not selected")
        
    os.makedirs(target_folder, exist_ok=True)
    
    copied = 0
    is_cut = False
    
    try:
        import win32clipboard
        win32clipboard.OpenClipboard()
        try:
            try:
                CF_PREFERREDDROPEFFECT = win32clipboard.RegisterClipboardFormat("Preferred DropEffect")
                if win32clipboard.IsClipboardFormatAvailable(CF_PREFERREDDROPEFFECT):
                    effect_data = win32clipboard.GetClipboardData(CF_PREFERREDDROPEFFECT)
                    import struct
                    effect = struct.unpack("I", effect_data)[0]
                    if effect == 2:  # DROPEFFECT_MOVE
                        is_cut = True
            except Exception:
                pass

            if win32clipboard.IsClipboardFormatAvailable(win32clipboard.CF_HDROP):
                clip_data = win32clipboard.GetClipboardData(win32clipboard.CF_HDROP)
                if clip_data:
                    files = list(clip_data)
                    conn = sqlite3.connect(_get_assets_db_path())
                    conn.row_factory = sqlite3.Row
                    cursor = conn.cursor()
                    
                    for f in files:
                        if os.path.exists(f):
                            dest = os.path.join(target_folder, os.path.basename(f))
                            if os.path.abspath(f) == os.path.abspath(dest):
                                continue
                                
                            base, ext = os.path.splitext(dest)
                            counter = 1
                            while os.path.exists(dest):
                                dest = f"{base}_{counter}{ext}"
                                counter += 1
                                
                            if is_cut:
                                # Check if it's an internal file
                                cursor.execute("SELECT guid, category_id FROM asset_index WHERE file_path = ?", (f,))
                                row = cursor.fetchone()
                                if row:
                                    guid = row["guid"]
                                    old_category_id = row["category_id"]
                                    old_folder_path = os.path.dirname(f)
                                    filename = os.path.basename(f)
                                    dest_filename = os.path.basename(dest)
                                    
                                    import shutil
                                    shutil.move(f, dest)
                                    
                                    old_meta_data = _read_meta(old_folder_path)
                                    old_assets = old_meta_data.get("assets", {})
                                    asset_meta = old_assets.pop(filename, None)
                                    _write_meta(old_folder_path, old_meta_data)
                                    
                                    new_meta_data = _read_meta(target_folder)
                                    new_assets = new_meta_data.get("assets", {})
                                    if asset_meta:
                                        new_assets[dest_filename] = asset_meta
                                    else:
                                        new_assets[dest_filename] = {
                                            "guid": guid,
                                            "category_id": category_id,
                                            "file_size": 0 if os.path.isdir(dest) else (os.stat(dest).st_size if os.path.exists(dest) else 0),
                                            "file_type": "folder" if os.path.isdir(dest) else _guess_file_type(dest),
                                            "created_at": int(time.time()),
                                            "tags": []
                                        }
                                    _write_meta(target_folder, new_meta_data)
                                    
                                    cursor.execute('''
                                        UPDATE asset_index 
                                        SET file_path = ?, file_name = ?, category_id = ?, updated_at = ?
                                        WHERE guid = ?
                                    ''', (dest, dest_filename, category_id, int(time.time()), guid))
                                    
                                    _bump_asset_revision([old_category_id] if old_category_id else [])
                                else:
                                    import shutil
                                    shutil.move(f, dest)
                            else:
                                import shutil
                                if os.path.isdir(f):
                                    shutil.copytree(f, dest)
                                else:
                                    shutil.copy2(f, dest)
                            copied += 1
                            
                    conn.commit()
                    conn.close()
        finally:
            win32clipboard.CloseClipboard()
    except Exception as e:
        print(f"Error reading clipboard files: {e}")
        
    if copied == 0:
        try:
            from PIL import ImageGrab
            img = ImageGrab.grabclipboard()
            if img:
                filename = f"paste_{int(time.time() * 1000)}.png"
                dest = os.path.join(target_folder, filename)
                
                # ImageGrab.grabclipboard() sometimes returns a list of files on Windows.
                # If it's a list, it means we grabbed file paths, which should be handled by CF_HDROP above,
                # but just in case:
                if isinstance(img, list):
                    for f in img:
                        if os.path.isfile(f):
                            dest_path = os.path.join(target_folder, os.path.basename(f))
                            base, ext = os.path.splitext(dest_path)
                            counter = 1
                            while os.path.exists(dest_path):
                                dest_path = f"{base}_{counter}{ext}"
                                counter += 1
                            shutil.copy2(f, dest_path)
                            copied += 1
                else:
                    img.save(dest, "PNG")
                    copied += 1
        except Exception as e:
            print(f"Error reading clipboard image: {e}")
            
    if copied > 0:
        conn = sqlite3.connect(_get_assets_db_path())
        try:
            _sync_folder(target_folder, category_id, conn)
            conn.commit()
        finally:
            conn.close()
        _bump_asset_revision([category_id])
        return Resp.ok({"copied": copied})
        
    return Resp.error("Clipboard is empty or format not supported")

@assetApp.post("/cut")
def cut_asset_to_clipboard(input: AssetDeleteInput):
    conn = sqlite3.connect(_get_assets_db_path())
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    cursor.execute("SELECT file_path FROM asset_index WHERE guid = ?", (input.guid,))
    row = cursor.fetchone()
    conn.close()
    if not row:
        return Resp.error("Asset not found")
    file_path = row["file_path"]
    if not os.path.exists(file_path):
        return Resp.error("File not found")
    try:
        import win32clipboard
        from win32con import CF_HDROP
        import ctypes

        class DROPFILES(ctypes.Structure):
            _fields_ = [
                ("pFiles", ctypes.c_uint),
                ("pt", ctypes.c_long * 2),
                ("fNC", ctypes.c_int),
                ("fWide", ctypes.c_int),
            ]

        pDropFiles = DROPFILES()
        pDropFiles.pFiles = ctypes.sizeof(DROPFILES)
        pDropFiles.fWide = 1

        abs_path = os.path.abspath(file_path)
        files_data = abs_path + "\0\0"
        files_data_encoded = files_data.encode("utf-16le")
        drop_files_buffer = bytes(pDropFiles) + files_data_encoded

        win32clipboard.OpenClipboard()
        try:
            win32clipboard.EmptyClipboard()
            win32clipboard.SetClipboardData(CF_HDROP, drop_files_buffer)
            CF_PREFERREDDROPEFFECT = win32clipboard.RegisterClipboardFormat("Preferred DropEffect")
            drop_effect_buffer = ctypes.c_uint32(2)
            win32clipboard.SetClipboardData(CF_PREFERREDDROPEFFECT, bytes(drop_effect_buffer))
        finally:
            win32clipboard.CloseClipboard()
    except ImportError:
        import pyperclip
        pyperclip.copy(file_path)
    return Resp.ok()

@assetApp.post("/move")
def move_asset(input: AssetMoveInput):
    conn = sqlite3.connect(_get_assets_db_path())
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    
    cursor.execute("SELECT file_path, category_id FROM asset_index WHERE guid = ?", (input.guid,))
    row = cursor.fetchone()
    if not row:
        conn.close()
        return Resp.error("Asset not found")
    
    old_file_path = row["file_path"]
    category_id = row["category_id"]
    old_folder_path = os.path.dirname(old_file_path)
    filename = os.path.basename(old_file_path)
    
    target_folder = input.target_folder.strip()
    if not os.path.exists(target_folder) or not os.path.isdir(target_folder):
        conn.close()
        return Resp.error("Target folder does not exist")
        
    new_file_path = os.path.join(target_folder, filename)
    if os.path.exists(new_file_path):
        conn.close()
        return Resp.error("A file with this name already exists in target folder")
        
    if os.path.exists(old_file_path):
        import shutil
        shutil.move(old_file_path, new_file_path)
        
    old_meta_data = _read_meta(old_folder_path)
    old_assets = old_meta_data.get("assets", {})
    asset_meta = old_assets.pop(filename, None)
    _write_meta(old_folder_path, old_meta_data)
    
    new_meta_data = _read_meta(target_folder)
    new_assets = new_meta_data.get("assets", {})
    if asset_meta:
        new_assets[filename] = asset_meta
    else:
        new_assets[filename] = {
            "guid": input.guid,
            "category_id": category_id,
            "file_size": 0 if os.path.isdir(new_file_path) else (os.stat(new_file_path).st_size if os.path.exists(new_file_path) else 0),
            "file_type": "folder" if os.path.isdir(new_file_path) else _guess_file_type(new_file_path),
            "created_at": int(time.time()),
            "tags": []
        }
    _write_meta(target_folder, new_meta_data)
    
    cursor.execute('''
        UPDATE asset_index 
        SET file_path = ?, updated_at = ?
        WHERE guid = ?
    ''', (new_file_path, int(time.time()), input.guid))
    
    if os.path.isdir(new_file_path):
        _sync_folder(new_file_path, category_id, conn)
        
    conn.commit()
    conn.close()
    
    _bump_asset_revision([category_id] if category_id else [])
    return Resp.ok()


@assetApp.post("/rename")
def rename_asset(input: AssetRenameInput):
    new_name = input.new_name.strip()
    if not new_name:
        return Resp.error("New name cannot be empty")
    
    conn = sqlite3.connect(_get_assets_db_path())
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    
    cursor.execute("SELECT file_path, category_id FROM asset_index WHERE guid = ?", (input.guid,))
    row = cursor.fetchone()
    if not row:
        conn.close()
        return Resp.error("Asset not found")
    
    old_file_path = row["file_path"]
    category_id = row["category_id"]
    folder_path = os.path.dirname(old_file_path)
    old_filename = os.path.basename(old_file_path)
    
    new_file_path = os.path.join(folder_path, new_name)
    
    if old_filename == new_name:
        conn.close()
        return Resp.ok()
    
    if os.path.exists(new_file_path):
        conn.close()
        return Resp.error("A file with this name already exists")
    
    if os.path.exists(old_file_path):
        os.rename(old_file_path, new_file_path)
    
    meta_data = _read_meta(folder_path)
    assets = meta_data.get("assets", {})
    if old_filename in assets:
        assets[new_name] = assets.pop(old_filename)
        _write_meta(folder_path, meta_data)
    
    new_file_type = "folder" if os.path.isdir(new_file_path) else _guess_file_type(new_file_path)
    cursor.execute('''
        UPDATE asset_index 
        SET file_name = ?, file_path = ?, file_type = COALESCE(?, file_type), updated_at = ?
        WHERE guid = ?
    ''', (new_name, new_file_path, new_file_type or None, int(time.time()), input.guid))
    
    if os.path.isdir(new_file_path):
        _sync_folder(new_file_path, category_id, conn)
        
    conn.commit()
    conn.close()
    
    _bump_asset_revision([category_id] if category_id else [])
    return Resp.ok()
