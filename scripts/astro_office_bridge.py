from __future__ import annotations

import json
import subprocess
import ctypes
import threading
import uuid
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse, unquote

try:
    import win32api
    import win32con
    import win32gui
    import win32process
    import win32com.client
except Exception:
    win32api = None
    win32con = None
    win32gui = None
    win32process = None
    win32com = None

try:
    from pywinauto.keyboard import send_keys
except Exception:
    send_keys = None

try:
    from pywinauto.controls.win32_controls import ComboBoxWrapper
except Exception:
    ComboBoxWrapper = None

try:
    from pywinauto.controls.win32_controls import EditWrapper
except Exception:
    EditWrapper = None

HOST = "127.0.0.1"
PORT = 8765
GENERATION_TIMEOUT_SECONDS = 45

ASTRO_OFFICE_INSTALL = Path(r"D:\OneDrive - Bharat Patni Astrologer\Computers\HP Laptop\Astrocomp\ASOF2025")
ASTRO_OFFICE_EXE = ASTRO_OFFICE_INSTALL / "asof2025.exe"
ASTRO_OFFICE_PDF = ASTRO_OFFICE_INSTALL / "pdf"
STATE_FILE = Path(__file__).with_name("astro_office_last_request.json")
SESSION_FILE = Path(__file__).with_name("astro_office_generation_session.json")
GENERATION_JOBS: dict[str, dict] = {}
GENERATION_JOBS_LOCK = threading.Lock()
ACTIVE_GENERATION_JOB_ID: str | None = None

FORM_MAP = {
    "formName": "frmAddClient",
    "title": "Add New Horoscope Details",
    "controls": [
        "myHoro1",
        "txtSex",
        "txtYY",
        "txtMM",
        "txtDD",
        "txtHH",
        "txtNN",
        "txtSS",
        "txtDST",
        "txtWT",
        "txtGG",
        "txtPP",
        "txtVV",
        "myCity1"
    ]
}

HOROSCOPE_MENU_POINT = (185, 235)
HOROSCOPE_FORM_TITLE = "Horoscopes"
HOROSCOPE_BASE_RECT = (0, 75, 1740, 897)
USER32 = ctypes.windll.user32 if 'ctypes' in globals() else None


def _screen_bounds() -> tuple[int, int]:
    if not win32api:
        return (1920, 1080)
    return (
        max(1, win32api.GetSystemMetrics(0)),
        max(1, win32api.GetSystemMetrics(1)),
    )


def json_response(handler: BaseHTTPRequestHandler, payload: dict, status: int = 200) -> None:
    body = json.dumps(payload).encode("utf-8")
    handler.send_response(status)
    handler.send_header("Content-Type", "application/json; charset=utf-8")
    handler.send_header("Content-Length", str(len(body)))
    handler.send_header("Access-Control-Allow-Origin", "*")
    handler.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
    handler.send_header("Access-Control-Allow-Headers", "Content-Type")
    handler.end_headers()
    handler.wfile.write(body)


def infer_kind(name: str) -> str:
    lower = name.lower()
    if "matching" in lower:
      return "Matching"
    if "horoscope" in lower:
      return "Horoscope"
    if "transit" in lower or "year" in lower:
      return "Transit"
    return "Other"


def list_recent_pdfs(limit: int = 20) -> list[dict]:
    files = []
    if not ASTRO_OFFICE_PDF.exists():
        return files

    for path in ASTRO_OFFICE_PDF.glob("*.pdf"):
        stat = path.stat()
        modified = datetime.fromtimestamp(stat.st_mtime)
        files.append({
            "name": path.name,
            "path": str(path),
            "size": stat.st_size,
            "sizeLabel": f"{stat.st_size / 1024 / 1024:.2f} MB",
            "modified": modified.isoformat(),
            "modifiedLabel": modified.strftime("%d/%m/%Y %I:%M %p"),
            "kind": infer_kind(path.name),
            "kindLabel": infer_kind(path.name),
        })

    files.sort(key=lambda item: item["modified"], reverse=True)
    return files[:limit]


def suggested_pdfs(limit: int = 10) -> list[dict]:
    request = load_request()
    if not request:
        return []

    name = (request.get("name") or "").strip().lower()
    report_type = (request.get("reportType") or "").strip().lower()
    saved_at = request.get("savedAt") or ""
    tokens = [token for token in name.replace("-", " ").split() if token]

    ranked = []
    for item in list_recent_pdfs(limit=100):
        score = 0
        lower_name = item["name"].lower()

        for token in tokens:
            if token in lower_name:
                score += 5

        if report_type:
            if report_type == "matching" and "matching" in lower_name:
                score += 4
            if report_type == "horoscope" and "horoscope" in lower_name:
                score += 4

        if saved_at and item["modified"] >= saved_at:
            score += 3

        if score > 0:
            ranked.append({
                **item,
                "matchScore": score
            })

    ranked.sort(key=lambda item: (item["matchScore"], item["modified"]), reverse=True)
    return ranked[:limit]


def _request_tokens(request: dict) -> tuple[str, str, list[str]]:
    name = (request.get("name") or "").strip().lower()
    report_type = (request.get("reportType") or request.get("kind") or "horoscope").strip().lower()
    tokens = [token for token in name.replace("-", " ").split() if token]
    return name, report_type, tokens


def resolve_pdf_for_request(request: dict | None = None, limit: int = 20) -> dict:
    request = request or load_request()
    if not request:
        return {
            "ok": False,
            "error": "No request available",
            "files": [],
        }

    name, report_type, tokens = _request_tokens(request)
    if not name:
        return {
            "ok": False,
            "error": "Request name missing",
            "files": [],
            "request": request,
        }

    ranked = []
    for item in list_recent_pdfs(limit=200):
        lower_name = item["name"].lower()
        score = 0

        if name and name in lower_name:
            score += 20

        token_hits = 0
        for token in tokens:
            if token in lower_name:
                score += 5
                token_hits += 1

        if tokens and token_hits == len(tokens):
            score += 8

        if report_type == "matching":
            if "matching" in lower_name:
                score += 8
        elif report_type == "horoscope":
            if "horoscope" in lower_name:
                score += 8
            if lower_name.startswith("hin-horoscope"):
                score += 4
        elif report_type == "transit":
            if "transit" in lower_name or "year" in lower_name:
                score += 8

        if (request.get("language") or "").strip().lower() == "hindi" and lower_name.startswith("hin-"):
            score += 4
        if (request.get("language") or "").strip().lower() == "english" and lower_name.startswith("eng-"):
            score += 4

        if score > 0:
            ranked.append({
                **item,
                "matchScore": score,
            })

    ranked.sort(key=lambda item: (item["matchScore"], item["modified"]), reverse=True)
    chosen = ranked[0] if ranked else latest_generated_pdf()
    return {
        "ok": bool(chosen),
        "request": request,
        "file": chosen or None,
        "files": ranked[:limit],
    }


def launch_astro_office() -> None:
    if not ASTRO_OFFICE_EXE.exists():
        raise FileNotFoundError(f"Astro Office exe not found: {ASTRO_OFFICE_EXE}")
    subprocess.Popen([str(ASTRO_OFFICE_EXE)], cwd=str(ASTRO_OFFICE_INSTALL))


def open_pdf_folder() -> None:
    if not ASTRO_OFFICE_PDF.exists():
        raise FileNotFoundError(f"PDF folder not found: {ASTRO_OFFICE_PDF}")
    subprocess.Popen(["explorer", str(ASTRO_OFFICE_PDF)])


def is_astro_office_running() -> bool:
    result = subprocess.run(
        ["tasklist", "/FI", "IMAGENAME eq asof2025.exe"],
        capture_output=True,
        text=True,
        check=False
    )
    return "asof2025.exe" in result.stdout.lower()


def terminate_astro_office() -> None:
    subprocess.run(
        ["taskkill", "/F", "/IM", "asof2025.exe"],
        capture_output=True,
        text=True,
        check=False,
    )


def relaunch_astro_office(delay_ms: int = 1800) -> dict:
    terminate_astro_office()
    if win32api:
        win32api.Sleep(delay_ms)
    launch_astro_office()
    if win32api:
        win32api.Sleep(2500)
    return {
        "ok": True,
        "running": is_astro_office_running(),
    }


def save_request(payload: dict) -> None:
    payload = {
        **payload,
        "savedAt": datetime.now().isoformat()
    }
    STATE_FILE.write_text(json.dumps(payload, indent=2), encoding="utf-8")


def load_request() -> dict:
    if not STATE_FILE.exists():
        return {}
    return json.loads(STATE_FILE.read_text(encoding="utf-8"))


def save_generation_session(payload: dict) -> dict:
    session = {
        "startedAt": datetime.now().isoformat(),
        "request": payload,
    }
    SESSION_FILE.write_text(json.dumps(session, indent=2), encoding="utf-8")
    return session


def load_generation_session() -> dict:
    if not SESSION_FILE.exists():
        return {}
    return json.loads(SESSION_FILE.read_text(encoding="utf-8"))


def latest_generated_pdf() -> dict:
    session = load_generation_session()
    started_at = session.get("startedAt")
    if not started_at:
        return {}

    candidates = []
    for item in list_recent_pdfs(limit=200):
        if item["modified"] >= started_at:
            candidates.append(item)

    if not candidates:
        return {}

    candidates.sort(key=lambda item: item["modified"], reverse=True)
    return candidates[0]


def _create_generation_job(payload: dict) -> dict:
    job_id = uuid.uuid4().hex[:12]
    job = {
        "id": job_id,
        "status": "queued",
        "createdAt": datetime.now().isoformat(),
        "request": payload,
        "result": None,
        "error": None,
    }
    with GENERATION_JOBS_LOCK:
        GENERATION_JOBS[job_id] = job
    return dict(job)


def _get_generation_job(job_id: str) -> dict | None:
    with GENERATION_JOBS_LOCK:
        job = GENERATION_JOBS.get(job_id)
        return dict(job) if job else None


def _update_generation_job(job_id: str, **updates) -> dict | None:
    with GENERATION_JOBS_LOCK:
        job = GENERATION_JOBS.get(job_id)
        if not job:
            return None
        job.update(updates)
        return dict(job)


def _set_active_generation(job_id: str | None) -> None:
    global ACTIVE_GENERATION_JOB_ID
    with GENERATION_JOBS_LOCK:
        ACTIVE_GENERATION_JOB_ID = job_id


def _get_active_generation() -> dict | None:
    with GENERATION_JOBS_LOCK:
        if not ACTIVE_GENERATION_JOB_ID:
            return None
        job = GENERATION_JOBS.get(ACTIVE_GENERATION_JOB_ID)
        return dict(job) if job else None


def _conceal_generation_loop(job_id: str, rounds: int = 20, pause_ms: int = 1200) -> None:
    for _ in range(rounds):
        job = _get_generation_job(job_id)
        if not job or job.get("status") not in {"queued", "running"}:
            return
        if is_astro_office_running():
            try:
                conceal_astro_office_window()
            except Exception:
                pass
        if win32api:
            win32api.Sleep(pause_ms)


def _run_generation_job(job_id: str, payload: dict) -> None:
    _update_generation_job(job_id, status="running", startedAt=datetime.now().isoformat())
    try:
        box: dict[str, dict | str | None] = {"result": None, "error": None}

        def worker():
            try:
                box["result"] = generate_pdf_best_effort(payload)
            except Exception as exc:
                box["error"] = str(exc)

        thread = threading.Thread(target=worker, daemon=True)
        thread.start()
        thread.join(GENERATION_TIMEOUT_SECONDS)

        if thread.is_alive():
            recovery = relaunch_astro_office()
            result = {
                "ok": True,
                "generated": False,
                "file": resolve_pdf_for_request(payload).get("file"),
                "resolved": resolve_pdf_for_request(payload),
                "warning": "Generation timed out. Astro Office was relaunched and best exact PDF was returned.",
                "recovery": recovery,
            }
        elif box["error"]:
            recovery = relaunch_astro_office()
            result = {
                "ok": True,
                "generated": False,
                "file": resolve_pdf_for_request(payload).get("file"),
                "resolved": resolve_pdf_for_request(payload),
                "warning": f"Generation error recovered: {box['error']}",
                "recovery": recovery,
            }
        else:
            result = box["result"] or {
                "ok": True,
                "generated": False,
                "file": resolve_pdf_for_request(payload).get("file"),
                "resolved": resolve_pdf_for_request(payload),
            }

        if is_astro_office_running():
            result["conceal"] = conceal_astro_office_window()

        _update_generation_job(
            job_id,
            status="completed",
            finishedAt=datetime.now().isoformat(),
            result=result,
        )
        _set_active_generation(None)
    except Exception as exc:
        _update_generation_job(
            job_id,
            status="failed",
            finishedAt=datetime.now().isoformat(),
            error=str(exc),
        )
        _set_active_generation(None)


