/* ==========================================================================
   AP PARTNERS · 에이피파트너 — 서비스 워커 (Service Worker)
   배포 위치: https://apchangup.com/sw.js
   스코프    : /  (이 파일이 있는 폴더가 그대로 스코프가 됩니다)

   캐시 정책 (v1.1.234 — /admin CSV 예상수익 빈 칸 허용(월평균매출 필수 유지 · 빈 예상수익은 '유선 상담 안내'로 공개, 손님 화면 app.js normalizeProfit·정적 페이지 build_seo_pages.py 동일 문구) · code_start(6001) 보정(캐시 계정 code_start 0·세션 값·기억값·등록 매물 번호대 추론) · 미매칭 30개 브랜드(38곳) 중 27개 브랜드 사진 연결(자체 25장 + study-cafe 참고 이미지 2개) · 사진 버전 2026122701 · 자산 버전 2026122701, 2026-12-27)
   캐시 정책 (v1.1.233 — 전화 클릭·카톡 클릭 추적 후속: 홈 index.html 카톡 버튼([data-copy-kakao])도 app.js copyKakao 가 보낼 때 track.js 클릭 리스너가 잡은 버튼 위치(place)·listing_code 를 그대로 실어 보내도록 보완(모바일 바 bottom_bar·모달 modal_footer·머리글 header) · 자산 버전 2026122602, 2026-12-26)
   캐시 정책 (v1.1.232 — 전화 버튼(tel:) 클릭 추적 보강: track.js 가 tel_click·sms_click·kakao_copy·request_open·request_submit 를 자체 카운터(trackVisit evt)로도 전송(유입 경로 src 는 세션 첫 페이지 값 유지, clickPlace 9종·정적 점포 페이지 listing_code·clip.naver.com→naver_clip·chatgpt.com→chatgptcom 보완) · /admin 방문자 통계에 '전화 클릭' 카드·'전화 클릭 페이지 TOP 5' 추가, 유입 라벨 네이버 클립·ChatGPT·유튜브 허브 · 자산 버전 2026122601, 2026-12-26)
   캐시 정책 (v1.1.231 — 브랜드관(51개) 히어로 첫 화면에 핵심 요약(공개 매물·최저 권리금·회수 기간)과 [내역서 요청]·[전화 상담] 버튼 전진 배치 + 같은 페이지 안에서 열리는 내역서 요청 레이어(휴대폰 번호·동의 → 리드 API, source brand) · 해시 기반 페이지 날짜 관리로 실질 내용이 바뀐 페이지만 dateModified·sitemap lastmod 갱신, 12-23 페이지 날짜 복원 · /admin 손님 DB 유입 라벨 '브랜드관 내역서' 추가, 2026-12-26)
   캐시 정책 (v1.1.230 — AP-351 메가커피 경기 성남시 중원구 신규 등록(권리금 1억 3,000만 원·월 매출 2,200만 원·월 수익 약 593만 원·회수 약 22개월) · 공개 459→460곳(노출 457) · 점포 페이지·브랜드관·지역관·비교 계산기·sitemap·rss·llms 재생성, 2026-12-23)
   캐시 정책 (v1.1.229 — AP-145 대구 정관장 비식별 수정: 상권 표기를 '대구 수성구 주거 상권'으로 정리·키워드 1건 삭제·개업·리뉴얼·인수 연도 단서 문장 정리 · 점포 페이지·브랜드관·지역관·점포 색인·비교 계산기·llms 재생성, 2026-12-23)
   캐시 정책 (v1.1.228 — AP-350 메가커피 인천 연수구 신규 등록(권리금 1억 9,000만 원·월 매출 3,600만 원·월 수익 약 1,216만 원·회수 약 16개월) · 공개 458→459곳(노출 456) · 점포 페이지·브랜드관·지역관·비교 계산기·sitemap·rss·llms 재생성, 2026-12-23)
   캐시 정책 (v1.1.227 — 정보성 양도양수 가이드 3편 신설(인천 57곳 시세·22개 브랜드 권리금·회수 기간·예산 7구간 양도양수 가이드) + 기존 가이드·허브 기준일 2026-12-23 갱신 · 허브·점포·브랜드·지역·비교 계산기·sitemap·rss·llms 재생성, 2026-12-23)
   캐시 정책 (v1.1.226 — AP-348 컴포즈커피 서울 강동구 신규 등록(권리금 9,000만 원·월 매출 2,750만 원·월 수익 약 500만 원 점주 메모 기준·회수 약 18개월) · AP-349 빽다방 대전 유성구 신규 등록(권리금 1억 6,000만 원·월 매출 3,150만 원·월 수익 약 400만 원 점주 메모 기준·회수 약 40개월) · 공개 456→458곳(노출 455) · 점포 페이지·브랜드관·지역관·비교 계산기·sitemap·rss·llms 재생성, 2026-12-22)
   캐시 정책 (v1.1.225 — AP-243 본죽 경기 고양시 일산서구 권리금 7,000만→6,500만 원 인하 최신화(월 매출 3,000만·월 수익 약 970만 원 점주 직접 근무 기준 추정·회수 약 7개월) · AP-208 메가커피 대전 대덕구 권리금 2억 1,500만→2억 원 인하 최신화(배달 42%·회수 약 20개월) · AP-347 메가커피 서울 도봉구 신규 등록(권리금 2억 2,000만 원·월 매출 4,600만 원·월 수익 약 1,410만 원 추정·회수 약 16개월) · 공개 455→456곳(노출 453) · 점포 페이지·브랜드관·지역관·비교 계산기·sitemap·rss·llms 재생성, 2026-12-22)
   캐시 정책 (v1.1.224 — AP-167 컴포즈커피 인천 계양구 권리금 1억 3,000만→1억 2,000만 원 인하 최신화(기타잡비 110·회수 약 18개월) · AP-028 메가커피 서울 서대문구 권리금 3억 9,500만→4억 원·월 수익 1,450만(1,200~1,700 중간값)·회수 약 28개월 최신화 · AP-346 컴포즈커피 인천 부평구 신규 등록(권리금 9,000만 원·월 매출 2,400만 원·월 수익 약 860만 원 추정·회수 약 11개월) · 공개 454→455곳(노출 452) · 점포 페이지·브랜드관·지역관·비교 계산기·sitemap·rss·llms 재생성, 2026-12-22)
   캐시 정책 (v1.1.223 — 정보성 양도양수 가이드 3편 신설(경기 시세·카페 vs 치킨·주점 업종 비교·계약·본사승인·특약 체크포인트) + 기존 가이드 6편·허브 확인 기준일 2026-12-22 갱신 · 허브·푸터·관련 페이지·sitemap-hubs·llms·rss 반영, 2026-12-22)
   캐시 정책 (v1.1.220 — AP-344 점포 페이지 회수 기간 표기를 '약 9.2개월'(권리금 1억 3,000만 원 ÷ 월 수익 1,414만 원)로 표시하도록 점포별 표시값 지원 · 2026-12-21)
   캐시 정책 (v1.1.219 — AP-344 메가커피 경기 시흥시(시흥서울대학로점) 신규 등록 — 권리금 1억 3,000만 원·월 매출 3,900만 원·월 수익 1,414만 원(회수 약 10개월 올림), 공개 449→450곳(노출 450) · 점포 페이지·브랜드관·지역관·비교 계산기·사이트맵·rss·llms 재생성, 2026-12-21)
   캐시 정책 (v1.1.218 — 팀원(상현 님) 114건(AP-3001~AP-3115) 공개 listings.json 편입·정적 SEO 페이지/사이트맵/rss/llms 재생성 · 신규 브랜드 15종 대표 사진 7장 추가 및 스터디카페 참고 이미지 8종 매핑 · 브랜드 표기 통일(이디야→이디야커피 등) · SPA 상세 모달 팀원 담당자(박상현 컨설턴트·010-4580-9993) 표시·전화 연결 · BRAND_PHOTO_VER 2026122103 · 자산 버전 2026122107, 2026-12-21)
   캐시 정책 (v1.1.217 — 굽네치킨 대표 사진(goobne.jpg) 간판 점포 전화·지점명 제거 버전으로 교체 · BRAND_PHOTO_VER 2026122102 · 자산 버전 2026122105, 2026-12-21)
   캐시 정책 (v1.1.216 — app.js BRAND_PHOTOS 에 표기만 다른 같은 브랜드 별칭(이디야·베스킨라빈스·맘스터치앤피자·BHC(비어존)·본죽&비빔밥 계열) 사진 매핑 추가 — 서버 catalog-sync 로 들어온 매물 카드도 같은 브랜드 사진 표시 · 자산 버전 2026122104, 2026-12-21)
   캐시 정책 (v1.1.215 — 브랜드 대표 사진 누락 일괄 수정: 굽네치킨·푸라닭·곤트란쉐리에·노랑통닭 공식 매장 사진 추가(assets/brands/), app.js BRAND_PHOTOS 에 맘스터치·매머드커피·새 브랜드 4곳 매핑 보완(공개 35개 브랜드 전수 일치)·사진 버전 2026122101, 정적 페이지·사이트맵·rss·llms 재생성, 2026-12-21)
   캐시 정책 (v1.1.214 — AP-010 메가커피 서울 강동구 거래완료 처리: status "closed"·visible false, 공개 336→335곳(전체 338·거래완료 3곳) · /stores/ap-010.html 거래완료 안내·대체 매물 페이지로 재생성 · 점포 페이지·브랜드관·지역관·지역+브랜드·비교 계산기·사이트맵·rss·llms 재생성, 2026-12-21)
   캐시 정책 (v1.1.213 — 전 페이지 카카오 상담 버튼·응답 안내 통일(전화 우선 유지, 보조 카톡 버튼 '💬 카톡 상담'·ID 복사 토스트·평일·주말 09:00~21:00·부재 시 확인하는 대로 회신) · 가이드 2편 추가(인수 전 체크리스트·매출·임대차 교차 검증, 익명 실거래 사례 3건) · 허브·푸터·관련 페이지·sitemap-hubs·llms·rss 반영, 2026-12-21)
   캐시 정책 (v1.1.212 — 가이드 모바일 제목 줄바꿈 정리: .sx-hero h1 word-break: keep-all(단어 중간 줄바꿈 방지) · 정적 자산 버전 쿼리 2026122002→2026122101 갱신, 2026-12-21)
   캐시 정책 (v1.1.211 — 정보성 양도양수 가이드 5페이지 신설(허브 + 절차·회수 기간·무권리·서울 시세): Q&A 구조(FAQPage·Article·BreadcrumbList JSON-LD)·확인 기준일 2026-12-21·공개 실사 매장 336곳 수치만 사용 · 전 페이지 푸터에 '양도양수 가이드' 링크 추가 · sitemap 571→576 URL · llms·rss 재생성, 2026-12-21)
   캐시 정책 (v1.1.210 — 기존 공개 매물 42곳의 공개 문구를 새 자동 차단 규칙에 맞게 일괄 정리: '풀오토' 33곳→'점주 미상주'/'직원 운영', '임대' 8곳→'점포 조건·점포 계약', AP-247 '바닥권리금'→'시설을 뺀 순수 권리금', AP-156 '확정'→'서면으로 정해졌는지', '평수' 3곳→'넓은 홀·여유 있는 면적' (숫자·비공개 규칙 그대로) · 점포 페이지·브랜드관·지역관·비교 계산기·sitemap·rss·llms 재생성, 2026-12-20)
   캐시 정책 (v1.1.209 — /admin 매물 등록·수정 저장 시 공개 문구 자동 검사: 손님 사이트에 노출되는 칸(지역구·상권·브랜드·특징·확인할 점·상세 특징)에 금지어(부동산·투자·보증금·월세·임대·바닥권·실매물·100%·확정·보장·무조건·풀오토·오토운영 등)나 비공개 정보(동 이름·평수·층수·호수·번지·전화번호)가 있으면 팀원 계정은 저장 차단, 최종관리자는 confirm 경고 후 저장 · 걸린 칸 빨간 표시 + [입력칸] "걸린 단어" → 대체 가이드 메시지 · CSV 일괄 등록도 동일 적용, 2026-12-20)
   캐시 정책 (v1.1.208 — 홈 '💰 내 예산으로 가능한 매물 찾기' 슬림 버튼+모달(권리금 예산·지역별 가능 매물 수·주요 브랜드·월 순수익 범위·대표 매물·알짜/급매 알림 접수) · 모바일(≤768px) 매물 상세 하단 고정 바(전화 우선 메인 + 카톡 서브, index 상세 모달·stores/ap-*.html) · 방문 통계 자동 제외를 localStorage+쿠키로 이중화하고 ?notrack=1 원클릭 제외 추가, 2026-12-20)
   캐시 정책 (v1.1.207 — 홈 '조건별 급매 알림 받기' 배너 추가: 목록 아래·검색 빈 상태에 배너, 기존 4항목 손님 DB 모달을 source 'alert'(급매 알림)로 열어 대기 손님 DB에 접수, /admin 손님 DB·대기손님 탭 유입에 '급매 알림' 표시, 2026-12-20)
   캐시 정책 (v1.1.206 — AP-342 메가커피 서울 양천구(등촌아이파크점)·AP-343 컴포즈커피 경기 안산시 상록구(안산사동중앙점) 신규 등록, AP-156 서브웨이 인천 부평구 조건 최신화(인건비 1,200만·월 수익 520만·회수 약 35개월) — 공개 336→338곳(노출 336), 점포 페이지·브랜드관·지역관·비교 계산기·sitemap·rss·llms 재생성, 2026-12-19)
   캐시 정책 (v1.1.205 — AP-219 컴포즈커피 경기 파주시 권리금 최신화: 2억 3,500만 원 → 2억 4,000만 원(새 물건카드 lnd_seq 60572, 부가세 10% 별도), 점포 페이지·브랜드관·지역관·비교 계산기·sitemap·rss·llms 재생성, 2026-12-18)
   캐시 정책 (v1.1.204 — 보안 패치: 컨설턴트 화면의 getSell 호출 차단(관리자 이상만 양도 의뢰 조회), 2026-12-18)
   캐시 정책 (v1.1.203 — /admin 최종관리자 전용 '💎 타사 알짜 매물' 탭 추가: 마이프차·점포라인·아싸점포거래소 통합(① 신규 확보 후보 119건 · ② 기존 매물 인하 타깃 70건 · 📞 010 보유만 · 검색 · AP-XXX 현재 권리금 vs 타사 권리금·차액·인하율), 2026-12-18)
   캐시 정책 (v1.1.202 — /admin: PC 넓은 화면에서 탭 줄바꿈으로 숨겨져 있던 🛡️ 접속 기록·🕵️ 타사 매물 추론함·새 📞 AB 매물 점주 매칭 탭이 모두 보이게 수정, 최종관리자 전용 AB물건(담당자 AB물건) × 점주 연락처 매칭 분류표 탭 추가(3개월 경과 그룹 A·미만 그룹 B D-day·010/050 구분·검색), 2026-12-17)
   캐시 정책 (v1.1.201 — 비교 계산기(/compare.html) 문의 전환 동선: 계산 결과 바로 아래 '내 조건 매물 3곳 내역서 받기' CTA, 추천 카드·폰 하단 바에서 같은 페이지 안에서 열리는 내역서 요청 레이어(브랜드·예산·목표 수익 자동 첨부·연락처만 입력), 2026-12-17)
   캐시 정책 (v1.1.200 — AP-245 빽다방 인천 부평구 조건 업데이트: 권리금 1억 7,500만 원(1억 9,000만 원에서), 월 매출 4,000만 원, 예상 순수익 월 약 1,567만 원, 배달 거의 없음·인근 카페 폐업 반영, 점포 페이지·브랜드관·지역관·비교 계산기 재생성, 2026-12-16)
   캐시 정책 (v1.1.198 — 홈 PC 1024px·1440px 가로 넘침 수정: 헤더 '내 매장 양도 접수' 글자를 span으로 감싸 1080px 이하에서 아이콘만 보이게 하고, 보조 카톡 버튼은 1519px 이하에서 접어 1440px에서도 헤더 '관리자' 바로가기가 화면 안에 들어오게 함, 2026-12-16)
   캐시 정책 (v1.1.190 — 12개 인기 브랜드 검증 매물 80곳 추가(AP-251~AP-330)·새 브랜드관 4곳(매머드커피·푸라닭·굽네치킨·노랑통닭) 개설·본죽/맘스터치/이디야커피 브랜드 표기 통일, 245→325곳(노출 323), 2026-12-14)
   캐시 정책 (v1.1.189 — 기존 매물과 같은 지점이던 메가커피 3곳을 빼고 다른 검증 매물 3곳으로 교체, 시설 문구·양도 사유 표기 정리(2026-12-14)
   v1.1.188 — 순수익 공란 매물의 예상 순수익을 배달 비중까지 반영한 보수적 추정으로 다시 계산하고 지역 표기를 정리(2026-12-14)
   v1.1.187 — 브랜드 상한 없이 changupdv 검증 매물 59곳 추가 등록(AP-192~AP-250, 파리 11·컴포즈 10·메가 8·투썸 7·맘스터치 6·빽다방 6·이디야 5·교촌 2·본죽 2·서브웨이 1), 186→245곳(노출 243), 브랜드관·지역관·점포 페이지 재생성, 2026-12-14)
   캐시 정책 (v1.1.186 — 정리한 중복 번호의 예전 링크(?id=AP-177·AP-181·AP-185)를 실제 남은 매물(AP-006·AP-009·AP-011)로 열어 주고 주소도 그 번호로 바꿈, 2026-12-14)
   캐시 정책 (v1.1.185 — 새벽 자체 검수로 찾은 중복 신규 매물 3건(AP-177=AP-006·AP-181=AP-009·AP-185=AP-011) 정리, 공개 187→184곳·전체 189→186곳, 기존 매물은 그대로 두고 비어 있던 lnd_seq만 보강, 2026-12-14 · 지점명 표기는 비공개 원칙에 맞춰 지움)
   캐시 정책 (v1.1.184 — changupdv 통화내역 검증 매물 21곳 일괄 등록(AP-171~AP-191, 투썸 6·컴포즈 4·맘스터치 4·교촌 3·본죽 2·이디야 1·서브웨이 1), 공개 166→187곳·전체 168→189곳, 브랜드관·지역관·점포 페이지 함께 재생성, 2026-12-14)
   v1.1.183 — /admin 타사 매물 추론함을 폰 우선 요약형 카드로 개편: 접힌 카드에 브랜드·지역·상태 배지 + 1순위 매장 + 글 속 핵심 조건 한 줄 + 큼직한 📞 전화·복사 버튼 + 진행 상태 버튼, 원문·후보 근거·통화 메모는 '상세 보기'로 접기/펼치기, '📞 010 번호 있음' 필터 칩(건수), 010 확보 미확인·통화중 → 그 외 미확인·통화중 → 매물확보 → 아님·보류 자동 정렬, 2026-12-13)
   v1.1.182 — AP-168 메가커피 충남 홍성군·AP-169 컴포즈커피 경기 고양시 일산서구·AP-170 컴포즈커피 서울 노원구 등록(165→168곳·노출 166), 2026-12-13)
   v1.1.181 — /admin 블로그 복붙함 사진 로딩 수정: 지금 보는 서브탭(대기 등)의 원고 사진만 먼저 불러오고(접힌 예약완료 90장은 그 탭을 열 때만), 사진 한 장이 도착해도 카드 전체 대신 그 사진 칸만 갱신, 사진·영상 일시 network/timeout 자동 재시도, 2026-12-11)
   v1.1.180 — AP-166 투썸플레이스 경기 성남시 수정구·AP-167 컴포즈커피 인천 계양구 등록(163→165곳·노출 163), 2026-12-11)
   v1.1.177 — 거래완료 매물 안내: AP-001 종로구 메가커피·AP-005 서초구 우지커피를 거래완료(closed)로 되돌리고(공개 163→161곳), ?id=AP-XXX·/stores/ap-xxx.html 로 들어온 손님에게 '거래 완료 + 같은 브랜드·지역 진행 중인 매물 + 맞춤 상담' 안내(모든 closed 매물 공통), 우지커피 브랜드 페이지를 '진행 중인 매장 0곳' 안내로 교체, 2026-12-11)
   v1.1.175 — 브랜드·비교 페이지 권리금 중앙값 계산 통일(무권리 0원 포함·중복 제거 없음): 투썸 2억 6,000만 원, 회수 기간·범위·메타·FAQ 일치, 회수 기간 기준 문구 권리금 중앙값으로 정리, 2026-12-10)
   v1.1.174 — AP-154 공개 설명(check_note) 회수율·회수 기간을 권리금 기준으로 정정(월 약 9.8%·약 10개월), 2026-12-10)
   v1.1.173 — AP-165 메가커피 인천 서구 등록(162→163곳), 2026-12-09)
   v1.1.172 — AP-163 곤트란쉐리에 서울 용산구·AP-164 맘스터치 경기 화성시 등록(160→162곳), 곤트란쉐리에 브랜드 색·SEO 페이지 추가, brand-colors.css 캐시 갱신, 2026-12-09)
   v1.1.171 — admin 블로그 복붙함 카드에 🎬 30초 영상 다운로드(앱스 스크립트 getBlogVideo → 비공개 Drive apXXX-blog30.mp4)·동영상 제목(40자)/정보(300자) 복사 버튼, 폰에서 글 폭 전체·줄바꿈 정리, 2026-12-09)
   v1.1.168 — admin 매장 등록·수정·거래완료·삭제 서버 동기화(앱스 스크립트 getCatalogSync·saveCatalogSync → 비공개 Drive ap-catalog-sync.json), 손님 사이트·팀원 화면 자동 병합, 2026-12-09)
   v1.1.167 — AP-162 메가커피 서울 중랑구 등록, 2026-12-09)
   v1.1.166 — AP-160·AP-161 등록(157→159곳)·AP-001 거래완료 비노출, 관리자 매장 DB 자동 병합·강제 새로고침, 2026-12-09)
   v1.1.165 — AP-159 컴포즈커피 양천구(테이크아웃·반오토) 등록, 156→157곳, 2026-12-09)
   v1.1.164 — AP-158 메가커피 은평구(테이크아웃 27평·반오토) 등록, 155→156곳, 2026-12-09)
   v1.1.163 — 관리자 최종관리자 전용 「🕵️ 타사 매물 추론함」 탭(1·2·3순위 후보·상태·통화 메모), 2026-12-09)
   v1.1.162 — 공개 매물 check_note 경비 합계 정비(점포 사용료 금액 비노출·항목과 총경비 일치), 2026-12-08)
   v1.1.161 — 지출 비공개 매물 안내 문구(점주 요청·유선 상담) 다듬기, 2026-12-07)
   v1.1.160 — 내역서 요청 검증·전송 실패 안내(모바일 무반응 수정)·잠금 CTA 첫 화면 노출·지출 없는 매물 상담 안내·전환 계측·문자 원탭, 2026-12-07)
   v1.1.158 — AP-102 서브웨이 최신화·AP-155~157(맘스터치·서브웨이·메가커피) 등록, 152→155곳, 2026-12-06)
   v1.1.157 — 관리자 매장 DB PC 원클릭 칩·휴대폰 요약 카드 한 줄 스와이프, 2026-12-06)
   v1.1.156 — 휴대폰 지역 지도 접기·브랜드별 보기 8개+더보기, 2026-12-06)
   v1.1.155 — 공개 목록 필터 PC 원클릭 칩·휴대폰 빠른 조건 칩 한 줄 스와이프, 2026-12-06)
   v1.1.152 — 점주 DB 건수 쉼표 표기 정리, 2026-12-06)
   v1.1.151 — 관리자 전용 매니페스트(admin-manifest.webmanifest)·아이폰 홈 화면 추가, 점주 DB 지역·브랜드 필터, 2026-12-06)
   v1.1.114 — AP-152 무인 스터디카페 브랜드 참고 이미지, 폰 다크 모드 강제 반전 방지(color-scheme light only), 2026-12-06)
   v1.1.113 — 상단 히어로 화이트·아이보리 톤(모바일·태블릿 2열 버튼), 공개 지역 표기 시·구 단위 통일, 2026-12-06)
   v1.1.112 — 히어로 검색 결과 제목에 브랜드·지역 표시, 2026-12-06)
   v1.1.110 — 공개 화면 권리금 전용(임대 조건은 잠금 해제 후)·내역서 요청 슬림화·admin 양도 의뢰 미처리/완료 분리, 2026-12-06)
   v1.1.109 — 관리자 방문자 통계 7·30일 요약·30일 유입/들어온 사이트 막대·14일 추이, 상단 새 문의 알림 띠, 2026-12-06)
   v1.1.108 — 관리자 방문자 통계 1차 배포(같은 날 덧붙임), 2026-12-06)
   v1.1.107 — 상세 모달 하단 2버튼 슬림화·카톡 보조 링크 정리, 2026-12-06)
 v1.1.106 — 공개 용어 전환(권리금·보증금)·카드 지역명 강조, 2026-12-06)
 v1.1.105 — 첫 화면 실시간 연관 검색·유튜브 연결·월매출 50만 원 단위 올림, 2026-12-06)
 v1.1.103 — 관리자 📝 블로그 복붙함 복붙 대기/예약·발행 완료 분리 + 원클릭 예약 완료 체크·되돌리기, 2026-12-05)
 v1.1.102 — AP-153 메가커피 인천 서구 등록(150→151곳), 2026-12-05)
 v1.1.101 — AP-152 경기 성남시 분당구 무인 스터디카페 등록(149→150곳), 2026-12-05)
 v1.1.100 — AP-151 메가커피 경기 수원시 장안구 등록(148→149곳), 2026-12-05)
 v1.1.99 — AP-150 메가커피 서울 강남구 역세권 등록(147→148곳), 2026-12-05)
 v1.1.98 — 관리자 📝 블로그 복붙함 복사 옵션 2종(이미지 자리 표시·핵심 숫자 강조색), 인용구·표 복사 허용, 옵션 안내 문구 동기화, 2026-12-04)
 v1.1.90 — 관리자 📝 블로그 복붙함 탭(비공개 Drive 원고·본문 서식 복사·사진 4장·예약 URL), 2026-12-04)
 v1.1.88 — 추천 운영 매물 주간 자동 순환 9곳(최신 3 고정+주차별 6) 개편, 2026-12-03)
 v1.1.87 — AP-149 메가커피 서울 구로구 등록(146→147곳), 2026-12-02)
 v1.1.86 — AP-148 상권 한 줄 중복 표기 정리, 2026-12-02)
              v1.1.85 — AP-148 하삼동커피 경남 통영 등록(145→146곳)·브랜드 페이지·사진 추가, 2026-12-02)
              v1.1.84 — 메인 점포 수 초기값(12→145곳) 정정·목록 합계 초기값(139→145곳) 정정, 2026-12-02)
              v1.1.83 — 관리자 IP 자동 제외(visitor-stats 연동·/admin 안내문), 2026-12-02)
              v1.1.82 — 접속 기록 탭 안내문(연동 키 있는 기기만 기록)·자산 갱신, 2026-12-02)
              v1.1.81 — 관리자 🛡️ 접속 기록 탭(비공개 Drive ap-admin-access-logs.json), 2026-12-02)
              v1.1.80 — 관리자 로그인 직후 점주 연락처 탭 배지 건수 표시, 2026-12-02)
              v1.1.79 — 점주 연락처 DB 검색줄 폭 정리·건수 우측 정렬, 2026-12-02)
              v1.1.78 — 관리자 📞 점주 연락처 DB 탭(비공개 Drive ap-owner-contacts.json·검색·tel:·CSV), 2026-12-02)
              v1.1.77 — track.js 유입 경로 'ig'·'instagram' → 'insta' 통일, 관리자 유입 경로 한 줄 합산, 2026-12-01)
              v1.1.76 — 옛 주소(404) 안내 페이지 4개 추가·캐시 갱신, 2026-12-01)
              v1.1.75 — 지역 허브 표 금액 줄바꿈 방지·캐시 갱신, 2026-12-01)
              v1.1.74 — 지역 색인 지표 4칸 정렬·캐시 갱신, 2026-12-01)
              v1.1.73 — 태블릿 폭 머리글 넘침 해소·캐시 갱신, 2026-12-01)
              v1.1.72 — 좁은 PC 머리글 카톡 버튼 접기·캐시 갱신, 2026-12-01)
              v1.1.71 — 헤더 지역 메뉴 줄바꿈 방지·캐시 갱신, 2026-12-01)
              v1.1.70 — 시·도·구·시 지역 허브 74개 신설(regions/)·llms.txt 지역 시세·메인 지역 링크, 2026-12-01)
              v1.1.69 — 카드·모달·점포 페이지 권리금·보증금 병기·무권리 배지, 2026-12-01
              v1.1.66 — 모바일 비용 구성표 caption 폭 보정(seo.css), 2026-11-30)
              v1.1.65 — 브랜드 비용 구성표 모바일 표기(seo.css), 2026-11-30)
              v1.1.64 — 브랜드 비용 구성표 6열 정리(seo.css), 2026-11-30)
              v1.1.63 — 브랜드 28곳 SEO 보강(비용 구성 표·실사 체크포인트·FAQ), 2026-11-30)
              v1.1.62 — 관리자 기기 방문 제외(admin.js apExcludeTrack · track.js 최상단 차단), 2026-11-30)
              v1.1.61 — AP-147 메가커피 화성 등록(144→145곳), 2026-11-30
              v1.1.60 — 중복 매물 AP-127·AP-118 제거(146→144곳), 2026-11-30
              v1.1.59 — 롯데리아 공식 매장 외관 사진 반영, 28/28 브랜드 사진, 2026-11-30
              v1.1.58 — AP-141~146 물건카드 6건 등록, 2026-11-30
              v1.1.57 — AP-140 금천구 투썸플레이스 등록, 2026-11-30
              v1.1.56 — track.js 유입 경로(utm_source·referrer) 수집·관리자 유입 경로 TOP, 2026-11-30
              v1.1.55 — GA4(G-Q4YKFMB8J3)·자체 방문자 카운터(track.js) 도입, 2026-11-29 
   - HTML(index.html · 점포/브랜드 페이지) : 네트워크 우선 → 오프라인일 때 캐시
   - CSS · JS · data/listings.json         : 네트워크 우선 → 오프라인일 때 캐시
     (예전에는 CSS/JS 를 캐시 우선으로 두어, 새 index.html + 옛 styles.css 가
      섞여 나오는 사고가 있었습니다. 이제 항상 네트워크의 최신 파일을 씁니다.)
   - 이미지 · 아이콘 · 폰트               : 캐시 우선 (거의 바뀌지 않고, ?v= 로 갱신)
   - 그 밖의 요청(상담 접수 POST, 구글 시트, 외부 도메인)은 가로채지 않습니다.

   갱신 방식
   - 새 버전이 설치되면 곧바로 skipWaiting() 으로 대기 없이 활성화하고,
     activate 에서 이전 ap- 캐시를 모두 지운 뒤 clients.claim() 으로
     열려 있는 화면까지 즉시 넘겨받습니다.
   ========================================================================== */

