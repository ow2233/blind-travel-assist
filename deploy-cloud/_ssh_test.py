#!/usr/bin/env python3
"""SSH 连接测试：用环境变量凭据尝试连接，成功后打印登录用户确认身份。
用法：SSHU=<用户名> python _ssh_test.py   （SSHH/SSHPW 需已在会话中 export）
"""
import os
import paramiko

host = os.environ["SSHH"]
user = os.environ.get("SSHU", "root")   # 默认试 root
passwd = os.environ["SSHPW"]

ssh = paramiko.SSHClient()
ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
try:
    ssh.connect(host, username=user, password=passwd, timeout=15)
    _, out, _ = ssh.exec_command("whoami; hostname; cat /etc/os-release 2>/dev/null | head -1")
    print("CONNECT OK  user=%s" % user)
    print(out.read().decode().strip())
    ssh.close()
except Exception as e:
    print("CONNECT FAIL  user=%s -> %s" % (user, type(e).__name__,))
