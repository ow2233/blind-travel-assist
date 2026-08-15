#!/usr/bin/env python3
"""OTA 自托管发布：从 EAS 拉取最新更新清单 + 资源 → 改写资源 URL 指向自有服务器 → SFTP 上传到云端 nginx。

用法：
  1. 先发布到 EAS：  EXPO_TOKEN=<token> npx eas-cli update --branch preview --environment preview --non-interactive
  2. 再跑本脚本：    python ota_publish.py            （拉取+改写+上传）
     （仅本地拉取验证：python ota_publish.py --skip-upload）

说明：assets.eascdn.net 的资源下载需要带 authorization 头（EAS-HMAC-SHA256 限时签名），
该头存在 multipart 的 extensions 部分 assetRequestHeaders 里，按资源 key 字段索引。
密钥只走环境变量 SSHH/SSHU/SSHPW，脚本不含任何机密、不写死任何密码。
"""
import os
import sys
import json
import urllib.request

PROJECT_ID = "d2b41c5d-9e22-47a5-a3b1-bfba7d1f9ae0"
EAS_URL = f"https://u.expo.dev/{PROJECT_ID}"
CHANNEL = "preview"
RUNTIME = "1.0.2"
CDN_HOST = "https://assets.eascdn.net"
SELF_BASE = "http://8.138.118.78:8082/ota-assets"

REMOTE_OTA = "/opt/blindtravel/ota"


def fetch_manifest():
    """GET 更新清单（multipart 或纯 JSON），返回 (raw_bytes, content_type)。"""
    headers = {
        "Accept": "multipart/mixed,application/expo+json,application/json",
        "expo-channel-name": CHANNEL,
        "Expo-Runtime-Version": RUNTIME,
        "Expo-Platform": "android",
        "Expo-Protocol-Version": "1",
        "Expo-API-Version": "1",
        "Expo-Updates-Environment": "BARE",
        "User-Agent": "okhttp/4.12.0",
    }
    req = urllib.request.Request(EAS_URL, headers=headers)
    with urllib.request.urlopen(req, timeout=30) as resp:
        raw = resp.read()
        ctype = resp.headers.get("Content-Type", "")
    return raw, ctype


def _part_name(part):
    disp = part.get("Content-Disposition", "")
    for seg in disp.split(";"):
        seg = seg.strip()
        if seg.startswith("name="):
            return seg[len("name="):].strip('"').strip()
    return None


def extract_parts(raw, ctype):
    """返回 (manifest_json_str, extensions_json_str)。非 multipart 时 extensions 为 None。"""
    if ctype.startswith("multipart/"):
        from email import policy
        from email.parser import BytesParser
        msg = BytesParser(policy=policy.default).parsebytes(
            b"Content-Type: " + ctype.encode() + b"\r\n\r\n" + raw
        )
        manifest = None
        extensions = None
        for part in msg.iter_parts():
            name = _part_name(part)
            if name == "manifest":
                manifest = part.get_payload(decode=True).decode("utf-8")
            elif name == "extensions":
                extensions = part.get_payload(decode=True).decode("utf-8")
        if manifest is None:
            raise RuntimeError("multipart 响应中未找到 manifest 部分")
        return manifest, extensions
    return raw.decode("utf-8"), None


def rewrite_asset_urls(manifest, asset_headers):
    """原地改写 launchAsset.url / assets[].url，返回 {storageKey: {url, headers}}。"""
    to_download = {}

    def handle(asset):
        url = asset.get("url")
        if not url or not url.startswith(CDN_HOST + "/"):
            return
        storage_key = url.split("?", 1)[0].rsplit("/", 1)[-1]
        asset["url"] = f"{SELF_BASE}/{storage_key}"
        hdrs = (asset_headers or {}).get(asset.get("key"), {})
        to_download[storage_key] = {"url": url, "headers": hdrs}

    if manifest.get("launchAsset"):
        handle(manifest["launchAsset"])
    for a in manifest.get("assets") or []:
        handle(a)
    return to_download


def download_asset(storage_key, info, assets_dir):
    headers = {"User-Agent": "okhttp/4.12.0"}
    headers.update(info.get("headers") or {})  # 带上 authorization 限时签名头
    req = urllib.request.Request(info["url"], headers=headers)
    with urllib.request.urlopen(req, timeout=120) as resp:
        data = resp.read()
    with open(os.path.join(assets_dir, storage_key), "wb") as f:
        f.write(data)
    print(f"  asset {storage_key} <- {len(data)} bytes")


def upload(ssh, manifest_path, assets_dir):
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
    print(f"uploaded manifest.json -> {REMOTE_OTA}/manifest.json")
    for fn in sorted(os.listdir(assets_dir)):
        sftp.put(os.path.join(assets_dir, fn), REMOTE_OTA + "/assets/" + fn)
        print(f"uploaded asset {fn}")
    sftp.close()


def main():
    skip_upload = "--skip-upload" in sys.argv

    print(f"拉取清单 {EAS_URL} (channel={CHANNEL}, runtime={RUNTIME}) ...")
    raw, ctype = fetch_manifest()
    print(f"  响应 Content-Type: {ctype}, {len(raw)} bytes")
    manifest_str, extensions_str = extract_parts(raw, ctype)
    manifest = json.loads(manifest_str)
    print(f"  manifest id={manifest.get('id')} runtimeVersion={manifest.get('runtimeVersion')}")

    asset_headers = {}
    if extensions_str:
        try:
            asset_headers = json.loads(extensions_str).get("assetRequestHeaders", {}) or {}
        except (ValueError, AttributeError):
            asset_headers = {}

    to_download = rewrite_asset_urls(manifest, asset_headers)
    print(f"  资源数: {len(to_download)}")

    local_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".ota")
    assets_dir = os.path.join(local_dir, "assets")
    os.makedirs(assets_dir, exist_ok=True)
    manifest_path = os.path.join(local_dir, "manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
    print(f"  已写出改写后的清单 -> {manifest_path}")

    for storage_key, info in to_download.items():
        download_asset(storage_key, info, assets_dir)

    if skip_upload:
        print("--skip-upload：仅本地拉取，不上传。")
        return

    import paramiko
    ssh = paramiko.SSHClient()
    ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    ssh.connect(os.environ["SSHH"], username=os.environ.get("SSHU", "root"),
                password=os.environ["SSHPW"], timeout=20)
    upload(ssh, manifest_path, assets_dir)
    ssh.close()
    print("OTA 发布完成 → http://8.138.118.78:8082/ota")


if __name__ == "__main__":
    main()