var SW_VERSION = 'v1.1.234';
var CACHE_PREFIX = 'ap-';
var STATIC_CACHE = 'ap-static-' + SW_VERSION;
var DATA_CACHE = 'ap-data-' + SW_VERSION;

/* 앱을 처음 열 때 미리 받아 두는 파일 (sw.js 기준 상대 경로 = /).
   전부 network-first 로 다시 확인하므로, 설치는 '오프라인 첫 화면'용 안전판입니다. */
var PRECACHE_URLS = [
  './',
  './index.html',
  './admin.html',
  './styles.css',
  './assets/brand-colors.css',
  './seo.css',
  './app.js',
  './admin.js',
  './track.js',
  './manifest.webmanifest',
  './admin-manifest.webmanifest',
  './favicon.ico',
  './assets/ap-logo.png',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/apple-touch-icon.png',
  './assets/og-cover.png',
  './assets/business-card.jpg'
];

var DATA_URL = './data/listings.json';

self.addEventListener('install', function (event) {
  event.waitUntil(
    Promise.all([
      caches.open(STATIC_CACHE).then(function (cache) {
        /* cache:'reload' 로 브라우저 HTTP 캐시를 건너뛰고 서버의 최신 파일을 담습니다.
           한 파일이 실패해도 설치는 끝나도록 개별로 처리합니다. */
        return Promise.all(PRECACHE_URLS.map(function (url) {
          return cache.add(new Request(url, { cache: 'reload' })).catch(function () { /* 개별 실패는 무시 */ });
        }));
      }),
      caches.open(DATA_CACHE).then(function (cache) {
        return cache.add(new Request(DATA_URL, { cache: 'reload' })).catch(function () { /* 무시 */ });
      })
    ]).then(function () {
      /* 새 버전은 대기하지 않고 바로 활성화합니다. */
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        /* ap- 로 시작하는 이전 버전 캐시는 전부 삭제 (ap-static-구버전, ap-data-구버전) */
        if (key.indexOf(CACHE_PREFIX) === 0 && key !== STATIC_CACHE && key !== DATA_CACHE) {
          return caches.delete(key);
        }
        return null;
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('message', function (event) {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

function isSameOrigin(url) {
  return url.origin === self.location.origin;
}

function inScope(url) {
  return url.pathname.indexOf(new URL(self.registration.scope).pathname) === 0;
}

function isDataRequest(url) {
  return /\/data\/listings\.json$/.test(url.pathname);
}

function isHtmlRequest(request, url) {
  if (request.mode === 'navigate') return true;
  if (/\.html$/.test(url.pathname)) return true;
  /* 폴더 주소(/)로 들어오는 요청도 문서입니다. */
  return url.pathname.charAt(url.pathname.length - 1) === '/';
}

function offlineResponse() {
  return new Response('오프라인 상태입니다. 연결 후 다시 시도해 주세요.', {
    status: 503,
    statusText: 'Offline',
    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
  });
}

/* 네트워크 우선: 성공하면 캐시에 갱신본을 남기고, 실패하면 캐시로 대응.
   ?v= 가 붙은 요청도 오프라인에서 찾을 수 있도록 캐시 조회는 ignoreSearch 로 합니다. */
function networkFirst(request, cacheName, fallbackUrl) {
  return caches.open(cacheName).then(function (cache) {
    return fetch(request).then(function (response) {
      if (response && (response.ok || response.type === 'opaque')) cache.put(request, response.clone());
      return response;
    }).catch(function () {
      return cache.match(request, { ignoreSearch: true }).then(function (cached) {
        if (cached) return cached;
        if (fallbackUrl) return caches.match(fallbackUrl, { ignoreSearch: true }).then(function (fallback) {
          return fallback || offlineResponse();
        });
        return offlineResponse();
      });
    });
  });
}

/* 캐시 우선 + 백그라운드 갱신 (이미지·아이콘·폰트 전용) */
function cacheFirst(request, cacheName) {
  return caches.open(cacheName).then(function (cache) {
    return cache.match(request, { ignoreSearch: true }).then(function (cached) {
      var network = fetch(request).then(function (response) {
        if (response && (response.ok || response.type === 'opaque')) {
          cache.put(request, response.clone());
        }
        return response;
      }).catch(function () { return null; });
      return cached || network.then(function (response) {
        if (response) return response;
        return new Response('', { status: 504, statusText: 'Offline' });
      });
    });
  });
}

/* 관리자 화면 껍데기(admin.html)·코드(admin.js)는 어떤 캐시에도 머물면 안 됩니다.
   2026-12-09: 엣지 앱 창이 구버전 admin.html 을 계속 열어 두는 문제 때문에
   이 두 파일만 HTTP 캐시까지 건너뛰고(cache:'no-store') 항상 새로 받습니다. */
function isAdminShell(url) {
  return /\/(?:admin\.html|admin\.js)$/.test(url.pathname);
}

function freshRequest(request) {
  try { return new Request(request.url, { cache: 'no-store', credentials: request.credentials, mode: request.mode }); }
  catch (e) { return request; }
}

self.addEventListener('fetch', function (event) {
  var request = event.request;

  /* GET 이외(상담 접수 POST 등)는 서비스 워커가 다루지 않습니다. */
  if (request.method !== 'GET') return;

  var url;
  try { url = new URL(request.url); } catch (e) { return; }

  /* 외부 도메인(구글 시트 웹훅 등)과 스코프 밖 주소는 그대로 통과시킵니다. */
  if (!isSameOrigin(url) || !inScope(url)) return;

  /* 관리자 화면·코드: HTTP 캐시도 건너뛰고 항상 네트워크에서 받습니다. */
  if (isAdminShell(url)) {
    event.respondWith(networkFirst(freshRequest(request), STATIC_CACHE, null));
    return;
  }

  /* 매물 목록: 항상 네트워크 우선 */
  if (isDataRequest(url)) {
    event.respondWith(networkFirst(request, DATA_CACHE, null));
    return;
  }

  /* 문서(HTML): 네트워크 우선, 오프라인이면 캐시된 index.html */
  if (isHtmlRequest(request, url)) {
    event.respondWith(networkFirst(request, STATIC_CACHE, './index.html'));
    return;
  }

  /* 화면을 좌우하는 코드/스타일: 반드시 네트워크 우선 (구버전 CSS 사고 방지) */
  if (/\.(?:css|js|json|webmanifest|xml|txt)$/i.test(url.pathname)) {
    event.respondWith(networkFirst(request, STATIC_CACHE, null));
    return;
  }

  /* 이미지·아이콘·폰트: 캐시 우선 (?v= 로 갱신) */
  if (/\.(?:png|jpe?g|gif|svg|webp|avif|ico|woff2?|ttf|otf)$/i.test(url.pathname)) {
    event.respondWith(cacheFirst(request, STATIC_CACHE));
    return;
  }

  /* 그 밖의 같은 주소 요청은 네트워크 우선 후 캐시 */
  event.respondWith(networkFirst(request, STATIC_CACHE, null));
});
