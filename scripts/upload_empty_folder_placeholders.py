import json
import mimetypes
import time
import urllib.parse
import urllib.request
from pathlib import Path

API_BUCKET = "astrology-automation.firebasestorage.app"
MASTER_ROOT = Path(r"D:/OneDrive - Bharat Patni Astrologer/Companies/Bharat Patni Astrologer/Astro New/Master")
STATE_FILE = Path(r"C:/Users/HP/astrology-automation/scripts/upload_empty_folder_placeholders_state.json")

FOLDER_MAP = {
    "Audio Files": "Audio",
    "Match Making": "MatchMaking",
    "Horoscope": "Horoscope",
    "Media": "Media",
    "Accounts": "Accounts",
}


def load_state():
    if not STATE_FILE.exists():
        return {"uploaded": [], "failed": {}}
    return json.loads(STATE_FILE.read_text(encoding="utf-8"))


def save_state(state):
    STATE_FILE.write_text(json.dumps(state, indent=2), encoding="utf-8")


def upload_placeholder(storage_path: str):
    encoded_name = urllib.parse.quote(storage_path, safe="")
    url = f"https://firebasestorage.googleapis.com/v0/b/{API_BUCKET}/o?uploadType=media&name={encoded_name}"
    last_error = None
    for attempt in range(3):
        try:
            req = urllib.request.Request(
                url,
                data=b"folder",
                method="POST",
                headers={"Content-Type": mimetypes.guess_type(".keep")[0] or "application/octet-stream"},
            )
            with urllib.request.urlopen(req, timeout=120) as resp:
                payload = json.loads(resp.read().decode("utf-8"))
            if "error" in payload:
                raise RuntimeError(payload["error"].get("message", "upload error"))
            return
        except Exception as exc:
            last_error = exc
            time.sleep(1.5 * (attempt + 1))
    raise last_error


def iter_empty_directories():
    for client_dir in MASTER_ROOT.iterdir():
        if not client_dir.is_dir():
            continue
        client_name = client_dir.name
        for directory in client_dir.rglob("*"):
            if not directory.is_dir():
                continue
            if any(child.is_file() for child in directory.iterdir()):
                continue
            if any(child.is_dir() for child in directory.iterdir()):
                continue

            relative_parts = directory.relative_to(client_dir).parts
            if not relative_parts:
                continue
            top_level = FOLDER_MAP.get(relative_parts[0], relative_parts[0])
            storage_parts = ("clients", client_name, top_level, *relative_parts[1:], ".keep")
            yield directory, "/".join(storage_parts)


def main():
    state = load_state()
    uploaded = set(state.get("uploaded", []))
    failed = state.get("failed", {})
    uploaded_now = 0

    for _directory, storage_path in iter_empty_directories():
        if storage_path in uploaded:
            continue
        try:
            upload_placeholder(storage_path)
            uploaded.add(storage_path)
            failed.pop(storage_path, None)
            uploaded_now += 1
            state["uploaded"] = sorted(uploaded)
            state["failed"] = failed
            save_state(state)
        except Exception as exc:
            failed[storage_path] = str(exc)
            state["uploaded"] = sorted(uploaded)
            state["failed"] = failed
            save_state(state)

    state["uploaded"] = sorted(uploaded)
    state["failed"] = failed
    save_state(state)
    print(json.dumps({
        "uploaded_placeholders": uploaded_now,
        "total_placeholders": len(uploaded),
        "failed_placeholders": len(failed)
    }, indent=2))


if __name__ == "__main__":
    main()