def start_generation_job(payload: dict | None = None) -> dict:
    request = _normalize_request(payload)
    save_request(request)
    active = _get_active_generation()
    if active and active.get("status") in {"queued", "running"}:
        return {
            "ok": True,
            "job": active,
            "warning": "A generation job is already running",
            "launch": {"ok": True, "running": is_astro_office_running()},
            "conceal": conceal_astro_office_window() if is_astro_office_running() else {"ok": False, "error": "Astro Office not running"},
        }
    launch_info = {"ok": True, "running": is_astro_office_running()}
    if not launch_info["running"]:
        try:
            launch_astro_office()
            if win32api:
                win32api.Sleep(2500)
            launch_info = {"ok": True, "running": is_astro_office_running(), "launched": True}
        except Exception as exc:
            launch_info = {"ok": False, "error": str(exc), "running": False}
    job = _create_generation_job(request)
    _set_active_generation(job["id"])
    conceal = conceal_astro_office_window() if is_astro_office_running() else {"ok": False, "error": "Astro Office not running"}
    threading.Thread(target=_conceal_generation_loop, args=(job["id"],), daemon=True).start()
    worker = threading.Thread(target=_run_generation_job, args=(job["id"], request), daemon=True)
    worker.start()
    return {
        "ok": True,
        "job": job,
        "conceal": conceal,
        "launch": launch_info,
    }


def astro_office_windows() -> list[dict]:
    if not win32gui or not win32process:
        return []

    items = []

    def cb(hwnd, extra):
        if win32gui.IsWindowVisible(hwnd):
            title = win32gui.GetWindowText(hwnd)
            if title and "Astro-Office" in title:
                _, pid = win32process.GetWindowThreadProcessId(hwnd)
                items.append({
                    "pid": pid,
                    "hwnd": hwnd,
                    "className": win32gui.GetClassName(hwnd),
                    "title": title,
                })

    win32gui.EnumWindows(cb, None)
    return items


def _astro_pid() -> int | None:
    for item in astro_office_windows():
        if item["className"] == "ThunderRT6MDIForm" and " - ( Ver. " in item["title"]:
            return item["pid"]
    return None


def find_main_window(retries: int = 0, pause_ms: int = 150) -> dict | None:
    for attempt in range(max(0, retries) + 1):
        mains = [
            item for item in astro_office_windows()
            if item["className"] == "ThunderRT6MDIForm" and " - ( Ver. " in item["title"]
        ]
        if mains:
            return mains[0]
        if attempt < retries and win32api:
            win32api.Sleep(pause_ms)
    return None


def is_window_hung(hwnd: int) -> bool:
    if not USER32 or not hwnd or not win32gui or not win32gui.IsWindow(hwnd):
        return False
    try:
        return bool(USER32.IsHungAppWindow(hwnd))
    except Exception:
        return False


def dismiss_runtime_error_dialogs() -> list[dict]:
    if not all([win32gui, win32process]):
        return []

    pid = _astro_pid()
    if not pid:
        return []

    dismissed = []

    def cb(hwnd, extra):
        if not win32gui.IsWindowVisible(hwnd):
            return
        title = win32gui.GetWindowText(hwnd)
        cls = win32gui.GetClassName(hwnd)
        _, win_pid = win32process.GetWindowThreadProcessId(hwnd)
        if win_pid != pid or cls != "#32770":
            return

        text = []

        def child_cb(ch, child_extra):
            child_cls = win32gui.GetClassName(ch)
            child_text = win32gui.GetWindowText(ch)
            if child_cls == "Static" and child_text:
                text.append(child_text)
            if child_cls == "Button" and child_text.upper() == "OK":
                win32gui.SendMessage(ch, win32con.BM_CLICK, 0, 0)

        win32gui.EnumChildWindows(hwnd, child_cb, None)
        dismissed.append({
            "hwnd": hwnd,
            "title": title,
            "text": "\n".join(text).strip(),
        })

    win32gui.EnumWindows(cb, None)
    return dismissed


def astro_office_top_windows() -> list[dict]:
    if not all([win32gui, win32process]):
        return []

    astro_pid = _astro_pid()
    items = []

    def cb(hwnd, extra):
        if not win32gui.IsWindowVisible(hwnd):
            return
        title = win32gui.GetWindowText(hwnd)
        cls = win32gui.GetClassName(hwnd)
        _, win_pid = win32process.GetWindowThreadProcessId(hwnd)
        matches = (
            (astro_pid and win_pid == astro_pid)
            or ("Astro-Office" in title)
            or (cls == "Ghost" and "Astro-Office" in title)
        )
        if not matches:
            return
        items.append({
            "hwnd": hwnd,
            "pid": win_pid,
            "className": cls,
            "title": title,
            "rect": list(win32gui.GetWindowRect(hwnd)),
            "hung": is_window_hung(hwnd),
        })

    win32gui.EnumWindows(cb, None)
    return items


def astro_office_dialogs() -> list[dict]:
    if not all([win32gui, win32process]):
        return []

    astro_pid = _astro_pid()
    dialogs = []

    def cb(hwnd, extra):
        if not win32gui.IsWindowVisible(hwnd):
            return
        cls = win32gui.GetClassName(hwnd)
        if cls != "#32770":
            return
        title = win32gui.GetWindowText(hwnd)
        _, win_pid = win32process.GetWindowThreadProcessId(hwnd)
        if astro_pid and win_pid != astro_pid and "Astro-Office" not in title:
            return

        text_parts = []
        buttons = []

        def child_cb(ch, child_extra):
            child_cls = win32gui.GetClassName(ch)
            child_text = win32gui.GetWindowText(ch)
            if child_cls == "Static" and child_text:
                text_parts.append(child_text)
            if child_cls == "Button":
                buttons.append(child_text)

        win32gui.EnumChildWindows(hwnd, child_cb, None)
        dialogs.append({
            "hwnd": hwnd,
            "pid": win_pid,
            "title": title,
            "text": "\n".join(text_parts).strip(),
            "buttons": buttons,
            "rect": list(win32gui.GetWindowRect(hwnd)),
            "hung": is_window_hung(hwnd),
        })

    win32gui.EnumWindows(cb, None)
    return dialogs


def window_scan() -> dict:
    if not all([win32gui, win32process]):
        return {"ok": False, "error": "pywin32 automation stack unavailable"}

    main = find_main_window()
    if not main:
        return {"ok": False, "error": "Astro Office main window not found"}

    dismiss_runtime_error_dialogs()

    children = []

    def cb(ch, extra):
        if not win32gui.IsWindowVisible(ch):
            return
        rect = win32gui.GetWindowRect(ch)
        if rect[0] < -100 or rect[1] < -100:
            return
        children.append({
            "hwnd": ch,
            "className": win32gui.GetClassName(ch),
            "title": win32gui.GetWindowText(ch),
            "rect": list(rect),
        })

    win32gui.EnumChildWindows(main["hwnd"], cb, None)
    return {
        "ok": True,
        "mainWindow": main,
        "children": children,
    }


def _click_screen(x: int, y: int) -> None:
    width, height = _screen_bounds()
    x = max(0, min(int(x), width - 1))
    y = max(0, min(int(y), height - 1))
    try:
        win32api.SetCursorPos((x, y))
    except Exception:
        win32api.mouse_event(win32con.MOUSEEVENTF_MOVE | win32con.MOUSEEVENTF_ABSOLUTE, int(x * 65535 / width), int(y * 65535 / height), 0, 0)
    win32api.mouse_event(win32con.MOUSEEVENTF_LEFTDOWN, x, y, 0, 0)
    win32api.mouse_event(win32con.MOUSEEVENTF_LEFTUP, x, y, 0, 0)


def _click_relative(main_hwnd: int, x: int, y: int) -> tuple[int, int]:
    left, top, _, _ = win32gui.GetWindowRect(main_hwnd)
    target = (left + x, top + y)
    _click_screen(*target)
    return target


def _find_visible_child_by_title(main_hwnd: int, title: str) -> dict | None:
    found = []

    def cb(ch, extra):
        if not win32gui.IsWindowVisible(ch):
            return
        rect = win32gui.GetWindowRect(ch)
        if rect[0] < -100 or rect[1] < -100:
            return
        child_title = win32gui.GetWindowText(ch)
        if child_title == title:
            found.append({
                "hwnd": ch,
                "className": win32gui.GetClassName(ch),
                "title": child_title,
                "rect": list(rect),
            })

    win32gui.EnumChildWindows(main_hwnd, cb, None)
    return found[0] if found else None


def _visible_children(main_hwnd: int, class_name: str | None = None) -> list[dict]:
    found = []

    def cb(ch, extra):
        if not win32gui.IsWindowVisible(ch):
            return
        rect = win32gui.GetWindowRect(ch)
        if rect[0] < -100 or rect[1] < -100:
            return
        child_class = win32gui.GetClassName(ch)
        if class_name and child_class != class_name:
            return
        found.append({
            "hwnd": ch,
            "className": child_class,
            "title": win32gui.GetWindowText(ch),
            "rect": list(rect),
        })

    win32gui.EnumChildWindows(main_hwnd, cb, None)
    return found


def _find_child_by_rect(main_hwnd: int, class_name: str, target_rect: tuple[int, int, int, int], tolerance: int = 6) -> dict | None:
    for child in _visible_children(main_hwnd, class_name):
        rect = child["rect"]
        if all(abs(rect[i] - target_rect[i]) <= tolerance for i in range(4)):
            return child
    return None


def _shift_rect(rect: tuple[int, int, int, int], dx: int, dy: int) -> tuple[int, int, int, int]:
    return (rect[0] + dx, rect[1] + dy, rect[2] + dx, rect[3] + dy)


def _focus_control(hwnd: int) -> None:
    if not win32gui.IsWindow(hwnd):
        raise RuntimeError("Invalid control handle")
    parent = win32gui.GetParent(hwnd)
    target = parent or hwnd
    try:
        win32gui.SetForegroundWindow(target)
    except Exception:
        pass


def _activate_window(hwnd: int, title: str = "") -> None:
    if not win32gui or not win32con:
        return
    if not win32gui.IsWindow(hwnd):
        return
    try:
        win32gui.ShowWindow(hwnd, win32con.SW_RESTORE)
    except Exception:
        pass
    try:
        win32gui.SetForegroundWindow(hwnd)
        return
    except Exception:
        pass
    try:
        shell = win32com.client.Dispatch("WScript.Shell")
        shell.SendKeys("%")
        if title:
            shell.AppActivate(title)
    except Exception:
        pass
    try:
        win32gui.SetFocus(hwnd)
    except Exception:
        pass


def conceal_astro_office_window() -> dict:
    main = find_main_window()
    if not main:
        return {"ok": False, "error": "Astro Office main window not found"}
    try:
        win32gui.ShowWindow(main["hwnd"], win32con.SW_MINIMIZE)
        return {"ok": True, "mode": "minimized", "mainWindow": main}
    except Exception as exc:
        return {"ok": False, "error": str(exc), "mainWindow": main}


