#!/usr/bin/env python3
"""云端部署后验证：地图配置 + 登录 + Agent 实测（DeepSeek）。"""
import json
import urllib.request

BASE = "http://8.138.118.78:8080/api/v1"


def call(method, path, payload=None, token=None, timeout=60):
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(BASE + path, data=data, method=method)
    req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", "Bearer " + token)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8"))


# 1. 登录 admin
try:
    login = call("POST", "/auth/login", {"account": "admin", "password": "admin123"})
    token = (login.get("data") or {}).get("accessToken") or ""
    print("login      code=%s  tokenLen=%s" % (login.get("code"), len(token)))
except Exception as e:
    print("login ERROR:", e)
    token = ""

# 2. 高德地图配置（js-key / security-js-code 是否下发，需认证）
try:
    cfg = call("GET", "/map/config", token=token)
    data = cfg.get("data") or {}
    print("map/config  code=%s  jsKeyLen=%s  secJsCodeLen=%s" % (
        cfg.get("code"), len(data.get("jsKey") or ""), len(data.get("securityJsCode") or "")))
except Exception as e:
    print("map/config ERROR:", e)

# 3. Agent 实测（DeepSeek）：返回应为真实文本而非"未配置"
if token:
    try:
        resp = call("POST", "/admin/agent/test",
                    {"agentType": "VOICE_ASSISTANT", "inputText": "你好，请用一句话介绍你自己。",
                     "maxTokensOverride": 200},
                    token, timeout=90)
        r = resp.get("data") or {}
        print("agent-test code=%s  status=%s  latencyMs=%s" % (resp.get("code"), r.get("callStatus"), r.get("latencyMs")))
        print("agent-test outputText: %s" % (r.get("outputText") or "")[:300])
    except Exception as e:
        print("agent-test ERROR:", e)
