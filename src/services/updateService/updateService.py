import multiprocessing
import requests
import json
import os
import shutil
import sys
import subprocess
from utils import version as versionUtils
from services import  configService,fileService
from services.fileService import read_json_to_dict, web_path,update_absolute_path,fileMd5,fileSize,download_open_file,unzip,write_json
UPDATE_ZIP_NAME = "FatNotes"
UPDATE_UNZIP_DIR = "FatNotes"

# 是否时开发模式
isDev = os.getenv('PY_MODE') == 'dev'

#检查是否需要更新  返回版本号说明需要更新 返回None表示无需更新
def check_update():
   try: 
    print("检查更新")
    version = read_json_to_dict(web_path('version.json'))
    appVersion = version["appVersion"]
    versionResp = requests.get(configService.get_remote_version_url())
    versionResp.encoding = 'utf-8'
    lastVersion = json.loads(versionResp.text)
    lastAppVersion = lastVersion.get("appVersion") 
    appVersions = appVersion.split(".")
    lastAppVersions = lastAppVersion.split(".")
    for i in range(3):
        appValue = int(appVersions[i])
        lastAppValue = int(lastAppVersions[i])
        if lastAppValue > appValue:
            return lastVersion
    return None
   except  Exception:
    return None   
    

# 更新方法
def update_application(main_pid:int,exe_path:str):
    print("更新程序")
    lastVersion = check_update()
    print("lastVersion=========AGGGG",lastVersion)
    if lastVersion is None:
       return
    lastAppVersion = lastVersion.get("appVersion")
    # 清除掉更新目录中的历史zip
    os.makedirs(update_absolute_path(),exist_ok=True)
    updateDirs = os.listdir(update_absolute_path())
    # 删除其他版本
    for dir in updateDirs:
       if dir != lastAppVersion or (dir ==lastAppVersion and os.path.isfile(dir)):
          fileService.remove(update_absolute_path(dir),True)
    
    print("updateDirs========",updateDirs)
    
    
    lastLocalVersion = check_local_package_version(lastAppVersion)
    if lastLocalVersion is not None:
       # 如果有最新包，则无需重新下载 
       return
    
    lastVersionMd5 = lastVersion.get("md5")
    
    # 下载新包的zip
    downloadUpdateFile(lastAppVersion,lastVersionMd5)
    
    # 解压zip包
    unpack(lastAppVersion)


# 下载更新文件
def downloadUpdateFile(lastAppVersion:str,lastAppVersionMd5:str):
   # 创建
   os.makedirs(update_absolute_path(lastAppVersion),exist_ok=True)
   zip_path = update_absolute_path(lastAppVersion+"/"+f"{UPDATE_ZIP_NAME}{lastAppVersion}.zip")
   # 安装包下载路径
   last_app_zip_url = configService.get_remote_last_app_zip_url(lastAppVersion)
   packZipMd5 = fileMd5(zip_path)
   if packZipMd5 is None or packZipMd5 != lastAppVersionMd5:
      if fileSize(zip_path) == 0:
         # 如果还没下载zip，则清空文件内容重新下载
         fileService.remove(update_absolute_path(lastAppVersion),True)
      print("download_url=====",last_app_zip_url)
      os.makedirs(update_absolute_path(lastAppVersion),exist_ok=True)            
      return download_open_file(last_app_zip_url,zip_path,True)          
   else:
      return zip_path

# 检查本地解压的文件是否完整   
def check_local_package_version(lastAppVersion:str):

   if lastAppVersion == "last":
      dirNames = os.listdir(update_absolute_path())
      if len(dirNames) == 0:
         return None
      maxVersion = dirNames[0]
      for dirName in dirNames:
         if versionUtils.largerThan(dirName, maxVersion):
            maxVersion = dirName
      currentVersion = read_json_to_dict(web_path('version.json'))     
      if versionUtils.largerThan(maxVersion, currentVersion.get("appVersion")):
         return check_local_package_version(maxVersion)
      return None     
             
   versionPath = update_absolute_path(lastAppVersion+"/"+f"{UPDATE_UNZIP_DIR}/_internal/dist/static/web/version.json")
   if not os.path.isfile(versionPath):
      return None
   version = read_json_to_dict(versionPath,True)  

   if version.get("unpacked") == "yes":
      return version
   return None
   