def _click_control_center(hwnd: int) -> None:
    if not win32gui.IsWindow(hwnd):
        raise RuntimeError("Invalid control handle")
    left, top, right, bottom = win32gui.GetWindowRect(hwnd)
    _click_screen((left + right) // 2, (top + bottom) // 2)


def _wait_for(predicate, timeout_ms: int = 8000, interval_ms: int = 250):
    deadline = datetime.now().timestamp() + (timeout_ms / 1000.0)
    last_value = None
    while datetime.now().timestamp() < deadline:
        last_value = predicate()
        if last_value:
            return last_value
        if win32api:
            win32api.Sleep(interval_ms)
    return last_value


def _wait_for_new_pdf(before_files: set[str], timeout_ms: int = 12000) -> dict:
    found = _wait_for(
        lambda: next((item for item in list_recent_pdfs(limit=50) if item["name"] not in before_files), None),
        timeout_ms=timeout_ms,
        interval_ms=300,
    )
    return found or {}


def _wait_for_file_size(path: Path, timeout_ms: int = 15000) -> bool:
    previous = -1
    stable_reads = 0
    deadline = datetime.now().timestamp() + (timeout_ms / 1000.0)
    while datetime.now().timestamp() < deadline:
        if path.exists():
            current = path.stat().st_size
            if current > 0 and current == previous:
                stable_reads += 1
                if stable_reads >= 2:
                    return True
            else:
                stable_reads = 0
            previous = current
        if win32api:
            win32api.Sleep(400)
    return path.exists() and path.stat().st_size > 0


def _sanitize_pdf_stem(value: str) -> str:
    cleaned = "".join(ch if ch.isalnum() or ch in (" ", "-", "_") else " " for ch in (value or ""))
    cleaned = " ".join(part for part in cleaned.split() if part)
    return cleaned or "Generated Report"


def build_generated_pdf_target(request: dict) -> Path:
    language = (request.get("language") or "Hindi").strip().lower()
    report_type = (request.get("reportType") or request.get("kind") or "horoscope").strip().lower()
    client_name = _sanitize_pdf_stem(request.get("name") or "Client")
    prefix = "Hin" if language == "hindi" else "Eng"
    if report_type == "matching":
        kind = "Matching"
    elif report_type == "transit":
        kind = "Transit"
    else:
        kind = "Horoscope"
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    return ASTRO_OFFICE_PDF / f"{prefix}-{kind} - {client_name}_{stamp}.pdf"


def get_save_print_output_dialog() -> dict:
    if not all([win32gui, win32process]):
        return {"ok": False, "error": "pywin32 automation stack unavailable"}
    astro_pid = _astro_pid()
    found = []

    def cb(hwnd, extra):
        if not win32gui.IsWindowVisible(hwnd):
            return
        if win32gui.GetClassName(hwnd) != "#32770":
            return
        title = win32gui.GetWindowText(hwnd)
        if title != "Save Print Output As":
            return
        _, win_pid = win32process.GetWindowThreadProcessId(hwnd)
        if astro_pid and win_pid != astro_pid:
            return
        found.append({
            "hwnd": hwnd,
            "pid": win_pid,
            "className": "#32770",
            "title": title,
            "rect": list(win32gui.GetWindowRect(hwnd)),
        })

    win32gui.EnumWindows(cb, None)
    return {"ok": True, "dialog": found[0]} if found else {"ok": False, "error": "Save Print Output As dialog not found"}


def save_print_output_dialog_map() -> dict:
    dialog_info = get_save_print_output_dialog()
    if not dialog_info.get("ok"):
        return dialog_info

    hwnd = dialog_info["dialog"]["hwnd"]
    controls = []
    edits = []
    buttons = []
    combos = []

    def cb(ch, extra):
        if not win32gui.IsWindowVisible(ch):
            return
        item = {
            "hwnd": ch,
            "className": win32gui.GetClassName(ch),
            "title": win32gui.GetWindowText(ch),
            "rect": list(win32gui.GetWindowRect(ch)),
        }
        controls.append(item)
        if item["className"] == "Edit":
            edits.append(item)
        elif item["className"] == "Button":
            buttons.append(item)
        elif item["className"] in ("ComboBox", "ComboBoxEx32"):
            combos.append(item)

    win32gui.EnumChildWindows(hwnd, cb, None)
    return {
        "ok": True,
        "dialog": dialog_info["dialog"],
        "controls": controls,
        "edits": edits,
        "buttons": buttons,
        "combos": combos,
    }


def _find_save_filename_edit(mapping: dict) -> dict | None:
    edits = mapping.get("edits") or []
    if not edits:
        return None
    return max(edits, key=lambda item: ((item["rect"][2] - item["rect"][0]), item["rect"][1]))


def _dismiss_confirm_save_dialog() -> None:
    dialogs = astro_office_dialogs()
    for dialog in dialogs:
        title = (dialog.get("title") or "").strip().lower()
        if title == "confirm save as":
            hwnd = dialog["hwnd"]
            yes_btn = None

            def child_cb(ch, extra):
                nonlocal yes_btn
                if win32gui.GetClassName(ch) == "Button":
                    text = (win32gui.GetWindowText(ch) or "").replace("&", "").strip().lower()
                    if text in ("yes", "ok"):
                        yes_btn = ch

            win32gui.EnumChildWindows(hwnd, child_cb, None)
            if yes_btn:
                try:
                    _click_control_center(yes_btn)
                except Exception:
                    try:
                        win32gui.PostMessage(yes_btn, win32con.BM_CLICK, 0, 0)
                    except Exception:
                        pass
                if win32api:
                    win32api.Sleep(400)


def save_current_horoscope_pdf(request: dict) -> dict:
    target = build_generated_pdf_target(request)
    target.parent.mkdir(parents=True, exist_ok=True)

    dialog = get_save_print_output_dialog()
    if not dialog.get("ok"):
        opened = get_open_horoscope_context()
        if not opened.get("ok"):
            opened = open_horoscope_form()
        if not opened.get("ok"):
            return opened

        try:
            _activate_window(opened["form"]["hwnd"], opened["form"]["title"])
        except Exception:
            pass
        if win32api:
            win32api.Sleep(200)

        click_attempts = []
        openers = [
            ("Save", _find_horoscope_main_button("&Save") or _find_horoscope_main_button("Save")),
            ("Print", _find_horoscope_main_button("Pr&int") or _find_horoscope_main_button("Print")),
            ("View", _find_horoscope_main_button("&View") or _find_horoscope_main_button("View")),
        ]
        for opener_name, opener_button in openers:
            if not opener_button:
                continue
            for attempt in range(2):
                click_result = {"opener": opener_name, "attempt": attempt + 1}
                try:
                    _click_control_center(opener_button["hwnd"])
                    click_result["method"] = "center-click"
                except Exception as exc:
                    click_result["clickError"] = str(exc)
                    try:
                        win32gui.PostMessage(opener_button["hwnd"], win32con.BM_CLICK, 0, 0)
                        click_result["method"] = "bm-click"
                    except Exception as inner_exc:
                        click_result["postError"] = str(inner_exc)
                click_attempts.append(click_result)
                if win32api:
                    win32api.Sleep(750)
                dialog = get_save_print_output_dialog()
                if dialog.get("ok"):
                    break
            if dialog.get("ok"):
                break

        if not dialog.get("ok"):
            return {
                "ok": False,
                "error": "Save Print Output As dialog did not open",
                "clicks": click_attempts,
                "topWindows": astro_office_top_windows(),
                "dialogs": astro_office_dialogs(),
            }

    mapping = save_print_output_dialog_map()
    if not mapping.get("ok"):
        return mapping

    filename_edit = _find_save_filename_edit(mapping)
    save_button = next(
        (
            button
            for button in mapping.get("buttons", [])
            if (button.get("title") or "").replace("&", "").strip().lower() == "save"
        ),
        None,
    )
    if not filename_edit or not save_button:
        return {"ok": False, "error": "Could not map Save dialog filename field or Save button", "mapping": mapping}

    if target.exists():
        try:
            target.unlink()
        except Exception:
            pass

    try:
        win32gui.SetForegroundWindow(mapping["dialog"]["hwnd"])
    except Exception:
        pass
    if win32api:
        win32api.Sleep(150)

    win32gui.SendMessage(filename_edit["hwnd"], win32con.WM_SETTEXT, 0, str(target))
    if win32api:
        win32api.Sleep(250)

    try:
        _click_control_center(save_button["hwnd"])
    except Exception:
        try:
            win32gui.PostMessage(save_button["hwnd"], win32con.BM_CLICK, 0, 0)
        except Exception as exc:
            return {"ok": False, "error": f"Could not click Save button: {exc}", "mapping": mapping}

    if win32api:
        win32api.Sleep(500)
    _dismiss_confirm_save_dialog()

    if not _wait_for_file_size(target, timeout_ms=20000):
        return {
            "ok": False,
            "error": "PDF file was created but did not finish writing",
            "targetPath": str(target),
            "exists": target.exists(),
            "size": target.stat().st_size if target.exists() else 0,
            "topWindows": astro_office_top_windows(),
            "dialogs": astro_office_dialogs(),
        }

    return {
        "ok": True,
        "path": str(target),
        "name": target.name,
        "size": target.stat().st_size,
        "modified": datetime.fromtimestamp(target.stat().st_mtime).isoformat(),
    }


def _find_horoscope_main_button(title: str) -> dict | None:
    opened = get_open_horoscope_context()
    if not opened.get("ok"):
        opened = open_horoscope_form()
    if not opened.get("ok"):
        return None
    main_hwnd = opened["mainWindow"]["hwnd"]
    wanted = (title or "").replace("&", "").strip().lower()
    for child in _visible_children(main_hwnd, "ThunderRT6CommandButton"):
        normalized_title = (child["title"] or "").replace("&", "").strip().lower()
        if normalized_title == wanted:
            return child
    return None


def _find_horoscope_blank_make_pdf_button() -> dict | None:
    opened = get_open_horoscope_context()
    if not opened.get("ok"):
        opened = open_horoscope_form()
    if not opened.get("ok"):
        return None
    main_hwnd = opened["mainWindow"]["hwnd"]
    form_rect = tuple(opened.get("form", {}).get("rect") or HOROSCOPE_BASE_RECT)
    dx = form_rect[0] - HOROSCOPE_BASE_RECT[0]
    dy = form_rect[1] - HOROSCOPE_BASE_RECT[1]
    target = _find_child_by_rect(
        main_hwnd,
        "ThunderRT6CommandButton",
        _shift_rect((411, 809, 599, 857), dx, dy),
        tolerance=18,
    )
    if target:
        return target
    for child in _visible_children(main_hwnd, "ThunderRT6CommandButton"):
        title = (child.get("title") or "").strip()
        left, top, right, bottom = child["rect"]
        if not title and 350 <= left <= 700 and 780 <= top <= 880 and (right - left) >= 150:
            return child
    return None


def click_make_pdf_hotspot(zone: str = "right") -> dict:
    button = _find_horoscope_blank_make_pdf_button()
    if not button:
        return {"ok": False, "error": "MAKE PDF strip not found"}

    left, top, right, bottom = button["rect"]
    y = (top + bottom) // 2
    normalized = (zone or "right").strip().lower()
    if normalized == "left":
        x = left + 28
    elif normalized == "middle":
        x = (left + right) // 2
    else:
        x = right - 28

    _click_screen(x, y)
    if win32api:
        win32api.Sleep(900)
    dismiss_runtime_error_dialogs()
    return {
        "ok": True,
        "zone": normalized,
        "button": button,
        "clickPoint": [x, y],
        "topWindows": astro_office_top_windows(),
        "dialogs": astro_office_dialogs(),
    }


def _direct_set_text(hwnd: int, text: str) -> bool:
    if not win32gui.IsWindow(hwnd):
        return False
    try:
        win32gui.SendMessage(hwnd, win32con.WM_SETTEXT, 0, text)
        win32api.Sleep(50)
        current = _textbox_value(hwnd)
        return current.strip() == (text or "").strip()
    except Exception:
        return False


def _clear_and_type(hwnd: int, text: str, enter: bool = False, pause_ms: int = 160) -> None:
    _focus_control(hwnd)
    _click_control_center(hwnd)
    win32api.Sleep(pause_ms)
    send_keys("^a{BACKSPACE}", pause=0.01)
    win32api.Sleep(60)
    send_keys("{HOME}+{END}{BACKSPACE}", pause=0.01)
    win32api.Sleep(80)
    if text and _direct_set_text(hwnd, text):
        if enter:
            win32api.Sleep(100)
            send_keys("{ENTER}", pause=0.01)
        win32api.Sleep(pause_ms)
        return
    if text:
        send_keys(text, with_spaces=True, pause=0.01)
    if enter:
        win32api.Sleep(100)
        send_keys("{ENTER}", pause=0.01)
    win32api.Sleep(pause_ms)


def _set_and_verify_text(hwnd: int, text: str, enter: bool = False, pause_ms: int = 160, retries: int = 3, use_direct: bool = True) -> str:
    expected = (text or "").strip()
    for _ in range(max(1, retries)):
        if use_direct:
            _clear_and_type(hwnd, text, enter=enter, pause_ms=pause_ms)
        else:
            _focus_control(hwnd)
            _click_control_center(hwnd)
            win32api.Sleep(pause_ms)
            send_keys("^a{BACKSPACE}", pause=0.01)
            win32api.Sleep(80)
            send_keys("{HOME}+{END}{BACKSPACE}", pause=0.01)
            win32api.Sleep(100)
            if text:
                send_keys(text, with_spaces=True, pause=0.03)
            if enter:
                win32api.Sleep(150)
                send_keys("{ENTER}", pause=0.02)
            win32api.Sleep(pause_ms)
        current = _textbox_value(hwnd).strip()
        if current == expected:
            return current
    return _textbox_value(hwnd).strip()


def _resolve_birth_place(hwnd: int, place: str) -> str:
    place = (place or "").strip()
    if not place:
        return ""
    _focus_control(hwnd)
    _click_control_center(hwnd)
    if win32api:
        win32api.Sleep(120)
    send_keys("^a{BACKSPACE}", pause=0.01)
    if win32api:
        win32api.Sleep(80)
    send_keys(place, with_spaces=True, pause=0.03)
    if win32api:
        win32api.Sleep(220)
    # Try to commit a city from Astro Office suggestion/search list.
    for key_seq in ("{DOWN}{ENTER}", "{TAB}", "{ENTER}"):
        try:
            send_keys(key_seq, pause=0.02)
        except Exception:
            pass
        if win32api:
            win32api.Sleep(220)
        current = _textbox_value(hwnd).strip()
        if len(current) >= min(len(place), 4):
            if place.lower() in current.lower() and current.strip().lower() != place.lower():
                _direct_set_text(hwnd, place)
            try:
                send_keys("{ESC}", pause=0.02)
                send_keys("{TAB}", pause=0.02)
            except Exception:
                pass
            if win32api:
                win32api.Sleep(180)
            return _textbox_value(hwnd).strip()
    try:
        current = _textbox_value(hwnd).strip()
        if place.lower() in current.lower() and current.strip().lower() != place.lower():
            _direct_set_text(hwnd, place)
        send_keys("{ESC}", pause=0.02)
        send_keys("{TAB}", pause=0.02)
    except Exception:
        pass
    if win32api:
        win32api.Sleep(180)
    return _textbox_value(hwnd).strip()


def _set_combo_text(hwnd: int, text: str, pause_ms: int = 180) -> None:
    if not text:
        return
    if ComboBoxWrapper is not None:
        try:
            wrapper = ComboBoxWrapper(hwnd)
            items = [item.strip() for item in wrapper.item_texts()]
            target = text.strip().lower()
            for item in items:
                if item.lower() == target:
                    wrapper.select(item)
                    win32api.Sleep(pause_ms)
                    return
        except Exception:
            pass
    _focus_control(hwnd)
    _click_control_center(hwnd)
    win32api.Sleep(pause_ms)
    send_keys("^a{BACKSPACE}", pause=0.01)
    win32api.Sleep(80)
    send_keys(text, with_spaces=True, pause=0.01)
    win32api.Sleep(120)
    send_keys("{ENTER}", pause=0.01)
    win32api.Sleep(pause_ms)


def _combo_selected_text(hwnd: int) -> str:
    if not win32gui.IsWindow(hwnd):
        return ""
    if ComboBoxWrapper is not None:
        try:
            return (ComboBoxWrapper(hwnd).selected_text() or "").strip()
        except Exception:
            pass
    return (win32gui.GetWindowText(hwnd) or "").strip()


def _textbox_value(hwnd: int) -> str:
    if not win32gui.IsWindow(hwnd):
        return ""
    if EditWrapper is not None:
        try:
            return (EditWrapper(hwnd).text_block() or "").strip()
        except Exception:
            pass
    return (win32gui.GetWindowText(hwnd) or "").strip()


def _capture_horoscope_state_from_context(opened: dict) -> dict:
    if not opened.get("ok"):
        return opened

    dialogs = astro_office_dialogs()
    top_windows = astro_office_top_windows()
    child_forms = []

    if opened.get("hung"):
        return {
            "ok": False,
            "error": "Astro Office main window is not responding",
            "hung": True,
            "route": opened.get("route"),
            "mainWindow": opened.get("mainWindow"),
            "form": opened.get("form"),
            "dialogs": dialogs,
            "topWindows": top_windows,
            "childForms": child_forms,
        }

    main_hwnd = opened["mainWindow"]["hwnd"]
    form_rect = tuple(opened.get("form", {}).get("rect") or HOROSCOPE_BASE_RECT)
    dx = form_rect[0] - HOROSCOPE_BASE_RECT[0]
    dy = form_rect[1] - HOROSCOPE_BASE_RECT[1]
    current_form_hwnd = opened.get("form", {}).get("hwnd")

    for child in _visible_children(main_hwnd):
        if child.get("hwnd") == current_form_hwnd:
            continue
        title = (child.get("title") or "").strip()
        if title:
            child_forms.append(child)

    combos = {
        "country": _find_child_by_rect(main_hwnd, "ThunderRT6ComboBox", _shift_rect((180, 317, 504, 355), dx, dy), tolerance=14),
        "outputSize": _find_child_by_rect(main_hwnd, "ThunderRT6ComboBox", _shift_rect((182, 600, 427, 638), dx, dy), tolerance=14),
        "language": _find_child_by_rect(main_hwnd, "ThunderRT6ComboBox", _shift_rect((576, 600, 764, 638), dx, dy), tolerance=14),
        "ayanamsa": _find_child_by_rect(main_hwnd, "ThunderRT6ComboBox", _shift_rect((782, 615, 955, 653), dx, dy), tolerance=14),
        "module": _find_child_by_rect(main_hwnd, "ThunderRT6ComboBox", _shift_rect((182, 651, 427, 689), dx, dy), tolerance=14),
        "chartStyle": _find_child_by_rect(main_hwnd, "ThunderRT6ComboBox", _shift_rect((576, 651, 764, 689), dx, dy), tolerance=14),
    }

    textboxes = {
        "name": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((177, 129, 770, 173), dx, dy), tolerance=12),
        "birthPlace": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((180, 363, 504, 405), dx, dy), tolerance=12),
        "dateDay": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((180, 230, 233, 272), dx, dy), tolerance=12),
        "dateMonth": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((233, 230, 286, 272), dx, dy), tolerance=12),
        "dateYear": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((285, 230, 372, 272), dx, dy), tolerance=12),
        "timeHour": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((180, 273, 233, 315), dx, dy), tolerance=12),
        "timeMinute": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((233, 273, 286, 315), dx, dy), tolerance=12),
        "timeSecond": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((285, 273, 338, 315), dx, dy), tolerance=12),
        "ghatiHour": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((357, 273, 410, 315), dx, dy), tolerance=12),
        "ghatiMinute": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((411, 273, 464, 315), dx, dy), tolerance=12),
        "ghatiSecond": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((464, 273, 517, 315), dx, dy), tolerance=12),
        "latDeg": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((180, 413, 243, 455), dx, dy), tolerance=12),
        "latMin": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((243, 413, 296, 455), dx, dy), tolerance=12),
        "latHem": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((296, 413, 349, 455), dx, dy), tolerance=12),
        "lngDeg": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((392, 413, 455, 455), dx, dy), tolerance=12),
        "lngMin": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((453, 413, 506, 455), dx, dy), tolerance=12),
        "lngHem": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((507, 413, 560, 455), dx, dy), tolerance=12),
        "tzSign": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((180, 456, 243, 498), dx, dy), tolerance=12),
        "tzHour": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((243, 456, 296, 498), dx, dy), tolerance=12),
        "tzMinute": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((296, 456, 349, 498), dx, dy), tolerance=12),
    }

    return {
        "ok": True,
        "route": opened.get("route"),
        "formRect": list(form_rect),
        "hung": False,
        "mainWindow": opened.get("mainWindow"),
        "form": opened.get("form"),
        "combos": {key: _combo_selected_text(value["hwnd"]) if value else "" for key, value in combos.items()},
        "text": {key: _textbox_value(value["hwnd"]) if value else "" for key, value in textboxes.items()},
        "dialogs": dialogs,
        "topWindows": top_windows,
        "childForms": child_forms,
    }


