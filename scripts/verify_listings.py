#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
AP PARTNERS · 에이피파트너 — 공개 데이터(data/listings.json) 점검

배포 전에 돌려서 아래를 확인합니다.

  1) 공개 금지어: 보증금·월세·임대료·예치금·점포 예치금·중개·㎡·`N평`·`N층` 0건
     — 단, 가맹본사에 내는 `본사 예치금`은 점포 보증금과 다른 말이라 허용합니다.
     `본사`가 붙지 않은 단독 `예치금`(`점포 예치금` 포함)은 계속 차단합니다.
  2) 점포 사용료 금액 노출: `점포 사용료 000만 원` 처럼 금액이 붙은 표기 0건
     (점포 사용료는 `점포 사용료·관리비` 처럼 묶어 쓰고 금액은 쓰지 않습니다)
  3) 경비 합계 검산
     - `…을 합한 금액` / `… 합계 000만 원` : 항목 금액의 합 = 총경비·합계
     - `…에 점포 사용료를 더한 000만 원` : 항목 금액의 합 ≤ 총경비
     (2026-12-06 공개 분리 때 점포 사용료 금액이 빠지면서 합계가 어긋난 사례 재발 방지)

사용:
    python3 scripts/verify_listings.py
    python3 scripts/verify_listings.py --data data/listings.json
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from datetime import date as _date
from pathlib import Path

FORBIDDEN = [
    ("보증금", re.compile("보증금")),
    ("월세", re.compile("월세")),
    ("임대료", re.compile("임대료")),
    ("예치금", re.compile("예치금")),
    ("점포 예치금", re.compile(r"점포\s*예치금")),
    ("중개", re.compile("중개")),
    ("㎡", re.compile("㎡")),
    ("평(면적)", re.compile(r"\d+(?:\.\d+)?\s*평")),
    ("층수", re.compile(r"(?:지하\s*)?\d+\s*층")),
    # 2026-12-20 비공개 정보 유출 점검 — 상세 호수·번지·지번은 공개 문구에 쓰지 않습니다.
    ("상세 호수", re.compile(r"(?<![A-Za-z0-9-])\d{1,4}\s*호(?!기)")),
    ("번지·지번", re.compile(r"번지|지번|번길")),
]

# 점포 사용료 바로 뒤에 금액이 붙은 표기 (묶음 표기 `점포 사용료·관리비` 는 제외)
RENT_AMOUNT = re.compile(r"점포 사용료[^·\n]{0,3}?\s*[\d,]+\s*만\s*원")

SUMMARY = re.compile(r"(총경비|합계)\s*([\d,]+)\s*만\s*원")
AMOUNT = re.compile(r"([\d,]+)\s*만\s*원")
SENT_SPLIT = re.compile(r"(?<![0-9])\.\s+")
BUNDLE_WORDS = ("더한", "포함한", "포함된", "묶어", "합쳐")


def num(s: str) -> int:
    return int(s.replace(",", ""))


def texts(listing: dict):
    yield "check_note", listing.get("check_note", "")
    for i, p in enumerate(listing.get("points") or []):
        yield f"points[{i}]", p


def check_dates(listing: dict) -> list[str]:
    """2026-12-30 — 날짜 필드(registered_at·verified_at): YYYY-MM-DD 또는 null 만 허용."""
    code = listing.get("code", "?")
    errors: list[str] = []
    parsed = {}
    for key in ("registered_at", "verified_at"):
        if key not in listing:
            errors.append(f"{code}: 날짜 필드 {key} 없음")
            continue
        val = listing.get(key)
        if val is None or val == "":
            continue
        if not isinstance(val, str) or not re.match(r"^\d{4}-\d{2}-\d{2}$", val):
            errors.append(f"{code}: {key} 형식 오류 → {val!r} (YYYY-MM-DD 또는 null)")
            continue
        try:
            parsed[key] = _date.fromisoformat(val)
        except ValueError:
            errors.append(f"{code}: {key} 실제 날짜 아님 → {val!r}")
    if "registered_at" in parsed and "verified_at" in parsed:
        if parsed["verified_at"] < parsed["registered_at"]:
            errors.append(f"{code}: verified_at({listing.get('verified_at')}) 이 registered_at({listing.get('registered_at')}) 보다 앞섬")
    return errors


def check_listing(listing: dict) -> tuple[list[str], list[str]]:
    code = listing.get("code", "?")
    errors: list[str] = []
    warnings: list[str] = []

    for field, text in texts(listing):
        if not text:
            continue
        # 2026-12-31 — admin.js scanPublicText 와 동일: '본사 예치금'('본사예치금'·'본사  예치금' 포함)은 허용하고 나머지만 검사합니다.
        scrubbed = re.sub(r"본사\s*예치금", "", text)
        for name, rx in FORBIDDEN:
            m = rx.search(scrubbed)
            if m:
                errors.append(f"{code} {field}: 금지어 '{name}' → {m.group(0)}")
        m = RENT_AMOUNT.search(text)
        if m:
            errors.append(f"{code} {field}: 점포 사용료 금액 노출 → {m.group(0)}")

        for sent in SENT_SPLIT.split(text):
            # 경비·지출을 이야기하는 문장만 봅니다(매출 합계·본사 비용 합계 문장은 대상 아님).
            if "경비" not in sent and "지출은" not in sent:
                continue
            if "합한 금액" not in sent and "합계" not in sent:
                continue
            match = None
            for cand in SUMMARY.finditer(sent):
                # '합계 3억 402만 원' 처럼 억 단위가 끼면 숫자만 보고 오판하므로 건너뜁니다.
                if cand.group(1) == "합계" or "합한 금액" in sent:
                    match = cand
                    break
            if not match:
                continue
            if "별도" in sent or "포함되지" in sent:
                warnings.append(f"{code} {field}: 별도 비용이 섞인 합계 문장 — 직접 확인 필요")
                continue
            total = num(match.group(2))
            amounts = [num(a) for a in AMOUNT.findall(sent)]
            if total in amounts:
                amounts.remove(total)
            s = sum(amounts)
            bundle = any(w in sent for w in BUNDLE_WORDS)
            if bundle:
                if s > total * 1.5:
                    warnings.append(
                        f"{code} {field}: 묶음 표기 문장에 매출·비율 금액이 섞여 자동 검산 불가 — 직접 확인")
                continue
            if s != total:
                errors.append(
                    f"{code} {field}: 경비 항목 합 {s:,}만 원 ≠ 총경비 {total:,}만 원 ({s - total:+,}만 원 차이)")

    return errors, warnings


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", default=str(Path(__file__).resolve().parent.parent / "data" / "listings.json"))
    args = ap.parse_args()

    data = json.loads(Path(args.data).read_text(encoding="utf-8"))
    listings = data.get("listings") or []

    errors: list[str] = []
    warnings: list[str] = []
    for listing in listings:
        e, w = check_listing(listing)
        errors += e
        warnings += w
        errors += check_dates(listing)

    for w in dict.fromkeys(warnings):
        print(f"확인: {w}")
    if errors:
        print(f"\n실패 {len(errors)}건")
        for e in errors:
            print(" -", e)
        return 1
    print(f"\n통과: 매물 {len(listings)}곳 · 금지어·점포 사용료 금액·경비 합계 이상 없음")
    return 0


if __name__ == "__main__":
    sys.exit(main())
