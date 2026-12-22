#!/bin/bash
# 用法：tools/bump-version.sh "這次更新的一句話說明"
# 同步更新 app.html 的 MM_BUILD 與 version.json（平台分頁會比對它，發現新版就提示老師更新）
set -e
cd "$(dirname "$0")/.."
V=$(TZ=Asia/Taipei date +%Y%m%d-%H%M)
# 版本號只能變大：分頁是比大小決定要不要提示更新，比上一版小的話老師永遠看不到更新提示
V=$(python3 - "$V" <<'PY'
import datetime,json,sys
new=sys.argv[1]
try: old=json.load(open("version.json",encoding="utf-8"))["v"]
except Exception: old=""
if old and new<=old:
    new=(datetime.datetime.strptime(old,"%Y%m%d-%H%M")+datetime.timedelta(minutes=1)).strftime("%Y%m%d-%H%M")
print(new)
PY
)
NOTE="${1:-平台已更新}"
sed -i "s/^var MM_BUILD = \"[0-9-]*\";/var MM_BUILD = \"$V\";/" app.html
python3 - "$V" "$NOTE" <<'PY'
import json,sys
json.dump({"v":sys.argv[1],"note":sys.argv[2]}, open("version.json","w",encoding="utf-8"), ensure_ascii=False)
PY
echo "版本 $V：$NOTE"
