import json
import re
import urllib.parse
import urllib.request
import zipfile
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from pathlib import Path

API_KEY = "AIzaSyD106wvdrJI0PKO93UOWCLRg94pck9O7EU"
PROJECT_ID = "astrology-automation"
BASE_URL = f"https://firestore.googleapis.com/v1/projects/{PROJECT_ID}/databases/(default)/documents"
COMMIT_URL = f"https://firestore.googleapis.com/v1/projects/{PROJECT_ID}/databases/(default)/documents:commit?key={API_KEY}"

MASTER_FILE = Path(r"D:/OneDrive - Bharat Patni Astrologer/Companies/Bharat Patni Astrologer/Astro New/Master-IndoreLaptop.xlsm")
UPDATED_FILE = Path(r"C:/Users/HP/Downloads/Updated_Master_IndoreLaptop_complete (1).xlsx")
BACKUP_DIR = Path(r"C:/Users/HP/astrology-automation/scripts/backups")

NS = {
    "a": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
    "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
}


def normalize_name(name: str) -> str:
    return re.sub(r"\s+", " ", (name or "").strip()).lower()


def slugify(text: str) -> str:
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", (text or "").strip().lower()).strip("-")
    return slug or "client"


def load_shared_strings(zf):
    if "xl/sharedStrings.xml" not in zf.namelist():
        return []
    root = ET.fromstring(zf.read("xl/sharedStrings.xml"))
    return ["".join(node.text or "" for node in si.iterfind(".//a:t", NS)) for si in root.findall("a:si", NS)]


def read_cell_value(cell, shared):
    value_node = cell.find("a:v", NS)
    cell_type = cell.attrib.get("t")
    if cell_type == "s" and value_node is not None:
        idx = int(value_node.text)
        return shared[idx] if idx < len(shared) else ""
    if cell_type == "inlineStr":
        return "".join(node.text or "" for node in cell.iterfind(".//a:t", NS))
    return "" if value_node is None else (value_node.text or "")


def workbook_sheet_targets(zf):
    workbook = ET.fromstring(zf.read("xl/workbook.xml"))
    rels = ET.fromstring(zf.read("xl/_rels/workbook.xml.rels"))
    rel_map = {rel.attrib["Id"]: rel.attrib["Target"] for rel in rels}
    mapping = {}
    for sheet in workbook.find("a:sheets", NS):
        rid = sheet.attrib["{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"]
        mapping[sheet.attrib["name"]] = "xl/" + rel_map[rid]
    return mapping


def sheet_rows(file_path: Path, sheet_name: str):
    with zipfile.ZipFile(file_path) as zf:
        shared = load_shared_strings(zf)
        target = workbook_sheet_targets(zf)[sheet_name]
        root = ET.fromstring(zf.read(target))
        hyperlink_map = {}
        rels_path = f"xl/worksheets/_rels/{Path(target).name}.rels"
        rel_map = {}
        if rels_path in zf.namelist():
            rels = ET.fromstring(zf.read(rels_path))
            rel_map = {rel.attrib["Id"]: rel.attrib.get("Target", "") for rel in rels}
        hyperlinks = root.find("a:hyperlinks", NS)
        if hyperlinks is not None:
            for item in hyperlinks:
                ref = item.attrib.get("ref")
                rid = item.attrib.get("{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id")
                if ref and rid:
                    hyperlink_map[ref] = rel_map.get(rid, "")

        data_rows = []
        rows = root.find("a:sheetData", NS).findall("a:row", NS)
        headers = {}
        for idx, row in enumerate(rows):
            cells = {}
            for cell in row.findall("a:c", NS):
                ref = cell.attrib.get("r", "")
                col = "".join(ch for ch in ref if ch.isalpha())
                cells[col] = {
                    "value": read_cell_value(cell, shared),
                    "hyperlink": hyperlink_map.get(ref, "")
                }
            if idx == 0:
                headers = {col: info["value"] for col, info in cells.items()}
                continue
            item = {headers.get(col, col): info["value"] for col, info in cells.items()}
            item["_links"] = {headers.get(col, col): info["hyperlink"] for col, info in cells.items() if info["hyperlink"]}
            item["_row"] = idx + 1
            data_rows.append(item)
        return data_rows


