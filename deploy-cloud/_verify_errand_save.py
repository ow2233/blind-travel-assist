#!/usr/bin/env python3
"""验证 /agent/errand-prep/save：建单 → save 落库 → 查库确认 + 亲友通知。"""
import json
import os
import urllib.request

import paramiko

BASE = "http://8.138.118.78:8080/api/v1"


def post(path, body, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    req = urllib.request.Request(BASE + path, data=json.dumps(body).encode(), headers=headers)
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read().decode())


def main():
    login = post("/auth/login", {"account": "wangfang", "password": "admin123"})
    token = login["data"]["accessToken"]

    # 1. 建单（广州坐标，TAXI）
    trip = post("/trips", {
        "originName": "当前位置", "destName": "广州出入境管理局",
        "purpose": "ERRAND", "transportType": "TAXI",
        "originLng": 113.331, "originLat": 23.135,
        "destLng": 113.331, "destLat": 23.135,
    }, token)
    trip_id = trip["data"]["id"]
    print("createTrip id =", trip_id, "destName =", trip["data"].get("destName"))

    # 2. save 办事准备清单
    save = post("/agent/errand-prep/save", {
        "tripId": trip_id, "errandType": "护照办理",
        "items": ["身份证原件", "户口簿原件", "近期白底照片"],
        "steps": ["取号", "填表", "缴费"], "source": "model", "confidence": "high",
    }, token)
    print("save code =", save.get("code"), "msg =", save.get("message"))

    # 3. 查库：errand_preps 记录 + 亲友通知
    ssh = paramiko.SSHClient()
    ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    ssh.connect(os.environ["SSHH"], username=os.environ.get("SSHU", "root"),
                password=os.environ["SSHPW"], timeout=20)
    cmd = (
        f"docker exec blindtravel-postgres psql -U blindtravel -d blindtravel "
        f"-c \"SELECT id, trip_id, errand_type, items, source, confidence FROM errand_preps WHERE trip_id={trip_id};\" "
        f"-c \"SELECT user_id, type, title, related_type, related_id FROM notifications WHERE related_type='TRIP' AND related_id={trip_id} ORDER BY id;\""
    )
    _, out, err = ssh.exec_command(cmd, timeout=30)
    print("=== errand_preps 落库 ===")
    print(out.read().decode())
    e = err.read().decode().strip()
    if e:
        print("[stderr]", e)
    ssh.close()


if __name__ == "__main__":
    main()
