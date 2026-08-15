#!/usr/bin/env python3
"""只更新后端 jar 并重建 app 容器，不动 nginx / 管理端。"""
import os
import time
import paramiko

HOST = os.environ["SSHH"]
USER = os.environ.get("SSHU", "root")
PASS = os.environ["SSHPW"]
LOCAL = os.path.join(os.path.dirname(os.path.abspath(__file__)), "assist-0.1.0.jar")
REMOTE = "/opt/blindtravel/assist-0.1.0.jar"


def main():
    ssh = paramiko.SSHClient()
    ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    ssh.connect(HOST, username=USER, password=PASS, timeout=20)
    sftp = ssh.open_sftp()
    sftp.put(LOCAL, REMOTE)
    print(f"uploaded jar {sftp.stat(REMOTE).st_size} bytes")
    sftp.close()

    def run(cmd, timeout=600):
        _, out, err = ssh.exec_command(cmd, timeout=timeout)
        text = (out.read() + err.read()).decode()
        print(f"$ {cmd}\n{text}")
        return text

    run("cd /opt/blindtravel && docker compose up -d --build --force-recreate app", timeout=600)
    for _ in range(12):
        time.sleep(8)
        ps = run("docker ps --filter name=blindtravel-app --format '{{.Status}}'")
        if "Up" in ps and "second" not in ps:
            break
    run("curl -s -o /dev/null -w 'app/version http=%{http_code}\\n' http://localhost:8080/api/v1/app/version")
    ssh.close()


if __name__ == "__main__":
    main()
