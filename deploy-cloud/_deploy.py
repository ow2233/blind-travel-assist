#!/usr/bin/env python3
"""云端部署：SFTP 上传 deploy-cloud 目录文件 → docker compose up -d --build → 健康检查。
远端路径一律用正斜杠（Linux）。密钥走环境变量 SSHH/SSHU/SSHPW，脚本不含机密。"""
import os
import time
import paramiko

HOST = os.environ["SSHH"]
USER = os.environ["SSHU"]
PASS = os.environ["SSHPW"]
LOCAL_DIR = os.path.dirname(os.path.abspath(__file__))
REMOTE_DIR = "/opt/blindtravel"
FILES = ["Dockerfile", "docker-compose.yml", ".env", "assist-0.1.0.jar", "nginx.conf", "admin.tar.gz"]


def main():
    ssh = paramiko.SSHClient()
    ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    ssh.connect(HOST, username=USER, password=PASS, timeout=20)

    # 0. 清理上次误传的反斜杠文件名（如 /opt/blindtravel\assist-0.1.0.jar）
    sftp = ssh.open_sftp()
    try:
        for f in FILES:
            bogus = "/opt/blindtravel\\" + f
            try:
                sftp.remove(bogus)
                print(f"removed bogus: {bogus!r}")
            except IOError:
                pass
    except Exception as e:
        print("cleanup warning:", e)

    # 1. 上传（远端路径用正斜杠）
    try:
        sftp.stat(REMOTE_DIR)
    except IOError:
        sftp.mkdir(REMOTE_DIR)
    for f in FILES:
        local = os.path.join(LOCAL_DIR, f)      # 本地 Windows 路径
        remote = REMOTE_DIR + "/" + f           # 远端 Linux 路径
        sftp.put(local, remote)
        size = sftp.stat(remote).st_size
        print(f"uploaded {f} -> {remote} ({size} bytes)")
    sftp.close()

    # 2. 重建
    def run(cmd, timeout=600):
        _, out, err = ssh.exec_command(cmd, timeout=timeout)
        o = out.read().decode()
        e = err.read().decode()
        print(f"$ {cmd}\n{o}{e}")
        return o + e

    run(f"mkdir -p {REMOTE_DIR}/admin {REMOTE_DIR}/ota/assets")
    run(f"rm -rf {REMOTE_DIR}/admin/* && tar -xzf {REMOTE_DIR}/admin.tar.gz -C {REMOTE_DIR}/admin")
    run(f"cd {REMOTE_DIR} && docker compose up -d --build --force-recreate app nginx", timeout=600)

    # 3. 健康检查（给容器启动留时间）
    for _ in range(12):
        time.sleep(10)
        ps = run("docker ps --filter name=blindtravel-app --format '{{.Status}}'")
        if ps.strip().startswith("Up") and "seconds" not in ps:
            break
    run("docker ps --filter name=blindtravel-app --format '{{.Names}} | {{.Status}}'")
    run("curl -s -o /dev/null -w 'app/version http=%{http_code}\\n' http://localhost:8080/api/v1/app/version")
    run("curl -s -o /dev/null -w 'nginx / http=%{http_code}\\n' http://localhost:8082/")
    run("curl -s -o /dev/null -w 'nginx /api/v1/app/version http=%{http_code}\\n' http://localhost:8082/api/v1/app/version")
    run("ls -la /opt/blindtravel/")
    ssh.close()


if __name__ == "__main__":
    main()
