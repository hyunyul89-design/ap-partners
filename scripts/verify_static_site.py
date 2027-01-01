#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
AP PARTNERS · 에이피파트너 — 생성된 정적 페이지 검사

`python3 scripts/build_seo_pages.py` 로 만든 HTML 을 배포 전에 점검합니다.

  1) 공개 금지어: 보증금·월세·임대료·중개·㎡·`N평`·`N층` 0건
  2) 전화번호: 사이트 공식 상담번호(010-2885-5553)만 허용 — 점주 개인 번호가 섞이면 실패
  3) 기본 구조: <title>·canonical·<h1> 1개·<main>·언어/뷰포트
  4) 내부 링크: 상대 경로 href/src 가 실제 파일로 존재하는지
  5) 사이트맵: sitemap.xml 의 URL 과 실제 파일이 서로 맞는지

사용:
    python3 scripts/verify_static_site.py
    python3 scripts/verify_static_site.py --site site   # 다른 폴더를 검사할 때
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

PHONE = "010-2885-5553"
# 입력 예시로 쓰는 자리표시 번호(실제 연락처가 아님).
PHONE_PLACEHOLDERS = {PHONE, "010-0000-0000"}
# 푸터 사업자 정보의 상담 사무실 주소 — '3층'은 매물 층수 표기가 아니므로 금지어 검사에서 뺍니다.
BIZ_OFFICE = "서울특별시 강남구 논현로 842, 압구정빌딩 3층"
BASE_URL = "https://apchangup.com"

JSONLD_RE = re.compile(r'<script[^>]*type=["\']application/ld\+json["\'][^>]*>(.*?)</script>', re.S)
# 점포 양도 안내는 배송·반품·리뷰·평점이 있는 상품 판매가 아니므로 쓰지 않는 구조화 데이터.
BANNED_LD_TYPES = {"Product", "Review", "AggregateRating"}
BANNED_LD_KEYS = {"shippingDetails", "hasMerchantReturnPolicy", "aggregateRating", "review"}
# 구조화 데이터에 새면 안 되는 상세 위치 표현(2026-12-20).
LD_PRIVATE_PATTERNS = [
    ("상세 호수", re.compile(r"(?<![A-Za-z0-9-])\d{1,4}\s*호(?!기)")),
    ("번지·지번", re.compile(r"번지|지번|번길")),
]


def _walk_ld(value):
    """JSON-LD 안의 모든 dict/list 를 돌며 (키, 값)을 돌려줍니다."""
    if isinstance(value, dict):
        yield value
        for child in value.values():
            yield from _walk_ld(child)
    elif isinstance(value, list):
        for child in value:
            yield from _walk_ld(child)


def check_jsonld(text: str, rel: Path) -> list[str]:
    """구조화 데이터 검증 — 문법·금지 타입(Product/Review 등)·상세 위치 누출."""
    errors: list[str] = []
    for block in JSONLD_RE.findall(text):
        try:
            data = json.loads(block)
        except ValueError as exc:
            errors.append(f"{rel}: JSON-LD 문법 오류 — {exc}")
            continue
        for obj in _walk_ld(data):
            if not isinstance(obj, dict):
                continue
            types = obj.get("@type")
            types = types if isinstance(types, list) else [types]
            for t in types:
                if t in BANNED_LD_TYPES:
                    errors.append(f"{rel}: JSON-LD 금지 타입 @type={t}")
            for key in BANNED_LD_KEYS:
                if key in obj:
                    errors.append(f"{rel}: JSON-LD 금지 필드 {key}")
            for k, v in obj.items():
                if isinstance(v, str):
                    for name, rx in LD_PRIVATE_PATTERNS:
                        m = rx.search(v)
                        if m:
                            errors.append(f"{rel}: JSON-LD {name} 누출 → {m.group(0)}")
    return errors