# 解压最新压缩包
def unpack(lastAppVersion:str):
   zip_path = update_absolute_path(lastAppVersion+"/"+f"{UPDATE_ZIP_NAME}{lastAppVersion}.zip")
   dirPath = update_absolute_path(lastAppVersion)
   if os.path.isdir(dirPath+"/FatNotes"):
     fileService.remove(dirPath+"/FatNotes",True)
   unzip(zip_path, dirPath)
   # 解压后更新版本，加上解压成功标记 unpacked
   versionPath = update_absolute_path(lastAppVersion+"/"+f"{UPDATE_UNZIP_DIR}/_internal/dist/static/web/version.json")
   version = read_json_to_dict(versionPath,True)
   version["unpacked"] = "yes"
   write_json(versionPath, version)
   print("解压成功")

def close_update():
   print("启动关闭后更新")
   os.makedirs(update_absolute_path(),exist_ok=True)
   lastVersion = check_local_package_version("last")
   if lastVersion is None:
      return
   # 最新的app版本
   lastAppVersion = lastVersion.get("appVersion")
   update_exe_path = os.path.abspath("update.exe")
   # 启动更新程序
   subprocess.Popen([update_exe_path]+[lastAppVersion])

# 打开程序前更新
def open_update():
    print("启动打开前更新") 
    os.makedirs(update_absolute_path(),exist_ok=True)
    lastVersion = check_local_package_version("last")
    if lastVersion is None:
       return False
    # 主执行路径
    exe_path = sys.executable
    # 最新的app版本
    lastAppVersion = lastVersion.get("appVersion")
    update_exe_path = os.path.abspath("update.exe")
    try:
       # 启动更新程序
       subprocess.Popen([update_exe_path]+[lastAppVersion, exe_path])
       return True
    except Exception as e:
       print("启动更新程序错误：",lastAppVersion, update_exe_path,e)   
       return False

# 软件更新程序
def start():
    parent_pid = os.getpid()  # 获取父进程 ID
    executable_name = os.path.basename(sys.executable)
    # 主执行路径
    exe_path = sys.executable
    print("开启更新",executable_name," ",parent_pid,sys.executable,)
    updateProcess = multiprocessing.Process(target=update_application, args=(parent_pid,exe_path),name="update_fat_notes")
    updateProcess.start()


# 加载最新的版本文件
def load_last_version_file():
   print("Start load_last_version_file...")
   try:
       # 获取appVersion
       package_path = os.path.abspath("package.json")
       app_version = "1.0.0"
       if os.path.exists(package_path):
         package_info = read_json_to_dict(package_path, True)
         app_version = package_info.get("appVersion", "1.0.0")
      
       current_update_version = "0.0.1"
       # 获取最大的update version
       update_files_dir = os.path.abspath("update_files")
       if os.path.exists(update_files_dir):
          max_version = "0.0.0"
          for file in os.listdir(update_files_dir):
             if file.endswith(".zip"):
                try:
                   # 假设文件名格式为 version.zip, e.g. 1.0.0.zip
                   version_str = file[:-4]
                   # 简单的版本比较逻辑，实际可能需要更严谨的语义化版本比较
                   # 这里暂时使用 utils.version.largerThan
                   if versionUtils.largerThan(version_str, max_version):
                      max_version = version_str
                except:
                   pass
          if max_version != "0.0.0":
             current_update_version = max_version
             print(f"Found local update version: {current_update_version}")
       
       # 调用接口
       base_url = configService.get_server_url()
       url = f"{base_url}/api/v1/updates/check"
       print(f"Checking updates from: {url}")
       params = {
          "app_version": app_version,
          "current_update_version": current_update_version
       }
       
       resp = requests.get(url, params=params, timeout=10)
       print(f"Update check response code: {resp.status_code}",params,resp.json())
       if resp.status_code == 200:
         res_json = resp.json()
         download_url = resp.json().get("data").get("update_url")
         print(f"Update files download_url: ",download_url)

         if download_url:
            update_files_dir = os.path.abspath("update_files")
            os.makedirs(update_files_dir, exist_ok=True)
            
            # 处理文件名
            url_path = download_url.split('?')[0]
            file_name = os.path.basename(url_path)
            if not file_name or "." not in file_name:
               file_name = "update.zip"
               
            save_path = os.path.join(update_files_dir, file_name)
            
            # 下载文件
            download_open_file(download_url, save_path, True)
            
            # 解压文件
            unzip(save_path, update_files_dir)
            print(f"Update file downloaded and unzipped to {update_files_dir}")
         else:
            print("No download URL found in update response.")
       else:
          print(f"Update check failed with status: {resp.status_code}, content: {resp.text}")
   except Exception as e:
      print(f"load_last_version_file error: {e}")
