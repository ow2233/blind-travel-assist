#!/usr/bin/env python3
"""把 APK 下载链接发到指定邮箱。授权码从环境变量读取，绝不硬编码。

用法: SMTP_PASS=<授权码> python _send_apk.py <apk-url> [build-id]
"""
import os
import smtplib
import sys
from email.header import Header
from email.mime.text import MIMEText

SMTP_HOST = "smtp.qq.com"
SMTP_PORT = 587
FROM = "2523171767@qq.com"
TO = "2523171767@qq.com"

url = sys.argv[1] if len(sys.argv) > 1 else ""
build_id = sys.argv[2] if len(sys.argv) > 2 else ""
pw = os.environ.get("SMTP_PASS")
if not pw:
    print("缺少 SMTP_PASS 环境变量")
    sys.exit(2)

subject = f"盲人出行协助 APK 构建完成{build_id and (' ' + build_id) or ''}"
body = (
    "构建完成，APK 下载链接：\n\n"
    f"{url}\n\n"
    "（安卓预览包，直接下载安装即可）"
)
msg = MIMEText(body, "plain", "utf-8")
msg["From"] = FROM
msg["To"] = TO
msg["Subject"] = Header(subject, "utf-8")

s = smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=30)
s.starttls()
s.login(FROM, pw)
s.sendmail(FROM, [TO], msg.as_string())
s.quit()
print("已发送到", TO)
