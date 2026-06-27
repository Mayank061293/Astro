import json
import mimetypes
import shutil
import subprocess
import tempfile
import urllib.parse
import urllib.request
from pathlib import Path

API_BUCKET = "astrology-automation.firebasestorage.app"
STATE_FILE = Path(r"C:/Users/HP/astrology-automation/scripts/upload_master_files_state.json")


def load_state():
    return json.loads(STATE_FILE.read_text(encoding="utf-8"))


def save_state(state):
    STATE_FILE.write_text(json.dumps(state, indent=2), encoding="utf-8")


def open_binary_bytes(local_file: Path):
    try:
        return local_file.read_bytes()
    except OSError:
        with tempfile.TemporaryDirectory() as temp_dir:
            temp_path = Path(temp_dir) / local_file.name
            shutil.copy2(local_file, temp_path)
            return temp_path.read_bytes()


def upload_via_urllib(local_file: Path, storage_path: str):
    content_type = mimetypes.guess_type(local_file.name)[0] or "application/octet-stream"
    encoded_name = urllib.parse.quote(storage_path, safe="")
    url = f"https://firebasestorage.googleapis.com/v0/b/{API_BUCKET}/o?uploadType=media&name={encoded_name}"
    body = open_binary_bytes(local_file)
    req = urllib.request.Request(url, data=body, method="POST", headers={"Content-Type": content_type})
    with urllib.request.urlopen(req, timeout=300) as resp:
        payload = json.loads(resp.read().decode("utf-8"))
    if "error" in payload:
        raise RuntimeError(payload["error"].get("message", "upload error"))
    return payload


def upload_via_powershell(local_file: Path, storage_path: str):
    content_type = mimetypes.guess_type(local_file.name)[0] or "application/octet-stream"
    encoded_name = urllib.parse.quote(storage_path, safe="")
    safe_file = str(local_file).replace("'", "''")
    command = (
        f"$resp = Invoke-RestMethod -Uri "
        f"'https://firebasestorage.googleapis.com/v0/b/{API_BUCKET}/o?uploadType=media&name={encoded_name}' "
        f"-Method Post -InFile '{safe_file}' "
        f"-ContentType '{content_type}'; "
        f"$resp | ConvertTo-Json -Depth 6"
    )
    result = subprocess.run(
        ["powershell", "-NoProfile", "-Command", command],
        capture_output=True,
        text=True,
        check=False,
    )
    if result.returncode != 0:
        raise RuntimeError(result.stderr.strip() or result.stdout.strip() or "PowerShell upload failed")
    payload = json.loads(result.stdout)
    if "error" in payload:
        raise RuntimeError(payload["error"].get("message", "upload error"))
    return payload


def main():
    state = load_state()
    uploaded = state.setdefault("uploaded", {})
    skipped = state.setdefault("skipped", {})
    failed_items = list(skipped.items())
    recovered = 0
    still_failed = {}

    for local_path, meta in failed_items:
        file_path = Path(local_path)
        storage_path = meta["storagePath"]
        stamp = f"{file_path.stat().st_size}:{int(file_path.stat().st_mtime)}" if file_path.exists() else ""
        try:
            upload_via_urllib(file_path, storage_path)
            uploaded[local_path] = stamp
            recovered += 1
            continue
        except Exception as urllib_error:
            try:
                upload_via_powershell(file_path, storage_path)
                uploaded[local_path] = stamp
                recovered += 1
                continue
            except Exception as ps_error:
                still_failed[local_path] = {"storagePath": storage_path, "error": f"urllib: {urllib_error} | powershell: {ps_error}"}

    state["skipped"] = still_failed
    save_state(state)
    print(json.dumps({"retried": len(failed_items), "recovered": recovered, "remaining_failed": len(still_failed)}, indent=2))


if __name__ == "__main__":
    main()