LEGAL_PATTERNS = [
    ("보증금", re.compile("보증금")),
    ("월세", re.compile("월세")),
    ("임대료", re.compile("임대료")),
    ("중개", re.compile("중개")),
    ("㎡", re.compile("㎡")),
    ("평(면적)", re.compile(r"\d+(?:\.\d+)?\s*평")),
    ("층수", re.compile(r"(?:지하\s*)?\d+\s*층")),
]
PHONE_PATTERN = re.compile(r"01[016789][-\s]?\d{3,4}[-\s]?\d{4}")

LINK_ATTRS = {"href", "src"}


class DocParser(HTMLParser):
    """태그 균형·h1 개수·링크 수집."""

    VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link",
            "meta", "param", "source", "track", "wbr"}
    TRACK = {"html", "head", "body", "main", "header", "footer", "section", "div", "table"}

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.stack: list[str] = []
        self.errors: list[str] = []
        self.h1 = 0
        self.links: list[str] = []
        self.title = ""

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        for key, value in attrs.items():
            if key in LINK_ATTRS and value:
                self.links.append(value)
        if tag == "h1":
            self.h1 += 1
        if tag in self.VOID:
            return
        self.stack.append(tag)

    def handle_startendtag(self, tag, attrs):
        attrs = dict(attrs)
        for key, value in attrs.items():
            if key in LINK_ATTRS and value:
                self.links.append(value)

    def handle_endtag(self, tag):
        if tag in self.VOID:
            return
        if not self.stack:
            self.errors.append(f"닫는 태그 </{tag}> 가 짝 없이 나옴")
            return
        if self.stack[-1] != tag:
            # 중첩 실수는 어느 정도 허용하되, 열린 태그 안쪽에 있으면 짝을 맞춰 닫습니다.
            if tag in self.stack:
                while self.stack and self.stack[-1] != tag:
                    self.errors.append(f"<{self.stack[-1]}> 가 닫히지 않음")
                    self.stack.pop()
                if self.stack:
                    self.stack.pop()
            else:
                self.errors.append(f"짝 없는 </{tag}>")
            return
        self.stack.pop()

    def handle_data(self, data):
        if self.stack and self.stack[-1] == "title":
            self.title += data


def check_page(path: Path, site: Path) -> tuple[list[str], list[str]]:
    """(문제, 경고)를 돌려줍니다."""
    errors: list[str] = []
    warnings: list[str] = []
    text = path.read_text(encoding="utf-8")
    rel = path.relative_to(site)
    scan_text = text.replace(BIZ_OFFICE, "")

    for name, rx in LEGAL_PATTERNS:
        hit = rx.search(scan_text)
        if hit:
            errors.append(f"{rel}: 금지어 '{name}' → {hit.group(0)}")
    errors += check_jsonld(text, rel)
    for hit in PHONE_PATTERN.finditer(text):
        if hit.group(0) not in PHONE_PLACEHOLDERS:
            errors.append(f"{rel}: 공식 번호가 아닌 전화번호 {hit.group(0)}")

    parser = DocParser()
    parser.feed(text)
    parser.close()
    if parser.errors:
        errors.append(f"{rel}: 태그 구조 — {parser.errors[0]} (총 {len(parser.errors)}건)")
    if parser.stack:
        errors.append(f"{rel}: 닫히지 않은 태그 {'/'.join(parser.stack[-3:])}")
    if not parser.title.strip():
        errors.append(f"{rel}: <title> 없음")
    if parser.h1 != 1:
        errors.append(f"{rel}: <h1> {parser.h1}개 (1개여야 함)")
    if 'rel="canonical"' not in text:
        warnings.append(f"{rel}: canonical 링크 없음")
    if 'name="viewport"' not in text:
        warnings.append(f"{rel}: viewport 메타 없음")

    for link in parser.links:
        raw = link.strip()
        if not raw or raw.startswith(("#", "mailto:", "tel:", "javascript:", "data:")):
            continue
        parts = urlsplit(raw)
        if parts.scheme in ("http", "https") or raw.startswith("//"):
            continue
        if parts.path.startswith("/"):
            target = (site / parts.path.lstrip("/")).resolve()
        else:
            target = (path.parent / parts.path).resolve()
        if parts.path and not (target.exists() or target.with_suffix(".html").exists()):
            errors.append(f"{rel}: 링크 깨짐 {raw}")
    return errors, warnings


