from __future__ import annotations

import json
import re
from dataclasses import dataclass
from pathlib import Path

from pypdf import PdfReader


DEFAULT_PDF_PATHS = [
    Path(r"D:\OneDrive - Bharat Patni Astrologer\Companies\Bharat Patni Astrologer\Essentials\Astrology\Ephamaries 2026-2028.pdf"),
    Path(r"D:\OneDrive - Bharat Patni Astrologer\Companies\Bharat Patni Astrologer\Astro New\Ephamaries"),
]
OUTPUT_PATH = Path(r"C:\Users\HP\astrology-automation\public\data\ephemeris-2026-2050.json")
EXISTING_DATA_PATH = Path(r"C:\Users\HP\astrology-automation\public\data\ephemeris-2026-2028.json")

PLANET_KEYS = [
    "sun",
    "moon",
    "mars",
    "mercury",
    "jupiter",
    "venus",
    "saturn",
    "rahu",
    "ketu",
    "uranus",
    "neptune",
    "pluto",
]

SIGN_MAP = {
    "Mes": "Mesh",
    "Mesh": "Mesh",
    "Vsb": "Vrishabh",
    "Vrishabh": "Vrishabh",
    "Mit": "Mithun",
    "Mith": "Mithun",
    "Kar": "Kark",
    "Kark": "Kark",
    "Sim": "Simha",
    "Simh": "Simha",
    "Simha": "Simha",
    "Kan": "Kanya",
    "Kanya": "Kanya",
    "Tul": "Tula",
    "Tula": "Tula",
    "Vck": "Vrischik",
    "Vrischik": "Vrischik",
    "Dha": "Dhanu",
    "Dhan": "Dhanu",
    "Dhanu": "Dhanu",
    "Mak": "Makar",
    "Maka": "Makar",
    "Makar": "Makar",
    "Kum": "Kumbh",
    "Kumb": "Kumbh",
    "Kumbh": "Kumbh",
    "Mee": "Meen",
    "Meen": "Meen",
}

POS_RE = re.compile(r"([A-Za-z]{3,10})\s*(\d{2}:\d{2}(?::\d{2})?)")
LINE_RE = re.compile(r"^(\d{2}/\d{2}/\d{4})-([A-Za-z]{3})\s+(\d{2}:\d{2}:\d{2})\s*(.*)$")
MONTH_RE = re.compile(r"Ephemeris of Planets for :\s+([A-Za-z]+),\s+(\d{4})")


@dataclass
class ParsedPosition:
    sign_short: str
    sign: str
    value: str


def parse_position_pairs(raw: str) -> list[ParsedPosition]:
    matches = POS_RE.findall(raw)
    if len(matches) != len(PLANET_KEYS):
        raise ValueError(f"Expected {len(PLANET_KEYS)} positions but found {len(matches)} in line: {raw}")

    positions: list[ParsedPosition] = []
    for sign_short, value in matches:
        normalized_sign = normalize_sign(sign_short)
        positions.append(
            ParsedPosition(
                sign_short=sign_short,
                sign=normalized_sign,
                value=value,
            )
        )
    return positions


def normalize_sign(token: str) -> str:
    if token in SIGN_MAP:
        return SIGN_MAP[token]

    lower = token.lower()
    if lower.startswith("mes"):
        return "Mesh"
    if lower.startswith("vsb") or lower.startswith("vri"):
        return "Vrishabh"
    if lower.startswith("mit") or lower.startswith("mith"):
        return "Mithun"
    if lower.startswith("kar") or lower.startswith("kark"):
        return "Kark"
    if lower.startswith("sim"):
        return "Simha"
    if lower.startswith("kan") or lower.startswith("kany"):
        return "Kanya"
    if lower.startswith("tul"):
        return "Tula"
    if lower.startswith("vck") or lower.startswith("vri"):
        return "Vrischik"
    if lower.startswith("dha"):
        return "Dhanu"
    if lower.startswith("mak"):
        return "Makar"
    if lower.startswith("kum") or lower.startswith("kumb"):
        return "Kumbh"
    if lower.startswith("mee") or lower.startswith("meen"):
        return "Meen"

    raise ValueError(f"Unknown sign token: {token}")


