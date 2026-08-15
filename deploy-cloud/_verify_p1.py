#!/usr/bin/env python3
"""部署后核对 P1：prod profile、密钥已注入、无 SQL 控制台、CORS、管理端。不打印密钥值。"""
import os
import paramiko

ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
ssh.connect(os.environ["SSHH"], username=os.environ.get("SSHU", "root"),
            password=os.environ["SSHPW"], timeout=20)


def run(cmd):
    _, out, err = ssh.exec_command(cmd, timeout=60)
    return (out.read() + err.read()).decode()


inspect = run("docker inspect -f '{{range .Config.Env}}{{println .}}{{end}}' blindtravel-app")
want = {
    "SPRING_PROFILES_ACTIVE",
    "JWT_SECRET",
    "CORS_ALLOWED_ORIGINS",
    "SPRING_DATASOURCE_PASSWORD",
}
for line in inspect.splitlines():
    if "=" not in line:
        continue
    k, v = line.split("=", 1)
    if k in want:
        shown = v if k in ("SPRING_PROFILES_ACTIVE", "CORS_ALLOWED_ORIGINS") else f"<hidden len={len(v)}>"
        print(f"{k}={shown}")

print("--- logs ---")
print(run("docker logs blindtravel-app 2>&1 | grep -E 'profile is active|StdOutImpl' | tail -20"))
ssh.close()