def check_sitemap(site: Path) -> tuple[list[str], int]:
    """sitemap.xml(사이트맵 인덱스) → 분할 사이트맵까지 읽어 URL 과 실제 파일을 맞춘다."""
    errors: list[str] = []
    sitemap = site / "sitemap.xml"
    if not sitemap.exists():
        return ["sitemap.xml 없음"], 0
    text = sitemap.read_text(encoding="utf-8")
    if "<sitemapindex" in text:
        child_locs = re.findall(r"<loc>(.*?)</loc>", text)
        if not child_locs:
            errors.append("sitemap: 인덱스에 분할 사이트맵이 없음")
        locs = []
        for child in child_locs:
            if not child.startswith(BASE_URL) or not child.endswith(".xml"):
                errors.append(f"sitemap: 잘못된 분할 사이트맵 {child}")
                continue
            f = site / child[len(BASE_URL):].lstrip("/")
            if not f.exists():
                errors.append(f"sitemap: 분할 파일 없음 {child}")
                continue
            locs += re.findall(r"<loc>(.*?)</loc>", f.read_text(encoding="utf-8"))
    else:
        locs = re.findall(r"<loc>(.*?)</loc>", text)
    for loc in locs:
        if not loc.startswith(BASE_URL):
            errors.append(f"sitemap: 다른 도메인 {loc}")
            continue
        rel = loc[len(BASE_URL):].lstrip("/") or "index.html"
        target = site / rel
        if target.is_dir():
            target = target / "index.html"
        if not target.exists():
            errors.append(f"sitemap: 파일 없음 {loc}")
    if len(locs) != len(set(locs)):
        errors.append("sitemap: 중복 URL 있음")
    return errors, len(locs)


def check_llms(site: Path) -> list[str]:
    """llms.txt 는 20KB 이하 핵심 요약, 전체 목록은 llms-full.txt 로 분리(2026-12-17)."""
    errors: list[str] = []
    llms = site / "llms.txt"
    full = site / "llms-full.txt"
    if not llms.exists():
        errors.append("llms.txt 없음")
    elif llms.stat().st_size > 20480:
        errors.append(f"llms.txt 가 20KB 초과 {llms.stat().st_size:,}B")
    if not full.exists():
        errors.append("llms-full.txt 없음")
    return errors


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--site", default="", help="사이트 루트 (기본: 이 스크립트의 상위 폴더)")
    args = parser.parse_args()
    site = Path(args.site).resolve() if args.site else Path(__file__).resolve().parent.parent

    # 생성기가 만드는 공개 페이지만 검사합니다(admin·검색엔진 확인용 파일 제외).
    pages = [site / "index.html"] if (site / "index.html").exists() else []
    # 무료 도구 페이지(사이트 루트에 따로 서는 정적 페이지)
    if (site / "compare.html").exists():
        pages.append(site / "compare.html")
    if (site / "market-report.html").exists():
        pages.append(site / "market-report.html")
    for folder in ("brands", "stores", "regions", "areas", "guides", "corridors"):
        pages += sorted((site / folder).glob("*.html"))

    errors: list[str] = []
    warnings: list[str] = []
    for page in pages:
        e, w = check_page(page, site)
        errors += e
        warnings += w
    sitemap_errors, sitemap_count = check_sitemap(site)
    errors += sitemap_errors
    errors += check_llms(site)

    if warnings:
        print(f"경고 {len(warnings)}건:")
        for line in warnings[:20]:
            print("  - " + line)
    if errors:
        print(f"문제 {len(errors)}건:")
        for line in errors[:60]:
            print("  - " + line)
        print(f"검사 페이지 {len(pages)}개 · 사이트맵 URL {sitemap_count}개 — 실패")
        return 1
    print(f"검사 페이지 {len(pages)}개 · 사이트맵 URL {sitemap_count}개 — 문제 0건")
    print("  금지어 0건 · 공식 번호 외 전화번호 0건 · <h1>·canonical·내부 링크 정상")
    return 0


if __name__ == "__main__":
    sys.exit(main())
