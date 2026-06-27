import json
import mimetypes
import os
import shutil
import tempfile
import urllib.parse
import urllib.request
from concurrent.futures import FIRST_COMPLETED, ThreadPoolExecutor, wait
from pathlib import Path

API_BUCKET = "astrology-automation.firebasestorage.app"
STATE_FILE = Path(r"C:/Users/HP/astrology-automation/scripts/upload_master_files_state.json")
LOCK_FILE = Path(r"C:/Users/HP/astrology-automation/scripts/upload_master_files.lock")
MASTER_ROOT = Path(r"D:/OneDrive - Bharat Patni Astrologer/Companies/Bharat Patni Astrologer/Astro New/Master")
MAX_WORKERS = min(8, max(4, (os.cpu_count() or 4)))
SAVE_EVERY = 25

FOLDER_MAP = {
    "Audio Files": "Audio",
    "Match Making": "MatchMaking",
    "Horoscope": "Horoscope",
    "Media": "Media",
    "Accounts": "Accounts",
}


def load_state():
    if not STATE_FILE.exists():
        return {"uploaded": {}, "skipped": {}}
    return json.loads(STATE_FILE.read_text(encoding="utf-8"))


def save_state(state):
    temp_file = STATE_FILE.with_suffix(".tmp")
    temp_file.write_text(json.dumps(state, indent=2), encoding="utf-8")
    os.replace(temp_file, STATE_FILE)


def sanitize_rel_path(path: Path):
    return str(path).replace("\\", "/")


def open_binary_bytes(local_file: Path):
    try:
        return local_file.read_bytes()
    except OSError:
        with tempfile.TemporaryDirectory() as temp_dir:
            temp_path = Path(temp_dir) / local_file.name
            shutil.copy2(local_file, temp_path)
            return temp_path.read_bytes()


def upload_file(local_file: Path, storage_path: str):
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


def iter_client_files():
    for client_dir in MASTER_ROOT.iterdir():
        if not client_dir.is_dir():
            continue
        client_name = client_dir.name
        for source_dir in client_dir.iterdir():
            if not source_dir.is_dir():
                continue
            source_name = source_dir.name
            target_name = FOLDER_MAP.get(source_name, source_name)
            for file_path in source_dir.rglob("*"):
                if not file_path.is_file():
                    continue
                if file_path.name.lower() in {"thumbs.db", ".ds_store"}:
                    continue
                rel = file_path.relative_to(source_dir)
                storage_path = sanitize_rel_path(Path("clients") / client_name / target_name / rel)
                yield client_name, file_path, storage_path


def main():
    lock_handle = None
    try:
        lock_handle = os.open(str(LOCK_FILE), os.O_CREAT | os.O_EXCL | os.O_RDWR)
    except FileExistsError:
        raise SystemExit("upload_master_files.py is already running")
    try:
        state = load_state()
        uploaded = state.setdefault("uploaded", {})
        skipped = state.setdefault("skipped", {})
        skipped.clear()

        total = 0
        uploaded_count = 0
        skipped_count = 0

        pending = []
        for _client_name, local_file, storage_path in iter_client_files():
            total += 1
            key = str(local_file)
            stamp = f"{local_file.stat().st_size}:{int(local_file.stat().st_mtime)}"
            if uploaded.get(key) == stamp:
                skipped_count += 1
                continue
            pending.append((key, local_file, storage_path, stamp))

        with ThreadPoolExecutor(max_workers=MAX_WORKERS) as executor:
            in_flight = {}
            pending_iter = iter(pending)

            def submit_more():
                while len(in_flight) < MAX_WORKERS:
                    try:
                        key, local_file, storage_path, stamp = next(pending_iter)
                    except StopIteration:
                        break
                    future = executor.submit(upload_file, local_file, storage_path)
                    in_flight[future] = (key, local_file, storage_path, stamp)

            submit_more()
            while in_flight:
                done, _ = wait(in_flight.keys(), return_when=FIRST_COMPLETED)
                for future in done:
                    key, local_file, storage_path, stamp = in_flight.pop(future)
                    try:
                        future.result()
                        uploaded[key] = stamp
                        uploaded_count += 1
                        if uploaded_count % SAVE_EVERY == 0:
                            save_state(state)
                            print(f"uploaded {uploaded_count} files...")
                    except Exception as exc:
                        skipped[key] = {"storagePath": storage_path, "error": str(exc)}
                        save_state(state)
                        print(f"FAILED: {local_file} -> {storage_path} :: {exc}")
                submit_more()

        save_state(state)
        print(json.dumps({
            "total_seen": total,
            "uploaded_now": uploaded_count,
            "already_uploaded": skipped_count,
            "failed": len(skipped)
        }, indent=2))
    finally:
        if lock_handle is not None:
            os.close(lock_handle)
        if LOCK_FILE.exists():
            LOCK_FILE.unlink()


if __name__ == "__main__":
    main()