def excel_date_to_iso(value: str):
    raw = (value or "").strip()
    if not raw:
        return ""
    if re.fullmatch(r"\d+(\.\d+)?", raw):
        base = datetime(1899, 12, 30)
        dt = base + timedelta(days=float(raw))
        return dt.strftime("%Y-%m-%d")
    for fmt in ("%d/%m/%Y", "%m/%d/%Y", "%d-%m-%Y", "%Y-%m-%d"):
        try:
            return datetime.strptime(raw, fmt).strftime("%Y-%m-%d")
        except ValueError:
            continue
    return ""


def cleaned(value: str):
    text = (value or "").strip()
    return text if text and text not in {"?? Right-click folder ? Share ? Copy Link"} else ""


def cleaned_link(value: str):
    text = cleaned(value)
    return text if text.startswith("http://") or text.startswith("https://") else ""


def build_client_record(master, updated, contact2):
    name = cleaned(master.get("Name")) or cleaned(updated.get("Name")) or cleaned(contact2.get("Full Name"))
    phones = [
        cleaned(master.get("Phone Number")) or cleaned(updated.get("Phone Number")) or cleaned(contact2.get("Phone Number 1")),
        cleaned(master.get("Phone Number 2")) or cleaned(updated.get("Phone Number 2")) or cleaned(contact2.get("Phone Number 2")),
        cleaned(master.get("Phone Number 3")) or cleaned(updated.get("Phone Number 3")) or cleaned(contact2.get("Phone Number 3")),
    ]
    phones = [phone for phone in phones if phone]
    email1 = cleaned(master.get("Email Address")) or cleaned(updated.get("Email Address")) or cleaned(contact2.get("Email Address 1"))
    email2 = cleaned(contact2.get("Email Address 2"))
    city = cleaned(updated.get("City")) or cleaned(master.get("City")) or cleaned(contact2.get("City"))
    country = cleaned(updated.get("Country")) or cleaned(master.get("Country")) or cleaned(contact2.get("Country")) or "India"
    state = cleaned(contact2.get("State"))
    birthday = excel_date_to_iso(cleaned(updated.get("Birthday")) or cleaned(master.get("Birthday")) or cleaned(contact2.get("Birthday")))
    folder_path = cleaned(master.get("Folder Path")) or cleaned(updated.get("Folder Path"))
    folder_open_link = master.get("_links", {}).get("Folder Link Open", "") or updated.get("_links", {}).get("Folder Link Open", "")
    share_link = cleaned_link(master.get("Shar Link")) or cleaned_link(updated.get("Shar Link"))
    whatsapp = cleaned(master.get("WhatsApp Number")) or cleaned(updated.get("WhatsApp Number"))

    return {
        "fullName": name,
        "phones": phones,
        "email": email1,
        "email2": email2,
        "city": city,
        "state": state,
        "country": country,
        "birthday": birthday,
        "whatsAppNumber": whatsapp,
        "masterFolderPath": folder_path,
        "masterFolderOpenLink": folder_open_link,
        "masterShareLink": share_link,
        "importedFromMaster": True,
        "importSource": "Master-IndoreLaptop.xlsm + Updated_Master_IndoreLaptop_complete (1).xlsx",
        "readings": 0,
        "notes": "",
        "totalSales": 0,
    }


def make_firestore_value(value):
    if isinstance(value, bool):
        return {"booleanValue": value}
    if isinstance(value, int):
        return {"integerValue": str(value)}
    if isinstance(value, float):
        return {"doubleValue": value}
    if isinstance(value, list):
        return {"arrayValue": {"values": [make_firestore_value(item) for item in value]}}
    if isinstance(value, dict):
        return {"mapValue": {"fields": {key: make_firestore_value(val) for key, val in value.items() if val not in ("", None, [], {})}}}
    if isinstance(value, str) and re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        return {"timestampValue": f"{value}T00:00:00Z"}
    return {"stringValue": str(value)}


