import hashlib
import json
import os

package_path = os.path.abspath("package.json")
with open(package_path, encoding="utf-8") as handle:
    package_json = json.load(handle)

version = str(package_json.get("version") or "").strip()
if not version:
    raise SystemExit("package.json 缺少 version")

setup_path = os.path.abspath(os.path.join("dist", f"FatNotes-Setup-{version}.exe"))
if not os.path.isfile(setup_path):
    raise SystemExit(f"找不到安装包：{setup_path}")

digest = hashlib.md5()
with open(setup_path, "rb") as handle:
    for chunk in iter(lambda: handle.read(1024 * 1024), b""):
        digest.update(chunk)

release = {
    "version": version,
    "md5": digest.hexdigest(),
}
text = json.dumps(release, ensure_ascii=False, indent=4) + "\n"
# 仓库根目录这份给上传 OSS；dist 里再留一份，和安装包放在一起
paths = [
    os.path.abspath("version.json"),
    os.path.abspath(os.path.join("dist", "version.json")),
]
for release_path in paths:
    with open(release_path, "w", encoding="utf-8") as handle:
        handle.write(text)
    print(release_path)

print(text, end="")