def open_horoscope_form() -> dict:
    if not all([win32api, win32con, win32gui, win32process]):
        return {"ok": False, "error": "pywin32 automation stack unavailable"}

    main = find_main_window(retries=20, pause_ms=200)
    if not main:
        return {
            "ok": False,
            "error": "Astro Office main window not found",
            "topWindows": astro_office_top_windows(),
        }

    dismissed = dismiss_runtime_error_dialogs()

    existing = _find_visible_child_by_title(main["hwnd"], HOROSCOPE_FORM_TITLE)
    if existing:
        return {
            "ok": True,
            "opened": True,
            "alreadyOpen": True,
            "mainWindow": main,
            "form": existing,
            "dismissedDialogs": dismissed,
            "route": {
                "menu": "HOROSCOPE",
                "item": "1 Horoscopes",
            },
        }

    _activate_window(main["hwnd"], main["title"])
    click_point = _click_relative(main["hwnd"], *HOROSCOPE_MENU_POINT)

    form = None
    for _ in range(20):
        form = _find_visible_child_by_title(main["hwnd"], HOROSCOPE_FORM_TITLE)
        if form:
            break
        win32api.Sleep(200)

    return {
        "ok": bool(form),
        "opened": bool(form),
        "mainWindow": main,
        "clickPoint": list(click_point),
        "form": form,
        "dismissedDialogs": dismissed,
        "route": {
            "menu": "HOROSCOPE",
            "item": "1 Horoscopes",
        },
        "error": None if form else "Horoscope form did not open",
    }


def get_open_horoscope_context() -> dict:
    if not all([win32api, win32con, win32gui, win32process]):
        return {"ok": False, "error": "pywin32 automation stack unavailable"}

    main = find_main_window(retries=12, pause_ms=150)
    if not main:
        return {
            "ok": False,
            "error": "Astro Office main window not found",
            "topWindows": astro_office_top_windows(),
        }

    form = _find_visible_child_by_title(main["hwnd"], HOROSCOPE_FORM_TITLE)
    if not form:
        return {
            "ok": False,
            "error": "Horoscope form not currently open",
            "mainWindow": main,
            "topWindows": astro_office_top_windows(),
        }

    return {
        "ok": True,
        "mainWindow": main,
        "form": form,
        "hung": is_window_hung(main["hwnd"]),
        "route": {
            "menu": "HOROSCOPE",
            "item": "1 Horoscopes",
        },
    }


def _type_into(main_hwnd: int, x: int, y: int, text: str, clear: bool = True, enter: bool = False, pause_ms: int = 180) -> None:
    _click_relative(main_hwnd, x, y)
    win32api.Sleep(pause_ms)
    if clear:
        send_keys("^a{BACKSPACE}", pause=0.01)
        win32api.Sleep(90)
    send_keys(text, with_spaces=True, pause=0.01)
    if enter:
        win32api.Sleep(120)
        send_keys("{ENTER}", pause=0.01)
    win32api.Sleep(pause_ms)


def _normalize_request(payload: dict | None) -> dict:
    request = payload or load_request() or {}
    if not request.get("country") and request.get("birthCountry"):
        request["country"] = request.get("birthCountry")
    request.setdefault("country", "India")
    request.setdefault("timezone", "+05:30")
    if request.get("latitude") and not request.get("lat"):
        request["lat"] = request.get("latitude")
    if request.get("longitude") and not request.get("lng"):
        request["lng"] = request.get("longitude")
    return request


def _parse_dms_parts(value: str, positive_suffixes: tuple[str, ...], negative_suffixes: tuple[str, ...]) -> tuple[str, str, str]:
    text = (value or "").strip().upper().replace("°", " ").replace("'", " ").replace("\"", " ").replace(":", " ")
    parts = [part for part in text.split() if part]
    suffix = ""
    nums = []
    for part in parts:
        if part in positive_suffixes + negative_suffixes:
            suffix = part
        else:
            nums.append(part)
    deg = nums[0] if len(nums) > 0 else ""
    minute = nums[1] if len(nums) > 1 else "00"
    hemi = suffix or (positive_suffixes[0] if positive_suffixes else "")
    return deg.zfill(2), minute.zfill(2), hemi


