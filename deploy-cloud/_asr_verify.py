#!/usr/bin/env python3
"""云端 ASR 验证：登录 → 调真实 /asr 接口（无效音频），通过错误类型判断 key 是否生效。"""
import base64
import json
import urllib.request

BASE = "http://8.138.118.78:8080/api/v1"


def call(method, path, payload=None, token=None, timeout=90):
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(BASE + path, data=data, method=method)
    req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", "Bearer " + token)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8"))


# 1. 登录盲人账号
login = call("POST", "/auth/login", {"account": "wangfang", "password": "admin123"})
tok = (login.get("data") or {}).get("accessToken") or ""
print("login     code=%s  tokenLen=%s" % (login.get("code"), len(tok)))

# 2. 调真实 ASR（无效音频，不消耗额度也能探到错误类型）
speech = base64.b64encode("这是无效测试音频".encode("utf-8")).decode()
try:
    r = call("POST", "/asr", {"format": "m4a", "speech": speech}, tok)
    d = r.get("data") or {}
    print("asr       code=%s  msg=%s  provider=%s  text=%r" % (
        r.get("code"), r.get("message"), d.get("provider"), d.get("text")))
except urllib.error.HTTPError as e:
    print("asr       HTTP %s  %s" % (e.code, e.read().decode("utf-8")[:500]))
