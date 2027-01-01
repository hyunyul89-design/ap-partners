#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""브랜드·비교 페이지의 중앙값·회수 기간·권리금 범위 교차 검증.

생성기(build_seo_pages.py)의 계산 함수를 쓰지 않고 data/listings.json에서 따로 계산해,
brands/*.html 안에 적힌 숫자가 모두 같은 값인지 확인합니다.

  · 권리금 중앙값 = 공개 매장 전부(무권리 0원 포함, 같은 금액 중복 제거 없음)의 통계적 중앙값
  · 회수 기간 = ceil(권리금 중앙값 ÷ 예상 월 순수익 중앙값)
  · 권리금 범위 = 권리금이 있는 매장의 최솟값 ~ 최댓값 (무권리 매장이 있으면 '없음 (무권리) ~ 최댓값')
  · 본문·시세 요약·FAQ·메타 설명·JSON-LD·계산기 기본값·비교 페이지 표가 모두 같은 값인지 확인

사용:
    python3 scripts/verify_brand_stats.py
종료 코드 0 = 문제 없음, 1 = 불일치 발견.
"""

from __future__ import annotations

import json
import math
import re
import statistics
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data" / "listings.json"
BRANDS_DIR = ROOT / "brands"

# 공개 화면 금액 표기: 23000 → '2억 3,000만 원', 30000 → '3억 원'
AMOUNT = r"(?:\d+억\s(?:[\d,]+만\s)?원|[\d,]+만\s원)"
NO_PREM = "없음 \\(무권리\\)"


def fmt_manwon(value: int) -> str:
    eok, man = divmod(int(value or 0), 10000)
    if eok and man:
        return f"{eok}억 {man:,}만 원"
    if eok:
        return f"{eok}억 원"
    return f"{man:,}만 원"


def parse_manwon(text: str) -> int | None:
    s = str(text or "").replace(" ", "")
    m = re.match(r"^(?:(\d+)억)?(?:(\d[\d,]*)만원)?원?$", s)
    if not m or not (m.group(1) or m.group(2)):
        return None
    return int(m.group(1) or 0) * 10000 + int((m.group(2) or "0").replace(",", ""))


def premium_of(L: dict) -> int:
    for item in L["initial_cost"].get("items", []):
        label = str(item.get("label", ""))
        if "권리금" in label or ("시설" in label and "영업권" in label):
            raw = str(item.get("value", "")).replace(" ", "")
            if raw in ("0원", "0"):
                return 0
            return parse_manwon(raw) or 0
    return 0


def public_hidden_map() -> dict:
    """2027-01-01 공개 중복 정리 — {숨김코드: 대표코드}(data/public-hidden.json)."""
    path = ROOT / "data" / "public-hidden.json"
    if not path.exists():
        return {}
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
    except ValueError:
        return {}
    if not isinstance(raw, dict):
        return {}
    return {str(k).strip().upper(): str(v).strip().upper() for k, v in raw.items()
            if str(k).strip() and str(v).strip()}


def public_listings() -> list:
    """생성기와 같은 공개 범위 — visible 이고 status 가 live·sample·real(또는 없음)이며
    공개 중복 정리(public-hidden.json)로 숨기지 않은 매물만."""
    data = json.loads(DATA.read_text(encoding="utf-8"))
    hidden = public_hidden_map()
    return [
        L for L in data.get("listings", [])
        if L.get("visible", True) and L.get("status") in (None, "live", "sample", "real")
        and str(L.get("code", "")).strip().upper() not in hidden
    ]


def expected(items: list) -> dict:
    prems = [premium_of(L) for L in items]
    pos = [p for p in prems if p > 0]
    # 2026-12-28 — 생성기(known_profits)와 같은 기준: 예상 순수익 미입력(0원 · 유선 상담 안내)은
    # 중앙값·회수 기간 계산에서 제외합니다.
    known = [int((L.get("profit") or {}).get("avg_manwon") or 0) for L in items]
    known = [p for p in known if p > 0]
    profit_med = int(round(statistics.median(known))) if known else 0
    prem_med = int(round(statistics.median(prems))) if prems else 0
    months = math.ceil(prem_med / profit_med) if prem_med > 0 and profit_med > 0 else None
    if not pos:
        rng = NO_PREM.replace("\\", "")
    elif len(pos) != len(prems):
        rng = f"없음 (무권리) ~ {fmt_manwon(max(pos))}"
    elif min(pos) == max(pos):
        rng = fmt_manwon(min(pos))
    else:
        rng = f"{fmt_manwon(min(pos))} ~ {fmt_manwon(max(pos))}"
    return {
        "n": len(items),
        "prem_med": prem_med,
        "prem_med_text": fmt_manwon(prem_med),
        "prem_min": min(pos) if pos else 0,
        "prem_max": max(pos) if pos else 0,
        "no_premium_n": len(prems) - len(pos),
        "range": rng,
        "profit_med": profit_med,
        "profit_med_text": fmt_manwon(profit_med),
        "months": months,
    }


RANGE_PATTERNS = [
    # '권리금은 6,000만 원 ~ 4억 7,500만 원' / '권리금 없음 (무권리) ~ 4억 7,500만 원'
    re.compile(r"(?:양도 매장 )?권리금(?:은|이)?\s*(?:범위\s*)?(" + NO_PREM + r"|" + AMOUNT + r")\s*~\s*(" + AMOUNT + r")"),
    # <span>권리금 범위</span><b>6,000만 원 ~ 4억 7,500만 원</b>
    re.compile(r"권리금 범위</span><b>([^<]+)</b>"),
    re.compile(r"권리금 범위</dt><dd>([^<]+)</dd>"),
    re.compile(r'data-label="권리금 범위">([^<]+)<'),
]

MEDIAN_RE = re.compile(
    r"(권리금|매출|순수익)?\s*중앙값[^0-9가-힣]{0,12}(?:월 약\s*)?(" + AMOUNT + r")"
)
BAD_ZERO_RE = re.compile(r"(?<![\d,])0만\s?원|(?<![\d,])0원\s*~")


def median_claims(html: str) -> list[tuple[str, str]]:
    out = []
    for m in MEDIAN_RE.finditer(html):
        lead = m.group(1) or ""
        if not lead:
            before = html[max(0, m.start() - 24):m.start()]
            lead = "매출" if "매출" in before else ("순수익" if "순수익" in before else "권리금")
        out.append((lead, m.group(2)))
    for m in re.finditer(r"권리금 중앙값</(?:dt|span)><(?:dd|b)[^>]*>(" + AMOUNT + r")<", html):
        out.append(("권리금", m.group(1)))
    return out


def check_ranges(html: str, exp: dict, name: str, problems: list, strict: bool) -> None:
    for pat in RANGE_PATTERNS:
        for m in pat.finditer(html):
            frag = m.group(0)
            bounds = re.findall(NO_PREM + r"|" + AMOUNT, frag)
            if len(bounds) == 1:  # <b>·<dd> 통째로 들어 있는 경우
                if bounds[0] in ("없음 (무권리)",):
                    continue
                parts = [p.strip() for p in bounds[0].split("~")]
            else:
                parts = [p.strip() for p in bounds]
            if len(parts) != 2:
                continue
            low, high = parts
            if low != "없음 (무권리)" and parse_manwon(low) != exp["prem_min"]:
                problems.append(f"{name}: 권리금 범위 최솟값 '{low}' ≠ {fmt_manwon(exp['prem_min'])}")
            if parse_manwon(high) != exp["prem_max"]:
                problems.append(f"{name}: 권리금 범위 최댓값 '{high}' ≠ {fmt_manwon(exp['prem_max'])}")
    if exp["range"] not in html:
        problems.append(f"{name}: 권리금 범위 '{exp['range']}' 표기 없음")


def check_brand_page(path: Path, exp: dict, problems: list) -> None:
    html = path.read_text(encoding="utf-8")
    name = path.name

    seen_prem = set()
    for lead, amount in median_claims(html):
        value = parse_manwon(amount)
        want = {"권리금": exp["prem_med"], "순수익": exp["profit_med"]}.get(lead)
        if want is None:
            continue  # 매출 중앙값은 이 검증의 대상이 아닙니다.
        if lead == "권리금":
            seen_prem.add(value)
        if value != want:
            problems.append(f"{name}: {lead} 중앙값 '{amount}' ≠ 기대 {fmt_manwon(want)}")
    if len(seen_prem) > 1:
        problems.append(f"{name}: 페이지 안에 권리금 중앙값이 {len(seen_prem)}가지로 갈립니다 {sorted(seen_prem)}")

    for m in re.finditer(r'<meta[^>]+content="([^"]*중앙값[^"]*)"', html):
        for mm in re.finditer(r"중앙값 (" + AMOUNT + r")", m.group(1)):
            if parse_manwon(mm.group(1)) != exp["prem_med"]:
                problems.append(f"{name}: 메타 설명 중앙값 '{mm.group(1)}' ≠ {exp['prem_med_text']}")

    months_claims = {int(x) for x in re.findall(r"약 (\d+)개월", html)}
    allowed = set() if exp["months"] is None else {exp["months"]}
    for m in months_claims - allowed:
        problems.append(f"{name}: 회수 기간 '약 {m}개월' ≠ 기대 {exp['months']}")
    for m in re.finditer(r'id="calcCost"[^>]*value="(\d+)"', html):
        if int(m.group(1)) != exp["prem_med"]:
            problems.append(f"{name}: 계산기 기본값 {m.group(1)} ≠ {exp['prem_med']}")

    check_ranges(html, exp, name, problems, strict=True)

    m = BAD_ZERO_RE.search(html)
    if m:
        problems.append(f"{name}: '0만 원' 표기 발견 — {html[max(0, m.start()-40):m.end()+10]!r}")
    if exp["profit_med"] == 0 and "유선 상담 안내" not in html:
        problems.append(f"{name}: 예상 순수익 미확인 브랜드인데 '유선 상담 안내' 표기 없음")


def check_compare_page(path: Path, exps: dict, slug_map: dict, problems: list) -> None:
    html = path.read_text(encoding="utf-8")
    name = path.name
    m = re.search(r"compare-(.+?)-vs-(.+?)\.html$", name)
    if not m:
        return
    brands = []
    for frag in (m.group(1), m.group(2)):
        brand = slug_map.get(frag)
        if brand is None:
            problems.append(f"{name}: 브랜드 식별 실패({frag})")
            return
        brands.append(brand)

    row_med = re.search(r"권리금 중앙값</th><td>(" + AMOUNT + r")</td><td>(" + AMOUNT + r")</td>", html)
    row_rng = re.search(r"권리금 범위</th><td>([^<]*)</td><td>([^<]*)</td>", html)
    row_pay = re.search(r"권리금 회수 기간</th><td>([^<]*)</td><td>([^<]*)</td>", html)
    if not row_med:
        problems.append(f"{name}: 권리금 중앙값 표 행 없음")
        return
    for i, brand in enumerate(brands):
        exp = exps[brand]
        if parse_manwon(row_med.group(i + 1)) != exp["prem_med"]:
            problems.append(f"{name}: {brand} 비교표 중앙값 '{row_med.group(i + 1)}' ≠ {exp['prem_med_text']}")
        if row_rng and row_rng.group(i + 1) != exp["range"]:
            problems.append(f"{name}: {brand} 비교표 범위 '{row_rng.group(i + 1)}' ≠ '{exp['range']}'")
        if row_pay:
            got = re.search(r"(\d+)", row_pay.group(i + 1))
            want = exp["months"]
            if (got and int(got.group(1)) != want) or (not got and want is not None):
                problems.append(f"{name}: {brand} 비교표 회수 기간 '{row_pay.group(i + 1)}' ≠ {want}")
    if BAD_ZERO_RE.search(html):
        problems.append(f"{name}: '0만 원' 표기 발견")


def main() -> int:
    # 검증용으로만 생성기의 슬러그 표를 빌려 브랜드 ↔ 파일명을 잇습니다.
    sys.path.insert(0, str(ROOT / "scripts"))
    import importlib.util
    spec = importlib.util.spec_from_file_location("bsp", ROOT / "scripts/build_seo_pages.py")
    bsp = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(bsp)

    groups: dict[str, list] = {}
    for L in public_listings():
        groups.setdefault(L["brand"], []).append(L)
    exps = {b: expected(items) for b, items in groups.items()}
    slug_map = {bsp.slug_for(b): b for b in groups}

    problems: list[str] = []
    checked = 0
    for path in sorted(BRANDS_DIR.glob("*.html")):
        if path.name == "index.html":
            continue
        if path.name.startswith("compare-"):
            check_compare_page(path, exps, slug_map, problems)
        elif path.stem in slug_map:
            check_brand_page(path, exps[slug_map[path.stem]], problems)
        checked += 1

    if problems:
        print(f"실패: 브랜드·비교 페이지 {checked}개에서 문제 {len(problems)}건")
        for p in problems:
            print("  -", p)
        return 1
    print(f"통과: 브랜드·비교 페이지 {checked}개 — 중앙값·회수 기간·권리금 범위가 모두 같은 값")
    for brand in sorted(exps, key=lambda b: -exps[b]["n"])[:4]:
        e = exps[brand]
        print(f"  · {brand}: {e['n']}곳 · 중앙값 {e['prem_med_text']} · 범위 {e['range']} · "
              f"회수 기간 {('약 %d개월' % e['months']) if e['months'] else '–'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
