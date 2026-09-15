import os
import json
import shutil
import hashlib
import requests
import zipfile
import tempfile
import time
from typing import Optional

# 是否时开发模式
isDev = os.getenv('PY_MODE') == 'dev'
WEB_BASE_PATH = "dist/static/web"

# web文件夹相对路径
def web_path(rPath:str):
   if rPath.startswith("/"):
      return WEB_BASE_PATH +rPath
   return WEB_BASE_PATH +"/" +rPath

# 获取更新文件存储路径
def update_path(rPath:str|None):
   if not rPath:
      return 'update'
   if rPath.startswith("/"):
      return 'update' + rPath
   return 'update' +"/" +rPath

# 获取更新文件绝对路径
def update_absolute_path(rPath:str|None = None):
   return os.path.abspath(update_path(rPath))

# 获取绝对路径
def get_absolute_path(relativePath:str, is_abs_path:bool = False):
    global isDev
    rPath = relativePath

    if is_abs_path or os.path.isabs(rPath):
        return rPath

    if not isDev:
      if rPath.startswith("/"):
        rPath = "_internal" + rPath
      else:             
        rPath = "_internal/" + rPath
    return os.path.abspath(rPath)

# 不叫修饰的绝对路径
def get_pure_absolute_path(relativePath:str, is_abs_path:bool = False):
   return relativePath if is_abs_path else os.path.abspath(relativePath)

def read_json_to_str(rPath,is_abs_path:bool = False):
     path = get_absolute_path(rPath, is_abs_path)
     with open(path,'r',encoding='utf-8') as f:
        return json.dumps(f)
            

def read_json_to_dict(rPath,is_abs_path:bool = False):
    path = get_absolute_path(rPath, is_abs_path)
    with open(path,'r',encoding='utf-8') as f:
        return json.load(f)

def _clear_readonly(path: str) -> None:
    """Clear Windows/POSIX read-only bit so subsequent open('w') can succeed."""
    try:
        if not path or not os.path.exists(path):
            return
        mode = os.stat(path).st_mode
        # Add user write bit; on Windows this clears the read-only attribute.
        os.chmod(path, mode | 0o222)
    except Exception:
        pass


def _write_text_atomic(path: str, content: str, retries: int = 8, delay: float = 0.05) -> None:
    """Atomically write text with retries (Windows share/AV locks often surface as Errno 13)."""
    dir_path = os.path.dirname(path)
    if dir_path:
        os.makedirs(dir_path, exist_ok=True)

    last_err: Optional[Exception] = None
    for attempt in range(max(1, retries)):
        tmp_path = None
        fd: Optional[int] = None
        try:
            _clear_readonly(path)
            fd, tmp_path = tempfile.mkstemp(
                prefix=f".{os.path.basename(path)}.",
                suffix=".tmp",
                dir=dir_path or None,
            )
            with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as f:
                fd = None  # fdopen takes ownership
                f.write(content)
                f.flush()
                os.fsync(f.fileno())
            os.replace(tmp_path, path)
            tmp_path = None
            return
        except (PermissionError, OSError) as e:
            last_err = e
            if fd is not None:
                try:
                    os.close(fd)
                except Exception:
                    pass
            if tmp_path:
                try:
                    os.remove(tmp_path)
                except Exception:
                    pass
            winerr = getattr(e, "winerror", None)
            retryable = isinstance(e, PermissionError) or winerr in (32, 33)
            if retryable and attempt + 1 < retries:
                time.sleep(delay * (attempt + 1))
                continue
            if retryable:
                break
            raise
    if last_err is not None:
        raise last_err
    raise PermissionError(f"failed to write file: {path}")


# 写入json文件
def write_json(path:str,jsonData:dict):
    content = json.dumps(jsonData,ensure_ascii=False)
    _write_text_atomic(path, content)

# 写入文本文件
def write_file(path:str, content:str):
    _write_text_atomic(path, content)

# 读取文本文件
def read_file(path:str) -> str:
    with open(path,'r',encoding='utf-8') as f:
      return f.read()

# 删除文件夹与文件
def remove(rPath:str,is_abs_path:bool = False):
   path = get_pure_absolute_path(rPath, is_abs_path)
   try:
      if os.path.isdir(path):
        shutil.rmtree(path)
      else :
        os.remove(path)
      print(f"成功删除文件：{path}")
   except Exception as e:
      print(f"删除文件时出现错误：{e}")

# 计算文件md5
def fileMd5(rPath:str,is_abs_path:bool = False):
   try:      
    path = get_absolute_path(rPath, is_abs_path)
    hash_md5 = hashlib.md5()
    with open(path,"rb") as f:
      for chunk in iter(lambda:f.read(4096),b""):
         hash_md5.update(chunk)
    return hash_md5.hexdigest()
   except Exception :     
      return None
   
# 计算文件大小
def fileSize(rPath:str,is_abs_path:bool = False):
    path = get_absolute_path(rPath, is_abs_path)
    if os.path.exists(path):
       return os.path.getsize(path)
    else:
       return 0

# 下载无需授权的文件
def download_open_file(url:str,file_storage_path:str,resume:bool = False):
  try:
   # 直接下载
   if not resume:
      fileContent = requests.get(url).content
      with open(file_storage_path,'wb') as f:
         f.write(fileContent)
      return file_storage_path
   # 断点续传
   headResp = requests.head(url)
   totalSize =  int(headResp.headers.get('content-length', 0))
   exitsFileSize = fileSize(file_storage_path,True)
   headers = {'Range': f'bytes={exitsFileSize}-{totalSize}'} if  exitsFileSize > 0 else None
   downLoadResp = requests.get(url, stream=True, headers=headers)
   with open(file_storage_path,'ab') as f:
      for chunk in downLoadResp.iter_content(chunk_size=1024):
         if chunk:
            f.write(chunk)
   return file_storage_path             
  except Exception as e:
   print(f"文件{url} 下载失败： {e}")           
  return None

# 解压文件
def unzip(zipPath:str, dirPath:str):
   os.makedirs(dirPath,exist_ok=True)
   with zipfile.ZipFile(zipPath, 'r') as zip_ref:
        zip_ref.extractall(dirPath)

# 压缩文件
   