def autofill_horoscope_form(payload: dict | None = None) -> dict:
    if not all([win32api, win32con, win32gui, win32process]) or send_keys is None:
        return {"ok": False, "error": "Native typing stack unavailable"}

    request = _normalize_request(payload)
    if not request.get("name") or not request.get("dateOfBirth") or not request.get("birthPlace"):
        return {"ok": False, "error": "Missing required request fields: name, dateOfBirth, birthPlace"}

    opened = open_horoscope_form()
    if not opened.get("ok"):
        return opened

    main_hwnd = opened["mainWindow"]["hwnd"]
    form_rect = tuple(opened.get("form", {}).get("rect") or HOROSCOPE_BASE_RECT)
    dx = form_rect[0] - HOROSCOPE_BASE_RECT[0]
    dy = form_rect[1] - HOROSCOPE_BASE_RECT[1]
    dismiss_runtime_error_dialogs()

    date_parts = (request.get("dateOfBirth") or "").split("-")
    year, month, day = (date_parts + ["", "", ""])[:3]

    time_parts = (request.get("timeOfBirth") or "").split(":")
    hour, minute = (time_parts + ["", ""])[:2]
    second = "00"

    targets = {
        "name": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((177, 129, 770, 173), dx, dy), tolerance=12),
        "dateDay": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((180, 230, 233, 272), dx, dy), tolerance=12),
        "dateMonth": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((233, 230, 286, 272), dx, dy), tolerance=12),
        "dateYear": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((285, 230, 372, 272), dx, dy), tolerance=12),
        "timeHour": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((180, 273, 233, 315), dx, dy), tolerance=12),
        "timeMinute": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((233, 273, 286, 315), dx, dy), tolerance=12),
        "timeSecond": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((285, 273, 338, 315), dx, dy), tolerance=12),
        "birthPlace": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((180, 363, 504, 405), dx, dy), tolerance=12),
        "latDeg": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((180, 413, 243, 455), dx, dy), tolerance=12),
        "latMin": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((243, 413, 296, 455), dx, dy), tolerance=12),
        "latHem": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((296, 413, 349, 455), dx, dy), tolerance=12),
        "lngDeg": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((392, 413, 455, 455), dx, dy), tolerance=12),
        "lngMin": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((453, 413, 506, 455), dx, dy), tolerance=12),
        "lngHem": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((507, 413, 560, 455), dx, dy), tolerance=12),
        "tzSign": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((180, 456, 243, 498), dx, dy), tolerance=12),
        "tzHour": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((243, 456, 296, 498), dx, dy), tolerance=12),
        "tzMinute": _find_child_by_rect(main_hwnd, "ThunderRT6TextBox", _shift_rect((296, 456, 349, 498), dx, dy), tolerance=12),
    }
    country_combo = _find_child_by_rect(main_hwnd, "ThunderRT6ComboBox", _shift_rect((180, 317, 504, 355), dx, dy), tolerance=14)

    required_targets = ["name", "dateDay", "dateMonth", "dateYear", "timeHour", "timeMinute", "timeSecond", "birthPlace"]
    missing_targets = [key for key in required_targets if targets.get(key) is None]
    if missing_targets:
        return {
            "ok": False,
            "error": f"Could not map Horoscope controls: {', '.join(missing_targets)}",
            "opened": True,
            "form": opened.get("form"),
            "route": opened.get("route"),
        }

    if country_combo and request.get("country"):
        _set_combo_text(country_combo["hwnd"], request.get("country", "India"))

    if request.get("lat") and request.get("lng"):
        resolved_birth_place = _set_and_verify_text(targets["birthPlace"]["hwnd"], request.get("birthPlace", ""))
    else:
        resolved_birth_place = _resolve_birth_place(targets["birthPlace"]["hwnd"], request.get("birthPlace", ""))

    verified_core = {
        "name": _set_and_verify_text(targets["name"]["hwnd"], request.get("name", ""), pause_ms=180),
        "dateDay": _set_and_verify_text(targets["dateDay"]["hwnd"], day),
        "dateMonth": _set_and_verify_text(targets["dateMonth"]["hwnd"], month),
        "dateYear": _set_and_verify_text(targets["dateYear"]["hwnd"], year),
        "timeHour": _set_and_verify_text(targets["timeHour"]["hwnd"], hour),
        "timeMinute": _set_and_verify_text(targets["timeMinute"]["hwnd"], minute),
        "timeSecond": _set_and_verify_text(targets["timeSecond"]["hwnd"], second),
        "birthPlace": resolved_birth_place,
    }

    if request.get("lat") and request.get("lng"):
        lat_deg, lat_min, lat_hemi = _parse_dms_parts(request.get("lat", ""), ("N",), ("S",))
        lng_deg, lng_min, lng_hemi = _parse_dms_parts(request.get("lng", ""), ("E",), ("W",))
        if targets.get("latDeg"): _set_and_verify_text(targets["latDeg"]["hwnd"], lat_deg)
        if targets.get("latMin"): _set_and_verify_text(targets["latMin"]["hwnd"], lat_min)
        if targets.get("latHem"): _set_and_verify_text(targets["latHem"]["hwnd"], lat_hemi)
        if targets.get("lngDeg"): _set_and_verify_text(targets["lngDeg"]["hwnd"], lng_deg)
        if targets.get("lngMin"): _set_and_verify_text(targets["lngMin"]["hwnd"], lng_min)
        if targets.get("lngHem"): _set_and_verify_text(targets["lngHem"]["hwnd"], lng_hemi)

    if request.get("timezone"):
        tz = request.get("timezone", "").replace(":", "").strip()
        sign = "+"
        if tz.startswith("-"):
            sign = "-"
            tz = tz[1:]
        elif tz.startswith("+"):
            tz = tz[1:]
        tz_hour = tz[:2] if len(tz) >= 2 else "05"
        tz_minute = tz[2:4] if len(tz) >= 4 else "30"
        if targets.get("tzSign"): _set_and_verify_text(targets["tzSign"]["hwnd"], sign)
        if targets.get("tzHour"): _set_and_verify_text(targets["tzHour"]["hwnd"], tz_hour)
        if targets.get("tzMinute"): _set_and_verify_text(targets["tzMinute"]["hwnd"], tz_minute)

    # City resolution can drift after suggestion handling; restore the core date/time fields once more.
    _set_and_verify_text(targets["dateDay"]["hwnd"], day)
    _set_and_verify_text(targets["dateMonth"]["hwnd"], month)
    _set_and_verify_text(targets["dateYear"]["hwnd"], year)
    _set_and_verify_text(targets["timeHour"]["hwnd"], hour)
    _set_and_verify_text(targets["timeMinute"]["hwnd"], minute)
    _set_and_verify_text(targets["timeSecond"]["hwnd"], second)

    fields_filled = [
        "name",
        "dateOfBirth",
        "timeOfBirth",
        "birthPlace",
    ]

    return {
        "ok": True,
        "opened": True,
        "form": opened.get("form"),
        "route": opened.get("route"),
        "fieldsFilled": fields_filled,
        "request": request,
        "controlMap": {key: value["hwnd"] for key, value in targets.items()},
        "verifiedCore": verified_core,
        "notes": [
            "Horoscope entry route hit via HOROSCOPE -> 1 Horoscopes",
            "Birth place typed and Enter sent so Astro Office can use its own city mapping",
            "Lat/long and timezone are expected to auto-resolve from Astro Office city database",
        ],
    }


def probe_child_button_route(button_hwnd: int) -> dict:
    if not all([win32api, win32con, win32gui, win32process]):
        return {"ok": False, "error": "pywin32 automation stack unavailable"}

    main = find_main_window()
    if not main:
        return {"ok": False, "error": "Astro Office main window not found"}

    before_children = _visible_children(main["hwnd"])
    before_titles = {(item["hwnd"], item["title"]) for item in before_children if item["title"]}

    if not win32gui.IsWindow(button_hwnd):
        return {"ok": False, "error": "Button probe failed: invalid window handle"}

    try:
        _click_control_center(button_hwnd)
    except Exception:
        try:
            win32gui.PostMessage(button_hwnd, win32con.BM_CLICK, 0, 0)
        except Exception as exc:
            return {"ok": False, "error": f"Button probe failed: {exc}"}

    win32api.Sleep(900)
    dismiss_runtime_error_dialogs()

    after_children = _visible_children(main["hwnd"])
    interesting = []
    for item in after_children:
        if not item["title"]:
            continue
        key = (item["hwnd"], item["title"])
        if key not in before_titles and item["title"] != HOROSCOPE_FORM_TITLE:
            interesting.append(item)

    top_windows = []

    def cb(hwnd, extra):
        if not win32gui.IsWindowVisible(hwnd):
            return
        _, pid = win32process.GetWindowThreadProcessId(hwnd)
        if pid != main["pid"]:
            return
        title = win32gui.GetWindowText(hwnd)
        if title:
            top_windows.append({
                "hwnd": hwnd,
                "className": win32gui.GetClassName(hwnd),
                "title": title,
                "rect": list(win32gui.GetWindowRect(hwnd)),
            })

    win32gui.EnumWindows(cb, None)

    return {
        "ok": True,
        "buttonHwnd": button_hwnd,
        "interestingChildren": interesting,
        "topWindows": top_windows,
    }


def horoscope_current_state() -> dict:
    if not all([win32api, win32con, win32gui, win32process]):
        return {"ok": False, "error": "pywin32 automation stack unavailable"}

    opened = get_open_horoscope_context()
    if not opened.get("ok"):
        opened = open_horoscope_form()
    return _capture_horoscope_state_from_context(opened)


def set_horoscope_lower_options(payload: dict | None = None) -> dict:
    if not all([win32api, win32con, win32gui, win32process]) or send_keys is None:
        return {"ok": False, "error": "Native typing stack unavailable"}

    request = _normalize_request(payload)
    opened = open_horoscope_form()
    if not opened.get("ok"):
        return opened

    main_hwnd = opened["mainWindow"]["hwnd"]
    form_rect = tuple(opened.get("form", {}).get("rect") or HOROSCOPE_BASE_RECT)
    dx = form_rect[0] - HOROSCOPE_BASE_RECT[0]
    dy = form_rect[1] - HOROSCOPE_BASE_RECT[1]
    dismiss_runtime_error_dialogs()

    combos = {
        "country": _find_child_by_rect(main_hwnd, "ThunderRT6ComboBox", _shift_rect((180, 317, 504, 355), dx, dy), tolerance=14),
        "outputSize": _find_child_by_rect(main_hwnd, "ThunderRT6ComboBox", _shift_rect((182, 600, 427, 638), dx, dy), tolerance=14),
        "language": _find_child_by_rect(main_hwnd, "ThunderRT6ComboBox", _shift_rect((576, 600, 764, 638), dx, dy), tolerance=14),
        "ayanamsa": _find_child_by_rect(main_hwnd, "ThunderRT6ComboBox", _shift_rect((782, 615, 955, 653), dx, dy), tolerance=14),
        "module": _find_child_by_rect(main_hwnd, "ThunderRT6ComboBox", _shift_rect((182, 651, 427, 689), dx, dy), tolerance=14),
        "chartStyle": _find_child_by_rect(main_hwnd, "ThunderRT6ComboBox", _shift_rect((576, 651, 764, 689), dx, dy), tolerance=14),
    }

    if combos["outputSize"] is None:
        # fallback for current live coordinate scaling
        combos = {
            "outputSize": _find_child_by_rect(main_hwnd, "ThunderRT6ComboBox", (121, 400, 284, 425), tolerance=12),
            "language": _find_child_by_rect(main_hwnd, "ThunderRT6ComboBox", (384, 400, 509, 425), tolerance=12),
            "ayanamsa": None,
            "module": _find_child_by_rect(main_hwnd, "ThunderRT6ComboBox", (121, 434, 284, 459), tolerance=12),
            "chartStyle": _find_child_by_rect(main_hwnd, "ThunderRT6ComboBox", (384, 434, 509, 459), tolerance=12),
        }

    if any(value is None for value in combos.values()):
        lower_combos = [
            child for child in _visible_children(main_hwnd, "ThunderRT6ComboBox")
            if child["rect"][1] >= 380 and child["rect"][1] <= 700
        ]
        lower_combos.sort(key=lambda item: (item["rect"][1], item["rect"][0]))
        if len(lower_combos) >= 5:
            combos = {
                "country": combos.get("country"),
                "outputSize": lower_combos[0],
                "language": lower_combos[1],
                "ayanamsa": lower_combos[2],
                "module": lower_combos[3],
                "chartStyle": lower_combos[4],
            }

    missing = [key for key, value in combos.items() if value is None and key != "country"]
    if missing:
        return {"ok": False, "error": f"Could not map lower combos: {', '.join(missing)}"}

    values = {
        "country": request.get("country") or "India",
        "outputSize": request.get("outputSize") or "A4",
        "language": request.get("language") or "Hindi",
        "ayanamsa": request.get("ayanamsa") or "CP",
        "module": request.get("module") or "Gold",
        "chartStyle": request.get("chartStyle") or "North",
    }

    for key, combo in combos.items():
        if combo is None:
            continue
        if not win32gui.IsWindow(combo["hwnd"]):
            return {"ok": False, "error": f"Lower combo handle expired: {key}"}
        _set_combo_text(combo["hwnd"], values[key])

    return {
        "ok": True,
        "route": opened.get("route"),
        "comboMap": {key: value["hwnd"] for key, value in combos.items()},
        "values": values,
    }


