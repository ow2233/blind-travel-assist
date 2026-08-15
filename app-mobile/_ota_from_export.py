#!/usr/bin/env python3
"""从本地 expo export 产物生成 expo-updates 协议清单并上传到自有 OTA 服务器。
不依赖 EAS 登录。密钥走环境变量 SSHH/SSHU/SSHPW。"""
import base64
import hashlib
import json
import os
import shutil
import uuid
from datetime import datetime, timezone

import paramiko

ROOT = os.path.dirname(os.path.abspath(__file__))
DIST = os.path.join(ROOT, "dist-ota")
META = os.path.join(DIST, "metadata.json")
OUT = os.path.join(ROOT, ".ota")
ASSETS_OUT = os.path.join(OUT, "assets")
OLD_MANIFEST = os.path.join(OUT, "manifest.json")
SELF_BASE = "http://8.138.118.78:8082/ota-assets"
REMOTE_OTA = "/opt/blindtravel/ota"
RUNTIME = "1.0.2"

CONTENT_TYPE = {
    "ttf": "font/ttf",
    "png": "image/png",
    "xml": "application/xml",
    "js": "application/javascript",
    "hbc": "application/javascript",
}


def b64url_sha256(data: bytes) -> str:
    return base64.urlsafe_b64encode(hashlib.sha256(data).digest()).decode().rstrip("=")


def md5_hex(data: bytes) -> str:
    return hashlib.md5(data).hexdigest()


def load_extra():
    extra = {}
    if os.path.isfile(OLD_MANIFEST):
        with open(OLD_MANIFEST, encoding="utf-8") as f:
            extra = json.load(f).get("extra") or {}
    extra.setdefault("eas", {"projectId": "d2b41c5d-9e22-47a5-a3b1-bfba7d1f9ae0"})
    extra.setdefault("scopeKey", "@ow2233/app-mobile")
    return extra


def pack_file(rel_path: str, ext: str, files: dict) -> dict:
    abs_path = os.path.join(DIST, rel_path.replace("/", os.sep).replace("\\", os.sep))
    data = open(abs_path, "rb").read()
    file_hash = b64url_sha256(data)
    key = md5_hex(data)
    files[file_hash] = data
    item = {
        "hash": file_hash,
        "key": key,
        "contentType": CONTENT_TYPE.get(ext, "application/octet-stream"),
        "url": f"{SELF_BASE}/{file_hash}",
    }
    if ext not in ("js", "hbc"):
        item["fileExtension"] = f".{ext}"
    return item


def main():
    meta = json.load(open(META, encoding="utf-8"))
    android = meta["fileMetadata"]["android"]
    os.makedirs(ASSETS_OUT, exist_ok=True)
    files = {}

    launch = pack_file(android["bundle"], "hbc", files)
    assets = []
    for a in android.get("assets") or []:
        ext = a.get("ext") or "bin"
        assets.append(pack_file(a["path"], ext, files))

    manifest = {
        "id": str(uuid.uuid4()),
        "createdAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z",
        "runtimeVersion": RUNTIME,
        "launchAsset": launch,
        "assets": assets,
        "metadata": {"branchName": "preview", "updateGroup": str(uuid.uuid4())},
        "extra": load_extra(),
    }

    for name, data in files.items():
        with open(os.path.join(ASSETS_OUT, name), "wb") as f:
            f.write(data)
    manifest_path = os.path.join(OUT, "manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
    print(f"manifest id={manifest['id']} assets={len(files)} launch={launch['hash']}")

    ssh = paramiko.SSHClient()
    ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    ssh.connect(os.environ["SSHH"], username=os.environ.get("SSHU", "root"),
                password=os.environ["SSHPW"], timeout=20)
    sftp = ssh.open_sftp()

    def mkdirs(path):
        cur = ""
        for seg in path.strip("/").split("/"):
            cur += "/" + seg
            try:
                sftp.stat(cur)
            except IOError:
                sftp.mkdir(cur)

    mkdirs(REMOTE_OTA + "/assets")
    sftp.put(manifest_path, REMOTE_OTA + "/manifest.json")
    print("uploaded manifest.json")
    for fn in sorted(os.listdir(ASSETS_OUT)):
        sftp.put(os.path.join(ASSETS_OUT, fn), REMOTE_OTA + "/assets/" + fn)
        print(f"uploaded asset {fn}")
    sftp.close()
    ssh.close()
    print("OTA 发布完成 → http://8.138.118.78:8082/ota")


if __name__ == "__main__":
    main()
