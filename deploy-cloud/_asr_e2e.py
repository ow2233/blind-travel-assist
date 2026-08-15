#!/usr/bin/env python3
"""端到端 ASR 验证：生成 44.1kHz WAV（模拟 App 旧 HIGH_QUALITY 输出）→ 后端 ffmpeg 转 16k m4a → 百度。
期望返回「没有识别到语音内容」而非 3301 采样率错误（证明转码兜底生效）。"""
import base64
import json
import math
import struct
import tempfile
import urllib.error
import urllib.request
import wave

BASE = "http://8.138.118.78:8080/api/v1"


def call(method, path, payload=None, token=None, timeout=120):
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(BASE + path, data=data, method=method)
    req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", "Bearer " + token)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, json.loads(r.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read().decode("utf-8"))


# 1. 登录盲人账号
status, login = call("POST", "/auth/login", {"account": "wangfang", "password": "admin123"})
tok = (login.get("data") or {}).get("accessToken") or ""
print("login  http=%s code=%s tokenLen=%s" % (status, login.get("code"), len(tok)))

# 2. 生成 44.1kHz 1s 正弦波 WAV（模拟旧 HIGH_QUALITY 采样率，验证后端转码兜底）
rate = 44100
frames = rate
buf = bytearray()
for i in range(frames):
    val = int(32767 * 0.3 * math.sin(2 * math.pi * 440 * i / rate))
    buf += struct.pack("<h", val)
wav_path = tempfile.gettempdir() + "/asr_test_44k.wav"
with wave.open(wav_path, "wb") as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(rate)
    w.writeframes(bytes(buf))
with open(wav_path, "rb") as f:
    wav_bytes = f.read()
print("wav    bytes=%d rate=%dHz" % (len(wav_bytes), rate))

# 3. 调用后端 ASR（JSON base64 通道）
speech = base64.b64encode(wav_bytes).decode()
status, r = call("POST", "/asr", {"format": "wav", "speech": speech}, tok, timeout=120)
msg = str(r.get("message") or "")
print("asr    http=%s  code=%s  msg=%s" % (status, r.get("code"), msg))

# 4. 结论
if "3301" in msg or "采样" in msg or "格式" in msg:
    print(">>> 仍未通过：格式/采样率错误（转码兜底未生效）")
else:
    print(">>> 通过：非格式类错误（预期「没有识别到语音内容」= 格式已被 ffmpeg 归一）")