def stabilize_horoscope_request(payload: dict | None = None) -> dict:
    request = _normalize_request(payload)
    autofill_result = autofill_horoscope_form(request)
    if not autofill_result.get("ok"):
        return {
            "ok": False,
            "stage": "autofill",
            **autofill_result,
        }

    lower_result = set_horoscope_lower_options(request)
    if not lower_result.get("ok"):
        return {
            "ok": False,
            "stage": "lower-options",
            **lower_result,
        }

    state = horoscope_current_state()
    text = state.get("text", {}) if state.get("ok") else {}
    combos = state.get("combos", {}) if state.get("ok") else {}

    birth_place_now = (text.get("birthPlace") or "").strip()
    place_ok = birth_place_now.lower() == (request.get("birthPlace") or "").strip().lower()
    place_prefix_ok = bool(request.get("birthPlace")) and (request.get("birthPlace", "").lower().startswith(birth_place_now.lower()) if birth_place_now else False)

    required_lang = (request.get("language") or "Hindi").strip().lower()
    required_ayanamsa = (request.get("ayanamsa") or "CP").strip().lower()
    required_module = (request.get("module") or "Gold").strip().lower()
    required_chart = (request.get("chartStyle") or "North").strip().lower()

    combo_ok = (
        (combos.get("language") or "").strip().lower() == required_lang
        and (combos.get("ayanamsa") or "").strip().lower() == required_ayanamsa
        and (combos.get("module") or "").strip().lower() == required_module
        and (combos.get("chartStyle") or "").strip().lower() == required_chart
    )

    lat_ok = not request.get("lat") or (text.get("latDeg") and text.get("lngDeg") and text.get("tzHour"))

    return {
        "ok": bool(state.get("ok")) and combo_ok and lat_ok and (place_ok or place_prefix_ok),
        "state": state,
        "comboOk": combo_ok,
        "latOk": bool(lat_ok),
        "placeOk": bool(place_ok),
        "placePrefixOk": bool(place_prefix_ok),
        "birthPlaceNow": birth_place_now,
    }


def click_horoscope_action(action: str) -> dict:
    if not all([win32api, win32con, win32gui, win32process]):
        return {"ok": False, "error": "pywin32 automation stack unavailable"}

    opened = open_horoscope_form()
    if not opened.get("ok"):
        return opened

    main_hwnd = opened["mainWindow"]["hwnd"]
    dismiss_runtime_error_dialogs()

    wanted_key = (action or "").strip().lower()
    titles = {
        "analysis": "analysis",
        "view": "view",
    }
    wanted = titles.get(wanted_key)
    if not wanted:
        return {"ok": False, "error": "Unsupported action. Use analysis or view."}

    button = None
    for child in _visible_children(main_hwnd, "ThunderRT6CommandButton"):
        normalized_title = (child["title"] or "").replace("&", "").strip().lower()
        if normalized_title == wanted:
            button = child
            break

    if button is None:
        return {"ok": False, "error": f"Could not find Horoscope action button: {wanted}"}

    _click_control_center(button["hwnd"])
    win32api.Sleep(1200)
    dismissed = dismiss_runtime_error_dialogs()

    return {
        "ok": True,
        "action": action,
        "button": button,
        "dismissedDialogs": dismissed,
        "topWindows": astro_office_windows(),
    }


def _find_horoscope_button_by_title(title: str) -> dict | None:
    opened = get_open_horoscope_context()
    if not opened.get("ok"):
        opened = open_horoscope_form()
    if not opened.get("ok"):
        return None

    main_hwnd = opened["mainWindow"]["hwnd"]
    wanted = (title or "").replace("&", "").strip().lower()
    for _ in range(3):
        for child in _visible_children(main_hwnd, "ThunderRT6CommandButton"):
            normalized_title = (child["title"] or "").replace("&", "").strip().lower()
            if normalized_title == wanted:
                return child
        if win32api:
            win32api.Sleep(180)
    return None


def trace_horoscope_action(action_title: str) -> dict:
    before_files = {item["name"] for item in list_recent_pdfs(limit=50)}
    opened = get_open_horoscope_context()
    if not opened.get("ok"):
        opened = open_horoscope_form()
    before_state = _capture_horoscope_state_from_context(opened)

    button = _find_horoscope_button_by_title(action_title)
    if button is None:
        return {
            "ok": False,
            "error": f"Could not find Horoscope action button: {action_title}",
            "beforeState": before_state,
        }

    click_result = probe_child_button_route(button["hwnd"])
    timeline = []
    after_state = {}
    for step in range(1, 9):
        win32api.Sleep(350)
        current = get_open_horoscope_context()
        snapshot = _capture_horoscope_state_from_context(current)
        snapshot["step"] = step
        timeline.append(snapshot)
        after_state = snapshot
        latest = list_recent_pdfs(limit=5)
        if latest and latest[0]["name"] not in before_files:
            break

    after_files = list_recent_pdfs(limit=50)
    new_files = [item for item in after_files if item["name"] not in before_files]
    return {
        "ok": click_result.get("ok", False),
        "actionTitle": action_title,
        "beforeState": before_state,
        "click": click_result,
        "afterState": after_state,
        "timeline": timeline,
        "topWindows": astro_office_top_windows(),
        "dialogs": astro_office_dialogs(),
        "newFiles": new_files,
    }


def _controls_within_rect(children: list[dict], rect: tuple[int, int, int, int], padding: int = 0) -> list[dict]:
    left, top, right, bottom = rect
    selected = []
    for child in children:
        crect = child.get("rect") or []
        if len(crect) != 4:
            continue
        if (
            crect[0] >= left - padding
            and crect[1] >= top - padding
            and crect[2] <= right + padding
            and crect[3] <= bottom + padding
        ):
            selected.append(child)
    return selected


def frame1_content_scan() -> dict:
    opened = get_open_horoscope_context()
    if not opened.get("ok"):
        opened = open_horoscope_form()
    if not opened.get("ok"):
        return opened

    snapshot = _capture_horoscope_state_from_context(opened)
    frame = None
    for child in snapshot.get("childForms", []):
        if child.get("title") == "Frame1":
            frame = child
            break

    if frame is None:
        return {
            "ok": False,
            "error": "Frame1 region not found on Horoscope form",
            "snapshot": snapshot,
        }

    scan = window_scan()
    if not scan.get("ok"):
        return scan

    frame_rect = tuple(frame.get("rect") or ())
    controls = _controls_within_rect(scan.get("children", []), frame_rect, padding=6)
    return {
        "ok": True,
        "frame": frame,
        "controls": controls,
        "topWindows": astro_office_top_windows(),
        "dialogs": astro_office_dialogs(),
    }


def trace_frame1_action(action_title: str) -> dict:
    before = frame1_content_scan()
    action = trace_horoscope_action(action_title)
    after = frame1_content_scan()

    before_items = {
        (item.get("className", ""), item.get("title", ""), tuple(item.get("rect", [])))
        for item in before.get("controls", [])
    }
    after_items = {
        (item.get("className", ""), item.get("title", ""), tuple(item.get("rect", [])))
        for item in after.get("controls", [])
    }

    added = [
        {"className": cls, "title": title, "rect": list(rect)}
        for cls, title, rect in sorted(after_items - before_items)
    ]
    removed = [
        {"className": cls, "title": title, "rect": list(rect)}
        for cls, title, rect in sorted(before_items - after_items)
    ]

    return {
        "ok": action.get("ok", False),
        "actionTitle": action_title,
        "before": before,
        "action": action,
        "after": after,
        "added": added,
        "removed": removed,
    }


def horoscope_tabstrip_map() -> dict:
    opened = get_open_horoscope_context()
    if not opened.get("ok"):
        opened = open_horoscope_form()
    if not opened.get("ok"):
        return opened

    main_hwnd = opened["mainWindow"]["hwnd"]
    tab = None
    for child in _visible_children(main_hwnd):
        if child.get("className") == "TabStrip20WndClass":
            tab = child
            break

    return {
        "ok": bool(tab),
        "route": opened.get("route"),
        "tabstrip": tab,
        "topWindows": astro_office_top_windows(),
        "dialogs": astro_office_dialogs(),
    } if tab else {
        "ok": False,
        "error": "TabStrip20WndClass not found on Horoscope form",
        "route": opened.get("route"),
    }


