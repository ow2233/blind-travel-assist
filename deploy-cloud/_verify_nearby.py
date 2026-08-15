#!/usr/bin/env python3
"""验证云端 /agent/dest 附近搜索：nearby（带坐标）/ 裸类型词 / 具体地名（specific）。"""
import json
import urllib.request

BASE = "http://8.138.118.78:8080/api/v1"


def post(path, body, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    req = urllib.request.Request(BASE + path, data=json.dumps(body).encode(), headers=headers)
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode())


login = post("/auth/login", {"account": "wangfang", "password": "admin123"})
token = login["data"]["accessToken"]
print("login:", login["data"]["username"], login["data"]["role"])

# 广州坐标（天河区附近）
lng, lat = 113.331, 23.135

cases = [
    ("附近的银行", lng, lat),
    ("银行", lng, lat),
    ("附近的医院", lng, lat),
    ("医院", lng, lat),
    ("河南省第一医院", None, None),
]
for text, x, y in cases:
    body = {"inputText": text}
    if x is not None:
        body["lng"], body["lat"] = x, y
    r = post("/agent/dest", body, token)
    data = r.get("data", {})
    pois = data.get("candidates") or []
    print(f"\n[{text}] mode={data.get('mode')} keyword={data.get('keyword')} count={len(pois)}")
    for p in pois[:3]:
        print("   ", p.get("name"), "|", p.get("adname"), "|", p.get("address"))
