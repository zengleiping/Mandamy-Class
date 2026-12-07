#!/bin/bash
# 用法：tools/bump-version.sh "這次更新的一句話說明"
# 同步更新 app.html 的 MM_BUILD 與 version.json（平台分頁會比對它，發現新版就提示老師更新）
set -e
cd "$(dirname "$0")/.."
V=$(TZ=Asia/Taipei date +%Y%m%d-%H%M)
NOTE="${1:-平台已更新}"
sed -i "s/^var MM_BUILD = \"[0-9-]*\";/var MM_BUILD = \"$V\";/" app.html
python3 - "$V" "$NOTE" <<'PY'
import json,sys
json.dump({"v":sys.argv[1],"note":sys.argv[2]}, open("version.json","w",encoding="utf-8"), ensure_ascii=False)
PY
echo "版本 $V：$NOTE"
