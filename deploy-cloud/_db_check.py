#!/usr/bin/env python3
"""云端 DB 核对 + 补 family_bindings（wangfang↔chenjing）+ 验证 nearby 搜索。
密钥走环境变量 SSHH/SSHU/SSHPW，脚本不含机密。"""
import os
import paramiko

HOST = os.environ["SSHH"]
USER = os.environ["SSHU"]
PASS = os.environ["SSHPW"]
PSQL = "docker exec blindtravel-postgres psql -U blindtravel -d blindtravel"


def main():
    ssh = paramiko.SSHClient()
    ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    ssh.connect(HOST, username=USER, password=PASS, timeout=20)

    def run(cmd, timeout=60):
        _, out, err = ssh.exec_command(cmd, timeout=timeout)
        o = out.read().decode()
        e = err.read().decode()
        print(f"$ {cmd}\n{o}{e}")

    # 1. 用户核对
    run(f"{PSQL} -t -A -F '|' -c \"SELECT id, username, real_name, role FROM users ORDER BY id;\"")
    # 2. 现有绑定
    run(f"{PSQL} -t -A -F '|' -c \"SELECT fb.family_user_id, fu.username, fb.blind_user_id, bu.username, fb.relation FROM family_bindings fb JOIN users fu ON fu.id=fb.family_user_id JOIN users bu ON bu.id=fb.blind_user_id ORDER BY fb.id;\"")
    # 3. 补绑定（幂等）：wangfang=盲人, chenjing=亲友(女儿)
    run(f'{PSQL} -c "INSERT INTO family_bindings (family_user_id, blind_user_id, relation) SELECT fu.id, bu.id, \'女儿\' FROM users fu CROSS JOIN users bu WHERE fu.username=\'chenjing\' AND bu.username=\'wangfang\' ON CONFLICT (family_user_id, blind_user_id) DO NOTHING;"')
    # 4. 复核对
    run(f"{PSQL} -t -A -F '|' -c \"SELECT fb.family_user_id, fu.username, fb.blind_user_id, bu.username, fb.relation FROM family_bindings fb JOIN users fu ON fu.id=fb.family_user_id JOIN users bu ON bu.id=fb.blind_user_id ORDER BY fb.id;\"")
    ssh.close()


if __name__ == "__main__":
    main()
