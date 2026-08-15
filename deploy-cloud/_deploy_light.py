#!/usr/bin/env python3
"""轻量云端部署：jar 未变时只上传 .env + docker-compose.yml → 重建容器 → 健康检查 + BAIDU 变量脱敏验证。
用法（凭据从环境变量读，脚本不含机密）：SSHH=... SSHU=... SSHPW=... python _deploy_light.py
远端路径一律用正斜杠（Linux）。"""
import os
import time
import paramiko

HOST = os.environ["SSHH"]
USER = os.environ["SSHU"]
PASS = os.environ["SSHPW"]
REMOTE_DIR = "/opt/blindtravel"
FILES = ["docker-compose.yml", ".env"]  # jar 未变，不重传

def main():
    ssh = paramiko.SSHClient()
    ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    ssh.connect(HOST, username=USER, password=PASS, timeout=20)

    # 1. 上传（远端路径用正斜杠）
    sftp = ssh.open_sftp()
    for f in FILES:
        remote = REMOTE_DIR + "/" + f
        sftp.put(f, remote)
        size = sftp.stat(remote).st_size
        print(f"uploaded {f} -> {remote} ({size} bytes)")
    sftp.close()

    # 2. 重建容器（compose 配置变化会触发 recreate）
    def run(cmd, timeout=600):
        _, out, err = ssh.exec_command(cmd, timeout=timeout)
        o = out.read().decode()
        e = err.read().decode()
        print(f"$ {cmd}\n{o}{e}")
        return o + e

    run(f"cd {REMOTE_DIR} && docker compose up -d --build", timeout=600)

    # 3. 健康检查 + BAIDU 注入验证（只打印是否设置与长度，不泄露值）
    for _ in range(12):
        time.sleep(10)
        ps = run("docker ps --filter name=blindtravel-app --format '{{.Status}}'")
        if ps.strip().startswith("Up") and "seconds" not in ps:
            break
    run("docker ps --filter name=blindtravel-app --format '{{.Names}} | {{.Status}}'")
    run("docker exec blindtravel-app sh -c 'for v in BAIDU_ASR_APP_ID BAIDU_ASR_API_KEY BAIDU_ASR_SECRET_KEY; do eval x=\\$v; echo \"$v set=${x:+yes} len=${#x}\"; done'")
    run("curl -s -o /dev/null -w 'app/version http=%{http_code}\\n' http://localhost:8080/api/v1/app/version")
    ssh.close()


if __name__ == "__main__":
    main()
