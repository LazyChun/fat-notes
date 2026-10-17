import shutil
import os

update_exe_original_path = os.path.abspath("dist/update.exe")
update_exe_target_path = os.path.abspath("dist/FatNotes/update.exe")

shutil.move(update_exe_original_path, update_exe_target_path)