def trace_horoscope_tab_probe() -> dict:
    opened = get_open_horoscope_context()
    if not opened.get("ok"):
        opened = open_horoscope_form()
    if not opened.get("ok"):
        return opened

    main_hwnd = opened["mainWindow"]["hwnd"]
    tab = None
    for child in _visible_children(main_hwnd):
        if child.get("className") == "TabStrip20WndClass":
            tab = child
            break

    if tab is None:
        return {
            "ok": False,
            "error": "TabStrip20WndClass not found on Horoscope form",
            "route": opened.get("route"),
        }

    rect = tab["rect"]
    before_state = _capture_horoscope_state_from_context(opened)
    samples = []
    width = max(1, rect[2] - rect[0])
    offsets = [0.1, 0.25, 0.4, 0.55, 0.7, 0.85]
    y = rect[1] + max(8, min(20, (rect[3] - rect[1]) // 2))

    for idx, offset in enumerate(offsets, start=1):
        x = rect[0] + int(width * offset)
        _click_screen(x, y)
        win32api.Sleep(500)
        dismiss_runtime_error_dialogs()
        current = get_open_horoscope_context()
        snapshot = _capture_horoscope_state_from_context(current)
        snapshot["sample"] = idx
        snapshot["clickPoint"] = [x, y]
        samples.append(snapshot)

    return {
        "ok": True,
        "route": opened.get("route"),
        "tabstrip": tab,
        "beforeState": before_state,
        "samples": samples,
        "topWindows": astro_office_top_windows(),
        "dialogs": astro_office_dialogs(),
    }


def open_additional_info_form() -> dict:
    request = load_request()
    opened = get_open_horoscope_context()
    if not opened.get("ok"):
        opened = open_horoscope_form()
    if not opened.get("ok"):
        return opened

    current = _capture_horoscope_state_from_context(opened)
    current_text = current.get("text", {}) if isinstance(current, dict) else {}
    required_name = (request.get("name") or "").strip()
    required_place = (request.get("birthPlace") or "").strip()
    required_year = ((request.get("dateOfBirth") or "").split("-") + ["", "", ""])[0]
    drifted = False
    if required_name and current_text.get("name", "").strip() != required_name:
        drifted = True
    if required_place and current_text.get("birthPlace", "").strip() != required_place:
        drifted = True
    if required_year and current_text.get("dateYear", "").strip() != required_year:
        drifted = True

    if drifted:
        autofill_horoscope_form(request)
        win32api.Sleep(800)
        set_horoscope_lower_options(request)
        win32api.Sleep(800)

    existing = get_additional_info_form()
    if existing.get("ok"):
        return {
            "ok": True,
            "opened": True,
            "alreadyOpen": True,
            "form": existing.get("form"),
            "topWindows": astro_office_top_windows(),
        }

    main_hwnd = opened["mainWindow"]["hwnd"]
    tab = None
    for child in _visible_children(main_hwnd):
        if child.get("className") == "TabStrip20WndClass":
            tab = child
            break

    if tab is None:
        return {"ok": False, "error": "TabStrip20WndClass not found on Horoscope form"}

    rect = tab["rect"]
    width = max(1, rect[2] - rect[0])
    y = rect[1] + max(8, min(20, (rect[3] - rect[1]) // 2))
    attempts = []
    form_info = {"ok": False, "error": "Additional information form not found"}
    for offset in [0.10, 0.25, 0.40, 0.55, 0.70, 0.85]:
        x = rect[0] + int(width * offset)
        _click_screen(x, y)
        win32api.Sleep(650)
        current = get_additional_info_form()
        attempts.append({
            "offset": offset,
            "clickPoint": [x, y],
            "ok": current.get("ok", False),
            "error": current.get("error"),
        })
        if current.get("ok"):
            form_info = current
            break
    return {
        "ok": form_info.get("ok", False),
        "opened": form_info.get("ok", False),
        "clickPoint": attempts[-1]["clickPoint"] if attempts else None,
        "attempts": attempts,
        "form": form_info.get("form"),
        "error": form_info.get("error"),
        "topWindows": astro_office_top_windows(),
    }


def get_additional_info_form() -> dict:
    if not all([win32gui, win32process]):
        return {"ok": False, "error": "pywin32 automation stack unavailable"}

    astro_pid = _astro_pid()
    found = []

    def cb(hwnd, extra):
        if not win32gui.IsWindowVisible(hwnd):
            return
        title = win32gui.GetWindowText(hwnd)
        if "Please give Additional information" not in title:
            return
        _, win_pid = win32process.GetWindowThreadProcessId(hwnd)
        if astro_pid and win_pid != astro_pid:
            return
        found.append({
            "hwnd": hwnd,
            "pid": win_pid,
            "className": win32gui.GetClassName(hwnd),
            "title": title,
            "rect": list(win32gui.GetWindowRect(hwnd)),
            "hung": is_window_hung(hwnd),
        })

    win32gui.EnumWindows(cb, None)
    return {"ok": True, "form": found[0]} if found else {"ok": False, "error": "Additional information form not found"}


def additional_info_form_map() -> dict:
    form_info = get_additional_info_form()
    if not form_info.get("ok"):
        form_info = open_additional_info_form()
    if not form_info.get("ok"):
        return form_info

    hwnd = form_info["form"]["hwnd"]
    controls = []
    combos = []
    buttons = []
    textboxes = []
    listboxes = []
    datepickers = []

    def cb(ch, extra):
        if not win32gui.IsWindowVisible(ch):
            return
        item = {
            "hwnd": ch,
            "className": win32gui.GetClassName(ch),
            "title": win32gui.GetWindowText(ch),
            "rect": list(win32gui.GetWindowRect(ch)),
        }
        controls.append(item)
        if item["className"] == "ThunderRT6ComboBox":
            item["items"] = []
            item["selected"] = ""
            if ComboBoxWrapper is not None:
                try:
                    combo = ComboBoxWrapper(ch)
                    item["items"] = combo.item_texts()
                    item["selected"] = combo.selected_text()
                except Exception:
                    pass
            combos.append(item)
        elif item["className"] == "ThunderRT6CommandButton":
            buttons.append(item)
        elif item["className"] == "ThunderRT6TextBox":
            item["value"] = _textbox_value(ch)
            textboxes.append(item)
        elif item["className"] == "ThunderRT6ListBox":
            try:
                from pywinauto.controls.win32_controls import ListBoxWrapper
                lb = ListBoxWrapper(ch)
                item["items"] = lb.item_texts()
                item["selectedIndices"] = list(lb.selected_indices())
            except Exception:
                item["items"] = []
                item["selectedIndices"] = []
            listboxes.append(item)
        elif item["className"] == "DTPicker20WndClass":
            datepickers.append(item)

    win32gui.EnumChildWindows(hwnd, cb, None)
    return {
        "ok": True,
        "form": form_info["form"],
        "controls": controls,
        "combos": combos,
        "buttons": buttons,
        "textboxes": textboxes,
        "listboxes": listboxes,
        "datepickers": datepickers,
    }


def autofill_additional_info_form(payload: dict | None = None) -> dict:
    request = _normalize_request(payload)
    mapping = additional_info_form_map()
    if not mapping.get("ok"):
        return mapping

    combo_by_top = sorted(mapping["combos"], key=lambda item: item["rect"][1])
    if len(combo_by_top) < 3:
        return {"ok": False, "error": "Could not map additional info combos", "mapping": mapping}

    yoga_combo = combo_by_top[0]
    year_combo = combo_by_top[1]
    years_combo = combo_by_top[2]

    chart_name = request.get("additionalChart") or "Lagna Chart (Default)"
    transit_year = str(request.get("transitYear") or datetime.now().year)
    transit_years = str(request.get("transitYears") or "5")

    _set_combo_text(yoga_combo["hwnd"], chart_name)
    _set_combo_text(year_combo["hwnd"], transit_year)
    _set_combo_text(years_combo["hwnd"], transit_years)

    return {
        "ok": True,
        "form": mapping["form"],
        "values": {
            "chart": chart_name,
            "transitYear": transit_year,
            "transitYears": transit_years,
        },
    }


def trace_additional_info_ok() -> dict:
    before_files = {item["name"] for item in list_recent_pdfs(limit=50)}
    before_map = additional_info_form_map()
    if not before_map.get("ok"):
        return before_map

    ok_button = None
    for button in before_map.get("buttons", []):
        if (button.get("title") or "").replace("&", "").strip().lower() == "ok":
            ok_button = button
            break
    if ok_button is None:
        return {"ok": False, "error": "Additional info OK button not found", "mapping": before_map}

    click = probe_child_button_route(ok_button["hwnd"])
    timeline = []
    after_map = {}
    for step in range(1, 9):
        win32api.Sleep(400)
        current_map = additional_info_form_map()
        current_map["step"] = step
        timeline.append(current_map)
        after_map = current_map
        latest = list_recent_pdfs(limit=5)
        if latest and latest[0]["name"] not in before_files:
            break

    return {
        "ok": click.get("ok", False),
        "beforeMap": before_map,
        "click": click,
        "afterMap": after_map,
        "timeline": timeline,
        "topWindows": astro_office_top_windows(),
        "dialogs": astro_office_dialogs(),
        "newFiles": [item for item in list_recent_pdfs(limit=50) if item["name"] not in before_files],
    }


def click_additional_info_ok() -> dict:
    mapping = additional_info_form_map()
    if not mapping.get("ok"):
        return mapping

    ok_button = None
    for button in mapping.get("buttons", []):
        if (button.get("title") or "").replace("&", "").strip().lower() == "ok":
            ok_button = button
            break
    if ok_button is None:
        return {"ok": False, "error": "Additional info OK button not found", "mapping": mapping}

    form = mapping.get("form") or {}
    before_files = {item["name"] for item in list_recent_pdfs(limit=50)}
    _activate_window(form.get("hwnd", 0), form.get("title", ""))

    click_errors = []
    for attempt in range(3):
        try:
            _click_control_center(ok_button["hwnd"])
        except Exception as exc:
            click_errors.append(str(exc))
            try:
                win32gui.PostMessage(ok_button["hwnd"], win32con.BM_CLICK, 0, 0)
            except Exception as inner_exc:
                click_errors.append(str(inner_exc))
        if win32api:
            win32api.Sleep(450)
        dismiss_runtime_error_dialogs()
        if not get_additional_info_form().get("ok"):
            break
        if send_keys is not None:
            try:
                send_keys("%o", pause=0.01)
                if win32api:
                    win32api.Sleep(350)
            except Exception:
                pass
        if not get_additional_info_form().get("ok"):
            break
        if send_keys is not None:
            try:
                send_keys("{ENTER}", pause=0.01)
                if win32api:
                    win32api.Sleep(350)
            except Exception:
                pass
        if not get_additional_info_form().get("ok"):
            break

    closed = not get_additional_info_form().get("ok")
    new_file = _wait_for_new_pdf(before_files, timeout_ms=5000)
    return {
        "ok": closed or bool(new_file),
        "closed": closed,
        "newFile": new_file or None,
        "clickErrors": click_errors,
        "topWindows": astro_office_top_windows(),
        "dialogs": astro_office_dialogs(),
    }


def click_additional_info_apply() -> dict:
    mapping = additional_info_form_map()
    if not mapping.get("ok"):
        return mapping

    apply_button = None
    for button in mapping.get("buttons", []):
        if (button.get("title") or "").replace("&", "").strip().lower() == "apply":
            apply_button = button
            break
    if apply_button is None:
        return {"ok": False, "error": "Additional info Apply button not found", "mapping": mapping}

    result = probe_child_button_route(apply_button["hwnd"])
    after = frame1_content_scan()
    return {
        "ok": result.get("ok", False),
        "button": apply_button,
        "click": result,
        "frameAfter": after,
        "topWindows": astro_office_top_windows(),
        "dialogs": astro_office_dialogs(),
    }


def generate_pdf_best_effort(payload: dict | None = None) -> dict:
    request = _normalize_request(payload)
    save_request(request)
    session = save_generation_session(request)
    before_files = {item["name"] for item in list_recent_pdfs(limit=80)}
    timeline = []

    stabilized = stabilize_horoscope_request(request)
    timeline.append({"stage": "stabilize", "result": stabilized})
    if not stabilized.get("ok"):
        return {
            "ok": False,
            "error": "Could not stabilize Horoscope form state",
            "timeline": timeline,
            "session": session,
            "resolved": resolve_pdf_for_request(request),
        }

    direct_save = save_current_horoscope_pdf(request)
    timeline.append({"stage": "direct-save", "result": direct_save})
    if direct_save.get("ok"):
        file_result = next(
            (item for item in list_recent_pdfs(limit=20) if item["name"] == direct_save.get("name")),
            None,
        )
        if not file_result and direct_save.get("path"):
            target_path = Path(direct_save["path"])
            if target_path.exists():
                stat = target_path.stat()
                modified = datetime.fromtimestamp(stat.st_mtime)
                file_result = {
                    "name": target_path.name,
                    "path": str(target_path),
                    "size": stat.st_size,
                    "sizeLabel": f"{stat.st_size / 1024 / 1024:.2f} MB",
                    "modified": modified.isoformat(),
                    "modifiedLabel": modified.strftime("%d/%m/%Y %I:%M %p"),
                    "kind": infer_kind(target_path.name),
                    "kindLabel": infer_kind(target_path.name),
                }
        return {
            "ok": bool(file_result),
            "generated": True,
            "file": file_result or None,
            "timeline": timeline,
            "session": session,
            "resolved": resolve_pdf_for_request(request),
            "topWindows": astro_office_top_windows(),
            "dialogs": astro_office_dialogs(),
        }

    return {
        "ok": True,
        "generated": False,
        "file": resolve_pdf_for_request(request).get("file"),
        "timeline": timeline,
        "session": session,
        "resolved": resolve_pdf_for_request(request),
        "warning": "Direct fresh save did not complete; returned best exact resolved PDF to avoid hanging Astro Office.",
        "topWindows": astro_office_top_windows(),
        "dialogs": astro_office_dialogs(),
    }

    make_pdf_click = click_make_pdf_hotspot("right")
    timeline.append({"stage": "make-pdf-click", "result": make_pdf_click})

    additional = get_additional_info_form()
    if not additional.get("ok"):
        additional = open_additional_info_form()
    timeline.append({"stage": "additional-open", "result": additional})
    if not additional.get("ok"):
        return {
            "ok": False,
            "error": "Additional information form did not open",
            "timeline": timeline,
            "session": session,
            "resolved": resolve_pdf_for_request(request),
        }

    additional_fill = autofill_additional_info_form(request)
    timeline.append({"stage": "additional-fill", "result": additional_fill})

    additional_apply = click_additional_info_apply()
    timeline.append({"stage": "additional-apply", "result": additional_apply})

    additional_ok = click_additional_info_ok()
    timeline.append({"stage": "additional-ok", "result": additional_ok})

    generated = additional_ok.get("newFile") or _wait_for_new_pdf(before_files, timeout_ms=5000)

    if not generated:
        analysis_button = _find_horoscope_main_button("Analysis")
        if analysis_button:
            analysis_click = probe_child_button_route(analysis_button["hwnd"])
        else:
            analysis_click = {"ok": False, "error": "Analysis button not found"}
        timeline.append({"stage": "analysis-click", "result": analysis_click})
        generated = _wait_for_new_pdf(before_files, timeout_ms=5000)

    if not generated:
        print_button = _find_horoscope_main_button("Pr&int") or _find_horoscope_main_button("Print")
        if print_button:
            print_click = probe_child_button_route(print_button["hwnd"])
        else:
            print_click = {"ok": False, "error": "Print button not found"}
        timeline.append({"stage": "print-click", "result": print_click})
        generated = _wait_for_new_pdf(before_files, timeout_ms=7000)

    if not generated:
        view_button = _find_horoscope_main_button("&View") or _find_horoscope_main_button("View")
        if view_button:
            view_click = probe_child_button_route(view_button["hwnd"])
        else:
            view_click = {"ok": False, "error": "View button not found"}
        timeline.append({"stage": "view-click", "result": view_click})
        generated = _wait_for_new_pdf(before_files, timeout_ms=4000)

    resolved = resolve_pdf_for_request(request)
    file_result = generated or resolved.get("file") or latest_generated_pdf()
    return {
        "ok": bool(file_result),
        "generated": bool(generated),
        "file": file_result or None,
        "timeline": timeline,
        "session": session,
        "resolved": resolved,
        "topWindows": astro_office_top_windows(),
        "dialogs": astro_office_dialogs(),
    }


def trace_horoscope_analysis() -> dict:
    before_files = {item["name"] for item in list_recent_pdfs(limit=50)}
    opened = get_open_horoscope_context()
    if not opened.get("ok"):
        opened = open_horoscope_form()
    before_state = _capture_horoscope_state_from_context(opened)
    click_result = click_horoscope_action("analysis")
    timeline = []
    after_state = {}
    for step in range(1, 8):
        win32api.Sleep(350)
        current = get_open_horoscope_context()
        snapshot = _capture_horoscope_state_from_context(current)
        snapshot["step"] = step
        timeline.append(snapshot)
        after_state = snapshot
        if snapshot.get("dialogs") or snapshot.get("topWindows"):
            # Keep scanning a bit, but stop early if new PDFs have appeared.
            latest = list_recent_pdfs(limit=5)
            if latest and latest[0]["name"] not in before_files:
                break
    after_files = list_recent_pdfs(limit=50)
    new_files = [item for item in after_files if item["name"] not in before_files]

    return {
        "ok": click_result.get("ok", False),
        "beforeState": before_state,
        "click": click_result,
        "afterState": after_state,
        "timeline": timeline,
        "topWindows": astro_office_top_windows(),
        "dialogs": astro_office_dialogs(),
        "newFiles": new_files,
    }


def _press_combo(hwnd: int, keys: list[int]) -> None:
    win32gui.SetForegroundWindow(hwnd)
    for code in keys:
        win32api.keybd_event(code, 0, 0, 0)
    for code in reversed(keys):
        win32api.keybd_event(code, 0, win32con.KEYEVENTF_KEYUP, 0)


def attempt_native_form_trigger() -> dict:
    if not all([win32api, win32con, win32gui, win32process]):
        return {
            "ok": False,
            "error": "pywin32 automation stack unavailable"
        }

    mains = [
        item for item in astro_office_windows()
        if item["className"] == "ThunderRT6MDIForm" and " - ( Ver. " in item["title"]
    ]

    if not mains:
        return {
            "ok": False,
            "error": "Astro Office main window not found",
            "windows": astro_office_windows(),
        }

    main_hwnd = mains[0]["hwnd"]
    tests = [
        ("CTRL+N", [win32con.VK_CONTROL, 0x4E]),
        ("ALT+N", [win32con.VK_MENU, 0x4E]),
        ("ALT+A", [win32con.VK_MENU, 0x41]),
        ("CTRL+SHIFT+N", [win32con.VK_CONTROL, win32con.VK_SHIFT, 0x4E]),
    ]

    attempts = []
    for label, combo in tests:
        try:
            _press_combo(main_hwnd, combo)
        except Exception as exc:
            attempts.append({"shortcut": label, "result": f"error: {exc}"})
            continue

        found = []

        def cb(hwnd, extra):
            if win32gui.IsWindowVisible(hwnd):
                title = win32gui.GetWindowText(hwnd)
                if title:
                    _, pid = win32process.GetWindowThreadProcessId(hwnd)
                    if pid == mains[0]["pid"] and FORM_MAP["title"].lower() in title.lower():
                        found.append({
                            "pid": pid,
                            "hwnd": hwnd,
                            "className": win32gui.GetClassName(hwnd),
                            "title": title,
                        })

        win32gui.EnumWindows(cb, None)

        attempts.append({
            "shortcut": label,
            "found": found,
        })

        if found:
            return {
                "ok": True,
                "triggered": True,
                "shortcut": label,
                "form": found[0],
                "formMap": FORM_MAP,
                "attempts": attempts,
            }

    return {
        "ok": True,
        "triggered": False,
        "formMap": FORM_MAP,
        "attempts": attempts,
        "windows": astro_office_windows(),
    }


def current_toolbar_map() -> dict:
    if not all([win32gui, win32process]):
        return {"ok": False, "error": "pywin32 automation stack unavailable"}

    mains = [
        item for item in astro_office_windows()
        if item["className"] == "ThunderRT6MDIForm" and " - ( Ver. " in item["title"]
    ]

    if not mains:
        return {"ok": False, "error": "Astro Office main window not found"}

    hwnd = mains[0]["hwnd"]
    buttons = []

    def cb(ch, extra):
        cls = win32gui.GetClassName(ch)
        rect = win32gui.GetWindowRect(ch)
        text = win32gui.GetWindowText(ch)
        if cls == "ThunderRT6CommandButton" and rect[1] < 80:
            buttons.append({
                "hwnd": ch,
                "text": text,
                "rect": list(rect),
            })

    win32gui.EnumChildWindows(hwnd, cb, None)
    buttons.sort(key=lambda item: item["rect"][0])

    return {
        "ok": True,
        "mainWindow": mains[0],
        "buttons": buttons,
    }


class AstroOfficeBridgeHandler(BaseHTTPRequestHandler):
    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path == "/health":
            json_response(self, {
                "ok": True,
                "install_path": str(ASTRO_OFFICE_INSTALL),
                "pdf_path": str(ASTRO_OFFICE_PDF),
                "app_running": is_astro_office_running(),
            })
            return

        if parsed.path == "/pdfs":
            query = parse_qs(parsed.query)
            limit = int(query.get("limit", ["20"])[0])
            json_response(self, {
                "ok": True,
                "files": list_recent_pdfs(limit=limit),
            })
            return

        if parsed.path == "/request":
            json_response(self, {
                "ok": True,
                "request": load_request(),
            })
            return

        if parsed.path == "/suggested":
            json_response(self, {
                "ok": True,
                "files": suggested_pdfs(),
            })
            return

        if parsed.path == "/generation-session/latest":
            json_response(self, {
                "ok": True,
                "session": load_generation_session(),
                "file": latest_generated_pdf(),
            })
            return

        if parsed.path.startswith("/native/generation-job/"):
            job_id = parsed.path.rsplit("/", 1)[-1]
            job = _get_generation_job(job_id)
            if not job:
                json_response(self, {"ok": False, "error": "Generation job not found"}, status=404)
                return
            json_response(self, {"ok": True, "job": job})
            return

        if parsed.path == "/native/form-map":
            json_response(self, {
                "ok": True,
                "formMap": FORM_MAP,
                "windows": astro_office_windows(),
            })
            return

        if parsed.path == "/native/toolbar-map":
            json_response(self, current_toolbar_map())
            return

        if parsed.path == "/native/window-scan":
            json_response(self, window_scan())
            return

        if parsed.path == "/native/current-state":
            json_response(self, horoscope_current_state())
            return

        if parsed.path == "/native/analysis-trace":
            json_response(self, trace_horoscope_analysis())
            return

        if parsed.path == "/native/frame1-scan":
            json_response(self, frame1_content_scan())
            return

        if parsed.path == "/native/frame1-analysis-trace":
            json_response(self, trace_frame1_action("Analysis"))
            return

        if parsed.path == "/native/frame1-view-trace":
            json_response(self, trace_frame1_action("View"))
            return

        if parsed.path == "/native/tabstrip-map":
            json_response(self, horoscope_tabstrip_map())
            return

        if parsed.path == "/native/tabstrip-trace":
            json_response(self, trace_horoscope_tab_probe())
            return

        if parsed.path == "/native/open-additional-form":
            json_response(self, open_additional_info_form())
            return

        if parsed.path == "/native/additional-form-map":
            json_response(self, additional_info_form_map())
            return

        if parsed.path == "/native/stabilize-request":
            json_response(self, stabilize_horoscope_request())
            return

        if parsed.path == "/resolve":
            json_response(self, resolve_pdf_for_request())
            return

        if parsed.path == "/pdf":
            query = parse_qs(parsed.query)
            requested = query.get("name", [""])[0]
            file_name = Path(unquote(requested)).name
            target = ASTRO_OFFICE_PDF / file_name

            if not target.exists():
                json_response(self, {"ok": False, "error": "PDF not found"}, status=404)
                return

            body = target.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "application/pdf")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            self.wfile.write(body)
            return

        json_response(self, {"ok": False, "error": "Not found"}, status=404)

    def do_POST(self) -> None:
        parsed = urlparse(self.path)

        try:
            if parsed.path == "/launch":
                launch_astro_office()
                json_response(self, {"ok": True})
                return

            if parsed.path == "/open-pdf-folder":
                open_pdf_folder()
                json_response(self, {"ok": True})
                return

            if parsed.path == "/request":
                length = int(self.headers.get("Content-Length", "0"))
                raw = self.rfile.read(length) if length else b"{}"
                payload = json.loads(raw.decode("utf-8"))
                save_request(payload)
                json_response(self, {"ok": True, "saved": True})
                return

            if parsed.path == "/generation-session/start":
                length = int(self.headers.get("Content-Length", "0"))
                raw = self.rfile.read(length) if length else b"{}"
                payload = json.loads(raw.decode("utf-8"))
                session = save_generation_session(payload)
                json_response(self, {"ok": True, "session": session})
                return

            if parsed.path == "/native/generate-pdf-async":
                length = int(self.headers.get("Content-Length", "0"))
                raw = self.rfile.read(length) if length else b"{}"
                payload = json.loads(raw.decode("utf-8")) if raw else {}
                json_response(self, start_generation_job(payload))
                return

            if parsed.path == "/native/autofill-attempt":
                json_response(self, attempt_native_form_trigger())
                return

            if parsed.path == "/native/open-horoscope":
                json_response(self, open_horoscope_form())
                return

            if parsed.path == "/native/autofill-horoscope":
                length = int(self.headers.get("Content-Length", "0"))
                raw = self.rfile.read(length) if length else b"{}"
                payload = json.loads(raw.decode("utf-8")) if raw else {}
                if not payload:
                    payload = load_request()
                json_response(self, autofill_horoscope_form(payload))
                return

            if parsed.path == "/native/set-lower-options":
                length = int(self.headers.get("Content-Length", "0"))
                raw = self.rfile.read(length) if length else b"{}"
                payload = json.loads(raw.decode("utf-8")) if raw else {}
                if not payload:
                    payload = load_request()
                json_response(self, set_horoscope_lower_options(payload))
                return

            if parsed.path == "/native/click-action":
                length = int(self.headers.get("Content-Length", "0"))
                raw = self.rfile.read(length) if length else b"{}"
                payload = json.loads(raw.decode("utf-8")) if raw else {}
                json_response(self, click_horoscope_action(payload.get("action") or ""))
                return

            if parsed.path == "/native/trace-action":
                length = int(self.headers.get("Content-Length", "0"))
                raw = self.rfile.read(length) if length else b"{}"
                payload = json.loads(raw.decode("utf-8")) if raw else {}
                json_response(self, trace_horoscope_action(payload.get("actionTitle") or ""))
                return

            if parsed.path == "/native/additional-form-autofill":
                length = int(self.headers.get("Content-Length", "0"))
                raw = self.rfile.read(length) if length else b"{}"
                payload = json.loads(raw.decode("utf-8")) if raw else {}
                if not payload:
                    payload = load_request()
                json_response(self, autofill_additional_info_form(payload))
                return

            if parsed.path == "/native/additional-form-trace-ok":
                json_response(self, trace_additional_info_ok())
                return

            if parsed.path == "/native/additional-form-click-ok":
                json_response(self, click_additional_info_ok())
                return

            if parsed.path == "/native/generate-pdf":
                length = int(self.headers.get("Content-Length", "0"))
                raw = self.rfile.read(length) if length else b"{}"
                payload = json.loads(raw.decode("utf-8") or "{}")
                json_response(self, generate_pdf_best_effort(payload))
                return

            if parsed.path == "/resolve":
                length = int(self.headers.get("Content-Length", "0"))
                raw = self.rfile.read(length) if length else b"{}"
                payload = json.loads(raw.decode("utf-8") or "{}")
                save_request(payload)
                json_response(self, resolve_pdf_for_request(payload))
                return

            if parsed.path == "/native/probe-button":
                length = int(self.headers.get("Content-Length", "0"))
                raw = self.rfile.read(length) if length else b"{}"
                payload = json.loads(raw.decode("utf-8")) if raw else {}
                json_response(self, probe_child_button_route(int(payload.get("buttonHwnd") or 0)))
                return
        except Exception as exc:
            json_response(self, {"ok": False, "error": str(exc)}, status=500)
            return

        json_response(self, {"ok": False, "error": "Not found"}, status=404)

    def log_message(self, format: str, *args) -> None:
        return


if __name__ == "__main__":
    server = ThreadingHTTPServer((HOST, PORT), AstroOfficeBridgeHandler)
    print(f"Astro Office bridge listening on http://{HOST}:{PORT}")
    print(f"Install: {ASTRO_OFFICE_INSTALL}")
    print(f"PDFs:    {ASTRO_OFFICE_PDF}")
    server.serve_forever()
