#!/usr/bin/env python3
"""OTA nginx 一次性部署：上传 nginx.conf + docker-compose.yml → 建 ota 目录 → docker compose up -d → 验证。
不重传 jar、不 --build，后端容器不受影响。密钥走环境变量 SSHH/SSHU/SSHPW，脚本不含机密。"""
import os
import time
import paramiko

HOST = os.environ["SSHH"]
USER = os.environ.get("SSHU", "root")
PASS = os.environ["SSHPW"]
LOCAL_DIR = os.path.dirname(os.path.abspath(__file__))
REMOTE_DIR = "/opt/blindtravel"
FILES = ["nginx.conf", "docker-compose.yml"]


def main():
    ssh = paramiko.SSHClient()
    ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    ssh.connect(HOST, username=USER, password=PASS, timeout=20)

    sftp = ssh.open_sftp()
    # 1. 建远端目录（正斜杠）
    for d in (REMOTE_DIR, REMOTE_DIR + "/ota", REMOTE_DIR + "/ota/assets"):
        try:
            sftp.stat(d)
        except IOError:
            sftp.mkdir(d)
            print(f"mkdir {d}")
    # 2. 上传 nginx.conf + docker-compose.yml
    for f in FILES:
        local = os.path.join(LOCAL_DIR, f)
        remote = REMOTE_DIR + "/" + f
        sftp.put(local, remote)
        print(f"uploaded {f} -> {remote} ({sftp.stat(remote).st_size} bytes)")
    sftp.close()

    # 3. 起 nginx（无 --build，不影响 app/postgres/redis）
    def run(cmd, timeout=300):
        _, out, err = ssh.exec_command(cmd, timeout=timeout)
        o = out.read().decode()
        e = err.read().decode()
        print(f"$ {cmd}\n{o}{e}")
        return o + e

    run(f"cd {REMOTE_DIR} && docker compose up -d", timeout=300)

    # 4. 验证 nginx 容器 + 端口监听
    for _ in range(6):
        time.sleep(5)
        ps = run("docker ps --filter name=blindtravel-nginx --format '{{.Names}} | {{.Status}}'")
        if ps.strip().startswith("blindtravel-nginx"):
            break
    # /ota 首次会 404（manifest 未上传），能通即证明 nginx 在监听
    run("curl -s -o /dev/null -w 'nginx /ota http=%{http_code}\\n' http://localhost:8082/ota")
    ssh.close()
    print("OTA nginx 部署完成。首次发布请运行 app-mobile/ota_publish.py。")


if __name__ == "__main__":
    main()
