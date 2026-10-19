import time
import sys
import os
import shutil
import subprocess
UPDATE_UNZIP_DIR = "FatNotes"
# 替换前的旧版本备份位置
BACKUP_EXE = "FatNotes.exe.bak"
BACKUP_INTERNAL = "_internal.bak"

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

# 删除文件或文件夹（失败时抛出异常，由调用方处理）
def remove(rPath:str, is_abs_path:bool = False):
   path = rPath if is_abs_path else os.path.abspath(rPath)
   if os.path.isdir(path):
      print(f"正在删除文件夹: {path}")
      shutil.rmtree(path)
      print(f"成功删除文件夹：{path}")
   elif os.path.isfile(path):
      print(f"正在删除文件: {path}")
      os.remove(path)
      print(f"成功删除文件：{path}")

# 回滚：把备份的旧版本移回原位
def rollback(backupExePath:str, backupInternalPath:str):
   print("正在回滚旧版本...")
   try:
      if os.path.exists(backupInternalPath):
         remove("_internal")
         shutil.move(backupInternalPath, os.path.abspath("_internal"))
      if os.path.exists(backupExePath):
         remove("FatNotes.exe")
         shutil.move(backupExePath, os.path.abspath("FatNotes.exe"))
      print("回滚完成，已恢复旧版本")
   except Exception as e:
      print("回滚失败：", e)

# 替换文件（先备份旧版本，失败自动回滚）
def replaceAppWithNewVersion(lastAppVersion:str) -> bool:
   lastDirPath = update_absolute_path(lastAppVersion+"/"+f"{UPDATE_UNZIP_DIR}")
   lastExePath = os.path.join(lastDirPath, "FatNotes.exe")
   lastInternalPath = os.path.join(lastDirPath, "_internal")
   if not os.path.isfile(lastExePath) or not os.path.isdir(lastInternalPath):
      print(f"更新失败：更新包不完整（缺少 FatNotes.exe 或 _internal）：{lastDirPath}")
      return False
   backupExePath = os.path.abspath(BACKUP_EXE)
   backupInternalPath = os.path.abspath(BACKUP_INTERNAL)
   # 清理上次更新残留的备份（失败则放弃更新，此时原文件未被改动）
   try:
      remove(BACKUP_EXE)
      remove(BACKUP_INTERNAL)
   except Exception as e:
      print("更新失败：无法清理历史备份：", e)
      return False
   try:
      # 旧文件移到备份位置，不直接删除，以便失败回滚
      if os.path.exists("_internal"):
         shutil.move("_internal", backupInternalPath)
      if os.path.exists("FatNotes.exe"):
         shutil.move("FatNotes.exe", backupExePath)
      # 移入新文件
      shutil.move(lastExePath, os.path.abspath("FatNotes.exe"))
      shutil.move(lastInternalPath, os.path.abspath("_internal"))
   except Exception as e:
      print("更新失败：",e)
      rollback(backupExePath, backupInternalPath)
      return False
   # 更新成功，清理备份与安装包
   try:
      remove(BACKUP_EXE)
      remove(BACKUP_INTERNAL)
   except Exception as e:
      print("警告：清理备份失败（不影响更新结果）：", e)
   remove(update_path(lastAppVersion))
   print("更新成功")
   return True

# 更新程序
if __name__ == "__main__":
   print("更新程序启动",sys.argv)
   exitCode = 1
   lastAppVersion = sys.argv[1] if len(sys.argv)>1 else None
   fatNoteExePath = sys.argv[2] if len(sys.argv)>2 else None
   if not lastAppVersion :
      print("更新参数不足")
   elif replaceAppWithNewVersion(lastAppVersion):
      exitCode = 0
      # 没有启动路径，更新结束后不启动程序
      if not fatNoteExePath:
         print("更新结束")
      else:
         print("重启程序:",fatNoteExePath)
         subprocess.Popen([fatNoteExePath]+["success"])
   print("更新程序结束")
   time.sleep(3)
   sys.exit(exitCode)
