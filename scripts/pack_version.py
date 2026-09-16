import os
import json
# packageJson路径
package_json_path = os.path.abspath('package.json')
version = {}  
# 读取packageJson中的版本信息
with open(package_json_path, mode="r") as f:
       package_json =  json.load(f)
       version["webVersion"] = package_json["version"]
       version["serverVersion"] = package_json["serverVersion"]
       version["appVersion"] = package_json["appVersion"]

versionStr = json.dumps(version)

# 版本文件路径
version_path = os.path.abspath('dist/static/web/version.json')
# 写入版本文件
with open(version_path,mode="w",encoding="utf-8") as f:
       f.write(versionStr)



  