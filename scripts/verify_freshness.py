#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""신선도(lastmod) 서명 테스트 — 공통 템플릿 패치가 페이지 날짜를 올리지 않는지 증명합니다.

배경(2026-12-30)
  · 12-30 오전 배포에서 헤더/모바일 하단 바/인라인 스크립트 같은 '전 페이지 공통 템플릿'이 바뀌자
    page-dates.json 원장 2,064페이지 해시가 한꺼번에 달라져 sitemap lastmod 가 전부 12-30 으로 튀었습니다.
  · 그래서 content_signature() 가 페이지 고유 본문(제목·설명·robots·canonical + <main> 보이는 글자)만
    서명하게 좁혔습니다. 이 스크립트는 그 성질을 회귀 검증합니다.

검사 항목
  A. 템플릿 변조(헤더·푸터·CSS 클래스·자산 버전 ?v=·모바일 바 data-pm·인라인 스크립트·JSON-LD·og 메타)를
     넣어도 content_signature / page_hash 가 그대로다 (→ lastmod 안 튐).
  B. 내용 변조(제목·설명·robots·canonical·본문 수치·FAQ 문장)는 서명이 달라진다 (→ 실제 변경은 반영).
  C. 지금 생성된 페이지들의 page_hash 가 scripts/page-dates.json 원장 해시와 일치한다.
  D. --check 는 최신 상태(0건 변경)다.

