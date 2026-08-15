#!/usr/bin/env python3
"""验证云端「办事准备」：查库确认 V10 生效 + 实测 /agent/errand-prep 生成清单。"""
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


def db_check():
    ssh = paramiko.SSHClient()
    ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    ssh.connect(os.environ["SSHH"], username=os.environ.get("SSHU", "root"),
                password=os.environ["SSHPW"], timeout=20)
    cmd = (
        "docker exec blindtravel-postgres psql -U blindtravel -d blindtravel "
        "-c \"SELECT agent_type, version, status FROM agent_prompt_templates WHERE agent_type='ERRAND_PREP';\" "
        "-c \"SELECT column_name FROM information_schema.columns WHERE table_name='errand_preps' ORDER BY ordinal_position;\""
    )
    _, out, err = ssh.exec_command(cmd, timeout=30)
    print("=== 数据库 V10 检查 ===")
    print(out.read().decode())
    e = err.read().decode().strip()
    if e:
        print("[stderr]", e)
    ssh.close()


def main():
    db_check()
    login = post("/auth/login", {"account": "wangfang", "password": "admin123"})
    token = login["data"]["accessToken"]
    print("login:", login["data"]["username"], login["data"]["role"])
    for text in ["办护照", "去医院挂号"]:
        r = post("/agent/errand-prep", {"inputText": text}, token)
        data = r.get("data", {})
        print(f"\n=== /agent/errand-prep [{text}] ===")
        print(json.dumps(data, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
