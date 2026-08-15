#!/usr/bin/env python3
"""实测云端 /asr：登录拿 token → 生成测试音频 POST，验证语音识别链路与错误码。不含机密。"""
import base64
import io
import json
import math
import struct
import urllib.request
import urllib.error
import wave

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
print("login ok:", login["data"]["username"])


def make_wav(seconds=2.0, rate=16000):
    buf = io.BytesIO()
    w = wave.open(buf, "wb")
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(rate)
    frames = bytearray()
    for i in range(int(seconds * rate)):
        t = i / rate
        seg = int(t * 4) % 4  # 每 0.5s 一段，含静音段
        f = 0 if seg == 0 else 700 + 150 * seg
        v = int(12000 * math.sin(2 * math.pi * f * t)) if f else 0
        frames += struct.pack("<h", v)
    w.writeframes(bytes(frames))
    w.close()
    return buf.getvalue()


audio = make_wav()
try:
    res = post("/asr", {"format": "wav", "speech": base64.b64encode(audio).decode()}, token)
    print(json.dumps(res, ensure_ascii=False))
except urllib.error.HTTPError as e:
    print("HTTP", e.code, e.read().decode())