실행: python3 scripts/verify_freshness.py
"""
from __future__ import annotations

import hashlib
import json
import re
import sys
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
SITE_DIR = SCRIPT_DIR.parent
sys.path.insert(0, str(SCRIPT_DIR))

import build_seo_pages as B  # noqa: E402

RESULTS: list[tuple[str, bool, str]] = []


def check(name: str, ok: bool, detail: str = "") -> None:
    RESULTS.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + ((" — " + detail) if detail else ""))


def page_hash(body: str) -> str:
    return hashlib.sha1(B.content_signature(B.public_wording(body)).encode("utf-8")).hexdigest()


def sig_text(body: str) -> str:
    return B.content_signature(B.public_wording(body))


def build_sample_store() -> tuple[str, dict]:
    listings = B.public_safe_listings(B.load_listings())
    groups = B.group_by_brand(listings)
    B.REGION_LINKS = [(rg["region"], rg["slug"], len(rg["items"])) for rg in B.region_hub_groups(listings)]
    by_code = {L["code"]: L for L in listings}
    L = by_code.get("AP-359") or next(L for L in listings if B.profit_of(L) > 0 and not B.is_no_premium(L))
    brand_links = [(b, B.slug_for(b)) for b in groups]
    html = B.build_store_page(L, brand_links, groups[L["brand"]], "2026-12-30", bridge_pool=[])
    return html, L


def build_sample_brand() -> str:
    listings = B.public_safe_listings(B.load_listings())
    groups = B.group_by_brand(listings)
    B.REGION_LINKS = [(rg["region"], rg["slug"], len(rg["items"])) for rg in B.region_hub_groups(listings)]
    store_links = [(b, B.slug_for(b)) for b in groups]
    brand = "빽다방" if "빽다방" in groups else next(iter(groups))
    return B.build_brand_page(brand, groups[brand], store_links, [], "2026-12-30", len(listings))


def template_mutations(html: str) -> list[tuple[str, str]]:
    """전 페이지 공통 템플릿만 바꾸는 변조들 — 서명이 그대로여야 합니다."""
    out: list[tuple[str, str]] = []

    # 1) 자산 버전 쿼리 (?v=)
    out.append(("자산 버전 ?v= 변경", re.sub(r"\?v=[0-9A-Za-z._-]+", "?v=2099010101", html)))

    # 2) 헤더 — 메뉴 링크·클래스명 변경
    header_new = ('<header class="site-header site-header--v2">'
                  '<nav class="main-nav"><a href="../index.html#new">새 메뉴</a></nav></header>')
    out.append(("헤더 마크업·클래스 변경",
                re.sub(r'<header class="site-header">.*?</header>', header_new, html, count=1, flags=re.S)))

    # 3) 푸터 전체 문구·링크 변경
    out.append(("푸터 문구·링크 변경",
                re.sub(r'<footer class="site-footer">.*?</footer>',
                       '<footer class="site-footer"><p>바뀐 푸터 · 새 링크</p></footer>',
                       html, count=1, flags=re.S)))

    # 4) CSS 링크·클래스 변경 + 새 <style>
    mut = html.replace("seo.css?v=", "seo-renew.css?v=")
    mut = mut.replace('class="wrap sx-body"', 'class="wrap sx-body sx-body--v2"')
    mut = mut.replace("</head>", "<style>.x{color:red}</style>\n</head>", 1)
    out.append(("CSS 링크·클래스·스타일 추가", mut))

    # 5) 모바일 하단 바 data-pm 속성·문구 변경 (하단 바 블록 안에서만 — 본문 CTA 는 내용이라 건드리지 않음)
    def _mut_bar(m: re.Match) -> str:
        block = m.group(0)
        block = block.replace('<div class="mcta"', '<div class="mcta mcta--pm" data-pm="1"', 1)
        block = block.replace("📞 전화 상담", "📞 전화 상담 (오후 강조)", 1)
        return block
    mut = re.sub(r'<div class="mcta"[^>]*>.*?</div>\s*(?=</body>|$)', _mut_bar, html, count=1, flags=re.S)
    out.append(("모바일 하단 바 data-pm·문구 변경", mut))

    # 6) 인라인 스크립트 본문 변경 + 새 스크립트 추가
    mut = re.sub(r"(<script>)(.*?)(</script>)",
                 lambda m: m.group(1) + "\n// template patch 2099\n" + m.group(3),
                 html, count=1, flags=re.S)
    mut = mut.replace("</body>", "<script>window.__tmpl=1;</script>\n</body>", 1)
    out.append(("인라인 스크립트 변경·추가", mut))

    # 7) head 공통 메타(og:image·theme-color·og:site_name) 변경
    mut = html.replace('content="#0F1F38"', 'content="#000000"')
    mut = mut.replace('property="og:site_name" content="에이피파트너 AP PARTNERS"',
                      'property="og:site_name" content="에이피파트너 AP PARTNERS (new)"')
    out.append(("공통 메타(theme-color·og:site_name) 변경", mut))

    # 8) JSON-LD(구조화 데이터)만 변경 — 스크립트 블록은 서명에서 빠짐
    mut = html.replace('"@context": "https://schema.org"',
                       '"@context": "https://schema.org", "@x-template": 1', 1)
    out.append(("JSON-LD만 변경(날짜 유지)", mut))

    return out


def content_mutations(html: str) -> list[tuple[str, str]]:
    """그 페이지의 매물·본문 내용이 바뀌는 변조들 — 서명이 달라져야 합니다."""
    out: list[tuple[str, str]] = []
    m = re.search(r"<title>(.*?)</title>", html, re.S)
    if m:
        out.append(("제목 변경", html.replace(m.group(0), m.group(0).replace("</title>", " 수정</title>"), 1)))
    m = re.search(r'<meta name="description" content="(.*?)"', html, re.S)
    if m:
        # content 값 안에만 수정 문구 삽입 (닫는 따옴표 앞)
        out.append(("메타 설명 변경", html.replace(m.group(0), m.group(0)[:-1] + ' (수정)"', 1)))
    out.append(("robots 변경", html.replace('<meta name="robots" content="index,follow" />',
                                             '<meta name="robots" content="noindex,follow" />', 1)))
    m = re.search(r'<link rel="canonical" href="(.*?)"', html, re.S)
    if m:
        # href 값 안에만 접미사 삽입
        out.append(("canonical 변경", html.replace(m.group(0), m.group(0)[:-1] + '-x"', 1)))
    # 본문 수치 변경(첫 번째 금액 표기)
    mm = re.search(r"\d[\d,]*만 원", html[html.find("<main"):] if "<main" in html else html)
    if mm:
        start = html.find("<main") if "<main" in html else 0
        pos = start + mm.start()
        out.append(("본문 수치 변경", html[:pos] + "9,999만 원" + html[pos + len(mm.group(0)):]))
    # FAQ 문장 변경 (<main> 안의 본문만 — JSON-LD 쪽은 서명에서 빠짐)
    main_pos = html.find("<main")
    if main_pos >= 0 and "회수 기간은" in html[main_pos:]:
        out.append(("FAQ 답변 문장 변경",
                    html[:main_pos] + html[main_pos:].replace("회수 기간은", "회수 기간(수정)은", 1)))
    # 본문에 항목 추가
    out.append(("본문 항목 추가", html.replace("</main>", "<p>추가된 안내 문장</p>\n</main>", 1)))
    return out


def main() -> int:
    store_html, L = build_sample_store()
    brand_html = build_sample_brand()

    base_store_hash = page_hash(store_html)
    base_brand_hash = page_hash(brand_html)
    check("샘플 점포 페이지 생성", len(store_html) > 5000 and "FAQPage" in store_html,
          f"{L['code']} · {len(store_html):,}자")
    check("샘플 브랜드 페이지 생성", len(brand_html) > 5000 and "sx-transfer-answer" in brand_html,
          f"{len(brand_html):,}자")

    # A. 템플릿 변조 → 서명 그대로
    for name, mut in template_mutations(store_html):
        check(f"[점포] 템플릿 변조 유지 — {name}", page_hash(mut) == base_store_hash)
    for name, mut in template_mutations(brand_html):
        check(f"[브랜드] 템플릿 변조 유지 — {name}", page_hash(mut) == base_brand_hash)

    # B. 내용 변조 → 서명 변경
    for name, mut in content_mutations(store_html):
        check(f"[점포] 내용 변조 감지 — {name}", page_hash(mut) != base_store_hash)

    # C. 생성된 파일 ↔ 원장 해시 일치
    ledger = json.loads((SCRIPT_DIR / "page-dates.json").read_text(encoding="utf-8"))
    hashes = ledger.get("hashes", {})
    samples = ["stores/ap-359.html", "brands/paikdabang.html", "regions/daegu.html",
               "areas/busan-bonjuk.html", "guides/index.html", "compare.html",
               "market-report.html", "stores/index.html"]
    for rel in samples:
        p = SITE_DIR / rel
        if not p.exists():
            check(f"원장 해시 일치 — {rel}", False, "파일 없음")
            continue
        on_disk = page_hash(p.read_text(encoding="utf-8"))
        check(f"원장 해시 일치 — {rel}", hashes.get(rel) == on_disk,
              "" if hashes.get(rel) == on_disk else f"ledger={hashes.get(rel)} disk={on_disk}")

    # C-2. 실제 생성 파일에 템플릿 변조를 넣어도 원장 해시 그대로
    p = SITE_DIR / "stores/ap-359.html"
    if p.exists():
        on_disk_text = p.read_text(encoding="utf-8")
        mut = template_mutations(on_disk_text)[-2][1]  # head 공통 메타 변조
        check("실제 stores/ap-359.html 템플릿 변조 후에도 원장 해시 유지",
              page_hash(mut) == hashes.get("stores/ap-359.html"))

    # D. --check 는 최신 상태
    import subprocess
    res = subprocess.run([sys.executable, str(SCRIPT_DIR / "build_seo_pages.py"), "--check"],
                         capture_output=True, text=True, timeout=300)
    check("build_seo_pages.py --check 최신 상태", res.returncode == 0 and "최신 상태" in res.stdout,
          res.stdout.strip().splitlines()[-1] if res.stdout.strip() else res.stderr[-200:])

    failed = [r for r in RESULTS if not r[1]]
    print()
    print(f"통과 {len(RESULTS) - len(failed)}/{len(RESULTS)}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
