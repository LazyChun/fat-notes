import shutil
import os

update_exe_original_path = os.path.abspath("dist/update.exe")
update_exe_target_path = os.path.abspath("dist/FatNotes/update.exe")

shutil.move(update_exe_original_path, update_exe_target_path)

local_scripts_src = os.path.abspath("localPyScripts")
local_scripts_dst = os.path.abspath("dist/FatNotes/localPyScripts")

if os.path.exists(local_scripts_src):
    if os.path.exists(local_scripts_dst):
        shutil.rmtree(local_scripts_dst)
    os.makedirs(local_scripts_dst, exist_ok=True)

    copied_files_count = 0
    for root, dirs, files in os.walk(local_scripts_src):
        dirs[:] = [d for d in dirs if d != "__pycache__"]

        for filename in files:
            if not filename.endswith(".py"):
                continue
            src_file = os.path.join(root, filename)
            rel_path = os.path.relpath(src_file, local_scripts_src)
            dst_file = os.path.join(local_scripts_dst, rel_path)
            os.makedirs(os.path.dirname(dst_file), exist_ok=True)
            shutil.copy2(src_file, dst_file)
            copied_files_count += 1

    print(f"Copied {copied_files_count} python scripts from {local_scripts_src} to {local_scripts_dst}")
else:
    print(f"Warning: {local_scripts_src} not found, skipping copy.")