def firestore_doc(fields):
    filtered = {key: value for key, value in fields.items() if value not in ("", None, [], {})}
    if "createdAt" not in filtered:
        filtered["createdAt"] = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
    return {"fields": {key: make_firestore_value(value) for key, value in filtered.items()}}


def api_request(method, path, payload=None):
    url = f"{BASE_URL}/{path}?key={API_KEY}" if path else f"{BASE_URL}?key={API_KEY}"
    data = None if payload is None else json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(url, data=data, method=method, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as resp:
        content = resp.read().decode("utf-8")
        return json.loads(content) if content else {}


def commit_writes(writes):
    payload = {"writes": writes}
    req = urllib.request.Request(COMMIT_URL, data=json.dumps(payload).encode("utf-8"), method="POST", headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=120) as resp:
        content = resp.read().decode("utf-8")
        return json.loads(content) if content else {}


def list_documents(collection):
    docs = []
    page_token = ""
    while True:
        suffix = f"/{collection}?pageSize=500&key={API_KEY}"
        if page_token:
            suffix += "&pageToken=" + urllib.parse.quote(page_token)
        url = f"{BASE_URL}{suffix}"
        with urllib.request.urlopen(url, timeout=60) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
        docs.extend(payload.get("documents", []))
        page_token = payload.get("nextPageToken", "")
        if not page_token:
            break
    return docs


def delete_collection(collection):
    docs = list_documents(collection)
    batch = []
    for doc in docs:
        batch.append({"delete": doc["name"]})
        if len(batch) == 400:
            commit_writes(batch)
            batch = []
    if batch:
        commit_writes(batch)
    return len(docs)


def backup_collection(collection):
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    docs = list_documents(collection)
    target = BACKUP_DIR / f"{collection}-{datetime.now().strftime('%Y%m%d-%H%M%S')}.json"
    target.write_text(json.dumps(docs, indent=2), encoding="utf-8")
    return target, len(docs)


def import_clients():
    master_rows = sheet_rows(MASTER_FILE, "Master")
    updated_rows = sheet_rows(UPDATED_FILE, "Sheet1")
    contact2_rows = sheet_rows(MASTER_FILE, "Contact2")

    updated_map = {normalize_name(row.get("Name", "")): row for row in updated_rows if cleaned(row.get("Name", ""))}
    contact2_map = {normalize_name(row.get("Full Name", "")): row for row in contact2_rows if cleaned(row.get("Full Name", ""))}

    created = 0
    seen_ids = {}
    writes = []
    for row in master_rows:
        key = normalize_name(row.get("Name", ""))
        if not key:
            continue
        merged = build_client_record(row, updated_map.get(key, {}), contact2_map.get(key, {}))
        if not merged["fullName"]:
            continue
        doc_id = slugify(merged["fullName"])
        seen_ids[doc_id] = seen_ids.get(doc_id, 0) + 1
        if seen_ids[doc_id] > 1:
            doc_id = f"{doc_id}-{seen_ids[doc_id]}"
        writes.append({
            "update": {
                "name": f"projects/{PROJECT_ID}/databases/(default)/documents/clients/{doc_id}",
                **firestore_doc(merged)
            }
        })
        if len(writes) == 400:
            commit_writes(writes)
            writes = []
        created += 1
    if writes:
        commit_writes(writes)
    return created


def main():
    print("Backing up current collections...")
    clients_backup, client_count = backup_collection("clients")
    tasks_backup, task_count = backup_collection("tasks")
    print("Clients backup:", clients_backup, client_count)
    print("Tasks backup:", tasks_backup, task_count)

    print("Deleting current clients and tasks...")
    print("Deleted clients:", delete_collection("clients"))
    print("Deleted tasks:", delete_collection("tasks"))

    print("Importing master clients...")
    imported = import_clients()
    print("Imported clients:", imported)


if __name__ == "__main__":
    main()