def discover_pdf_files(paths: list[Path]) -> list[Path]:
    files: list[Path] = []
    for path in paths:
        if path.is_file() and path.suffix.lower() == ".pdf":
            files.append(path)
        elif path.is_dir():
            files.extend(sorted(path.rglob("*.pdf")))
    unique_files = []
    seen = set()
    for file_path in files:
        resolved = str(file_path.resolve()).lower()
        if resolved not in seen:
            seen.add(resolved)
            unique_files.append(file_path)
    return unique_files


def parse_pdf(pdf_path: Path) -> dict:
    if not pdf_path.exists():
        raise FileNotFoundError(f"PDF not found: {pdf_path}")

    reader = PdfReader(str(pdf_path))
    records = []
    months = []

    for page_index, page in enumerate(reader.pages):
        text = page.extract_text() or ""
        current_month = None
        current_year = None

        for raw_line in text.splitlines():
            line = " ".join(raw_line.split())
            if not line:
                continue

            month_match = MONTH_RE.search(line)
            if month_match:
                current_month = month_match.group(1)
                current_year = int(month_match.group(2))
                months.append({"page": page_index + 1, "month": current_month, "year": current_year})
                continue

            row_match = LINE_RE.match(line)
            if not row_match:
                continue

            date, weekday, sidereal_time, rest = row_match.groups()
            positions = parse_position_pairs(rest)

            planets = {}
            for planet_key, pos in zip(PLANET_KEYS, positions):
                planets[planet_key] = {
                    "sign": pos.sign,
                    "signShort": pos.sign_short,
                    "value": pos.value,
                }

            records.append(
                {
                    "date": date,
                    "weekday": weekday,
                    "siderealTime": sidereal_time,
                    "month": current_month,
                    "year": current_year,
                    "planets": planets,
                }
            )

    return {
        "source": str(pdf_path),
        "recordCount": len(records),
        "monthCount": len(months),
        "months": months,
        "records": records,
    }


def load_existing_records() -> list[dict]:
    if not EXISTING_DATA_PATH.exists():
        return []
    with EXISTING_DATA_PATH.open("r", encoding="utf-8") as handle:
        data = json.load(handle)
    return data.get("records", [])


def date_sort_key(record: dict) -> tuple[int, int, int]:
    day, month, year = str(record.get("date", "01/01/1900")).split("/")
    return int(year), int(month), int(day)


def parse_all(paths: list[Path]) -> dict:
    pdf_files = discover_pdf_files(paths)
    records_by_date = {record["date"]: record for record in load_existing_records() if record.get("date")}
    months = []
    sources = []
    failed = []

    for pdf_file in pdf_files:
        try:
            parsed = parse_pdf(pdf_file)
            sources.append(parsed["source"])
            months.extend(parsed["months"])
            for record in parsed["records"]:
                records_by_date[record["date"]] = record
            print(f"Parsed {parsed['recordCount']:4d} records: {pdf_file}")
        except Exception as error:  # noqa: BLE001 - batch import should continue past a bad PDF.
            failed.append({"source": str(pdf_file), "error": str(error)})
            print(f"Skipped {pdf_file}: {error}")

    records = sorted(records_by_date.values(), key=date_sort_key)
    return {
        "source": "Combined Bharat Patni ephemeris PDFs",
        "sources": sources,
        "failedSources": failed,
        "recordCount": len(records),
        "monthCount": len(months),
        "months": months,
        "records": records,
    }


def main() -> None:
    data = parse_all(DEFAULT_PDF_PATHS)
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_PATH.write_text(json.dumps(data, indent=2), encoding="utf-8")
    print(f"Wrote {data['recordCount']} records to {OUTPUT_PATH}")


if __name__ == "__main__":
    main()
