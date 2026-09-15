import time
import sys
import os
import shutil
import subprocess
UPDATE_UNZIP_DIR = "FatNotes"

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

# 不叫修饰的绝对路径
def get_pure_absolute_path(relativePath:str, is_abs_path:bool = False):
   return relativePath if is_abs_path else os.path.abspath(relativePath)

# 删除文件夹与文件
def remove(rPath:str,is_abs_path:bool = False):
   path = get_pure_absolute_path(rPath, is_abs_path)
   try:
      if os.path.isdir(path):
        print(f"正在删除文件夹: {path}-----")
        shutil.rmtree(path)
        print(f"成功删除文件夹：{path}")
      else :
        print(f"正在删除文件: {path}------")
        shutil.rmtree(path)
        print(f"成功删除文件：{path}")
   except Exception as e:
      print(f"删除文件时出现错误：{e}")

# 替换文件
def replaceAppWithNewVersion(lastAppVersion:str):
   try:
    # 删除旧文件
    remove("_internal")
    remove("FatNotes.exe")
    # 替换新文件
    lastDirPath = update_absolute_path(lastAppVersion+"/"+f"{UPDATE_UNZIP_DIR}")
    lastExePath = lastDirPath+"/FatNotes.exe"
    lastInternalPath = lastDirPath+"/_internal"
    shutil.move(lastExePath,  os.path.abspath("FatNotes.exe"))
    shutil.move(lastInternalPath,os.path.abspath("_internal") )
   except Exception as e:
     print("更新失败：",e)
     while True:
      time.sleep(10)
   print("更新成功") 
   # 更新成功后删除安装包
   remove(update_path(lastAppVersion))


# 更新程序
if __name__ == "__main__":
    print("更新程序启动",sys.argv)
    lastAppVersion = sys.argv[1] if len(sys.argv)>1 else None
    fatNoteExePath = sys.argv[2] if len(sys.argv)>2 else None
    if not lastAppVersion :
       print("更新参数不足") 
       time.sleep(3)
    replaceAppWithNewVersion(lastAppVersion)
    # 没有启动路径，再更新结束后不启动程序
    if not fatNoteExePath:
       print("更新结束")
    else:
       print("重启程序:",fatNoteExePath)
       subprocess.Popen([fatNoteExePath]+["success"])
    print("更新程序结束")
    time.sleep(3)