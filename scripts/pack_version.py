import json
import os

package_json_path = os.path.abspath("package.json")
with open(package_json_path, mode="r", encoding="utf-8") as handle:
    package_json = json.load(handle)

version = str(package_json.get("version") or "").strip()
if not version:
    raise SystemExit("package.json 缺少 version")

version_path = os.path.abspath(os.path.join("dist", "static", "web", "version.json"))
with open(version_path, mode="w", encoding="utf-8") as handle:
    json.dump({"version": version}, handle, ensure_ascii=False, indent=4)
    handle.write("\n")
