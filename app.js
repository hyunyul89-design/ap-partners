/* ==========================================================================
   AP PARTNERS · 에이피파트너 — 사이트 스크립트
   - 점포 데이터: data/listings.json (이 파일만 수정하면 목록에 자동 반영)
   - AI 매칭(내 조건 매장 찾기): 브라우저 안에서 조건을 해석하는 규칙 기반 매칭 (외부 API 없음)
   ========================================================================== */
(function () {
  'use strict';

  var PHONE_TEL = 'tel:010-2885-5553';
  var PHONE_SMS = 'sms:01028855553';
  var KAKAO_ID = 'hyunyul89';

  /* 브랜드 본사 공식 매장 참고 사진 — assets/brands/{slug}.jpg
     슬러그는 scripts/build_seo_pages.py 의 BRAND_SLUGS 와 같습니다.
     목록에 없는 브랜드는 컬러 띠로 보여 줍니다. */
  /* 사진 파일을 새로 올릴 때 이 값을 올리면 브라우저·서비스워커 캐시가 한 번에 갱신됩니다. */
  var BRAND_PHOTO_VER = '2026123101';
  var BRAND_PHOTOS = {
    '메가커피': 'mega-coffee',
    '컴포즈커피': 'compose-coffee',
    '우지커피': 'wooji-coffee',
    '백억커피': 'baekuk-coffee',
    '교촌치킨': 'kyochon',
    'BBQ치킨': 'bbq',
    '투썸플레이스': 'twosome',
    '이디야커피': 'ediya-coffee',
    '빽다방': 'paikdabang',
    '공차': 'gongcha',
    '배스킨라빈스': 'baskin-robbins',
    '뚜레쥬르': 'tous-les-jours',
    '한솥도시락': 'hansot',
    '파리바게뜨': 'paris-baguette',
    '설빙': 'seolbing',
    '서브웨이': 'subway',
    '이삭토스트': 'isaac-toast',
    'BHC치킨': 'bhc',
    '백소정': 'baeksojeong',
    '목구멍': 'mokgumeong',
    '동대문엽기떡볶이': 'yeopgi-tteokbokki',
    '역전할머니맥주': 'halmaebeer',
    '본우리반상': 'bonwooribansang',
    '본죽': 'bonjuk',
    '맘스터치&피자': 'momstouch',
    '맘스터치': 'momstouch',
    '할리스커피': 'hollys',
    '더벤티': 'theventi',
    '정관장': 'jeonggwanjang',
    '롯데리아': 'lotteria',
    '하삼동커피': 'hasamdong-coffee',
    '무인 스터디카페': 'study-cafe',
    '쿠우쿠우': 'qooqoo',
    '매머드커피': 'mammoth-coffee',
    '곤트란쉐리에': 'gontran-cherrier',
    '굽네치킨': 'goobne',
    '푸라닭': 'puradak',
    '노랑통닭': 'norang-tongdak',
    /* 2026-12-21 팀원(상현 님) 신규 등록 브랜드 15종 — 스터디카페·독서실 계열은 기존 study-cafe.jpg(업종 참고 이미지)를 씁니다. */
    '텐퍼센트커피': 'tenpercent',
    '우아한필라테스': 'wooahan-pilates',
    '욤카페': 'yom-cafe',
    '대동집': 'daedongjip',
    '팔로우에듀': 'study-cafe',
    '족발야시장&무청감자탕': 'jokbal-yasijang',
    '신전떡볶이': 'sinjeon',
    '카페16온스': 'cafe16oz',
    '비에이블스터디카페': 'study-cafe',
    '스터디앤카페': 'study-cafe',
    '기본스터디카페': 'study-cafe',
    '지공스터디카페': 'study-cafe',
    '노벨스터디카페': 'study-cafe',
    '르하임스터디카페': 'study-cafe',
    '플랜에이독서실&스터디카페': 'study-cafe',
    /* 표기만 다른 같은 브랜드 별칭 — 서버(catalog-sync)에 다른 표기로 들어온 매물도 같은 사진을 씁니다. */
    '텐퍼센트': 'tenpercent',
    '이디야': 'ediya-coffee',
    '베스킨라빈스': 'baskin-robbins',
    '맘스터치앤피자': 'momstouch',
    'BHC(비어존)': 'bhc',
    '본죽&비빔밥': 'bonjuk',
    '본죽&비빔밥cafe': 'bonjuk',
    /* 2026-12-27 — 조민수 팀원(aa3333) CSV 등록분 AP-6001~AP-6327에서 사진이 없던 30개 브랜드(38곳).
       27개 브랜드를 연결(자체 파일 25개 + 기존 study-cafe.jpg 참고 이미지 2개),
       공식·저작권 문제 없는 사진을 확보하지 못한 3개(폭스핏필라테스·송도오라·한양다이닝)는 컬러 띠로 둡니다. */
    '디저트39': 'dessert39',
    '프랭크버거': 'frank-burger',
    '골프존파크': 'golfzon-park',
    '버거킹': 'burger-king',
    '벌툰': 'beoltoon',
    '크린토피아코인워시': 'cleantopia-coinwash',
    '크린토피아': 'cleantopia',
    '초심스터디카페': 'chosim-study-cafe',
    '작심스터디카페': 'zaksim-study-cafe',
    '종로김밥': 'jongno-gimbap',
    '블루빈스커피': 'blue-beans-coffee',
    '테라커피': 'tera-coffee',
    '미카도스시': 'mikado-sushi',
    '스시이안앤': 'sushi-ian-and',
    '올리브영': 'oliveyoung',
    '포토그레이': 'photogray',
    '목돈72': 'mokdon72',
    '에그드랍': 'eggdrop',
    '60계치킨': '60chicken',
    '부엉이산장': 'owl-mountain-cabin',
    '용용선생': 'general-yongyong',
    '보니따필라테스': 'bonita-pilates',
    '삼백돈돈가츠': '300don',
    '친신마라탕': 'chinsin-maratang',
    '노모어피자': 'nomorepizza',
    '고향옥얼큰순대국': 'gohyangok',
    /* 스터디카페 2종 — 기존 study-cafe.jpg(업종 참고 이미지)를 같이 씁니다. */
    '두잇스터디카페': 'study-cafe',
    '엘림스터디카페': 'study-cafe',
    /* 2026-12-27 — 조민수 팀원(aa3333) 2차 CSV 등록분 AP-6328~AP-6859에서 사진이 없던 64개 브랜드(70곳).
       공식 사진을 확보한 37개 브랜드(자체 파일 37장, 토즈스터디센터·토즈스터디카페는 같은 사진) → 자체 파일,
       스크린골프존 2개 → 기존 golfzon-park.jpg 공용,
       소규모 스터디카페 13개 → 업종 참고 이미지 5장 풀(study-cafe / study-cafe-2~5)을 매물 코드 해시로 돌려 씁니다.
       공식·저작권 문제 없는 사진을 확보하지 못한 12개(목구멍·압구정화로구이·남도술상·불스바베큐·훈장만두·브레드에이치·
       더풋샵·레코드피자·GDR골프아카데미·디저트트롤리·나우점핑다이어트·누보)는 컬러 띠로 둡니다. */
    '서가앤쿡': 'seoga-and-cook',
    /* 2026-12-27 — 조민수 팀원이 /admin 에서 공식 표기로 수정(보배반→보배반점, 료횬→료혼).
       공식 키를 추가하고 기존 오타 키는 호환용으로 남겨 둡니다. */
    '보배반점': 'bobaebanjum',
    '보배반': 'bobaebanjum',
    '샐러디': 'salady',
    '투다리': 'tudari',
    '제주은희네해장국': 'jeju-eunhee',
    '본도시락': 'bon-dosirak',
    '달래해장': 'dallae-haejang',
    '한남동그집': 'geujip',
    'kfc': 'kfc',
    'KFC': 'kfc',
    '히스피커피': 'hisffee',
    '블루샥커피': 'blushaak',
    '바나타이거': 'banatiger',
    'GS25': 'gs25',
    '보드게임카페레드버튼': 'redbutton',
    '대패미가': 'daepaemiga',
    '육회바른연어': 'yby',
    '노브랜드버거': 'nobrand-burger',
    '료혼': 'ryohon',
    '료횬': 'ryohon',
    '제주옥탑': 'jejurooftop',
    '오봉집': 'obongjip',
    '슬로우캘리': 'slow-cali',
    '바나프레소': 'banapresso',
    '갯벌의조개': 'getbeol-clam',
    '라화쿵부': 'lahwa-kungfu',
    '한촌설렁탕': 'hanchon-seolleongtang',
    '자담치킨': 'jadam-chicken',
    '헬키푸키': 'helkipooki',
    '강경불고기': 'ganggyeong-bulgogi',
    '크래프트한스': 'crafthans',
    '고기싸롱': 'gogissalon',
    '영칼로리포케&샐러드': 'youngkcal-poke',
    '더리터24': 'theliter24',
    /* 스터디카페 체인 — 본사 공식 사진 */
    '토즈스터디센터': 'toz-study-center',
    '토즈스터디카페': 'toz-study-cafe',
    '플랜에이스터디카페': 'plan-a-study-cafe',
    '공부인스터디카페': 'gongbuin-study-cafe',
    '어라운드스터디카페': 'around-study-cafe',
    /* 소규모 스터디카페 — 업종 참고 이미지 풀(5장)에서 매물 코드 기준으로 골라 씁니다. */
    '초월스터디카페': 'study-cafe',
    '단향스터디카페수유센터': 'study-cafe',
    '위넌스터디카페': 'study-cafe',
    '레즈고스터디카페': 'study-cafe',
    '플랜트스터디카페': 'study-cafe',
    '와이드플레닛스터디카페&독서실': 'study-cafe',
    '휘랩관리형스터디카페독학재수': 'study-cafe',
    '어반스터디카페': 'study-cafe',
    '팝스관리형스터디카페': 'study-cafe',
    '랭스터디카페': 'study-cafe',
    '마인스터디카페': 'study-cafe',
    '모노그램스터디카페': 'study-cafe',
    '소유스터디카페': 'study-cafe',
    /* 골프존 계열 스크린골프 — 기존 golfzon-park.jpg 공용 */
    '동탄스크린골프존': 'golfzon-park',
    '힐링스크린골프존': 'golfzon-park'
  };
  /* 스터디카페 업종 참고 이미지 풀 — 매물 코드(없으면 브랜드)를 해시해 골라, 한 장만 반복되지 않게 합니다.
     scripts/build_seo_pages.py 의 STUDY_CAFE_POOL·study_cafe_pool_slug 와 같은 규칙(같은 해시)입니다. */
  var STUDY_CAFE_POOL = ['study-cafe', 'study-cafe-2', 'study-cafe-3', 'study-cafe-4', 'study-cafe-5'];
  /* 2026-12-28 — 주력 3개 브랜드(메가커피·컴포즈커피·투썸플레이스) 사진 4장 순환 풀.
     같은 브랜드 매물이 줄지어 보여도 매물 코드 해시로 서로 다른 사진(매장 외관·인테리어·카운터)이 나오게 합니다.
     12/28 — 메뉴 단독 사진 3장(mega-coffee-4·twosome-3·twosome-4)을 간판·로고가 보이는 매장 사진으로 교체해 4장 모두 매장 사진입니다.
     scripts/build_seo_pages.py 의 BRAND_PHOTO_POOLS 와 같은 규칙(같은 해시)입니다. */
  var BRAND_PHOTO_POOLS = {
    'mega-coffee': ['mega-coffee', 'mega-coffee-2', 'mega-coffee-3', 'mega-coffee-4'],
    'compose-coffee': ['compose-coffee', 'compose-coffee-2', 'compose-coffee-3', 'compose-coffee-4'],
    'twosome': ['twosome', 'twosome-2', 'twosome-3', 'twosome-4']
  };
  function photoPoolHash(s) {
    var h = 0;
    s = String(s == null ? '' : s);
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 2147483647;
    return h;
  }
  function brandPhotoSlug(brand, code) {
    var slug = BRAND_PHOTOS[brand];
    if (slug === 'study-cafe') return STUDY_CAFE_POOL[photoPoolHash(code || brand) % STUDY_CAFE_POOL.length];
    if (BRAND_PHOTO_POOLS[slug]) {
      var pool = BRAND_PHOTO_POOLS[slug];
      return pool[photoPoolHash(code || brand) % pool.length];
    }
    return slug;
  }
  function brandPhotoSrc(brand, code) {
    var slug = brandPhotoSlug(brand, code);
    return slug ? 'assets/brands/' + slug + '.jpg?v=' + BRAND_PHOTO_VER : '';
  }

  /* 목록 첫 화면은 9곳만 — 모바일 스크롤이 끝없이 길어지지 않게 9곳씩 끊어 보여 줍니다. */
  var LIST_PAGE = 9;
  /* 추천 운영 매물 — 대표님이 직접 주신 물건카드 풀에서 매주 월요일 00:00(KST)에 자동으로 바뀝니다.
     · 풀     : 초기 물건카드 AP-001~AP-012 + 신규 물건카드 AP-139 이상
                (외부에서 대량 이관한 AP-013~AP-138 은 추천 풀에 넣지 않습니다)
     · 1~3번  : 가장 최신 물건카드 3곳 고정
     · 4~9번  : 나머지 풀에서 KST 주차마다 6곳씩 겹치지 않게 돌아가며
     · 새 물건카드를 AP-150 이상 번호로 올리면 이 파일을 고치지 않아도 자동으로 풀에 들어갑니다. */
  var RECO_FIRST_MAX = 12;          /* 초기 물건카드 마지막 번호 */
  var RECO_NEW_MIN = 139;           /* 신규 물건카드 시작 번호 */
  /* 2026-12-14 — changupdv 통화내역 검증 후 일괄 이관한 AP-171~AP-191 21곳은
     추천 풀에서 뺍니다(대표님이 직접 주신 물건카드 AP-168~170 이 1~3번 고정으로 유지되게).
     개별 물건카드로 다시 접수되면 번호를 새로 받아 자동으로 풀에 들어갑니다. */
  var RECO_BULK_MIN = 171;   /* 2026-12-14 — changupdv에서 일괄 이관한 매물(AP-171~AP-330)은 추천 풀에서 뺍니다 */
  var RECO_BULK_MAX = 330;
  var RECO_FIXED = 3;               /* 맨 앞 고정(최신 3곳) */
  var RECO_SIZE = 9;                /* 추천 총 개수 */
  var RECO_WEEK_MS = 7 * 86400 * 1000;
  var RECO_KST_OFFSET = 9 * 3600 * 1000;      /* KST = UTC+9 */
  var RECO_BASE_MS = Date.UTC(2024, 0, 1);    /* 2024-01-01(월) 00:00 KST 기준 */

  function recoNum(code) {
    var m = String(code || '').match(/AP-(\d+)/);
    return m ? parseInt(m[1], 10) : -1;
  }
  function recoInPool(code) {
    var n = recoNum(code);
    if (n >= RECO_BULK_MIN && n <= RECO_BULK_MAX) return false;
    return n >= 0 && (n <= RECO_FIRST_MAX || n >= RECO_NEW_MIN);
  }
  /* KST 기준 주차 — 매주 월요일 00:00 에 1씩 올라갑니다. */
  function recoWeekIndex(nowMs) {
    var t = (typeof nowMs === 'number' ? nowMs : Date.now()) + RECO_KST_OFFSET;
    return Math.floor((t - RECO_BASE_MS) / RECO_WEEK_MS);
  }
  /* 노출할 추천 매물 코드 9개 — 최신 3곳 + 이번 주 순환 6곳 */
  function recoCodes(nowMs) {
    var pool = (state.listings || []).filter(function (L) {
      return !!L && L.visible !== false && L.status !== 'closed' && recoInPool(codeOf(L));
    }).sort(function (a, b) {
      return recoNum(codeOf(b)) - recoNum(codeOf(a));   /* 코드 내림차순 = 최신순 */
    });
    var fixed = pool.slice(0, RECO_FIXED);
    var rest = pool.slice(RECO_FIXED);
    var need = Math.min(RECO_SIZE - fixed.length, rest.length);
    var out = fixed.map(function (L) { return codeOf(L); });
    if (need > 0) {
      var start = ((recoWeekIndex(nowMs) * need) % rest.length + rest.length) % rest.length;
      for (var i = 0; i < need; i++) out.push(codeOf(rest[(start + i) % rest.length]));
    }
    return out;
  }

  /* ---------------------------------------------------------------------
     4항목 손님 DB · 2단계 잠금 해제 (Lead Gate)
     - 1단계: 점포 목록·검색·필터는 연락처 없이 바로 열람
     - 2단계: '맞춤 매칭 결과' 또는 '상세 지출'을 누를 때
       ① 업종/브랜드 ② 지역 ③ 예산 ④ 연락처(동의) 4항목 입력
     - 입력값은 JSON 페이로드로 localStorage / sessionStorage 에 저장되고,
       LEAD_ENDPOINT 를 채우면 그대로 전송(구글 시트 · 이메일 · 웹훅)됩니다.
     --------------------------------------------------------------------- */
  var LEAD_ENDPOINT = 'https://script.google.com/macros/s/AKfycby46wERwxPPkkGeOXVO0zyerX4DWgua0tqBRbtgN3eh-aDJGLJ7ggNewUUY8sTl7EGHUA/exec';
  /* 2026-12-06 — 보증금·월세·실평수·층수·상세 지출은 공개 JSON 에서 빼고,
     연락처를 남긴 손님(또는 관리자 키)에게만 이 비공개 API 로 내려줍니다. */
  var DETAIL_ENDPOINT = 'https://script.google.com/macros/s/AKfycbyqZbmYIUCWzwL6apvT-KmOeoCtNcYi-oHstbpTWFGRkUP1_hYMLlLmvVn6xKsr-GDY-w/exec';
  var DETAIL_CACHE_KEY = 'apPartnerDetailCache';
  var LEAD_STORAGE_KEY = 'apPartnerLead';
  var LEAD_SESSION_KEY = 'apPartnerLeadSession';
  var LEAD_QUEUE_KEY = 'apPartnerLeadQueue';
  var LEAD_ALL_KEY = 'apPartnerLeads';          // 관리자 페이지 '손님 DB' 탭이 읽는 전체 목록

  var LEAD_CATEGORY_CHIPS = ['카페', '디저트', '음식점', '패스트푸드', '치킨', '판매·서비스', '기타'];
  var LEAD_AREA_CHIPS = ['서울', '경기', '인천', '대전', '충남', '기타'];
  var LEAD_BUDGET_CHIPS = ['1억 미만', '1억대', '2억대', '3억 이상'];

  var gateEl = null;
  var gateOpen = false;
  var gateReturnFocus = null;
  var gateFormState = { category: [], area: [], budget: '', brand: '' };

  /* ---------------------------------------------------------------------
     예비 데이터: data/listings.json 을 fetch 할 수 없을 때만 사용됩니다.
     (index.html 을 파일로 직접 열면 브라우저가 fetch 를 막습니다.)
     실제 데이터 관리는 JSON 한 곳에서 하세요. 배포 후에는 항상 JSON 을 읽습니다.
     --------------------------------------------------------------------- */
  var FALLBACK = [
    {
      "id": "ap-001",
      "code": "AP-001",
      "status": "closed",
      "region": "서울",
      "district": "종로구",
      "area": "서울 종로구 대학가 상권",
      "area_note": "대학가·인근 주민 상권 · 주차 없음 · 평일 08:00~19:30 / 주말 09:00~17:00",
      "category": "카페",
      "brand": "메가커피",
      "brand_note": "저가 커피 프랜차이즈",
      "initial_cost": {
        "total_manwon": 22000,
        "label": "2억 2,000만 원",
        "items": [
          {
            "label": "권리금",
            "value": "2억 2,000만 원"
          }
        ]
      },
      "monthly_sales": {
        "avg_manwon": 3150,
        "label": "월 평균 3,150만 원"
      },
      "profit": {
        "label": "월 약 1,242만 원",
        "avg_manwon": 1242,
        "note": "점주 제시 자료 기준"
      },
      "points": [
        "키오스크 1대, 2인 테이블 4개 구성 · 평일은 점주가 07:30~15:00 근무",
        "학기 중 인건비 월 520만 원, 방학에는 140~220만 원으로 줄어듭니다",
        "배달 비중 13% · 주말은 오전·오후 1명씩 운영",
        "2023년 10월 개업, 2025년 5월 인수한 매장입니다",
        "로열티는 월 25만 원입니다"
      ],
      "check_note": "방학 4개월은 인건비를 520만 원에서 140~220만 원으로 줄여 운영합니다. 방학 중 매출 하락 폭과 주말 1인 운영 계획을 함께 확인하세요.",
      "keywords": [
        "대학가",
        "키오스크",
        "방학",
        "테이크아웃",
        "주말"
      ],
      "visible": false,
      "size_band": "소형",
      "store_size": "소형 매장(테이크아웃형)",
      "premium_manwon": 22000
    },
    {
      "id": "ap-002",
      "code": "AP-002",
      "status": "live",
      "region": "경기",
      "district": "성남시",
      "area": "경기 성남시 주거 상권",
      "area_note": "신도시 아파트 배후 상권 · 주차 가능 · 매일 07:30~24:00",
      "category": "카페",
      "brand": "백억커피",
      "brand_note": "커피 프랜차이즈",
      "initial_cost": {
        "total_manwon": 2000,
        "label": "2,000만 원",
        "items": [
          {
            "label": "권리금",
            "value": "2,000만 원"
          }
        ]
      },
      "monthly_sales": {
        "avg_manwon": 3500,
        "label": "월 평균 3,500만 원"
      },
      "profit": {
        "label": "월 약 747만 원",
        "avg_manwon": 747,
        "note": "점주 제시 자료 기준"
      },
      "points": [
        "오픈·미들·마감 각 1명으로 돌아가는 최소 인력 구조입니다",
        "점주는 발주와 관리만 보고, 현장은 인력이 운영합니다",
        "키오스크 1대 · 2인석 6개, 6인석 1개 · 주차 가능",
        "배달 비중 60%(쿠팡·요기요·배민) · 최소주문 9,900원",
        "본사 예치금 500만 원, 교육비 300만 원, 로열티 월 33만 원은 초기 인수 비용과 별도입니다"
      ],
      "check_note": "배달 비중이 60%이고 배달지출이 월 520만 원입니다. 배달 채널 수수료와 최소주문 9,900원 기준 객단가를 함께 확인하세요.",
      "keywords": [
        "매니저",
        "주차",
        "배달",
        "신도시",
        "키오스크"
      ],
      "visible": true,
      "size_band": "소형",
      "store_size": "소형 매장",
      "premium_manwon": 2000
    },
    {
      "id": "ap-003",
      "code": "AP-003",
      "status": "closed",
      "region": "서울",
      "district": "금천구",
      "area": "서울 금천구 주거상권",
      "area_note": "아파트 단지 배후 주거 상권 · 매일 08:00~21:30",
      "category": "카페",
      "brand": "메가커피",
      "brand_note": "저가 커피 프랜차이즈",
      "initial_cost": {
        "total_manwon": 23000,
        "label": "2억 3,000만 원",
        "items": [
          {
            "label": "권리금",
            "value": "2억 3,000만 원"
          }
        ]
      },
      "monthly_sales": {
        "avg_manwon": 7750,
        "label": "월 평균 7,750만 원"
      },
      "profit": {
        "label": "월 약 1,898만 원",
        "avg_manwon": 1898,
        "note": "점주 제시 자료 기준"
      },
      "points": [
        "매니저 1명이 오픈부터 16시까지 근무하고, 점주는 바쁠 때만 잠깐 출근해 관리합니다",
        "배달 비중 62% · 배달지출은 배달 매출의 30% 이내",
        "2024년 2월 인수 후 2년 운영한 매장입니다",
        "제빙기, 롤 아이스크림 제조기 등 시설 포함"
      ],
      "check_note": "배달지출이 월 1,441만 원으로 매출의 18.6%를 차지합니다. 배달 비중 62%와 카드·부가세 월 181만 원을 함께 확인하세요.",
      "keywords": [
        "매니저",
        "배달",
        "주거",
        "아파트",
        "고매출"
      ],
      "visible": false,
      "size_band": "소형",
      "store_size": "소형 매장",
      "premium_manwon": 23000
    },
    {
      "id": "ap-004",
      "code": "AP-004",
      "status": "live",
      "region": "서울",
      "district": "강서구",
      "area": "서울 강서구 주거상권",
      "area_note": "배달 없이 홀·테이크아웃(행사 픽업만)으로 운영 · 매일 08:00~21:00",
      "category": "카페",
      "brand": "메가커피",
      "brand_note": "저가 커피 프랜차이즈",
      "initial_cost": {
        "total_manwon": 15000,
        "label": "1억 5,000만 원",
        "items": [
          {
            "label": "권리금",
            "value": "1억 5,000만 원"
          }
        ]
      },
      "monthly_sales": {
        "avg_manwon": 2900,
        "label": "월 평균 2,900만 원"
      },
      "profit": {
        "label": "월 약 800만 원",
        "avg_manwon": 800,
        "note": "점주 제시 자료 기준"
      },
      "points": [
        "매니저 1명이 평일 07:30~18:30, 주말 07:30~12:00 근무하고 점주는 현장 운영에서 빠지는 구조입니다",
        "매니저 보수는 시급 11,000원에 주휴수당 별도, 매출 수익의 10% 인센티브를 함께 주는 조건입니다",
        "알바 4명은 12~15시 피크타임에만 집중 배치합니다(주말 12:00~17:00, 금요일은 14:30까지)",
        "배달은 하지 않고 홀·테이크아웃으로 돌아가며, 행사 건만 픽업으로 받습니다",
        "2023년 6월 신규 개업, 시설 인테리어 AAA 등급 · 중형 매장에 좌석 26석입니다",
        "매장 고정비 207만 원에 점포 사용료와 관리비가 포함되어 있고, 계약 기간 3년 기준입니다",
        "기타잡비 100만 원은 제세공과금 65만 원(보안·방역·통신·보험·세무 포함)과 홍보·기타잡비 35만 원입니다"
      ],
      "check_note": "2026년 10월은 4일 휴무와 2일 조기마감이 반영된 2,480만 원입니다. 매니저 인계 조건(매출 수익 10% 인센티브 포함)과 12~15시 피크타임 인력 집중 구조를 실사에서 확인하세요.",
      "keywords": [
        "매니저",
        "테이크아웃",
        "주거",
        "강서"
      ],
      "visible": true,
      "size_band": "중형",
      "store_size": "중형 매장",
      "seats": 26,
      "premium_manwon": 15000
    },
    {
      "id": "ap-005",
      "code": "AP-005",
      "status": "closed",
      "region": "서울",
      "district": "서초구",
      "area": "서울 서초구 주거상권",
      "area_note": "대단지 아파트 항아리상권 · 2면 코너 · 매일 07:30~22:00",
      "category": "카페",
      "brand": "우지커피",
      "brand_note": "커피 프랜차이즈",
      "initial_cost": {
        "total_manwon": 22500,
        "label": "2억 2,500만 원",
        "items": [
          {
            "label": "권리금",
            "value": "2억 2,500만 원"
          }
        ]
      },
      "monthly_sales": {
        "avg_manwon": 5200,
        "label": "월 평균 5,200만 원"
      },
      "profit": {
        "label": "월 약 1,326만 원",
        "avg_manwon": 1326,
        "note": "점주 제시 자료 기준"
      },
      "points": [
        "대단지 아파트 단지 안 상가 , 2면 코너에 자리한 항아리 상권입니다",
        "2025년 12월 24일 개업한 지 1년 된 매장으로 시설 인테리어는 AAAA 등급입니다",
        "에버시스 e4s 전자동 머신을 비롯한 고급 장비가 갖춰져 있어 추가 설비 부담이 적습니다",
        "직원 1명과 알바 10명 체제로 돌아가고 점주는 발주·관리만 보는 운영 구조입니다",
        "배달 비중 31.7%로 배달 수수료가 월 490만 원 발생합니다",
        "본사 로열티는 월 20만 원이며 점주 제시 총경비에는 포함되지 않은 별도 비용입니다",
        "양도 사유는 타회사 이직입니다",
        "상세 지출 내역과 실제 위치는 상담에서 안내합니다"
      ],
      "check_note": "점주 제시 총경비 3,849만 원은 배달 수수료 490만 원(배달 31.7%)과 인건비 1,000만 원을 포함한 금액입니다. 배달 비중을 줄일 여지와 직원 1명·알바 10명 인력 구조의 실제 근무표를 실사에서 확인하세요.",
      "keywords": [
        "주거",
        "항아리상권",
        "2면 코너",
        "배달",
        "서초"
      ],
      "visible": false,
      "size_band": "소형",
      "store_size": "소형 매장",
      "premium_manwon": 22500
    },
    {
      "id": "ap-006",
      "code": "AP-006",
      "status": "live",
      "region": "서울",
      "district": "강동구",
      "area": "서울 강동구 역세권·학원가 상권",
      "area_note": "역세권·학원가·인근 주민 상권 · 주차 없음 · 매일 08:00~21:00",
      "category": "카페",
      "brand": "컴포즈커피",
      "brand_note": "가성비 커피 프랜차이즈",
      "initial_cost": {
        "total_manwon": 11000,
        "label": "1억 1,000만 원",
        "items": [
          {
            "label": "권리금",
            "value": "1억 1,000만 원"
          }
        ]
      },
      "monthly_sales": {
        "avg_manwon": 3100,
        "label": "월 평균 3,100만 원"
      },
      "profit": {
        "label": "월 약 765만 원",
        "avg_manwon": 765,
        "note": "점주 제시 자료 기준"
      },
      "points": [
        "역세권·학원가와 인근 주거 수요를 함께 끼고 있는 매장입니다",
        "2023년 7월 신규 오픈한 매장으로 시설 등급은 AAA입니다",
        "배달 없이 홀 중심으로 운영해 배달 수수료가 발생하지 않습니다",
        "키오스크 1대, 디카페인 머신 1대, 와플기계 1대, 아이스크림기 1대를 갖췄습니다",
        "CCTV는 자가 설치로 렌탈 비용이 없습니다",
        "점주가 오전 시간과 목요일 일부 시간에 참여하는 반오토 운영입니다 (주 5일 매니저 1명, 세전 270만 원)",
        "영업시간은 매일 08:00~21:00이며 주차는 불가합니다",
        "양도 사유는 타 지역 상가 분양 정리입니다",
        "상세 지출 내역과 실제 위치는 상담에서 안내합니다"
      ],
      "check_note": "점주 제시 총경비 2,335만 원은 재료비 35%(약 1,085만 원)·인건비 700만 원·매장 고정비 400만 원·제세공과금 100만 원·로열티 20만 원·기타잡비 30만 원을 합한 금액입니다. 학원가 상권이라 방학·시험 기간에 매출 변동이 큰 편이므로, 최근 월별 매출 추이와 주 5일 매니저 근무표·점주 참여 시간을 실사에서 확인하세요.",
      "keywords": [
        "역세권",
        "학원가",
        "홀",
        "신규오픈",
        "반오토",
        "강동"
      ],
      "visible": true,
      "size_band": "소형",
      "store_size": "소형 매장",
      "seats": 18,
      "premium_manwon": 11000
    },
    {
      "id": "ap-007",
      "code": "AP-007",
      "status": "live",
      "region": "인천",
      "district": "미추홀구",
      "area": "인천 미추홀구 주거·생활상권",
      "area_note": "주거·생활 수요 상권 · 주차 불가 · 매일 08:00~22:00",
      "category": "카페",
      "brand": "메가커피",
      "brand_note": "저가 커피 프랜차이즈",
      "initial_cost": {
        "total_manwon": 20000,
        "label": "2억 원",
        "items": [
          {
            "label": "권리금",
            "value": "2억 원"
          }
        ]
      },
      "monthly_sales": {
        "avg_manwon": 3950,
        "label": "월 평균 3,950만 원"
      },
      "profit": {
        "label": "월 약 1,107만 원",
        "avg_manwon": 1107,
        "note": "점주 제시 자료 기준"
      },
      "points": [
        "2023년 3월 신규 오픈한 매장으로 시설 인테리어 등급은 AAA입니다",
        "평일은 매니저 07:30~17:00, 미들 12:00~17:00, 마감 19:00~22:30 1명으로 돌아가고 마감 17:00~22:30은 점주가 서는 반오토 운영입니다",
        "주말은 오픈·미들·마감 각 2명씩 서고, 인건비는 월 700만 원 내외입니다",
        "배달 비중 약 17% · 배달 단가 15,000~20,000원",
        "키오스크 2대, 태블릿 1대, 최근 교체한 제빙기, 바(bar) 냉동고, 간냉식 실링기를 갖췄습니다",
        "계약 기간은 2년을 3년으로 연장하는 조건이며 점포 사용료 변동은 없습니다",
        "양도 사유는 투잡입니다",
        "상세 지출 내역과 실제 위치는 상담에서 안내합니다"
      ],
      "check_note": "점주 제시 총경비 2,809만 원은 재료비 35%(약 1,371만 원)·인건비 700만 원·매장 고정비 348만 원·제세공과금 80만 원·배달 수수료 285만 원·홍보·기타잡비 25만 원을 합한 금액입니다. 점주가 마감에 일부 참여하는 반오토 구조이므로, 점주 참여 시간과 배달 비중 17%의 최근 추이를 실사에서 확인하세요.",
      "keywords": [
        "인천",
        "미추홀",
        "주거",
        "반오토",
        "배달",
        "키오스크",
        "신규오픈"
      ],
      "visible": true,
      "shorts_url": "https://www.youtube.com/shorts/TRBBietlQb8",
      "size_band": "중형",
      "store_size": "중형 매장",
      "seats": 22,
      "premium_manwon": 20000
    },
    {
      "id": "ap-008",
      "code": "AP-008",
      "status": "live",
      "region": "경기",
      "district": "고양시 일산동구",
      "area": "경기 고양시 일산동구 역세권 상권",
      "area_note": "역세권·인근 주거 수요 상권 · 점주 주차 1대 가능",
      "category": "카페",
      "brand": "메가커피",
      "brand_note": "저가 커피 프랜차이즈",
      "initial_cost": {
        "total_manwon": 23000,
        "label": "2억 3,000만 원",
        "items": [
          {
            "label": "권리금",
            "value": "2억 3,000만 원"
          }
        ]
      },
      "monthly_sales": {
        "avg_manwon": 4000,
        "label": "월 평균 4,000만 원"
      },
      "profit": {
        "label": "월 약 1,030만 원",
        "avg_manwon": 1030,
        "note": "점주 제시 자료 기준"
      },
      "points": [
        "2019년 9월 신규 오픈한 매장으로 시설 인테리어 등급은 AAA이고 머신기는 교체 예정입니다",
        "역세권 상권으로 경쟁업체 입점이 마무리된 자리입니다",
        "배달 비중 5%로 배달 의존도가 낮습니다",
        "키오스크 1대 · 2인석 18석 구성이며 점주 주차 1대가 가능합니다",
        "정직원 2명(4대 보험)에 평일 알바 2명·주말 알바 3명으로 돌아가고, 점주 메모에는 점주가 직접 운영하지 않는 기준 인건비 900만 원이 적혀 있습니다",
        "계약 기간은 2년이며 점포 사용료 변동은 없습니다",
        "영업시간은 점주 자료에 적혀 있지 않아 상담에서 안내합니다",
        "양도 사유는 건강 악화입니다",
        "상세 지출 내역과 실제 위치는 상담에서 안내합니다"
      ],
      "check_note": "점주 제시 총경비 2,970만 원은 재료비 35%(약 1,400만 원)·인건비 1,100만 원·매장 고정비 290만 원·제세공과금 100만 원·기타잡비 30만 원·배달 수수료 50만 원을 합한 금액입니다. 인건비 1,100만 원은 정직원 2명·알바 5명 기준이고 점주 메모에는 점주가 직접 운영하지 않는 기준 900만 원으로 적혀 있으니, 실제 근무표와 인건비 차이를 실사에서 확인하세요.",
      "keywords": [
        "경기",
        "일산",
        "역세권",
        "주차",
        "키오스크",
        "매니저"
      ],
      "visible": true,
      "shorts_url": "https://www.youtube.com/shorts/qAI-j7clUyA",
      "size_band": "중형",
      "store_size": "중형 매장",
      "seats": 18,
      "premium_manwon": 23000
    },
    {
      "id": "ap-009",
      "code": "AP-009",
      "status": "live",
      "region": "대전",
      "district": "서구",
      "area": "대전 서구 핵심 상권",
      "area_note": "핵심 상권 · 주차 불가 · 매일 08:30~24:00 (라스트오더 23:30)",
      "category": "패스트푸드",
      "brand": "맘스터치&피자",
      "brand_note": "버거·피자 프랜차이즈",
      "initial_cost": {
        "total_manwon": 30000,
        "label": "3억 원",
        "items": [
          {
            "label": "권리금",
            "value": "3억 원"
          }
        ]
      },
      "monthly_sales": {
        "avg_manwon": 15300,
        "label": "월 평균 1억 5,300만 원"
      },
      "profit": {
        "label": "월 약 1,447만 원",
        "avg_manwon": 1447,
        "note": "점주 제시 자료 기준"
      },
      "points": [
        "2024년 5월 신규 오픈한 2년차 매장으로 시설 인테리어 등급은 AAA입니다",
        "점주는 발주만 챙기는 운영 방식으로, 매니저 3~4명과 파트타임 7~8명이 오픈 2~3명·미들 3~4명·마감 3~4명으로 돌아갑니다",
        "배달 비중 65%로 배달 매출의 약 30%가 배달 비용으로 나갑니다",
        "대형 매장에 좌석 약 25석이며 주차는 불가합니다",
        "매장 고정비는 점포 사용료이고 관리비 250만 원(전기·수도·관리)은 점주 제시 총경비에 포함되지 않은 별도 비용입니다",
        "계약 기간은 2년으로 점포 사용료 변동은 없습니다",
        "가맹비 250만 원과 로열티(본사 매입가액의 2%)는 초기 인수 비용과 별도입니다",
        "양도 사유는 본업 집중입니다",
        "상세 지출 내역과 실제 위치는 상담에서 안내합니다"
      ],
      "check_note": "점주 제시 총경비 13,848만 원은 재료비 50%(약 7,648만 원)·인건비 2,300만 원·매장 고정비 600만 원·제세공과금 350만 원·배달·기타잡비 2,900만 원·홍보·기타잡비 50만 원을 합한 금액이고 관리비 250만 원은 여기에 포함되지 않은 별도 비용입니다. 매출의 절반 이상이 배달에서 나오는 구조이므로, 배달 채널 수수료율과 최근 월별 배달 매출 추이를 실사에서 확인하세요.",
      "keywords": [
        "대전",
        "서구",
        "핵심상권",
        "패스트푸드",
        "배달",
        "대형매장"
      ],
      "visible": true,
      "shorts_url": "https://www.youtube.com/shorts/xV8MG_V7jss",
      "size_band": "대형",
      "store_size": "대형 매장",
      "seats": 25,
      "premium_manwon": 30000
    },
    {
      "id": "ap-010",
      "code": "AP-010",
      "status": "closed",
      "region": "서울",
      "district": "강동구",
      "area": "서울 강동구 역세권 상권",
      "area_note": "역세권·인근 주거 수요 상권 · 경쟁업체 입점 완료 · 매일 08:00~22:30",
      "category": "카페",
      "brand": "메가커피",
      "brand_note": "저가 커피 프랜차이즈",
      "initial_cost": {
        "total_manwon": 19000,
        "label": "1억 9,000만 원",
        "items": [
          {
            "label": "권리금",
            "value": "1억 9,000만 원"
          }
        ]
      },
      "monthly_sales": {
        "avg_manwon": 3050,
        "label": "월 평균 3,050만 원"
      },
      "profit": {
        "label": "월 약 952만 원",
        "avg_manwon": 952,
        "note": "점주 제시 자료 기준"
      },
      "points": [
        "역세권 상권의 소형 매장으로, 주변 경쟁업체 입점이 완료된 자리입니다",
        "2020년 신규 오픈 후 2022년 1월 양수·2024년 4월 인수한 매장이며 시설 인테리어 등급은 A입니다",
        "배달 비중이 5% 미만으로, 쿠팡이츠만 운영하고 최소 주문 금액은 12,000원입니다",
        "키오스크 1대를 운영하고 있으며 머신기·제빙기는 교체 예정입니다",
        "평일·주말 모두 총 4명이 근무하고, 점주는 평일 11:30~22:00에 매장을 지킵니다",
        "계약 기간은 2년이며 관리비는 없습니다. 전기·수도 요금은 월 100만 원 수준으로 제세공과금 항목에 포함해 정리했습니다",
        "프랜차이즈 합계금 1,300만 원은 초기 인수 비용과 별도로 표시되어 있습니다 (세부 항목은 상담에서 확인)",
        "양도 사유는 거주지 이전(결혼)입니다",
        "상세 지출 내역과 실제 위치는 상담에서 안내합니다"
      ],
      "check_note": "점주 제시 총경비 2,098만 원은 재료비 35%(약 1,068만 원)·인건비 550만 원·매장 고정비 300만 원·제세공과금 100만 원·기타잡비 30만 원·배달 수수료 50만 원을 합한 금액입니다. 배달 비중이 5% 미만인 홀 중심 매장이므로, 최근 월별 매출 추이와 평일·주말 인력 운영표, 시설 등급 A인 내부 상태를 실사에서 확인하세요.",
      "keywords": [
        "서울",
        "강동",
        "강동구",
        "역세권",
        "카페",
        "메가커피",
        "홀",
        "키오스크"
      ],
      "visible": false,
      "shorts_url": "https://www.youtube.com/shorts/omeKAmP3ohk",
      "size_band": "소형",
      "store_size": "소형 매장",
      "seats": 16,
      "premium_manwon": 19000
    },
    {
      "id": "ap-011",
      "code": "AP-011",
      "status": "live",
      "region": "충남",
      "district": "천안시 서북구",
      "area": "충남 천안시 서북구 핵심 상권",
      "area_note": "핵심 상권 · 매일 14:00~02:00 (월 1~2회 휴무)",
      "category": "치킨",
      "brand": "교촌치킨",
      "brand_note": "치킨 프랜차이즈",
      "initial_cost": {
        "total_manwon": 25000,
        "label": "2억 5,000만 원",
        "items": [
          {
            "label": "권리금",
            "value": "2억 5,000만 원"
          }
        ]
      },
      "monthly_sales": {
        "avg_manwon": 10000,
        "label": "월 평균 1억 원"
      },
      "profit": {
        "label": "월 약 2,050만 원",
        "avg_manwon": 2050,
        "note": "점주 제시 자료 기준"
      },
      "points": [
        "핵심 상권 대형 매장으로 150수 이상 판매되는 매장입니다",
        "2018년 신규 오픈 후 2020년 6월 확장 이전, 2024년 10월 8일 인수한 매장이며 시설 인테리어 등급은 AAA입니다",
        "홀 비중 10%로 주류를 찾는 손님이 많고, 배달 비중은 90%입니다",
        "매니저 1명(주 5일 근무·월·화 휴무)과 주방·홀 인력이 근무하고, 점주는 월·화 풀근무와 금·토·일 밤 마감을 맡습니다",
        "4인 테이블 5개(20석) 규모이며 영업시간은 매일 14:00~02:00, 월 1~2회 휴무입니다",
        "계약 기간은 5년이며 점포 사용료 변동은 없습니다",
        "교육비 355만 원은 초기 인수 비용과 별도입니다",
        "상세 지출 내역과 실제 위치는 상담에서 안내합니다"
      ],
      "check_note": "점주 제시 총경비 7,930만 원은 재료비 50%(약 4,990만 원)·인건비 1,200만 원·매장 고정비 110만 원·제세공과금 130만 원·기타잡비 500만 원·배달 수수료 1,000만 원을 합한 금액입니다. 매출의 대부분이 배달에서 나오는 구조이므로, 배달 채널별 수수료율과 최근 월별 배달 매출 추이, 심야 영업 인력표를 실사에서 확인하세요.",
      "keywords": [
        "충남",
        "천안",
        "서북구",
        "치킨",
        "교촌",
        "배달",
        "홀",
        "프랜차이즈",
        "심야"
      ],
      "visible": true,
      "shorts_url": "https://www.youtube.com/shorts/_I63SK2r1iA",
      "size_band": "대형",
      "store_size": "대형 매장",
      "premium_manwon": 25000
    },
    {
      "id": "ap-012",
      "code": "AP-012",
      "status": "live",
      "region": "경기",
      "district": "평택시",
      "area": "경기 평택시 학군·주거 상권",
      "area_note": "학군·주거 수요 상권 · 매일 08:30~21:00",
      "category": "카페",
      "brand": "메가커피",
      "brand_note": "저가 커피 프랜차이즈",
      "initial_cost": {
        "total_manwon": 18000,
        "label": "1억 8,000만 원",
        "items": [
          {
            "label": "권리금",
            "value": "1억 8,000만 원"
          }
        ]
      },
      "monthly_sales": {
        "avg_manwon": 3250,
        "label": "월 평균 3,250만 원"
      },
      "profit": {
        "label": "월 약 1,071만 원",
        "avg_manwon": 1071,
        "note": "점주 제시 자료 기준"
      },
      "points": [
        "학군·주거 수요가 있는 중형 매장으로, 넓은 홀 중심으로 운영됩니다",
        "2021년 10월 신규 오픈 후 2025년 6월 인수한 매장이며 시설 인테리어 등급은 AAAA입니다",
        "테이블은 18개(4인 12~14·2인 3~5)이고 영업시간은 매일 08:30~21:00입니다",
        "배달 비중은 2025년 기준 약 10%이고 배달관리비로 월 60만 원이 나갑니다",
        "점주는 평일 2.5시간·토요일 4시간 참여하고, 인력은 오픈 1명·마감 1명·기타 1명에 인건비 월 600만 원입니다 (일요일 휴무 표기)",
        "머신기 등 시설 상태가 좋고 매출·운영 관리가 편한 구조입니다",
        "계약 기간은 2년이며 점포 사용료 변동은 없습니다",
        "양도 사유는 원본 자료에 기재되어 있지 않아 상담에서 안내합니다",
        "상세 지출 내역과 실제 위치는 상담에서 안내합니다"
      ],
      "check_note": "점주 제시 총경비 2,140만 원은 재료비 35%(약 1,124만 원)·인건비 600만 원·매장 고정비 241만 원·제세공과금 85만 원·기타잡비 30만 원·배달 수수료 60만 원을 합한 금액입니다. 점주 참여 시간이 짧은 구조이므로, 실제 인력 운영표와 일요일 휴무 여부, 최근 월별 매출 추이를 실사에서 확인하세요.",
      "keywords": [
        "경기",
        "평택",
        "학군",
        "주거",
        "카페",
        "메가커피",
        "홀",
        "넓은 홀"
      ],
      "visible": true,
      "shorts_url": "https://www.youtube.com/shorts/Fi4VRSwPVV4",
      "size_band": "중형",
      "store_size": "중형 매장",
      "premium_manwon": 18000
    }
  ];

  var state = {
    listings: [],
    filters: { q: '', region: '', category: '', budget: '', cond: '', metro: false, profitMin: 0 },
    sort: '',
    limit: LIST_PAGE,
    chips: { region: '', budget: '' },
    lastFocus: null,
    currentListing: null,
    modalView: 'detail',
    usingFallback: false,
    lead: null,
    gatePending: null,
    gateContext: null,
    lastCriteria: null,
    lastMatches: null,
    compare: [],
    compareStores: [],
    details: {},
    detailsFailed: {},
    justRequested: ''
  };

  /* ---------------- utils ---------------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function comma(n) {
    return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function manwonLabel(m) {
    m = Math.round(Number(m) || 0);
    if (m >= 10000) {
      var eok = Math.floor(m / 10000);
      var rest = m % 10000;
      return eok + '억' + (rest ? ' ' + comma(rest) + '만' : '') + ' 원';
    }
    return comma(m) + '만 원';
  }

  /* ---- 지출 항목 --------------------------------------------------------
     재료비는 매출 대비 비율(%), 인건비·매장 고정비·기타잡비는 만 원 금액으로
     저장합니다. 예전처럼 비율만 있는 데이터도 읽을 수 있게 금액을 계산해 둡니다.
     ---------------------------------------------------------------------- */
  var EXP_LABEL_ALIAS = { '배달·기타': '기타잡비', '배달·본사 비용': '기타잡비', '기타': '기타잡비' };

  function pctRangeText(p) {
    var a = Math.round((Number(p && p[0]) || 0) * 10) / 10;
    var b = Math.round(((p && p[1] != null ? p[1] : p && p[0]) || 0) * 10) / 10;
    return a === b ? String(a) : a + '~' + b;
  }

  function manwonRangeLabel(a, b) {
    a = Math.round(Number(a) || 0);
    b = Math.round(Number(b) || 0);
    if (!a && !b) return '';
    if (!b) b = a;
    var lo = Math.min(a, b), hi = Math.max(a, b);
    if (lo === hi) return manwonLabel(lo);
    if (hi < 10000) return comma(lo) + '~' + comma(hi) + '만 원';
    return manwonLabel(lo) + '~' + manwonLabel(hi);
  }

  /* '480~560만 원' 같은 문자열에서 금액 범위를 읽는다. */
  function amountRange(value) {
    if (value == null) return null;
    if (typeof value === 'number') return [value, value];
    if (value instanceof Array) {
      var a0 = Number(value[0]) || 0;
      var b0 = Number(value[1]);
      return [a0, isNaN(b0) ? a0 : b0];
    }
    function parsePart(part) {
      var p = String(part || '').replace(/[,\s]/g, '');
      var total = 0, found = false;
      var eok = p.match(/([0-9]+(?:\.[0-9]+)?)억/);
      if (eok) { total += parseFloat(eok[1]) * 10000; found = true; p = p.replace(eok[0], ''); }
      var man = p.match(/([0-9]+(?:\.[0-9]+)?)/);
      if (man) { total += parseFloat(man[1]); found = true; }
      return found ? total : NaN;
    }
    var parts = String(value).split('~');
    var a = parsePart(parts[0]);
    var b = parts.length > 1 ? parsePart(parts[1]) : a;
    if (isNaN(a)) return null;
    if (isNaN(b)) b = a;
    return [a, b];
  }

  function normalizeExpense(L, ex) {
    if (!ex || typeof ex !== 'object') return ex;
    var label = String(ex.label || '').trim();
    if (EXP_LABEL_ALIAS[label]) label = EXP_LABEL_ALIAS[label];
    ex.label = label;
    var sales = (L.monthly_sales && L.monthly_sales.avg_manwon) || 0;
    var isMat = /재료/.test(label);
    if (ex.unit !== 'pct' && ex.unit !== 'manwon') ex.unit = isMat ? 'pct' : 'manwon';

    var pct = null;
    if (ex.pct instanceof Array) pct = [Number(ex.pct[0]) || 0, Number(ex.pct[1] != null ? ex.pct[1] : ex.pct[0]) || 0];
    var amt = amountRange(ex.amount);
    if (!amt) amt = amountRange(ex.range);

    if (ex.unit === 'pct') {
      if (!pct) pct = [0, 0];
      if (!amt && sales) amt = [sales * pct[0] / 100, sales * pct[1] / 100];
      ex.pct = pct;
    } else {
      if (!amt) amt = (pct && sales) ? [sales * pct[0] / 100, sales * pct[1] / 100] : [0, 0];
      ex.pct = pct || (sales ? [amt[0] / sales * 100, amt[1] / sales * 100] : [0, 0]);
    }
    if (amt) ex.amount = amt;
    if (!ex.range) ex.range = amt ? manwonRangeLabel(amt[0], amt[1]) : '상담 시 안내';
    return ex;
  }

  /* 월 매출 대비 비중(%) — 막대 길이와 추론 로직에 쓴다. */
  function expensePct(L, ex) {
    var sales = (L.monthly_sales && L.monthly_sales.avg_manwon) || 0;
    if (ex.unit === 'pct' && ex.pct) return [Number(ex.pct[0]) || 0, Number(ex.pct[1] != null ? ex.pct[1] : ex.pct[0]) || 0];
    var amt = ex.amount || amountRange(ex.range);
    if (amt && sales) return [amt[0] / sales * 100, (amt[1] || amt[0]) / sales * 100];
    return ex.pct ? [Number(ex.pct[0]) || 0, Number(ex.pct[1] != null ? ex.pct[1] : ex.pct[0]) || 0] : [0, 0];
  }

  function expenseAmountText(L, ex) {
    var amt = ex.amount || amountRange(ex.range);
    if (amt) return '약 ' + manwonRangeLabel(amt[0], amt[1]);
    var sales = (L.monthly_sales && L.monthly_sales.avg_manwon) || 0;
    var p = expensePct(L, ex);
    if (sales && p[1]) return '약 ' + manwonRangeLabel(sales * p[0] / 100, sales * p[1] / 100);
    return '상담 시 안내';
  }

  function budgetBand(manwon) {
    if (manwon < 10000) return 'under1';
    if (manwon < 20000) return '1';
    if (manwon < 30000) return '2';
    return 'over3';
  }
  function bandLabel(band) {
    return { under1: '1억 미만', '1': '1억대', '2': '2억대', over3: '3억 이상' }[band] || '';
  }

  /* ---- 매장 규모 표기 ---------------------------------------------------
     공개 화면에는 구체적인 평수·면적·층수를 싣지 않고 규모 구분만 씁니다.
     (2026-12-06 지시) 15평 미만 소형 / 15~30평 중형 / 30평 이상 대형.
     원본 store_spec('1층 · 13평 (42.98㎡) · 좌석 26석')은 데이터·관리자 화면과
     잠금을 해제한 상세 내역에서만 씁니다.
     ---------------------------------------------------------------------- */
  /* 공개 data/listings.json 은 size_band(소형·중형·대형)·store_size·seats 만 싣습니다.
     구체적인 평수·면적·층수는 비공개 상세(store_spec)에만 있습니다. */
  function storeSeatText(L) {
    var n = Number((L && L.seats) || 0);
    return n > 0 ? '좌석 ' + n + '석' : '';
  }
  function storeSizeLabel(L) {
    var label = String((L && L.store_size) || '').trim();
    if (label) return label;
    var band = String((L && L.size_band) || '').trim();
    return band ? band + ' 매장' : '';
  }
  function storeSpecText(L) {
    return [storeSizeLabel(L), storeSeatText(L)].filter(Boolean).join(' · ');
  }
  /* 카드에 한 줄로 붙는 상권 요약 — area_note 의 첫 구절만 씁니다. */
  function storeFeatureText(L) {
    var n = String((L && L.area_note) || '').trim();
    if (!n || n === '상담 시 상권 설명') return '';
    var first = n.split(/\s+·\s+/)[0].trim();
    /* 지역 줄에 이미 들어 있는 말이면 같은 내용을 두 번 쓰지 않습니다. */
    if (String((L && L.area) || '').indexOf(first) !== -1) return '';
    return first.length > 40 ? first.slice(0, 39) + '…' : first;
  }
  /* 매장 특징 문장에 섞인 '1층 13평 (42.98㎡)' 표기를 공개 화면에서 규모 구분으로 바꿉니다. */
  function publicPointText(text) {
    var t = String(text || '');
    function band(v) {
      var n = parseFloat(v);
      return n < 15 ? '소형' : (n < 30 ? '중형' : '대형');
    }
    t = t.replace(/\d+\s*층\s*(\d+(?:\.\d+)?)\s*평(?:\s*\([^)]*㎡\))?\s*매장/g, function (_, p) { return band(p) + ' 매장'; });
    t = t.replace(/(\d+(?:\.\d+)?)\s*평(?:\s*\([^)]*㎡\))?/g, function (_, p) { return band(p) + ' 매장'; });
    t = t.replace(/\s*\([^)]*㎡\)/g, '');
    t = t.replace(/(^|[^\d])\d+\s*층/g, function (_, pre) { return pre; });
    t = t.replace(/\s+([,·])/g, '$1');
    return t.replace(/\s{2,}/g, ' ').trim();
  }

  /* 잠금 해제 후 상세 내역에서만 보이는 원본 표기 (비공개 API 값) */
  function storeSpecRaw(L) {
    var d = detailOf(L);
    var s = String((d && d.store_spec) || (L && L.store_spec) || '').trim();
    return (s && s !== '상담 시 안내') ? s : '';
  }
  function storeNoteText(L) {
    var s = String((L && L.area_note) || '').trim();
    if (!s || s === '상담 시 상권 설명') return '';
    /* 상권 한 줄에 섞인 '1층 78평' 같은 면적·층 표기는 공개하지 않습니다. */
    s = s.replace(/\d+\s*층\s*\d+(?:\.\d+)?\s*평(?:\s*\([^)]*\))?/g, '')
         .replace(/\d+\s*층/g, '')
         .replace(/\d+(?:\.\d+)?\s*평(?:\s*\([^)]*\))?/g, '')
         .replace(/(?:\s*·\s*){2,}/g, ' · ')
         .replace(/^\s*·\s*|\s*·\s*$/g, '')
         .replace(/\s{2,}/g, ' ')
         .trim();
    return s;
  }
  function storeLineText(L) {
    var spec = storeSpecText(L);
    var note = storeNoteText(L);
    /* 2026-12-30 QA — 상권 한 줄(area_note)에 이미 규모 표기('대형 매장' 등)가 들어 있어
       규모 줄과 같은 말이 두 번 찍히던 것(예: '대형 매장 · … · 저녁 피크 · 대형 매장 · 회전초밥')을 없앱니다. */
    if (note) {
      function _norm(s) { return String(s || '').replace(/\s+/g, ''); }
      var seen = {}, specParen = [];
      (spec ? spec.split(/\s*·\s*/) : []).forEach(function (p) {
        var n = _norm(p);
        if (!n) return;
        seen[n] = 1;
        var b = n.replace(/\([^)]*\)/g, '');
        if (b) seen[b] = 1;
        (String(p).match(/\([^)]*\)/g) || []).forEach(function (g) { var gv = _norm(g).replace(/[()]/g, ''); if (gv) specParen.push(gv); });
      });
      note = note.split(/\s*·\s*/).filter(function (p) {
        var n = _norm(p);
        if (!n) return false;
        if (seen[n]) return false;
        if (specParen.indexOf(n) !== -1) return false;
        var bare = n.replace(/\([^)]*\)/g, '');
        if (bare && seen[bare]) return false;
        seen[n] = 1;
        return true;
      }).join(' · ');
    }
    return [spec, note].filter(Boolean).join(' · ') || '상담 시 안내';
  }
  /* 한 줄 설명의 괄호 표기('(고객 1시간 무료)', '(138.84㎡)')가 줄 중간에서 끊기지 않도록
     한 덩어리로 묶어 출력합니다. 예: '건물 주차장 유료(고객 1 / 시간 무료)'로 꺾이던 줄을 막습니다. */
  function storeLineHTML(L) {
    return esc(storeLineText(L)).replace(/\(([^()]{1,30})\)/g, '<span class="nowrap">($1)</span>');
  }

  /* 공개 사이트는 순화된 지출 항목 이름을 쓴다. (관리자 화면에서만 임대료·점포 사용료를 안내) */
  var EXPENSE_DESC = { '기타잡비': '공과금·일반관리비 등' };
  function expenseLabelHTML(label) {
    var name = String(label || '');
    var desc = EXPENSE_DESC[name];
    return esc(name) + (desc ? '<em>(' + esc(desc) + ')</em>' : '');
  }

  var toastTimer = null;
  function toast(message) {
    var el = $('#toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 3600);
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); resolve(); } catch (e) { reject(e); }
      document.body.removeChild(ta);
    });
  }

  function copyKakao() {
    apEvent('kakao_copy', { page_path: location.pathname });
    copyText(KAKAO_ID).then(function () {
      toast('카카오톡 ID ' + KAKAO_ID + ' 를 복사했어요. 카카오톡 친구 검색에서 찾아 메시지를 보내 주세요.');
    }).catch(function () {
      toast('카카오톡 ID는 ' + KAKAO_ID + ' 입니다. 친구 검색에서 찾아 메시지를 보내 주세요.');
    });
  }

  /* ---------------- 4항목 손님 DB (lead gate) ---------------- */
  function lockIcon() {
    return '<svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true" class="lock-ico"><rect x="4.5" y="10.5" width="15" height="10" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8.2 10.5V8a3.8 3.8 0 0 1 7.6 0v2.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
  }
  function checkIcon() {
    return '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="m4 12.5 5 5L20 6.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }

  function safeParse(raw) {
    try { return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }

  function readLead() {
    if (state.lead) return state.lead;
    var lead = null;
    try { lead = safeParse(sessionStorage.getItem(LEAD_SESSION_KEY)); } catch (e) { lead = null; }
    if (!lead) { try { lead = safeParse(localStorage.getItem(LEAD_STORAGE_KEY)); } catch (e2) { lead = null; } }
    if (lead && lead.contact && lead.contact.phone) state.lead = lead;
    return state.lead;
  }

  function hasLead() { return !!readLead(); }

  /* 접수 기록만 관리자 목록(손님 DB)에 쌓고 현재 방문자 상태(잠금 해제)는 건드리지 않습니다. */
  function recordLeadEntry(payload) {
    try {
      var all = safeParse(localStorage.getItem(LEAD_ALL_KEY));
      if (!(all instanceof Array)) all = [];
      all = all.filter(function (x) { return x && x.lead_id !== payload.lead_id; });
      all.unshift(payload);
      localStorage.setItem(LEAD_ALL_KEY, JSON.stringify(all.slice(0, 300)));
    } catch (e3) { /* 무시 */ }
  }

  function saveLead(payload) {
    state.lead = payload;
    state.detailsFailed = {};   /* 새 접수로 잠금을 풀면 상세를 다시 받아 봅니다. */
    try { localStorage.setItem(LEAD_STORAGE_KEY, JSON.stringify(payload)); } catch (e) { /* 저장 불가 환경 무시 */ }
    try { sessionStorage.setItem(LEAD_SESSION_KEY, JSON.stringify(payload)); } catch (e2) { /* 무시 */ }
    recordLeadEntry(payload);
    updateLeadStatus();
  }

  function clearLead() {
    state.lead = null;
    state.detailsFailed = {};
    try { localStorage.removeItem(LEAD_STORAGE_KEY); } catch (e) { /* 무시 */ }
    try { sessionStorage.removeItem(LEAD_SESSION_KEY); } catch (e2) { /* 무시 */ }
    clearDetailCache();
    updateLeadStatus();
    refreshOpenModal();
  }

  function pad2(n) { return String(n).length < 2 ? '0' + n : String(n); }

  function leadStamp(d) {
    return String(d.getFullYear()) + pad2(d.getMonth() + 1) + pad2(d.getDate());
  }

  function leadId() {
    return 'LEAD-' + leadStamp(new Date()) + '-' + String(Math.floor(Math.random() * 9000) + 1000);
  }

  /* 손님 화면에 보이는 접수번호는 한글 접두어로 보여 줍니다.
     (텔레그램 웹훅·관리자 저장소가 읽는 lead_id · request_id 값은 그대로 둡니다) */
  function displayReceiptNo(id) {
    var s = String(id || '');
    var m = s.match(/^(LEAD|SELL|REQ)-(\d{4})(\d{2})(\d{2})-(\d+)$/);
    if (m) {
      var label = m[1] === 'LEAD' ? '상담' : m[1] === 'SELL' ? '양도' : '문의';
      return label + '-' + m[2] + '-' + m[3] + '-' + m[4] + '-' + m[5];
    }
    return s.replace(/^LEAD-/, '상담-').replace(/^SELL-/, '양도-').replace(/^REQ-/, '문의-');
  }

  function leadCriteriaText(c) {
    if (!c) return '';
    var parts = [];
    if ((c.category || []).length) parts.push(c.category.join('/'));
    if (c.brand_text) parts.push(c.brand_text);
    if ((c.area || []).length) parts.push(c.area.join('/'));
    if (c.budget) parts.push(c.budget);
    return parts.join(' · ');
  }

  /* 담당자(계정) — 매물에 consultant_id 가 실려 있으면 그 담당자, 없으면 공통 문의로 최종관리자에게 귀속합니다.
     관리자 화면은 이 값으로 손님 문의를 담당자별로 나눠 봅니다. */
  var OWNER_DEFAULT = { id: 'hyunyul89', name: '김현율' };
  function ownerOfListing(L) {
    if (L && L.consultant_id) {
      return {
        id: String(L.consultant_id),
        name: String(L.consultant_name || L.consultant_id),
        phone: String(L.consultant_phone || '')
      };
    }
    return OWNER_DEFAULT;
  }

  /* 웹훅(Apps Script → 텔레그램)이 읽는 필수 필드
     : type · source · criteria · phone · stores · brand · region · monthly_sales · key_money
     - 손님 DB 접수: type 'lead', source 'site' | 'detail' | 'matching' | 'compare'
     - 내 매장 양도 의뢰: type 'sell_request', source 'sell' (brand · region · monthly_sales · key_money) */
  function buildLeadPayload(form, ctx) {
    function codeOfStore(s) { return s && s.code ? normalizeCode(s.code) : (s && s.id ? codeOf(s) : ''); }
    var now = new Date();
    var cats = (form.category || []).slice();
    var areas = (form.area || []).slice();
    var brandText = (form.brand || '').trim();
    var crit = {
      industry: cats.length ? cats.join('/') : brandText,
      category: cats,
      brand_text: brandText,
      region: areas.join('/'),
      area: areas,
      budget: form.budget || ''
    };
    var payload = {
      type: 'lead',
      form_version: 'lead-gate-v1',
      lead_id: leadId(),
      submitted_at: now.toISOString(),
      source: (ctx && ctx.source) || 'site',
      phone: form.phone,
      brand: brandText || crit.industry,
      region: crit.region,
      store: ctx && ctx.store
        ? {
            id: ctx.store.id,
            code: codeOfStore(ctx.store),
            label: storeLabel(ctx.store),
            area: ctx.store.area,
            brand: ctx.store.brand,
            category: ctx.store.category,
            url: adminListingUrl(ctx.store)
          }
        : null,
      criteria: crit,
      contact: {
        phone: form.phone,
        phone_digits: String(form.phone || '').replace(/[^0-9]/g, ''),
        consent: true,
        consent_at: now.toISOString()
      },
      page: location.href
    };
    var owner = ownerOfListing((ctx && (ctx.store || (ctx.stores && ctx.stores[0]))) || null);
    payload.owner_id = owner.id;
    payload.owner_name = owner.name;
    if (owner.phone) payload.owner_phone = owner.phone;
    if (ctx && ctx.stores && ctx.stores.length) {
      /* 텔레그램 알림에 문의 대상 매물의 고유번호와 관리자 페이지 링크가 실리도록
         문자열마다 '[AP-005] 우지커피 · 서울 서초구 주거상권 (https://…/admin.html?id=AP-005)' 형태로 적고,
         링크만 따로 담은 store_links 도 함께 보냅니다. (손님 화면·공유 링크는 ?id= 그대로) */
      payload.stores = ctx.stores.map(function (L) { return storeAlertLabel(L); });
      payload.store_codes = ctx.stores.map(function (L) { return codeOfStore(L); });
      payload.store_links = ctx.stores.map(function (L) { return adminListingUrl(L); });
    } else if (ctx && ctx.store) {
      payload.stores = [storeAlertLabel(ctx.store)];
      payload.store_codes = [codeOfStore(ctx.store)];
      payload.store_links = [adminListingUrl(ctx.store)];
    }
    return payload;
  }

  function leadQueueKey(p) {
    if (!p) return '';
    return String(p.lead_id || p.request_id || p.submitted_at || '');
  }

  /* 전송에 실패한 접수는 이 기기에 쌓아 두었다가 다음 방문에 한 번 다시 보냅니다.
     같은 접수가 두 번 쌓이지 않도록 접수번호(lead_id·request_id)로 거릅니다. */
  function queueLead(payload) {
    try {
      var q = safeParse(localStorage.getItem(LEAD_QUEUE_KEY));
      if (!(q instanceof Array)) q = [];
      var key = leadQueueKey(payload);
      if (key && q.some(function (x) { return leadQueueKey(x) === key; })) return;
      try { payload._queued_at = new Date().toISOString(); } catch (e0) { /* 무시 */ }
      q.push(payload);
      localStorage.setItem(LEAD_QUEUE_KEY, JSON.stringify(q.slice(-50)));
    } catch (e) { /* 무시 */ }
  }

  function dequeueLead(payload) {
    try {
      var key = leadQueueKey(payload);
      if (!key) return;
      var q = safeParse(localStorage.getItem(LEAD_QUEUE_KEY));
      if (!(q instanceof Array) || !q.length) return;
      var left = q.filter(function (x) { return leadQueueKey(x) !== key; });
      if (left.length === q.length) return;
      if (left.length) localStorage.setItem(LEAD_QUEUE_KEY, JSON.stringify(left));
      else localStorage.removeItem(LEAD_QUEUE_KEY);
    } catch (e) { /* 무시 */ }
  }

  /* 밀린 접수 재전송 — 서버가 응답하지 않아 큐에 남은 것만 한 번씩 보냅니다.
     성공한 건은 큐에서 지우고, 실패한 건은 다시 남겨 둡니다. */
  function flushLeadQueue() {
    if (!LEAD_ENDPOINT) return;
    var q = safeParse(localStorage.getItem(LEAD_QUEUE_KEY));
    if (!(q instanceof Array) || !q.length) return;
    var keep = [];
    var i = 0;
    function next() {
      if (i >= q.length) {
        try {
          if (keep.length) localStorage.setItem(LEAD_QUEUE_KEY, JSON.stringify(keep));
          else localStorage.removeItem(LEAD_QUEUE_KEY);
        } catch (e) { /* 무시 */ }
        return;
      }
      var item = q[i++];
      fetch(LEAD_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(item),
        keepalive: true
      }).then(function (res) {
        return !!(res && (res.ok || res.type === 'opaque'));
      }).catch(function () {
        return false;
      }).then(function (ok) {
        if (!ok) keep.push(item);
        next();
      });
    }
    next();
  }

  /* 구글 시트(Apps Script) · Formspree · 자체 웹훅 모두 JSON POST 로 받습니다.
     text/plain 은 CORS 사전요청(OPTIONS)을 만들지 않아 Apps Script가 그대로 e.postData.contents 로 받습니다.
     응답을 받지 못했을 때(네트워크·CORS 차단)만 no-cors 로 한 번 더 보내 전송을 보장합니다.
     서버가 응답한 경우에는 다시 보내지 않습니다(같은 접수가 두 번 알림되는 것을 막기 위해). */
  function sendLead(payload) {
    if (!LEAD_ENDPOINT) { queueLead(payload); return Promise.resolve({ sent: false, reason: 'no-endpoint' }); }
    var body = JSON.stringify(payload);
    return fetch(LEAD_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: body
    }).then(function (res) {
      if (res && (res.ok || res.type === 'opaque')) { dequeueLead(payload); return { sent: true }; }
      var e = new Error('HTTP ' + (res ? res.status : '?'));
      e.received = true;   // 서버가 응답한 경우 — 다시 보내면 같은 접수가 두 번 알림될 수 있음
      throw e;
    }).catch(function (err) {
      if (err && err.received) {
        queueLead(payload);
        return { sent: false, reason: String(err.message || err) };
      }
      return fetch(LEAD_ENDPOINT, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: body
      }).then(function () {
        dequeueLead(payload);
        return { sent: true, transport: 'no-cors' };
      }).catch(function (err2) {
        queueLead(payload);
        return { sent: false, reason: String((err2 && err2.message) || (err && err.message) || err2 || err) };
      });
    });
  }

  function formatPhone(v) {
    var d = String(v || '').replace(/[^0-9]/g, '').slice(0, 11);
    if (d.length < 4) return d;
    if (d.length < 8) return d.slice(0, 3) + '-' + d.slice(3);
    if (d.length < 11) return d.slice(0, 3) + '-' + d.slice(3, d.length - 4) + '-' + d.slice(d.length - 4);
    return d.slice(0, 3) + '-' + d.slice(3, 7) + '-' + d.slice(7);
  }

  /* 휴대폰 번호 자릿수 검증 — 010 은 11자리, 그 밖의 01X(011·016~019)는 10~11자리.
     2026-12-07: '010-1234-567'(10자리)도 통과하던 검증을 바로잡았습니다. */
  function phoneProblem(digits) {
    digits = String(digits || '').replace(/[^0-9]/g, '');
    if (!/^01[016789]/.test(digits)) return '연락처를 정확히 입력해 주세요. (예: 010-1234-5678)';
    if (/^010/.test(digits)) {
      return digits.length === 11 ? '' : '010 휴대폰 번호는 11자리로 입력해 주세요. (예: 010-1234-5678)';
    }
    return (digits.length === 10 || digits.length === 11) ? '' : '연락처를 정확히 입력해 주세요. (예: 010-1234-5678)';
  }

  /* GA4 전환 이벤트 — track.js 가 window.apTrack.event 로 넘겨줍니다. */
  function apEvent(name, params) {
    try {
      if (window.apTrack && typeof window.apTrack.event === 'function') window.apTrack.event(name, params || {});
    } catch (e) { /* 무시 */ }
  }

  function updateLeadStatus() {
    var bar = $('#leadStatus');
    if (!bar) return;
    var lead = readLead();
    if (!lead) { bar.hidden = true; return; }
    bar.hidden = false;
    var line = $('#leadStatusLine');
    if (line) {
      var text = leadCriteriaText(lead.criteria);
      if (lead.contact && lead.contact.phone) text += (text ? ' · ' : '') + lead.contact.phone;
      line.textContent = text ? '· ' + text : '';
    }
  }

  /* ---------------- gate: 폼 · 성공 · 보기 화면 ---------------- */
  function gateChipsHTML(values, group, multi) {
    return '<div class="chips gate-chips" data-group="' + group + '" role="group" aria-label="' +
      (group === 'category' ? '희망 업종' : group === 'area' ? '희망 지역' : '가용 예산') + '"' +
      (multi ? '' : ' data-single="1"') + '>' +
      values.map(function (v) {
        return '<button type="button" class="chip" data-value="' + esc(v) + '" aria-pressed="false">' + esc(v) + '</button>';
      }).join('') +
      '</div>';
  }

  function gateFormHTML(ctx) {
    var isAlert = !!(ctx && ctx.source === 'alert');
    var sub = isAlert
      ? '조건을 남겨 두시면 조건에 맞는 급매가 올라올 때 가장 먼저 연락드립니다.'
      : ctx && ctx.store
      ? esc(ctx.store.area + ' · ' + ctx.store.brand) + '의 상세 지출 구성과 인력 운영 포인트를 확인합니다.'
      : (ctx && ctx.source === 'compare' && ctx.stores && ctx.stores.length)
        ? '선택한 점포 ' + ctx.stores.length + '곳의 비교 상담을 준비합니다.'
        : '조건에 맞는 후보의 매칭 이유와 상세 내용을 바로 확인합니다.';
    return '' +
      '<div class="gate-hero">' +
        '<p class="modal-kicker">' + (isAlert ? '조건별 급매 알림 · 4가지 입력' : '상세 비용 확인 · 4가지 입력') + '</p>' +
        '<h3 id="gateTitle">' + (isAlert ? '원하는 조건만 남기면 됩니다' : '4가지만 남기면 바로 열립니다') + '</h3>' +
        '<p>' + sub + '</p>' +
        '<ol class="gate-steps">' +
          '<li><b>①</b><span>업종·브랜드</span></li>' +
          '<li><b>②</b><span>지역</span></li>' +
          '<li><b>③</b><span>예산</span></li>' +
          '<li><b>④</b><span>연락처</span></li>' +
        '</ol>' +
      '</div>' +
      '<div class="gate-body">' +
        '<form id="leadForm" novalidate>' +
          '<div class="gate-field">' +
            '<div class="gate-legend"><span class="g-num">01</span><b>희망 업종 / 브랜드</b><em>복수 선택 가능</em></div>' +
            gateChipsHTML(LEAD_CATEGORY_CHIPS, 'category', true) +
            '<input class="gate-input" id="leadBrand" type="text" autocomplete="off" maxlength="40" placeholder="브랜드명 직접 입력 (예: 메가커피) — 선택" />' +
          '</div>' +
          '<div class="gate-field">' +
            '<div class="gate-legend"><span class="g-num">02</span><b>희망 지역</b><em>복수 선택 가능</em></div>' +
            gateChipsHTML(LEAD_AREA_CHIPS, 'area', true) +
          '</div>' +
          '<div class="gate-field">' +
            '<div class="gate-legend"><span class="g-num">03</span><b>가용 예산</b><em>권리금 기준</em></div>' +
            gateChipsHTML(LEAD_BUDGET_CHIPS, 'budget', false) +
          '</div>' +
          '<div class="gate-field">' +
            '<div class="gate-legend"><span class="g-num">04</span><b>연락처</b><em>휴대폰 번호</em></div>' +
            '<input class="gate-input" id="leadPhone" type="tel" inputmode="numeric" autocomplete="tel" maxlength="13" placeholder="010-0000-0000" />' +
            '<label class="consent gate-consent"><input type="checkbox" id="leadConsent" />' +
              '<span><b>(필수)</b> 상담 안내를 위한 휴대폰 번호 수집·이용에 동의합니다. 번호는 상담 목적으로만 사용합니다.</span></label>' +
          '</div>' +
          '<p class="gate-error" id="gateError" hidden></p>' +
          '<div class="gate-actions">' +
            '<button type="submit" class="btn btn-gold btn-lg">' + (isAlert ? '조건 남기고 급매 알림 받기' : '입력하고 잠금 해제') + '</button>' +
            '<button type="button" class="btn btn-quiet" data-close-gate>나중에</button>' +
          '</div>' +
          '<p class="gate-foot">한 번 입력하면 이 브라우저에서는 다시 묻지 않습니다.</p>' +
        '</form>' +
      '</div>';
  }

  /* stores 항목은 문자열('지역 브랜드')과 객체({area, brand}) 둘 다 올 수 있습니다.
     텔레그램 전송용으로 붙은 링크 '(https://…/?id=AP-005)' 는 화면에서 띄어 냅니다. */
  function storeName(s) {
    if (!s) return '';
    if (typeof s === 'string') return s.replace(/\s*\(https?:\/\/[^)]*\)\s*$/, '').trim();
    return ((s.area || '') + ' ' + (s.brand || '')).trim();
  }

  function gateSummaryRows(payload) {
    var c = payload.criteria || {};
    var ct = payload.contact || {};
    var rows = [
      ['① 업종·브랜드', [(c.category || []).join(', '), c.brand_text].filter(Boolean).join(' · ') || '-'],
      ['② 희망 지역', (c.area || []).join(', ') || '-'],
      ['③ 가용 예산', c.budget || '-'],
      ['④ 연락처', (ct.phone || '-') + (ct.consent ? '  (동의 완료)' : '')]
    ];
    if (payload.stores && payload.stores.length) {
      var storeRowLabel = payload.source === 'detail' ? '조회 점포'
        : payload.source === 'matching' ? '매칭 후보' : '비교 점포';
      rows.push([storeRowLabel, payload.stores.map(storeName).join(' / ')]);
    }
    return rows.map(function (r) {
      return '<div><span>' + r[0] + '</span><b>' + esc(r[1]) + '</b></div>';
    }).join('');
  }

  /* 내 입력 정보 다시 보기 화면. 손님에게는 입력한 4항목과 접수번호만 요약해 보여 줍니다. */
  function gateSuccessHTML(payload, isView) {
    var sourceLabel = payload.source === 'detail' ? '상세 보기 잠금 해제'
      : payload.source === 'matching' ? '맞춤 매칭 잠금 해제'
      : payload.source === 'compare' ? '비교 상담 신청' : '4항목 접수';
    return '' +
      '<div class="gate-hero">' +
        '<h3 id="gateTitle">저장된 4항목 정보</h3>' +
        '<p>이 브라우저에 저장된 입력값입니다. 아래 <b>조건 다시 입력</b>을 누르면 상세 내용이 다시 잠깁니다.</p>' +
      '</div>' +
      '<div class="gate-body">' +
        '<div class="gate-receipt">' +
          '<div class="gate-receipt-head">' +
            '<span class="receipt-icon">' + checkIcon() + '</span>' +
            '<div><strong>접수번호 ' + esc(displayReceiptNo(payload.lead_id)) + '</strong><span>' + esc(sourceLabel) + '</span></div>' +
          '</div>' +
          '<div class="receipt-summary">' + gateSummaryRows(payload) + '</div>' +
        '</div>' +
        '<p class="gate-foot">접수 내용은 이 브라우저에 저장되고 담당자에게도 전달됩니다. 남겨주신 번호로 김현율 팀장이 바로 확인합니다. ' +
          esc(REPLY_STD_TEXT) + '. 21시 이후 접수는 다음 날 오전에 순서대로 안내드립니다.</p>' +
        '<div class="gate-actions">' +
          '<button type="button" class="btn btn-navy btn-lg" data-close-gate>닫기</button>' +
          '<button type="button" class="btn btn-quiet" data-gate-restart>조건 다시 입력</button>' +
        '</div>' +
      '</div>';
  }

  function renderGate(html) {
    var body = $('#gateBody');
    if (body) body.innerHTML = html;
  }

  function initGateFormState(ctx) {
    gateFormState = { category: [], area: [], budget: '', brand: '' };
    var c = ctx && ctx.criteria;
    if (!c) return;
    if (c.category) {
      var cat = String(c.category);
      gateFormState.category = LEAD_CATEGORY_CHIPS.indexOf(cat) !== -1 ? [cat] : ['기타'];
    }
    if (c.region && LEAD_AREA_CHIPS.indexOf(c.region) !== -1) gateFormState.area = [c.region];
    if (c.budget && LEAD_BUDGET_CHIPS.indexOf(c.budget) !== -1) gateFormState.budget = c.budget;
  }

  function applyGateFormState() {
    var body = $('#gateBody');
    if (!body) return;
    $all('.gate-chips', body).forEach(function (group) {
      var key = group.getAttribute('data-group');
      var val = gateFormState[key];
      $all('.chip', group).forEach(function (chip) {
        var v = chip.getAttribute('data-value');
        var on = key === 'budget' ? (val === v) : (val || []).indexOf(v) !== -1;
        chip.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    });
  }

  function openGatePanel() {
    if (!gateEl) gateEl = $('#leadGate');
    if (!gateEl) return;
    gateReturnFocus = document.activeElement;
    gateOpen = true;
    gateEl.hidden = false;
    document.body.classList.add('gate-open');
    var panel = $('.gate-panel', gateEl);
    if (panel) { panel.scrollTop = 0; panel.focus({ preventScroll: true }); }
  }

  function closeGate() {
    if (!gateEl) return;
    gateEl.hidden = true;
    gateOpen = false;
    document.body.classList.remove('gate-open');
    renderGate('');
    if (gateReturnFocus && gateReturnFocus.focus) {
      try { gateReturnFocus.focus({ preventScroll: true }); } catch (e) { /* 무시 */ }
    }
    gateReturnFocus = null;
  }

  function openGate(mode, opts) {
    gateEl = gateEl || $('#leadGate');
    if (!gateEl) return;
    opts = opts || {};
    if (mode === 'view') {
      var saved = readLead();
      if (!saved) mode = 'form';
      else {
        renderGate(gateSuccessHTML(saved, true));
        openGatePanel();
        bindGateBody();
        return;
      }
    }
    state.gatePending = opts.pending || null;
    state.gateContext = opts.context || { source: 'site' };
    var gStore = state.gateContext.store || (state.gateContext.stores && state.gateContext.stores[0]) || null;
    apEvent('request_open', {
      form: 'gate',
      listing_code: gStore ? codeOf(gStore) : '',
      listing_brand: gStore ? (gStore.brand || '') : '',
      source: state.gateContext.source || 'site'
    });
    initGateFormState(state.gateContext);
    renderGate(gateFormHTML(state.gateContext));
    applyGateFormState();
    openGatePanel();
    bindGateBody();
  }

  function onGateSubmit(e) {
    e.preventDefault();
    var ctx = state.gateContext || { source: 'site' };
    var body = $('#gateBody');
    var brandEl = $('#leadBrand', body);
    var phoneEl = $('#leadPhone', body);
    var consentEl = $('#leadConsent', body);
    var err = $('#gateError', body);

    gateFormState.brand = brandEl ? brandEl.value : '';
    var phone = formatPhone(phoneEl ? phoneEl.value : '');
    if (phoneEl) phoneEl.value = phone;
    var digits = phone.replace(/[^0-9]/g, '');

    var problem = '';
    var phoneBad = false;
    var consentBad = false;
    var phoneMsg = phoneProblem(digits);
    if (!gateFormState.category.length && !gateFormState.brand.trim()) problem = '① 희망 업종이나 브랜드를 하나 이상 선택해 주세요.';
    else if (!gateFormState.area.length) problem = '② 희망 지역을 하나 이상 선택해 주세요.';
    else if (!gateFormState.budget) problem = '③ 가용 예산 구간을 선택해 주세요.';
    else if (phoneMsg) { problem = '④ ' + phoneMsg; phoneBad = true; }
    else if (!consentEl || !consentEl.checked) { problem = '④ 번호 수집·이용에 동의해 주세요.'; consentBad = true; }

    if (problem) {
      if (err) { err.textContent = problem; err.hidden = false; }
      if (phoneEl) phoneEl.classList.toggle('is-invalid', phoneBad);
      var gateConsentWrap = consentEl ? consentEl.closest('label') : null;
      if (gateConsentWrap) gateConsentWrap.classList.toggle('is-invalid', consentBad);
      var gateFocus = phoneBad ? phoneEl : (consentBad ? consentEl : null);
      if (gateFocus && gateFocus.focus) { try { gateFocus.focus({ preventScroll: true }); } catch (e3) { /* 무시 */ } }
      return;
    }
    if (phoneEl) phoneEl.classList.remove('is-invalid');
    if (err) err.hidden = true;

    var payload = buildLeadPayload({
      category: gateFormState.category,
      brand: gateFormState.brand,
      area: gateFormState.area,
      budget: gateFormState.budget,
      phone: phone
    }, ctx);

    /* 접수 내용은 이 브라우저에 저장하고 담당자 알림은 백그라운드로 보냅니다(실패하면 큐에 보관).
       접수증·JSON 코드 같은 중간 단계 없이 게이트를 바로 닫고, 요청했던 상세/매칭 결과를 즉시 보여 줍니다. */
    saveLead(payload);
    var gateCode = ctx && (ctx.store ? codeOf(ctx.store) : (ctx.stores && ctx.stores[0] ? codeOf(ctx.stores[0]) : ''));
    sendLead(payload).then(function (res) {
      if (res && res.sent) {
        apEvent('request_submit', { form: 'gate', listing_code: gateCode || '', result: 'ok' });
      } else {
        apEvent('request_submit', { form: 'gate', listing_code: gateCode || '', result: 'fail' });
        toast('접수 연결이 지연되고 있습니다. 자동으로 다시 보내 드리며, 급하시면 010-2885-5553으로 전화해 주세요.');
      }
    });

    var pending = state.gatePending;
    state.gatePending = null;
    var isCompare = !!(pending && pending.type === 'compare');
    closeGate();
    if (pending && pending.type === 'match' && pending.criteria) {
      respond(pending.criteria);
    } else if (pending && pending.type === 'detail') {
      refreshOpenModal();
    } else if (isCompare) {
      /* 모달이 닫히면 전화·문자 버튼을 볼 수 없으므로 비교 상담은 완료 안내를 보여 줍니다. */
      openCompareReceipt(pending.stores || []);
    }
    toast(isCompare
      ? '비교 상담 신청이 접수되었습니다. 담당자가 바로 확인합니다.'
      : ctx.source === 'alert'
        ? '조건별 급매 알림 신청이 접수되었습니다. 조건에 맞는 급매가 나오면 1순위로 연락드립니다.'
        : '잠금이 해제되었습니다.');
  }

  function bindGateBody() {
    var body = $('#gateBody');
    if (!body) return;

    $all('[data-close-gate]', body).forEach(function (btn) {
      btn.addEventListener('click', closeGate);
    });

    $all('.gate-chips', body).forEach(function (group) {
      var key = group.getAttribute('data-group');
      var single = group.getAttribute('data-single') === '1';
      group.addEventListener('click', function (e) {
        var chip = e.target.closest('.chip');
        if (!chip) return;
        var value = chip.getAttribute('data-value');
        if (single) {
          var wasOn = chip.getAttribute('aria-pressed') === 'true';
          $all('.chip', group).forEach(function (c) { c.setAttribute('aria-pressed', 'false'); });
          gateFormState.budget = wasOn ? '' : value;
          if (!wasOn) chip.setAttribute('aria-pressed', 'true');
        } else {
          var on = chip.getAttribute('aria-pressed') !== 'true';
          chip.setAttribute('aria-pressed', on ? 'true' : 'false');
          var arr = gateFormState[key] || [];
          var idx = arr.indexOf(value);
          if (on && idx === -1) arr.push(value);
          if (!on && idx !== -1) arr.splice(idx, 1);
          gateFormState[key] = arr;
        }
      });
    });

    var phone = $('#leadPhone', body);
    if (phone) {
      phone.addEventListener('input', function () {
        var atEnd = phone.selectionStart === phone.value.length;
        phone.value = formatPhone(phone.value);
        if (atEnd) { try { phone.setSelectionRange(phone.value.length, phone.value.length); } catch (e) { /* 무시 */ } }
      });
    }

    var restart = $('[data-gate-restart]', body);
    if (restart) {
      restart.addEventListener('click', function () {
        clearLead();
        state.gatePending = null;
        var ctx = state.gateContext || { source: 'site' };
        initGateFormState(ctx);
        renderGate(gateFormHTML(ctx));
        applyGateFormState();
        bindGateBody();
        var panel = $('.gate-panel', gateEl);
        if (panel) panel.scrollTop = 0;
      });
    }

    var form = $('#leadForm', body);
    if (form) form.addEventListener('submit', onGateSubmit);
  }

  function initGateGlobal() {
    gateEl = $('#leadGate');
    if (!gateEl) return;
    $all('[data-close-gate]', gateEl).forEach(function (el) {
      el.addEventListener('click', closeGate);
    });
    /* 조건별 급매 알림 배너 — 기존 4항목 손님 DB(lead gate) 모달을 그대로 연다(source: alert). */
    $all('[data-alert-signup]').forEach(function (btn) {
      if (btn.dataset.alertBound) return;
      btn.dataset.alertBound = '1';
      btn.addEventListener('click', function () {
        openGate('form', { context: { source: 'alert', criteria: null } });
      });
    });
  }

  function initLeadStatus() {
    $all('#leadStatus [data-reset-lead]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        clearLead();
        toast('4항목 입력을 초기화했습니다. 상세 내용이 다시 잠깁니다.');
      });
    });
  }

  /* ---------------- 내 예산으로 가능한 매물 찾기 (2026-12-20) ----------------
     히어로의 슬림 버튼 1줄로 열리는 모달입니다. 권리금 예산과 희망 지역을 고르면
     지금 공개된 매물 데이터(state.listings)에서 곧바로 가능 매물 수·주요 브랜드·
     월 순수익 범위(등록 매물 기준)를 계산해 보여 줍니다. 공개 수치(권리금·지역·업종·
     매출·순수익)만 쓰고 비공개 항목은 쓰지 않습니다. */
  var BF_BUDGETS = [
    { key: '10000', label: '1억 이하', min: 0, max: 10000, max_manwon: 10000, min_manwon: null },
    { key: '15000', label: '1.5억 이하', min: 0, max: 15000, max_manwon: 15000, min_manwon: null },
    { key: '20000', label: '2억 이하', min: 0, max: 20000, max_manwon: 20000, min_manwon: null },
    { key: '30000', label: '3억 이하', min: 0, max: 30000, max_manwon: 30000, min_manwon: null },
    { key: 'over30000', label: '3억 이상', min: 30000, max: null, max_manwon: null, min_manwon: 30000 }
  ];
  var BF_REGIONS = [
    { key: 'all', label: '전체', regionText: '전국', areas: ['전국'], test: function () { return true; } },
    { key: 'seoul', label: '서울', regionText: '서울', areas: ['서울'], test: function (L) { return L.region === '서울'; } },
    { key: 'metro', label: '경기·인천', regionText: '경기/인천', areas: ['경기', '인천'], test: function (L) { return L.region === '경기' || L.region === '인천'; } },
    { key: 'local', label: '지방', regionText: '지방', areas: ['기타'], test: function (L) { return ['서울', '경기', '인천'].indexOf(L.region) === -1; } }
  ];
  var budgetState = { budget: '', region: 'all' };
  var budgetReturnFocus = null;
  var budgetBusy = false;

  function bfBudget(key) {
    for (var i = 0; i < BF_BUDGETS.length; i++) if (BF_BUDGETS[i].key === key) return BF_BUDGETS[i];
    return null;
  }
  function bfRegion(key) {
    for (var i = 0; i < BF_REGIONS.length; i++) if (BF_REGIONS[i].key === key) return BF_REGIONS[i];
    return BF_REGIONS[0];
  }
  function bfConditionLabel() {
    var b = bfBudget(budgetState.budget);
    var r = bfRegion(budgetState.region);
    return (b ? b.label : '전체 예산') + ' · ' + r.label;
  }
  function bfPublicListings() {
    return (state.listings || []).filter(function (L) { return L && L.visible !== false && L.status !== 'closed'; });
  }
  function bfMatchedListings() {
    var b = bfBudget(budgetState.budget);
    if (!b) return null;
    var r = bfRegion(budgetState.region);
    return bfPublicListings().filter(function (L) {
      var p = Number(costPartsOf(L).premiumManwon) || 0;
      if (b.max !== null && p > b.max) return false;
      if (b.min !== null && p < b.min) return false;
      return r.test(L);
    });
  }
  function bfProfitRange(list) {
    var ps = [];
    list.forEach(function (L) {
      var n = Number((L.profit && L.profit.avg_manwon) || 0);
      if (n > 0) ps.push(n);
    });
    if (!ps.length) return '';
    var mn = Math.min.apply(null, ps), mx = Math.max.apply(null, ps);
    if (mn === mx) return '월 약 ' + comma(mn) + '만 원';
    return '월 약 ' + comma(mn) + '만 ~ ' + comma(mx) + '만 원';
  }
  function bfTopBrands(list, limit) {
    var counts = {}, order = [];
    list.forEach(function (L) {
      var b = String(L.brand || '').trim();
      if (!b) return;
      if (!counts[b]) { counts[b] = 0; order.push(b); }
      counts[b] += 1;
    });
    order.sort(function (a, b) {
      if (counts[b] !== counts[a]) return counts[b] - counts[a];
      return a.localeCompare(b, 'ko');
    });
    return order.slice(0, limit || 5);
  }
  function bfRepListings(list, limit) {
    var sorted = list.slice().sort(function (a, b) {
      var d = (Number(b.profit && b.profit.avg_manwon) || 0) - (Number(a.profit && a.profit.avg_manwon) || 0);
      if (d !== 0) return d;
      return codeOf(a) < codeOf(b) ? -1 : 1;
    });
    var out = [], usedBrand = {};
    sorted.forEach(function (L) {
      if (out.length >= limit) return;
      var b = String(L.brand || '').trim();
      if (b && usedBrand[b]) return;
      if (b) usedBrand[b] = true;
      out.push(L);
    });
    if (out.length < limit) {
      sorted.forEach(function (L) {
        if (out.length >= limit) return;
        if (out.indexOf(L) === -1) out.push(L);
      });
    }
    return out;
  }
  function bfRepHTML(L) {
    var c = costPartsOf(L);
    var profitLabel = String((L.profit && L.profit.label) || '').replace(/^월\s*/, '');
    return '<button type="button" class="bf-rep" data-bf-open="' + esc(L.id) + '" aria-label="' + esc(L.area + ' ' + L.brand + ' 상세 보기') + '">' +
      '<span class="bf-rep-head"><b>' + esc(L.brand) + '</b><em>No. ' + esc(codeOf(L)) + '</em></span>' +
      '<span class="bf-rep-loc">' + esc(L.area) + ' · ' + esc(L.category) + '</span>' +
      '<span class="bf-rep-figs">' +
        '<span>권리금 <b>' + esc(c.premiumLabel) + (c.noPremium ? ' (무권리)' : '') + '</b></span>' +
        '<span>월 순수익 <b>' + esc(profitLabel) + '</b></span>' +
      '</span>' +
    '</button>';
  }

  function budgetFinderHTML() {
    var budgetChips = BF_BUDGETS.map(function (b) {
      return '<button type="button" class="bf-chip" data-bf-budget="' + esc(b.key) + '" aria-pressed="false">' + esc(b.label) + '</button>';
    }).join('');
    var regionChips = BF_REGIONS.map(function (r) {
      return '<button type="button" class="bf-chip" data-bf-region="' + esc(r.key) + '" aria-pressed="' + (r.key === budgetState.region ? 'true' : 'false') + '">' + esc(r.label) + '</button>';
    }).join('');
    return '' +
      '<div class="bf-head">' +
        '<p class="modal-kicker">예산 맞춤 매물 찾기</p>' +
        '<h3 id="budgetTitle"><span aria-hidden="true">💰</span> 내 예산으로 가능한 매물 찾기</h3>' +
        '<p class="bf-lead">권리금 예산과 희망 지역만 고르면, 지금 등록된 공개 매물 기준으로 가능한 매물과 주요 브랜드, 월 순수익 범위를 바로 보여드립니다.</p>' +
      '</div>' +
      '<div class="bf-step">' +
        '<div class="bf-legend"><span class="bf-num">01</span><b>투자 예산</b><em>권리금 기준</em></div>' +
        '<div class="bf-chips" role="group" aria-label="투자 예산 선택">' + budgetChips + '</div>' +
      '</div>' +
      '<div class="bf-step">' +
        '<div class="bf-legend"><span class="bf-num">02</span><b>희망 지역</b><em>하나 선택</em></div>' +
        '<div class="bf-chips" role="group" aria-label="희망 지역 선택">' + regionChips + '</div>' +
      '</div>' +
      '<div class="bf-result is-idle" id="bfResult" aria-live="polite"></div>' +
      '<div class="bf-alert" id="bfAlert">' +
        '<div class="bf-alert-head">' +
          '<p class="bf-alert-kicker">🔔 이 조건 알짜 매물·급매 알림</p>' +
          '<p class="bf-alert-title" id="bfAlertTitle"></p>' +
          '<p class="bf-alert-desc">원하는 조건만 남겨 두시면 같은 조건의 알짜 매물·급매가 올라올 때 가장 먼저 알려드립니다.</p>' +
        '</div>' +
        '<form id="bfLeadForm" novalidate>' +
          '<div class="bf-fields">' +
            '<label class="bf-field"><span>성함 <em>선택</em></span>' +
              '<input id="bfName" type="text" maxlength="30" autocomplete="name" placeholder="성함" /></label>' +
            '<label class="bf-field"><span>연락처 <em>필수</em></span>' +
              '<input id="bfPhone" type="tel" inputmode="numeric" autocomplete="tel" maxlength="13" placeholder="010-0000-0000" /></label>' +
          '</div>' +
          '<label class="bf-field bf-memo-field"><span>간단 메모 <em>선택</em></span>' +
            '<input id="bfMemo" type="text" maxlength="80" placeholder="예: 배달 적고 주말 매출 괜찮은 곳" /></label>' +
          '<label class="consent bf-consent"><input type="checkbox" id="bfConsent" />' +
            '<span><b>(필수)</b> 상담 안내를 위한 휴대폰 번호 수집·이용에 동의합니다. 번호는 상담 목적으로만 사용합니다.</span></label>' +
          '<p class="bf-error" id="bfError" hidden></p>' +
          '<button type="submit" class="btn btn-gold btn-lg bf-submit">이 조건 알짜 매물·급매 알림 받기</button>' +
          '<p class="bf-foot">한 번만 남겨 주시면 조건이 맞는 매물이 올라올 때 가장 먼저 연락드립니다.</p>' +
        '</form>' +
      '</div>';
  }

  function bindBfRepButtons(scope) {
    $all('[data-bf-open]', scope).forEach(function (btn) {
      if (btn.dataset.bfBound) return;
      btn.dataset.bfBound = '1';
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-bf-open');
        var L = (state.listings || []).filter(function (x) { return x.id === id; })[0];
        if (!L) return;
        apEvent('budget_finder_open_listing', { listing_code: codeOf(L), listing_brand: L.brand || '' });
        closeBudgetFinder(true);
        openModal(L, 'detail');
      });
    });
  }

  function renderBudgetResult() {
    var box = $('#bfResult');
    if (!box) return;
    var b = bfBudget(budgetState.budget);
    var r = bfRegion(budgetState.region);

    $all('[data-bf-budget]').forEach(function (chip) {
      chip.setAttribute('aria-pressed', chip.getAttribute('data-bf-budget') === budgetState.budget ? 'true' : 'false');
    });
    $all('[data-bf-region]').forEach(function (chip) {
      chip.setAttribute('aria-pressed', chip.getAttribute('data-bf-region') === budgetState.region ? 'true' : 'false');
    });
    var titleEl = $('#bfAlertTitle');
    if (titleEl) {
      titleEl.innerHTML = b
        ? '<b>' + esc(b.label) + ' · ' + esc(r.label) + '</b> 조건의 알짜·급매가 올라오면 <b>1순위로 연락드려요</b>'
        : '조건에 맞는 알짜·급매가 올라오면 <b>1순위로 연락드려요</b>';
    }

    if (!state.listings || !state.listings.length) {
      box.className = 'bf-result is-idle';
      box.innerHTML = '<b>매물 목록을 불러오는 중입니다…</b><span>잠시만 기다리면 지금 등록된 매물 기준으로 결과를 보여드립니다.</span>';
      return;
    }
    if (!b) {
      box.className = 'bf-result is-idle';
      box.innerHTML = '<b>투자 예산을 먼저 선택해 주세요</b><span>권리금 예산을 고르면 지금 등록된 공개 매물 기준으로 가능한 매물 수·주요 브랜드·월 순수익 범위를 바로 보여드립니다.</span>';
      return;
    }
    var list = bfMatchedListings() || [];
    if (!list.length) {
      box.className = 'bf-result is-empty';
      box.innerHTML = '<b>' + esc(b.label + ' · ' + r.label) + ' 조건에 맞는 공개 매물이 아직 없습니다</b><span>아래에서 이 조건의 알짜·급매 알림을 남겨 두시면 조건에 맞는 매물이 올라올 때 가장 먼저 알려드립니다.</span>';
      return;
    }
    var brands = bfTopBrands(list, 5);
    var range = bfProfitRange(list);
    var reps = bfRepListings(list, 3);
    box.className = 'bf-result is-ready';
    box.innerHTML = '' +
      '<div class="bf-result-top">' +
        '<div>' +
          '<p class="bf-result-kicker">내 조건 가능 매물</p>' +
          '<p class="bf-result-cond" id="bfCondText">' + esc(b.label + ' · ' + r.label) + '</p>' +
        '</div>' +
        '<p class="bf-count" aria-label="가능 매물 ' + list.length + '곳"><b id="bfCountNum">' + list.length + '</b><span>곳</span></p>' +
      '</div>' +
      '<dl class="bf-facts">' +
        '<div><dt>주요 브랜드</dt><dd id="bfBrands">' + esc(brands.length ? brands.join(' · ') : '상담에서 안내') + '</dd></div>' +
        '<div><dt>월 순수익 범위 <em>등록 매물 기준</em></dt><dd id="bfProfitRange">' + esc(range || '상담에서 안내') + '</dd></div>' +
      '</dl>' +
      (reps.length
        ? '<div class="bf-reps">' +
            '<p class="bf-reps-title">대표 매물 <em>눌러서 상세 보기</em></p>' +
            reps.map(bfRepHTML).join('') +
          '</div>'
        : '') +
      '<p class="bf-note">권리금 기준 결과입니다. 상세 조건과 항목별 지출은 내역서 요청에서 안내합니다. 월 순수익은 현재 등록된 매물의 점주 제시 자료 기준입니다.</p>';
    bindBfRepButtons(box);
  }

  function bindBudgetFinder(root) {
    if (!root) return;
    $all('[data-bf-budget]', root).forEach(function (chip) {
      if (chip.dataset.bfBound) return;
      chip.dataset.bfBound = '1';
      chip.addEventListener('click', function () {
        budgetState.budget = chip.getAttribute('data-bf-budget');
        renderBudgetResult();
        apEvent('budget_finder_select', { budget: budgetState.budget, region: budgetState.region });
      });
    });
    $all('[data-bf-region]', root).forEach(function (chip) {
      if (chip.dataset.bfBound) return;
      chip.dataset.bfBound = '1';
      chip.addEventListener('click', function () {
        budgetState.region = chip.getAttribute('data-bf-region');
        renderBudgetResult();
        apEvent('budget_finder_select', { budget: budgetState.budget, region: budgetState.region });
      });
    });
    var phone = $('#bfPhone', root);
    var bfErr = $('#bfError', root);
    function clearBfError() { if (bfErr && !bfErr.hidden) bfErr.hidden = true; }
    if (phone) {
      phone.addEventListener('input', function () {
        var atEnd = phone.selectionStart === phone.value.length;
        phone.value = formatPhone(phone.value);
        if (atEnd) { try { phone.setSelectionRange(phone.value.length, phone.value.length); } catch (e) { /* 무시 */ } }
        phone.classList.remove('is-invalid');
        clearBfError();
      });
    }
    var consent = $('#bfConsent', root);
    if (consent) {
      consent.addEventListener('change', function () {
        var cwrap = consent.closest('label');
        if (cwrap) cwrap.classList.remove('is-invalid');
        clearBfError();
      });
    }
    var form = $('#bfLeadForm', root);
    if (form) form.addEventListener('submit', onBudgetLeadSubmit);
    bindBfRepButtons(root);
  }

  function showBudgetReceipt(payload) {
    var root = $('#budgetModal');
    var form = root ? $('#bfLeadForm', root) : null;
    if (!form) return;
    var condLabel = bfConditionLabel();
    var done = document.createElement('div');
    done.className = 'bf-done';
    done.innerHTML = '' +
      '<span class="bf-done-icon" aria-hidden="true">' + checkIcon() + '</span>' +
      '<strong>알짜·급매 알림이 접수되었습니다</strong>' +
      '<p>접수번호 <b>' + esc(displayReceiptNo(payload.lead_id)) + '</b></p>' +
      '<p class="bf-done-cond">조건 <b>' + esc(condLabel) + '</b></p>' +
      '<p class="bf-done-note">같은 조건의 알짜 매물·급매가 올라오면 남겨주신 번호(' + esc(payload.contact.phone) + ')로 가장 먼저 연락드립니다.</p>' +
      '<button type="button" class="btn btn-navy bf-done-close" data-close-budget>닫기</button>';
    form.parentNode.replaceChild(done, form);
    $all('[data-close-budget]', done).forEach(function (b) {
      b.addEventListener('click', function () { closeBudgetFinder(); });
    });
  }

  function onBudgetLeadSubmit(e) {
    e.preventDefault();
    if (budgetBusy) return;
    var root = $('#budgetModal');
    var nameEl = $('#bfName', root);
    var phoneEl = $('#bfPhone', root);
    var memoEl = $('#bfMemo', root);
    var consentEl = $('#bfConsent', root);
    var err = $('#bfError', root);
    var phone = formatPhone(phoneEl ? phoneEl.value : '');
    if (phoneEl) phoneEl.value = phone;
    var digits = phone.replace(/[^0-9]/g, '');
    var phoneMsg = phoneProblem(digits);
    var problem = '', phoneBad = false, consentBad = false;
    if (phoneMsg) { problem = phoneMsg; phoneBad = true; }
    else if (!consentEl || !consentEl.checked) { problem = '번호 수집·이용에 동의해 주세요.'; consentBad = true; }
    if (problem) {
      if (err) { err.textContent = problem; err.hidden = false; }
      if (phoneEl) phoneEl.classList.toggle('is-invalid', phoneBad);
      var cwrap = consentEl ? consentEl.closest('label') : null;
      if (cwrap) cwrap.classList.toggle('is-invalid', consentBad);
      var focusEl = phoneBad ? phoneEl : (consentBad ? consentEl : null);
      if (focusEl && focusEl.focus) { try { focusEl.focus({ preventScroll: true }); } catch (e3) { /* 무시 */ } }
      return;
    }
    if (phoneEl) phoneEl.classList.remove('is-invalid');
    if (err) err.hidden = true;

    var b = bfBudget(budgetState.budget);
    var r = bfRegion(budgetState.region);
    var name = String((nameEl && nameEl.value) || '').trim();
    var memo = String((memoEl && memoEl.value) || '').trim();
    var budgetLabel = b ? b.label : '전체 예산';
    var payload = buildLeadPayload({
      category: [],
      brand: '',
      area: r.areas.slice(),
      budget: budgetLabel,
      phone: phone
    }, { source: 'alert' });
    payload.form_version = 'budget-finder-v1';
    payload.name = name || '미입력';
    payload.message = memo;
    payload.memo = memo;
    payload.region = r.regionText;
    payload.budget = budgetLabel;
    payload.budget_max_manwon = b ? b.max_manwon : null;
    payload.budget_min_manwon = b ? b.min_manwon : null;
    payload.criteria.region = r.regionText;
    payload.criteria.region_group = r.label;
    payload.criteria.memo = memo;
    payload.criteria.budget_max_manwon = b ? b.max_manwon : null;
    payload.criteria.budget_min_manwon = b ? b.min_manwon : null;
    payload.page = location.href;

    budgetBusy = true;
    saveLead(payload);
    var submitBtn = $('#bfLeadForm button[type="submit"]', root);
    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = '보내는 중…'; }
    sendLead(payload).then(function (res) {
      budgetBusy = false;
      if (res && res.sent) {
        apEvent('request_submit', { form: 'budget_finder', result: 'ok' });
      } else {
        apEvent('request_submit', { form: 'budget_finder', result: 'fail' });
        toast('접수 연결이 지연되고 있습니다. 자동으로 다시 보내 드리며, 급하시면 010-2885-5553으로 전화해 주세요.');
      }
    });
    showBudgetReceipt(payload);
    toast('이 조건 알짜 매물·급매 알림 신청이 접수되었습니다.');
  }

  function openBudgetFinder() {
    var el = $('#budgetModal');
    if (!el) return;
    budgetReturnFocus = document.activeElement;
    budgetState = { budget: '', region: 'all' };
    budgetBusy = false;
    var body = $('#budgetBody', el);
    if (body) body.innerHTML = budgetFinderHTML();
    el.hidden = false;
    document.body.classList.add('budget-open');
    bindBudgetFinder(body);
    renderBudgetResult();
    var scroller = $('.modal-scroll', el);
    if (scroller) scroller.scrollTop = 0;
    var panel = $('.budget-panel', el);
    if (panel) panel.focus({ preventScroll: true });
    apEvent('request_open', { form: 'budget_finder', source: 'hero_budget' });
  }

  function closeBudgetFinder(silent) {
    var el = $('#budgetModal');
    if (!el || el.hidden) return;
    el.hidden = true;
    document.body.classList.remove('budget-open');
    var body = $('#budgetBody', el);
    if (body) body.innerHTML = '';
    if (!silent && budgetReturnFocus && budgetReturnFocus.focus) {
      try { budgetReturnFocus.focus({ preventScroll: true }); } catch (e) { /* 무시 */ }
    }
    budgetReturnFocus = null;
  }

  function initBudgetFinder() {
    var btn = $('#budgetFinderBtn');
    if (btn) btn.addEventListener('click', openBudgetFinder);
    var el = $('#budgetModal');
    if (!el) return;
    $all('[data-close-budget]', el).forEach(function (x) {
      x.addEventListener('click', function () { closeBudgetFinder(); });
    });
  }

  /* ---------------- data ---------------- */
  /* 예상 순수익은 평균치 한 값으로 다룬다. 범위가 아닌 한 값짜리 표기에는 '약'을 붙여 평균임을 드러낸다
     (관리자·CSV에서 평균치 하나로 등록한 점포도, 예전 범위 표기 점포도 같은 방식으로 표시된다).
     2026-12-27 — 예상수익이 비어 있는 매물(월평균매출만 있는 CSV 등록분)은 빈칸·0원 대신
     기존 비공개 안내 문구와 같은 결의 "유선 상담 안내"로 표시한다. 숫자가 없는 안내 문구에는 '약'을 붙이지 않는다. */
  var PROFIT_EMPTY_LABEL = '유선 상담 안내';
  var PROFIT_EMPTY_NOTE = '점주님 요청에 따라 유선 상담으로만 안내';
  function normalizeProfit(L) {
    var p = (L.profit && typeof L.profit === 'object') ? L.profit : null;
    if (!p) {
      var seed = (typeof L.profit === 'number') ? L.profit : 0;
      p = { avg_manwon: seed };
    }
    L.profit = p;
    var label = String(p.label || '').trim();
    var avg = Number(p.avg_manwon);
    if (!(avg > 0)) {
      var nums = (label.match(/[0-9][0-9,]*(?:\.[0-9]+)?/g) || [])
        .map(function (s) { return parseFloat(s.replace(/,/g, '')); })
        .filter(function (n) { return !isNaN(n) && n > 0; });
      if (nums.length) avg = Math.round(nums.reduce(function (a, b) { return a + b; }, 0) / nums.length);
    }
    if (avg > 0) {
      if (!label) label = '월 ' + comma(avg) + '만 원';
      if (label && /[0-9]/.test(label) && !/~/.test(label) && !/약/.test(label)) {
        label = /^월\s*/.test(label) ? label.replace(/^월\s*/, '월 약 ') : '약 ' + label;
      }
      p.label = label;
      p.avg_manwon = avg;
      if (!p.note || p.note === PROFIT_EMPTY_NOTE) p.note = '점주 제시 자료 기준';
      return p;
    }
    /* 예상수익 미입력·비공개 — 빈칸·0원·NaN 대신 유선 상담 안내 */
    p.avg_manwon = 0;
    if (!label || /^0\s*(만\s*)?원?$/.test(label) || label === '0') label = PROFIT_EMPTY_LABEL;
    p.label = label;
    if (!p.note || p.note === '점주 제시 자료 기준') p.note = PROFIT_EMPTY_NOTE;
    return p;
  }

  /* ---- 매물 고유번호 ---------------------------------------------------
     자료마다 붙는 공개 번호입니다. id(내부 키)와 달리 사람이 읽고 부르는 값이라
     카드·상세·비교·AI 매칭·텔레그램 알림에 'No. AP-001' 형태로 함께 표시합니다.
     'AP-005' · 'ap5' · '005' 처럼 적어도 같은 번호로 읽습니다.
     ---------------------------------------------------------------------- */
  function formatCode(n) {
    var num = parseInt(n, 10);
    if (!(num > 0)) return '';
    return 'AP-' + (num < 1000 ? ('000' + num).slice(-3) : String(num));
  }

  function normalizeCode(v, fallbackNumber) {
    var s = String(v == null ? '' : v).trim().toUpperCase().replace(/\s+/g, '');
    var m = s.match(/^AP-?0*([0-9]{1,5})$/);
    if (m) return formatCode(m[1]);
    m = s.match(/^0*([0-9]{1,5})$/);
    if (m) return formatCode(m[1]);
    return formatCode(fallbackNumber);
  }

  function codeOf(L, index) {
    if (!L) return '';
    var fromData = normalizeCode(L.code);
    if (fromData) return fromData;
    var idm = String(L.id || '').match(/([0-9]{1,5})$/);
    return normalizeCode('', idm ? Number(idm[1]) : index);
  }

  /* 알림·문자에 쓰는 점포 표기: '[AP-005] 우지커피 · 서울 서초구 주거상권' */
  function storeLabel(L) {
    if (!L) return '';
    var name = [L.brand, L.area].filter(Boolean).join(' · ');
    var code = codeOf(L);
    return (code ? '[' + code + '] ' : '') + name;
  }

  /* 텔레그램에서 눌러 바로 그 물건 상세 창이 열리는 주소(손님용).
     예: https://apchangup.com/?id=AP-005 */
  var SITE_BASE_URL = 'https://apchangup.com/';

  /* 관리자 확인용 링크 — 텔레그램 알림에서 누르면 관리자 페이지가 그 매장 카드로 열립니다.
     예: https://apchangup.com/admin.html?id=AP-005 */
  var ADMIN_BASE_URL = SITE_BASE_URL + 'admin.html';

  function listingUrl(L) {
    var code = codeOf(L);
    return SITE_BASE_URL + (code ? '?id=' + encodeURIComponent(code) : '');
  }

  function adminListingUrl(L) {
    var code = codeOf(L);
    return ADMIN_BASE_URL + (code ? '?id=' + encodeURIComponent(code) : '');
  }

  /* 알림(텔레그램) 전송용 표기 — 화면·문자에는 storeLabel 만 씁니다.
     '[AP-005] 우지커피 · 서울 서초구 주거상권 (https://…/admin.html?id=AP-005)' */
  function storeAlertLabel(L) {
    var label = storeLabel(L);
    if (!label) return '';
    return label + ' (' + adminListingUrl(L) + ')';
  }

  /* 2026-12-21 — 팀원(catalog-sync)에 표기만 다르게 들어온 브랜드·지역·상권 문구를
     공개 listings.json 기준으로 맞춥니다. catalog-sync가 목록 위에 덮여도 표기가
     갈리지 않게 normalize 안에서 처리합니다. */
  var BRAND_ALIAS = {
    '이디야': '이디야커피',
    '베스킨라빈스': '배스킨라빈스',
    '본죽&비빔밥': '본죽',
    '본죽&비빔밥cafe': '본죽',
    'BHC(비어존)': 'BHC치킨',
    '맘스터치앤피자': '맘스터치',
    '텐퍼센트': '텐퍼센트커피'
  };
  var BRAND_CATEGORY_FIX = {
    '본죽': '한식',
    '맘스터치': '패스트푸드',
    '신전떡볶이': '분식',
    '우아한필라테스': '판매·서비스',
    '비에이블스터디카페': '판매·서비스',
    '스터디앤카페': '판매·서비스',
    '기본스터디카페': '판매·서비스',
    '지공스터디카페': '판매·서비스',
    '노벨스터디카페': '판매·서비스',
    '르하임스터디카페': '판매·서비스',
    '플랜에이독서실&스터디카페': '판매·서비스'
  };
  function normalizeAreaNote(text) {
    var t = String(text || '').trim();
    if (!t) return '상담 시 상권 설명';
    var parts = t.split(' · ');
    var kept = [];
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i].trim();
      if (!p) continue;
      var norm = p.replace(/^영업\s*/, '');
      var dup = false;
      for (var j = 0; j < kept.length; j++) {
        if (kept[j] === p || kept[j].replace(/^영업\s*/, '') === norm) { dup = true; break; }
      }
      if (!dup) kept.push(p);
    }
    t = kept.join(' · ');
    t = t.replace(/24신가/g, '24시간');
    if (/^영업\s*메모(참고)?$/.test(t) || /^메모(참고)?$/.test(t)) return '상담 시 상권 설명';
    t = t.replace(/주말\s*메모/g, '주말 영업시간 상담 시 안내');
    t = t.replace(/\/\s*주말\s*(\d{1,2})\s*시\s*오픈/g, ' · 주말 $1:00 오픈');
    t = t.replace(/\/\s*(주말\s*\d{1,2}:\d{2})\s*$/g, ' · $1 마감');
    t = t.replace(/\/\s*(주말\s*영업시간[^·]*)/g, ' · $1');
    t = t.replace(/(\d{2}:\d{2})\s*[-~]\s*(\d{2}:\d{2})/g, '$1~$2');
    return t;
  }
  function normalizeListingPlace(L) {
    var r = String(L.region || '').trim();
    var d = String(L.district || '').trim();
    if (r === '기타' && d.indexOf(' ') !== -1) {
      var parts = d.split(/\s+/);
      r = parts.shift();
      d = parts.join(' ');
    }
    if (d === '당진군') d = '당진시';
    L.region = r;
    L.district = d;
    var a = String(L.area || '').trim();
    if (!a || a === r + ' ' + d) a = (r && d) ? (r + ' ' + d + ' 상권') : a;
    L.area = a;
    L.area_note = normalizeAreaNote(L.area_note);
    var b = String(L.brand || '').trim();
    if (BRAND_ALIAS[b]) b = BRAND_ALIAS[b];
    L.brand = b;
    if (BRAND_CATEGORY_FIX[b]) L.category = BRAND_CATEGORY_FIX[b];
    if (L.brand_note === 'CSV 일괄 등록') L.brand_note = '';
  }

  function normalize(list) {
    return (list || []).map(function (L, i) {
      L.keywords = L.keywords || [];
      L.points = L.points || [];
      normalizeListingPlace(L);
      L.code = codeOf(L, i + 1);
      L.profit = normalizeProfit(L);
      L.expenses = (L.expenses || []).map(function (ex) { return normalizeExpense(L, ex); });
      return L;
    });
  }

  /* 2026-12-09 — 관리자(/admin)에서 등록·수정·거래완료·삭제한 내용은 비공개 서버
     (Apps Script getCatalogSync · 비공개 Drive ap-catalog-sync.json)에 저장됩니다.
     손님 화면은 공개 data/listings.json 을 먼저 그린 뒤, 서버 최신 변경분을 받아
     그 위에 덮어 그립니다. (예전에는 이 기기의 localStorage 목록을 우선 써서
     관리자가 내린 매물이 손님 화면에 그대로 남았습니다.) */
  var SYNC_ENDPOINT = 'https://script.google.com/macros/s/AKfycby46wERwxPPkkGeOXVO0zyerX4DWgua0tqBRbtgN3eh-aDJGLJ7ggNewUUY8sTl7EGHUA/exec';
  var SYNC_TIMEOUT_MS = 5000;

  /* 2027-01-01 — 공개 중복 정리(등급 A 105건): {숨김코드: 대표코드}.
     data/public-hidden.json 에서 읽어 손님 목록·서버 동기화·딥링크에서 뺍니다.
     원본 data/listings.json 레코드는 그대로 둡니다(비파괴). */
  var PUBLIC_HIDDEN = {};

  function toPublicHiddenMap(raw) {
    var map = {};
    if (raw && typeof raw === 'object') {
      Object.keys(raw).forEach(function (k) {
        var from = normalizeCode(k);
        var to = normalizeCode(raw[k]);
        if (from && to && from !== to) map[from] = to;
      });
    }
    return map;
  }

  /* 공개 목록에서 뺄 매물이면 public_hidden·duplicate_of 를 찍고 false — 아니면 true. */
  function isPublicListing(L) {
    var code = codeOf(L);
    var rep = PUBLIC_HIDDEN[code];
    if (rep) { L.public_hidden = true; L.duplicate_of = L.duplicate_of || rep; }
    return !L.public_hidden;
  }

  function loadListings() {
    var hiddenReq = fetch('data/public-hidden.json', { cache: 'no-store' })
      .then(function (res) { return res.ok ? res.json() : {}; })
      .catch(function () { return {}; });
    var listingsReq = fetch('data/listings.json', { cache: 'no-store' })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (json) {
        return { listings: normalize((json && json.listings) || []), local: false, managed: false };
      })
      .catch(function () {
        return { listings: normalize(FALLBACK || []), local: true, managed: false };
      });
    return Promise.all([listingsReq, hiddenReq]).then(function (both) {
      var result = both[0];
      PUBLIC_HIDDEN = toPublicHiddenMap(both[1]);
      /* normalize 직후 공개 중복 정리(public_hidden) 필터 한 줄. */
      result.listings = result.listings.filter(isPublicListing);
      return result;
    });
  }

  /* 서버(비공개 Drive) 동기화 — 관리자가 등록·수정·거래완료·삭제한 변경분.
     공개 data/listings.json 위에 덮어 그립니다. */
  function fetchCatalogSync() {
    if (!SYNC_ENDPOINT) return Promise.resolve(null);
    var url = SYNC_ENDPOINT + '?action=getCatalogSync&_=' + Date.now();
    var opts = { cache: 'no-store' };
    var ctl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var timer = null;
    if (ctl) {
      opts.signal = ctl.signal;
      timer = setTimeout(function () { try { ctl.abort(); } catch (e) { /* 무시 */ } }, SYNC_TIMEOUT_MS);
    }
    var stop = function (v) { if (timer) clearTimeout(timer); return v; };
    return fetch(url, opts)
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (json) {
        stop();
        if (!json || !json.ok) return null;
        if (!json.listings && !(json.deleted && json.deleted.length)) return null;
        return json;
      })
      .catch(function () { return stop(null); });
  }

  /* 서버 변경분을 공개 목록 위에 덮어씁니다. (삭제된 고유번호는 목록에서 뺍니다) */
  function mergeCatalogSync(list, sync) {
    if (!sync) return { listings: list || [], changed: 0 };
    var deleted = {};
    (sync.deleted || []).forEach(function (c) { deleted[String(c || '').toUpperCase()] = true; });
    var server = sync.listings || {};
    var out = [];
    var have = {};
    var changed = 0;
    (list || []).forEach(function (L) {
      var c = codeOf(L);
      if (deleted[c]) { changed += 1; return; }
      var S = server[c];
      if (!S) { out.push(L); have[c] = true; return; }
      var merged = {};
      Object.keys(L).forEach(function (k) { merged[k] = L[k]; });
      Object.keys(S).forEach(function (k) { merged[k] = S[k]; });
      out.push(normalize([merged])[0]);
      have[c] = true;
      changed += 1;
    });
    var added = [];
    Object.keys(server).forEach(function (c) {
      /* 2027-01-01 — 공개 중복으로 숨긴 매물은 서버 동기화로 다시 등장하지 않게 합니다. */
      if (have[c] || deleted[c] || PUBLIC_HIDDEN[normalizeCode(c)]) return;
      added.push(normalize([server[c]])[0]);
      changed += 1;
    });
    /* 새로 올라온 매물이 먼저 보이도록 앞에 붙입니다. */
    return { listings: added.reverse().concat(out), changed: changed };
  }

  /* 서버 최신분을 받아 화면을 다시 그립니다. 받지 못해도 이미 그린 화면은 그대로 둡니다. */
  function applyCatalogSync() {
    return fetchCatalogSync().then(function (sync) {
      if (!sync) return false;
      var m = mergeCatalogSync(state.listings, sync);
      if (!m.changed) return false;
      state.listings = m.listings;
      var liveN = state.listings.filter(function (L) { return L.visible !== false && L.status !== 'closed'; }).length;
      var trust = document.querySelector('.hero-trust b');
      if (trust && liveN > 0) trust.textContent = '전체 공개 점포 ' + liveN + '곳';
      if (state.compare && state.compare.length) {
        loadCompare();
        renderCompareBar();
      }
      renderListings();
      renderReco();
      renderTodayPick();
      renderRegionBoard();
      var bmSync = $('#budgetModal');
      if (bmSync && !bmSync.hidden) renderBudgetResult();
      if (state.currentListing && modal && !modal.hidden) {
        var cur = findListingById(state.currentListing.id) || findListingByCode(codeOf(state.currentListing));
        if (cur) { state.currentListing = cur; refreshOpenModal(); }
      } else if (listingCodeInUrl()) {
        openListingFromUrl();
      }
      return true;
    });
  }

  /* ---------------------------------------------------------------------
     관심 점포 비교 담기 (최대 3곳) · 내 매장 양도 의뢰
     --------------------------------------------------------------------- */
  var COMPARE_KEY = 'apPartnerCompare';
  var SELL_KEY = 'apPartnerSellRequests';

  function findListingById(id) {
    return state.listings.filter(function (x) { return x.id === id; })[0] || null;
  }

  function loadCompare() {
    var arr = null;
    try { arr = safeParse(sessionStorage.getItem(COMPARE_KEY)); } catch (e) { arr = null; }
    if (arr instanceof Array) {
      state.compare = arr.filter(function (id) { return !!findListingById(id); }).slice(0, 3);
    } else {
      state.compare = [];
    }
  }

  function saveCompare() {
    try { sessionStorage.setItem(COMPARE_KEY, JSON.stringify(state.compare)); } catch (e) { /* 무시 */ }
  }

  function inCompare(id) { return state.compare.indexOf(id) !== -1; }

  function compareButtonHTML(L) {
    var on = inCompare(L.id);
    return '<button type="button" class="compare-btn' + (on ? ' is-on' : '') + '"' +
      ' data-compare="' + esc(L.id) + '" aria-pressed="' + (on ? 'true' : 'false') + '"' +
      ' aria-label="' + esc(L.area + ' ' + L.brand) + (on ? ' 비교에서 빼기' : ' 비교에 담기') + '">' +
      '<svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true" class="ico"><path d="M4 7h6M4 17h6M17 4v16M13 4h4M13 20h4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>' +
      '<span>' + (on ? '담김' : '비교 담기') + '</span>' +
      '</button>';
  }

  function toggleCompare(id) {
    var i = state.compare.indexOf(id);
    if (i !== -1) {
      state.compare.splice(i, 1);
      toast('비교에서 뺐습니다.');
    } else {
      if (state.compare.length >= 3) {
        toast('비교는 최대 3곳까지 담을 수 있습니다. 한 곳을 빼고 담아 주세요.');
        return;
      }
      state.compare.push(id);
      toast('비교에 담았습니다. (' + state.compare.length + '/3)');
    }
    saveCompare();
    renderCompareBar();
    renderListings();
    refreshOpenModal();
  }

  function renderCompareBar() {
    var bar = $('#compareBar');
    if (!bar) return;
    var n = state.compare.length;
    if (!n) {
      bar.hidden = true;
      document.body.classList.remove('compare-on');
      return;
    }
    bar.hidden = false;
    document.body.classList.add('compare-on');
    var count = $('#compareCount');
    if (count) count.textContent = String(n);
    var box = $('#compareChips');
    if (box) {
      box.innerHTML = state.compare.map(function (id) {
        var L = findListingById(id);
        if (!L) return '';
        return '<span class="compare-chip">' + esc(codeOf(L)) + ' · ' + esc(L.district || L.area) + ' · ' + esc(L.brand) +
          '<button type="button" data-compare-remove="' + esc(id) + '" aria-label="' + esc(L.brand) + ' 비교에서 빼기">' +
          '<svg width="9" height="9" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' +
          '</button></span>';
      }).join('');
    }
    var open = $('#compareOpen');
    if (open) {
      open.disabled = n < 2;
      open.textContent = n < 2 ? '한 곳 더 담아 주세요' : '나란히 비교 (' + n + '곳)';
    }
  }

  function compareHTML(stores) {
    var unlocked = hasLead();
    if (unlocked) ensureDetails(stores.map(function (L) { return L.id; }));
    var minCost = Math.min.apply(null, stores.map(function (L) { return costPartsOf(L).premiumManwon; }));
    var maxProfit = Math.max.apply(null, stores.map(function (L) { return L.profit.avg_manwon || 0; }));

    var head = '<tr><th scope="col"><span class="visually-hidden">비교 항목</span></th>' + stores.map(function (L) {
      return '<th scope="col"><span class="cmp-code">No. ' + esc(codeOf(L)) + '</span>' +
        '<span class="cmp-area">' + esc(L.area) + '</span><b>' + esc(L.brand) + '</b>' +
        '<span class="cmp-sub">' + esc(L.category) + '</span></th>';
    }).join('') + '</tr>';

    function row(label, cells) { return '<tr><th scope="row">' + label + '</th>' + cells + '</tr>'; }

    var cost = stores.map(function (L) {
      var d = detailOf(L);
      var total = d && d.initial_cost_full ? d.initial_cost_full.label : (d ? '' : '확인 중');
      return '<td><b>' + esc(total || '-') + '</b>' +
        '<span class="cmp-sub">' + esc(bandLabel(budgetBand(costPartsOf(L).premiumManwon))) + ' 구간</span></td>';
    }).join('');

    var premium = stores.map(function (L) {
      var c = costPartsOf(L);
      var best = c.premiumManwon === minCost;
      return '<td><b class="' + (best ? 'cmp-best' : '') + '">' + esc(c.premiumLabel) + '</b>' +
        (c.noPremium ? '<span class="cmp-mark">무권리</span>' : '') +
        (best && !c.noPremium ? '<span class="cmp-mark">권리금 최저</span>' : '') + '</td>';
    }).join('');

    var deposit = stores.map(function (L) {
      var c = costPartsOf(L);
      var d = detailOf(L);
      return '<td><b>' + esc(d ? c.depositLabel : '확인 중') + '</b><span class="cmp-sub">권리금과 별도</span></td>';
    }).join('');

    var sales = stores.map(function (L) {
      return '<td><b>' + esc(L.monthly_sales.label.replace('월 평균 ', '')) + '</b>' +
        '<span class="cmp-sub">' + (L.monthly_sales.range ? esc(L.monthly_sales.range) + ' 범위' : '점주 제시 자료 기준') + '</span></td>';
    }).join('');

    var profit = stores.map(function (L) {
      var best = maxProfit > 0 && (L.profit.avg_manwon || 0) === maxProfit;
      return '<td><b class="' + (best ? 'cmp-best' : '') + '">' + esc(L.profit.label.replace('월 ', '')) + '</b>' +
        (best ? '<span class="cmp-mark">수익 최고</span>' : '') +
        '<span class="cmp-sub">' + esc(L.profit.note || '점주 제시 자료 기준') + '</span></td>';
    }).join('');

    var place = stores.map(function (L) {
      return '<td><b>' + esc(L.area) + '</b><span class="cmp-sub">정확한 위치는 상담에서 안내</span></td>';
    }).join('');

    var spec = stores.map(function (L) {
      var note = storeNoteText(L);
      return '<td><b>' + esc(storeSpecText(L) || '상담 시 안내') + '</b>' +
        (note ? '<span class="cmp-sub">' + esc(note) + '</span>' : '') + '</td>';
    }).join('');

    var check = stores.map(function (L) {
      return '<td class="cmp-text">' + esc(L.check_note || '상담에서 함께 확인합니다.') + '</td>';
    }).join('');

    return modalShell(
      '<div class="modal-hero compare-hero">' +
        '<p class="modal-kicker">비교</p>' +
        '<h3 id="compareTitle">담은 점포 ' + stores.length + '곳을 나란히 비교합니다</h3>' +
        '<p>표시 수치는 점주 제시 자료 기준입니다. 세부 원자료와 정확한 위치는 상담에서 확인하세요.</p>' +
      '</div>',
      '<p class="compare-swipe">옆으로 넘기면 3곳을 함께 볼 수 있습니다</p>' +
      '<div class="compare-scroll">' +
        '<table class="compare-table">' +
          '<thead>' + head + '</thead>' +
          '<tbody>' +
            row('권리금', premium) +
            (unlocked ? row('점포 예치금', deposit) + row('초기 인수 비용 합계', cost) : '') +
            row('월 평균 매출', sales) +
            row('예상 순수익', profit) +
            row('상권 · 위치', place) +
            row('매장 규모', spec) +
            row('확인할 점', check) +
          '</tbody>' +
        '</table>' +
      '</div>' +
      '<p class="compare-note">최저 비용·최고 수익은 표시된 값 기준으로만 비교한 결과입니다. 실제 조건은 인력 운영과 배달 비중에 따라 달라지므로, 상담에서 세 점포의 원자료를 함께 확인해 드립니다.</p>',
      '<div class="modal-actions">' +
        '<button class="btn btn-gold" type="button" data-compare-request>선택한 점포 한 번에 상담 신청</button>' +
        '<a class="btn btn-navy" href="' + PHONE_TEL + '">전화 상담 010-2885-5553</a>' +
        '<button class="btn btn-quiet" type="button" data-close-compare>닫기</button>' +
      '</div>'
    );
  }

  function bindCompareBody() {
    var body = $('#compareBody');
    if (!body) return;
    $all('[data-close-compare]', body).forEach(function (b) { b.addEventListener('click', closeCompare); });
    var req = $('[data-compare-request]', body);
    if (req) req.addEventListener('click', function () {
      var stores = (state.compareStores || []).slice();
      if (!stores.length) return;
      closeCompare();
      openGate('form', {
        pending: { type: 'compare', stores: stores },
        context: { source: 'compare', stores: stores, criteria: null }
      });
    });
  }

  function openCompareReceipt(stores) {
    if (!modal) modal = $('#modal');
    var lead = readLead();
    var names = stores.map(function (L) { return storeLabel(L); });
    var smsBody = '[에이피파트너 비교 상담 신청]\n' + names.map(function (n, i) { return (i + 1) + '. ' + n; }).join('\n') +
      (lead && lead.contact ? '\n연락처: ' + lead.contact.phone : '');
    var smsHref = PHONE_SMS + '?body=' + encodeURIComponent(smsBody);

    state.currentListing = null;
    state.modalView = 'compareReceipt';
    state.lastFocus = document.activeElement;
    $('#modalBody').innerHTML = modalShell(
      '<div class="modal-hero">' +
        '<p class="modal-kicker">접수 완료</p>' +
        '<h3 id="modalTitle">비교 상담 신청이 접수됐습니다</h3>' +
        '<p>' + stores.length + '곳을 한 번에 정리해 연락드립니다.</p>' +
      '</div>',
      '<div class="receipt">' +
        '<div class="receipt-icon" aria-hidden="true">' + checkIcon() + '</div>' +
        '<h4>선택한 ' + stores.length + '곳으로 상담을 준비합니다</h4>' +
        '<div class="receipt-summary">' +
          stores.map(function (L) {
            return '<div><span>No. ' + esc(codeOf(L)) + ' ' + esc(L.area) + '</span><b>' + esc(L.brand) + ' · ' + esc(L.initial_cost.label) + '</b></div>';
          }).join('') +
          (lead && lead.contact ? '<div><span>연락처</span><b>' + esc(lead.contact.phone) + '</b></div>' : '') +
        '</div>' +
        '<div class="receipt-note"><b>다음 단계</b><br />선택한 ' + stores.length + '곳의 실사 일정과 비교 자료를 정리해 드립니다. 아래 <b>전화</b> 또는 <b>문자</b>로 연결하시면 김현율 팀장이 바로 확인합니다.</div>' +
      '</div>',
      '<div class="form-actions">' +
        '<a class="btn btn-navy" href="' + PHONE_TEL + '">전화 상담</a>' +
        '<a class="btn btn-gold" href="' + smsHref + '">문자로 보내기</a>' +
        '<button class="btn btn-quiet" type="button" data-close-modal>닫기</button>' +
      '</div>'
    );
    modal.hidden = false;
    document.body.classList.add('modal-open');
    var panel = $('.modal-panel', modal);
    var scroller = modalScroller(modal);
    if (scroller) scroller.scrollTop = 0;
    if (panel) panel.focus({ preventScroll: true });
    bindModalBody();
  }

  function openCompare() {
    if (state.compare.length < 2) { toast('두 곳 이상 담아야 비교할 수 있습니다.'); return; }
    var cm = $('#compareModal');
    if (!cm) return;
    state.compareStores = state.compare.map(findListingById).filter(Boolean);
    $('#compareBody').innerHTML = compareHTML(state.compareStores);
    cm.hidden = false;
    document.body.classList.add('modal-open');
    var panel = $('.modal-panel', cm);
    var scroller = modalScroller(cm);
    if (scroller) scroller.scrollTop = 0;
    if (panel) panel.focus({ preventScroll: true });
    bindCompareBody();
  }

  function closeCompare() {
    var cm = $('#compareModal');
    if (!cm || cm.hidden) return;
    cm.hidden = true;
    $('#compareBody').innerHTML = '';
    if (modal && modal.hidden && (!gateEl || gateEl.hidden)) document.body.classList.remove('modal-open');
  }

  /* 비공개 상세가 도착하면 열려 있는 비교표만 다시 그립니다. */
  function refreshCompareIfOpen() {
    var cm = $('#compareModal');
    if (!cm || cm.hidden || !state.compareStores || !state.compareStores.length) return;
    var scroller = modalScroller(cm);
    var keep = scroller ? scroller.scrollTop : 0;
    $('#compareBody').innerHTML = compareHTML(state.compareStores);
    if (scroller) scroller.scrollTop = keep;
    bindCompareBody();
  }

  function initCompare() {
    loadCompare();
    renderCompareBar();
    var bar = $('#compareBar');
    if (bar) {
      bar.addEventListener('click', function (e) {
        var rm = e.target.closest('[data-compare-remove]');
        if (rm) { toggleCompare(rm.getAttribute('data-compare-remove')); return; }
      });
    }
    var clear = $('#compareClear');
    if (clear) clear.addEventListener('click', function () {
      state.compare = [];
      saveCompare();
      renderCompareBar();
      renderListings();
      refreshOpenModal();
      toast('비교 목록을 비웠습니다.');
    });
    var open = $('#compareOpen');
    if (open) open.addEventListener('click', openCompare);
    var cm = $('#compareModal');
    if (cm) $all('[data-close-compare]', cm).forEach(function (el) { el.addEventListener('click', closeCompare); });
  }

  /* ---------------- 내 매장 양도 의뢰 ---------------- */
  function sellFormHTML() {
    return modalShell(
      '<div class="modal-hero">' +
        '<p class="modal-kicker">내 매장 양도 접수</p>' +
        '<h3 id="sellTitle">내 매장 양도 의뢰</h3>' +
        '<p>브랜드·지역·매출·희망 권리금을 남겨 주시면 실사 일정과 조건을 정리해 연락드립니다.</p>' +
      '</div>',
      '<form id="sellForm" novalidate>' +
        '<div class="field-row">' +
          '<div class="field"><label for="sellBrand">브랜드 / 업종 <span class="req">*</span></label>' +
            '<input id="sellBrand" type="text" autocomplete="off" placeholder="예: 메가커피" /></div>' +
          '<div class="field"><label for="sellArea">지역 <span class="req">*</span></label>' +
            '<input id="sellArea" type="text" autocomplete="off" placeholder="예: 서울 종로구" /></div>' +
        '</div>' +
        '<div class="field-row">' +
          '<div class="field"><label for="sellSales">월 평균 매출 (만 원) <span class="req">*</span></label>' +
            '<input id="sellSales" type="number" min="0" step="10" inputmode="numeric" placeholder="3200" /></div>' +
          '<div class="field"><label for="sellPremium">희망 권리금 (만 원) <span class="req">*</span></label>' +
            '<input id="sellPremium" type="number" min="0" step="10" inputmode="numeric" placeholder="20000" /></div>' +
        '</div>' +
        '<div class="field"><label for="sellPhone">연락처 <span class="req">*</span></label>' +
          '<input id="sellPhone" type="tel" inputmode="numeric" maxlength="13" autocomplete="tel" placeholder="010-0000-0000" /></div>' +
        '<label class="consent"><input type="checkbox" id="sellConsent" />' +
          '<span><b>(필수)</b> 양도 상담을 위한 연락처 수집·이용에 동의합니다. 번호는 상담 목적으로만 사용합니다.</span></label>' +
        '<p class="form-error" id="sellError" hidden></p>' +
      '</form>',
      '<div class="form-actions">' +
        '<button type="submit" form="sellForm" class="btn btn-gold">양도 의뢰 접수</button>' +
        '<button type="button" class="btn btn-quiet" data-close-sell>취소</button>' +
      '</div>'
    );
  }

  function sellReceiptHTML(payload) {
    var smsBody = '[에이피파트너 양도 의뢰]\n브랜드: ' + payload.brand + '\n지역: ' + payload.area +
      '\n월 매출: ' + manwonLabel(payload.monthly_sales_manwon) + '\n희망 권리금: ' + manwonLabel(payload.premium_manwon) +
      '\n연락처: ' + payload.contact.phone;
    var smsHref = PHONE_SMS + '?body=' + encodeURIComponent(smsBody);
    return modalShell(
      '<div class="modal-hero">' +
        '<p class="modal-kicker">접수 완료</p>' +
        '<h3 id="sellTitle">양도 의뢰가 접수됐습니다</h3>' +
        '<p>접수번호 <b style="color:#E7D6B0">' + esc(displayReceiptNo(payload.request_id)) + '</b></p>' +
      '</div>',
      '<div class="receipt">' +
        '<div class="receipt-icon" aria-hidden="true">' + checkIcon() + '</div>' +
        '<h4>' + esc(payload.brand) + ' · ' + esc(payload.area) + '</h4>' +
        '<p class="no">' + esc(displayReceiptNo(payload.request_id)) + '</p>' +
        '<div class="receipt-summary">' +
          '<div><span>브랜드 / 업종</span><b>' + esc(payload.brand) + '</b></div>' +
          '<div><span>지역</span><b>' + esc(payload.area) + '</b></div>' +
          '<div><span>월 평균 매출</span><b>' + manwonLabel(payload.monthly_sales_manwon) + '</b></div>' +
          '<div><span>희망 권리금</span><b>' + manwonLabel(payload.premium_manwon) + '</b></div>' +
          '<div><span>연락처</span><b>' + esc(payload.contact.phone) + '</b></div>' +
        '</div>' +
        '<div class="receipt-note"><b>다음 단계</b><br />접수 내용은 담당자에게 바로 전달되었습니다. 매출·지출 원자료와 인수 조건의 근거를 함께 확인하며, 아래 <b>전화</b> 또는 <b>문자</b>로 연결하시면 김현율 팀장이 바로 확인합니다.</div>' +
      '</div>',
      '<div class="form-actions">' +
        '<a class="btn btn-navy" href="' + PHONE_TEL + '">전화 상담</a>' +
        '<a class="btn btn-gold" href="' + smsHref + '">문자로 보내기</a>' +
        '<button class="btn btn-quiet" type="button" data-close-sell>닫기</button>' +
      '</div>'
    );
  }

  function openSell() {
    var sm = $('#sellModal');
    if (!sm) return;
    state.lastFocus = document.activeElement;
    $('#sellBody').innerHTML = sellFormHTML();
    sm.hidden = false;
    document.body.classList.add('modal-open');
    var panel = $('.modal-panel', sm);
    var scroller = modalScroller(sm);
    if (scroller) scroller.scrollTop = 0;
    if (panel) panel.focus({ preventScroll: true });
    bindSellBody();
  }

  function closeSell() {
    var sm = $('#sellModal');
    if (!sm || sm.hidden) return;
    sm.hidden = true;
    $('#sellBody').innerHTML = '';
    if (modal && modal.hidden && (!gateEl || gateEl.hidden)) document.body.classList.remove('modal-open');
  }

  function bindSellBody() {
    var body = $('#sellBody');
    if (!body) return;
    $all('[data-close-sell]', body).forEach(function (b) { b.addEventListener('click', closeSell); });
    var phone = $('#sellPhone', body);
    if (phone) {
      phone.addEventListener('input', function () {
        var atEnd = phone.selectionStart === phone.value.length;
        phone.value = formatPhone(phone.value);
        if (atEnd) { try { phone.setSelectionRange(phone.value.length, phone.value.length); } catch (e) { /* 무시 */ } }
      });
    }
    var form = $('#sellForm', body);
    if (form) form.addEventListener('submit', onSellSubmit);
  }

  function onSellSubmit(e) {
    e.preventDefault();
    var body = $('#sellBody');
    var brand = ($('#sellBrand', body) || {}).value || '';
    var area = ($('#sellArea', body) || {}).value || '';
    var sales = Number(($('#sellSales', body) || {}).value || 0);
    var premium = Number(($('#sellPremium', body) || {}).value || 0);
    var phoneEl = $('#sellPhone', body);
    var phone = formatPhone(phoneEl ? phoneEl.value : '');
    if (phoneEl) phoneEl.value = phone;
    var consent = $('#sellConsent', body);
    var err = $('#sellError', body);

    var sellPhoneMsg = phoneProblem(phone);
    var problem = '';
    if (brand.trim().length < 2) problem = '브랜드나 업종을 입력해 주세요.';
    else if (area.trim().length < 2) problem = '지역을 입력해 주세요. (예: 서울 종로구)';
    else if (!(sales > 0)) problem = '월 평균 매출을 만 원 단위로 입력해 주세요.';
    else if (!(premium > 0)) problem = '희망 권리금 금액을 만 원 단위로 입력해 주세요.';
    else if (sellPhoneMsg) problem = sellPhoneMsg;
    else if (!consent || !consent.checked) problem = '연락처 수집·이용에 동의해 주세요.';

    if (problem) {
      if (err) { err.textContent = problem; err.hidden = false; }
      return;
    }
    if (err) err.hidden = true;

    var now = new Date();
    var payload = {
      type: 'sell_request',
      source: 'sell',
      form_version: 'sell-request-v1',
      request_id: 'SELL-' + leadStamp(now) + '-' + String(Math.floor(Math.random() * 9000) + 1000),
      submitted_at: now.toISOString(),
      brand: brand.trim(),
      region: area.trim(),
      phone: phone,
      monthly_sales: '월 ' + manwonLabel(sales),
      key_money: '권리금 ' + manwonLabel(premium),
      area: area.trim(),
      monthly_sales_manwon: Math.round(sales),
      premium_manwon: Math.round(premium),
      contact: { phone: phone, consent: true, consent_at: now.toISOString() },
      page: location.href
    };

    try {
      var list = safeParse(localStorage.getItem(SELL_KEY));
      if (!(list instanceof Array)) list = [];
      list.unshift(payload);
      localStorage.setItem(SELL_KEY, JSON.stringify(list.slice(0, 200)));
    } catch (e2) { /* 무시 */ }

    sendLead(payload);
    $('#sellBody').innerHTML = sellReceiptHTML(payload);
    var scroller = modalScroller($('#sellModal'));
    if (scroller) scroller.scrollTop = 0;
    bindSellBody();
    toast('양도 의뢰가 접수되었습니다.');
  }

  function initSell() {
    $all('[data-open-sell]').forEach(function (btn) {
      btn.addEventListener('click', openSell);
    });
    var sm = $('#sellModal');
    if (sm) $all('[data-close-sell]', sm).forEach(function (el) { el.addEventListener('click', closeSell); });
  }

  /* ---------------- listings ---------------- */
  /* 검색어가 다른 표기여도 통일된 브랜드명으로 찾게 합니다(베스킨라빈스→배스킨라빈스 등). */
  var BRAND_SEARCH_ALIAS = {
    '배스킨라빈스': '베스킨라빈스',
    'BHC치킨': '비어존',
    '텐퍼센트커피': '텐퍼센트'
  };
  function searchBlob(L) {
    var code = codeOf(L);
    var digits = code.replace(/[^0-9]/g, '');
    var bare = String(Number(digits) || digits);
    return [
      code, code.toLowerCase(), 'ap-' + digits, 'ap' + digits, 'ap' + bare,
      'no.' + digits, 'no' + bare, digits,
      L.area, L.area_note, L.category, L.brand, L.brand_note, BRAND_SEARCH_ALIAS[L.brand] || '', storeSizeLabel(L),
      (L.keywords || []).join(' '), L.district
    ].join(' ').toLowerCase();
  }

  /* ---- 조건 태그 칩 (2026-12-28) -----------------------------------------
     첫 화면의 소자본 · 고수익 · 빠른 회수 칩. 기존 검색(q)·지역·업종·예산 필터와 AND 로 묶입니다.
     · 소자본   : 권리금(premium_manwon) > 0 이고 1억 원 이하
     · 고수익   : 월 예상 순수익(profit.avg_manwon) 1,000만 원 이상 — 비어 있는 매물(avg 0, '유선 상담 안내') 제외
     · 빠른 회수: 권리금 > 0, 월 순수익 > 0 이고 권리금 ÷ 월 순수익 <= 20개월 (비어 있는 수익 제외)
     ---------------------------------------------------------------------- */
  function listingPremium(L) {
    var v = Number(L && L.premium_manwon);
    if (isFinite(v) && v > 0) return v;
    return Number(costPartsOf(L).premiumManwon) || 0;
  }
  function listingProfit(L) {
    var v = Number(L && L.profit && L.profit.avg_manwon);
    return (isFinite(v) && v > 0) ? v : 0;
  }
  function matchesCond(L, cond) {
    if (cond == null) cond = state.filters.cond;
    if (!cond) return true;
    var prem = listingPremium(L), prof = listingProfit(L);
    if (cond === 'low') return prem > 0 && prem <= 10000;
    if (cond === 'high') return prof >= 1000;
    if (cond === 'fast') return prem > 0 && prof > 0 && (prem / prof) <= 20;
    return true;
  }
  /* 조건 태그 칩 건수 — 검색·지역·업종·예산은 적용하고 조건 칩만 빼고 세어, 누르기 전에 결과 규모를 보여 줍니다. */
  function condCounts() {
    var f = state.filters;
    var q = String(f.q || '').trim().toLowerCase();
    var tokens = q.split(/\s+/).filter(Boolean);
    var res = { all: 0, low: 0, high: 0, fast: 0 };
    state.listings.forEach(function (L) {
      if (L.visible === false || L.status === 'closed') return;
      if (f.region && L.region !== f.region) return;
      if (f.category && L.category !== f.category) return;
      if (f.budget && budgetBand(costPartsOf(L).premiumManwon) !== f.budget) return;
      if (tokens.length) {
        var blob = searchBlob(L);
        for (var i = 0; i < tokens.length; i++) {
          if (blob.indexOf(tokens[i]) === -1) return;
        }
      }
      res.all++;
      if (matchesCond(L, 'low')) res.low++;
      if (matchesCond(L, 'high')) res.high++;
      if (matchesCond(L, 'fast')) res.fast++;
    });
    return res;
  }

  function filteredListings() {
    var f = state.filters;
    var q = f.q.trim().toLowerCase();
    /* 'AP-005' · 'ap5' · '005' 처럼 고유번호만 적으면 그 점포만 보여준다. */
    var codeQ = normalizeCode(q.replace(/\s+/g, ''));
    if (codeQ) {
      var codeHits = state.listings.filter(function (L) {
        if (L.visible === false || L.status === 'closed') return false;
        if (f.region && L.region !== f.region) return false;
        if (f.category && L.category !== f.category) return false;
        if (f.budget && budgetBand(costPartsOf(L).premiumManwon) !== f.budget) return false;
        if (!matchesCond(L)) return false;
        return codeOf(L) === codeQ;
      });
      if (codeHits.length) return codeHits;
    }
    var intent = operationIntentOf(q);
    var intentWord = /^(풀오토|완전오토|오토|반오토|매니저|위탁|직영|직접|운영|직접운영|반|풀로)$/;
    var tokens = q.split(/\s+/).filter(Boolean).filter(function (w) {
      return !(intent && intentWord.test(w));
    });
    var list = state.listings.filter(function (L) {
      if (L.visible === false || L.status === 'closed') return false;
      if (f.region && L.region !== f.region) return false;
      if (f.category && L.category !== f.category) return false;
      if (f.budget && budgetBand(costPartsOf(L).premiumManwon) !== f.budget) return false;
      if (!matchesCond(L)) return false;
      if (tokens.length) {
        var blob = searchBlob(L);
        for (var i = 0; i < tokens.length; i++) {
          if (blob.indexOf(tokens[i]) === -1) return false;
        }
      }
      return true;
    });
    /* 정렬 드롭다운을 고르면 그 기준으로, 아니면 기존처럼 추천(데이터) 순서로 보여 준다. */
    if (state.sort) {
      list = list.slice().sort(sortComparator(state.sort));
    } else if (intent) {
      list = list.slice().sort(function (a, b) {
        return operationFit(b, intent).score - operationFit(a, intent).score;
      });
    }
    return list;
  }

  /* 정렬 기준: 월순수익·월매출은 높은 순, 권리금은 낮은 순. 같은 값이면 고유번호 순. */
  function sortComparator(key) {
    function valueOf(L) {
      if (key === 'profit') return Number((L.profit && L.profit.avg_manwon) || 0);
      if (key === 'cost') return Number(costPartsOf(L).premiumManwon || 0);
      return Number((L.monthly_sales && L.monthly_sales.avg_manwon) || 0);
    }    var dir = key === 'cost' ? 1 : -1;
    return function (a, b) {
      var d = (valueOf(a) - valueOf(b)) * dir;
      if (d !== 0) return d;
      return codeOf(a) < codeOf(b) ? -1 : 1;
    };
  }

  /* ---- 초기 인수 비용 나눠 보기 (2026-12-01 현율님 확정) --------------------
     카드에는 '권리금'과 '보증금'을 나란히 보여 주고, 합계는 보조 한 줄로
     작게 둡니다. 무권리(권리금 0원)는 0원 옆에 '무권리' 배지를 붙입니다.
     목록의 예산 필터·정렬은 예전처럼 두 금액을 합한 합계 기준입니다. */
  function manwonFromText(text) {
    var s = String(text || '').replace(/[\s,]/g, '');
    var total = 0, m;
    m = s.match(/([0-9.]+)억/);
    if (m) total += parseFloat(m[1]) * 10000;
    m = s.match(/([0-9.]+)만/);
    if (m) total += parseFloat(m[1]);
    return Math.round(total);
  }

  /* ---- 비공개 상세(보증금·월세·평수·층수·지출) ------------------------------
     2026-12-06 — 공개 listings.json 에서 뺐기 때문에, 잠금을 해제한 손님과
     관리자만 Apps Script 비공개 API(DETAIL_ENDPOINT)에서 받아 옵니다.
     받아 온 값은 이 기기 sessionStorage 에 잠시 두고, 잠금을 풀면 지웁니다. */
  function detailCacheRead() {
    try {
      var c = safeParse(sessionStorage.getItem(DETAIL_CACHE_KEY));
      return c && typeof c === 'object' ? c : {};
    } catch (e) { return {}; }
  }

  function detailCacheWrite(map) {
    try { sessionStorage.setItem(DETAIL_CACHE_KEY, JSON.stringify(map)); } catch (e) { /* 무시 */ }
  }

  function detailOf(L) {
    if (!L) return null;
    var id = String(L.id || '');
    if (state.details[id]) return state.details[id];
    var cache = detailCacheRead();
    var d = cache[id] || cache[String(L.code || '').toUpperCase()] || null;
    if (d) state.details[id] = d;
    return d;
  }

  function detailsLoaded(ids) {
    return (ids || []).every(function (id) { return !!state.details[String(id)]; });
  }

  /* 상세를 끝내 받지 못한 매물은 "확인 중"에 머무르지 않고 상담 안내로 넘깁니다. */
  function markDetailsFailed(ids) {
    var changed = false;
    (ids || []).forEach(function (id) {
      id = String(id || '');
      if (!id || state.details[id] || state.detailsFailed[id]) return;
      state.detailsFailed[id] = true;
      changed = true;
    });
    if (changed) refreshOpenModal();
  }

  /* 상세를 한 번에 받아 옵니다. 응답이 오면 열린 모달을 다시 그립니다. */
  function ensureDetails(ids, attempt) {
    attempt = attempt || 0;
    ids = (ids || []).map(function (x) { return String(x || ''); }).filter(Boolean);
    if (!ids.length || !DETAIL_ENDPOINT) return Promise.resolve(false);
    var need = ids.filter(function (id) { return !state.details[id] && !state.detailsFailed[id]; });
    if (!need.length) return Promise.resolve(true);
    var lead = hasLead() ? readLead() : null;
    var phone = lead && lead.contact ? String(lead.contact.phone_digits || lead.contact.phone || '').replace(/[^0-9]/g, '') : '';
    if (!phone) return Promise.resolve(false);
    var body = JSON.stringify({ action: 'getListingDetails', ids: need, phone: phone });
    return fetch(DETAIL_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: body
    }).then(function (res) { return res.text(); }).then(function (t) {
      var j = safeParse(t);
      if (!j || !j.ok || !j.details) {
        /* 내역서 요청 직후에는 접수 저장이 끝나기 전일 수 있어 잠시 뒤 다시 시도합니다. */
        if (j && j.reason === 'no_lead' && attempt < 5) {
          return new Promise(function (resolve) { setTimeout(resolve, 1200); })
            .then(function () { return ensureDetails(ids, attempt + 1); });
        }
        markDetailsFailed(need);
        return false;
      }
      var cache = detailCacheRead();
      Object.keys(j.details).forEach(function (code) {
        var d = j.details[code];
        var lid = String((d && d.id) || '').toLowerCase();
        var L = (state.listings || []).filter(function (x) { return String(x.id) === lid; })[0];
        if (d && L && d.expenses) {
          d.expenses = d.expenses.map(function (ex) { return normalizeExpense(L, ex); });
        }
        if (lid) { state.details[lid] = d; cache[lid] = d; }
        cache[String(code).toUpperCase()] = d;
      });
      detailCacheWrite(cache);
      refreshOpenModal();
      refreshCompareIfOpen();
      return true;
    }).catch(function () { markDetailsFailed(need); return false; });
  }

  function clearDetailCache() {
    state.details = {};
    try { sessionStorage.removeItem(DETAIL_CACHE_KEY); } catch (e) { /* 무시 */ }
  }

  function expensesOf(L) {
    var d = detailOf(L);
    return (d && d.expenses) || L.expenses || [];
  }

  /* listings.json 의 initial_cost.items 에서 권리금을 뽑고,
     점포 예치금은 잠금 해제 후 받아 온 비공개 상세에서만 채웁니다.
     (공개 합계는 권리금과 같으므로 예치금을 합계에서 역산하지 않습니다.) */
  function costPartsOf(L) {
    var deposit = null, premium = null;
    ((L.initial_cost && L.initial_cost.items) || []).forEach(function (it) {
      var label = String(it.label || '');
      if (label.indexOf('예치금') >= 0 || label.indexOf('보증금') >= 0) deposit = it.value;
      else if (label.indexOf('권리금') >= 0 || (label.indexOf('시설') >= 0 && label.indexOf('영업권') >= 0)) premium = it.value;
    });
    var detail = detailOf(L);
    if (deposit === null && detail && detail.deposit_label) deposit = detail.deposit_label;
    var pMan = premium !== null ? manwonFromText(premium) : 0;
    var dMan = deposit !== null ? manwonFromText(deposit) : null;
    return {
      depositLabel: deposit !== null ? deposit : '-',
      premiumLabel: premium !== null ? premium : '-',
      depositManwon: dMan || 0,
      premiumManwon: pMan,
      hasDeposit: dMan !== null,
      noPremium: pMan === 0
    };
  }

  /* 유튜브 쇼츠(30초 매물 영상) — 실제로 발행된 매물에만 shorts_url 이 들어 있습니다.
     링크는 유튜브 쇼츠 주소 형식만 통과시킵니다. */
  function shortsURL(L) {
    var u = String((L && L.shorts_url) || '').trim();
    return /^https:\/\/www\.youtube\.com\/shorts\/[A-Za-z0-9_-]+$/.test(u) ? u : '';
  }

  /* 카드용 비용 블록 — 공개 화면에는 권리금만 표시합니다(2026-12-06).
     보증금·월 임대료 같은 임대 조건은 공개 광고에 싣지 않고, 연락처를 남기고 잠금을
     해제한 손님에게 상세 모달의 '상세 내역'에서만 보여 줍니다. */
  function cardCostHTML(L) {
    var c = costPartsOf(L);
    return '<div class="card-cost is-single">' +
      '<div class="cost-part is-main">' +
        '<span class="cost-label">권리금</span>' +
        '<div class="cost-line"><b class="cost-value">' + esc(c.premiumLabel) + '</b>' +
          (c.noPremium ? '<em class="cost-zero">무권리</em>' : '') + '</div>' +
      '</div>' +
    '</div>';
  }

  function cardHTML(L) {
    var c = costPartsOf(L);
    var spec = storeSizeLabel(L);
    var feature = storeFeatureText(L);
    /* 지역 줄은 '시·도'를 덜어 카드 안에서 한 줄에 들어가게 합니다. */
    var areaShort = String(L.area || '').replace(/^(서울|경기|인천|대전|충남|대구|부산|광주|울산|세종|강원|충북|전북|전남|경북|경남|제주)\s*/, '').trim();
    if (areaShort.length < 3) areaShort = String(L.area || '');
    var regionLine = [areaShort, L.category].filter(Boolean).join(' · ');
    return '' +
      '<article class="listing-card" role="button" tabindex="0" data-id="' + esc(L.id) + '" ' +
        'aria-label="' + esc(L.area + ' ' + L.brand + ' 상세 보기') + '">' +
        cardVisualHTML(L) +
        '<div class="card-body">' +
          '<p class="card-loc">' + esc(regionLine) + '</p>' +
          '<h3 class="card-title">' + esc(L.brand) + '</h3>' +
          (spec || feature ? '<p class="card-note">' + esc([spec, feature].filter(Boolean).join(' · ')) + '</p>' : '') +
          '<div class="card-figures">' +
            '<div class="card-price">' +
              '<span>권리금</span>' +
              '<b>' + esc(c.premiumLabel) + (c.noPremium ? '<em class="cost-zero">무권리</em>' : '') + '</b>' +
            '</div>' +
            '<div class="card-metrics">' +
              '<div><span>월 순수익</span><b>' + esc(L.profit.label.replace(/^월\s*(약\s*)?/, '')) + '</b></div>' +
              '<div><span>월 매출</span><b>' + esc(L.monthly_sales.label.replace('월 평균 ', '')) + '</b></div>' +
            '</div>' +
          '</div>' +
          '<div class="card-footer">' +
            compareButtonHTML(L) +
          '</div>' +
        '</div>' +
      '</article>';
  }

  /* 카드 상단 — 브랜드 공식 매장 사진. 사진 위에는 고유번호와 작은 참고 이미지 캡션만 남깁니다. */
  function cardVisualHTML(L) {
    var photo = brandPhotoSrc(L.brand, codeOf(L));
    var code = '<span class="card-code">No. ' + esc(codeOf(L)) + '</span>';
    return '<div class="card-visual' + (photo ? ' is-photo' : '') + '" data-brand="' + esc(L.brand) + '">' +
      (photo
        ? '<img class="card-photo" src="' + esc(photo) + '" alt="' + esc(L.brand) + ' 매장 참고 이미지" ' +
            'width="1000" height="625" loading="lazy" decoding="async" />' +
          '<span class="card-scrim" aria-hidden="true"></span>' +
          code +
          '<span class="card-photo-note">브랜드 참고 이미지</span>'
        : '<span class="card-brand">' + esc(L.brand) + '</span>' + code) +
    '</div>';
  }

  function isSample(L) {
    return !L.status || L.status === 'sample';
  }

  function shortName(district) {
    return String(district || '').replace(/\s/g, '').slice(0, 2);
  }

  function renderListings() {
    var grid = $('#listingGrid');
    var empty = $('#emptyState');
    var count = $('#listingCount');
    var items = filteredListings();
    var shown = items.slice(0, state.limit);
    grid.innerHTML = shown.map(cardHTML).join('');
    if (count) count.textContent = String(items.length);
    if (empty) empty.hidden = items.length !== 0;
    /* 빈 상태에서는 빈 상태 안의 배너만 보이게 하고, 목록 아래 상시 배너는 숨깁니다. */
    var alertBanner = $('#alertBanner');
    if (alertBanner) alertBanner.hidden = items.length === 0;
    renderListMore(items, shown);

    var hint = $('#filterHint');
    if (hint) {
      var intent = operationIntentOf(state.filters.q);
      hint.hidden = !intent;
      if (intent) {
        hint.innerHTML = '<b>' + esc(intent) + '</b> 계획으로 찾으셨습니다. 점포마다 운영 형태를 표시하지는 않고, ' +
          '매출 규모 · 인건비 비중 · 매장 규모를 보고 그 계획이 통할 점포부터 보여드립니다.';
      }
    }
    syncCondChips();
  }

  /* 목록 맨 위로 이동 — 상단 고정 헤더 높이만큼 띄워서 검색칸이 헤더에 가리지 않게 합니다. */
  function scrollToListings() {
    var anchor = document.getElementById('listings') || document.getElementById('listingGrid');
    if (!anchor) return;
    var header = document.querySelector('header.site-header');
    var gap = 14;
    var offset = (header ? header.getBoundingClientRect().height : 67) + gap;
    var top = window.pageYOffset + anchor.getBoundingClientRect().top - offset;
    try { window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' }); }
    catch (e) { window.scrollTo(0, Math.max(0, top)); }
  }

  /* 목록 아래 '전체 매물 더보기 / 모두 펼치기' 버튼과 표시 범위 안내 */
  function renderListMore(items, shown) {
    var countLine = $('#listBarCount');
    var box = $('#listingMore');
    var btn = $('#listingMoreBtn');
    var note = $('#listingMoreNote');
    var rest = Math.max(0, items.length - shown.length);
    if (countLine) {
      countLine.innerHTML = items.length
        ? '<span id="listBarRange">1–' + shown.length + '</span>번째 매물 표시 · 전체 <b id="listBarTotal">' + items.length + '</b>곳'
        : '표시할 매물 없음';
    }
    if (box) box.hidden = rest <= 0;
    if (btn) btn.textContent = '전체 매물 더보기 (+' + Math.min(LIST_PAGE, rest) + '곳)';
    if (note) note.textContent = rest > 0 ? '지금 ' + shown.length + '곳 표시 · 남은 ' + rest + '곳' : '';
  }

  function initListMore() {
    var btn = $('#listingMoreBtn');
    var all = $('#listingAllBtn');
    if (btn) btn.addEventListener('click', function () {
      state.limit += LIST_PAGE;
      renderListings();
    });
    if (all) all.addEventListener('click', function () {
      state.limit = 100000;
      renderListings();
    });
  }

  function initListingFilters() {
    var heroForm = $('#heroSearchForm');
    var heroSearch = $('#heroSearchInput');
    var heroResults = $('#heroSearchResults');
    var search = $('#searchInput');
    var region = $('#filterRegion');
    var category = $('#filterCategory');
    var budget = $('#filterBudget');
    var reset = $('#filterReset');

    function heroSearchMatches(rawQ) {
      var q = String(rawQ || '').trim().toLowerCase();
      if (!q) return [];
      var codeQ = normalizeCode(q.replace(/\s+/g, ''));
      if (codeQ) {
        var codeHits = state.listings.filter(function (L) {
          return L.visible !== false && L.status !== 'closed' && codeOf(L) === codeQ;
        });
        if (codeHits.length) return codeHits;
      }
      var intent = operationIntentOf(q);
      var intentWord = /^(풀오토|완전오토|오토|반오토|매니저|위탁|직영|직접|운영|직접운영|반|풀로)$/;
      var tokens = q.split(/\s+/).filter(Boolean).filter(function (w) {
        return !(intent && intentWord.test(w));
      });
      var list = state.listings.filter(function (L) {
        if (L.visible === false || L.status === 'closed') return false;
        if (tokens.length) {
          var blob = searchBlob(L);
          for (var i = 0; i < tokens.length; i++) {
            if (blob.indexOf(tokens[i]) === -1) return false;
          }
        }
        return true;
      });
      if (intent) {
        list = list.slice().sort(function (a, b) {
          return operationFit(b, intent).score - operationFit(a, intent).score;
        });
      }
      return list;
    }

    function renderHeroResults(rawQ) {
      if (!heroResults) return;
      var q = String(rawQ || '').trim();
      if (!q) {
        heroResults.hidden = true;
        heroResults.innerHTML = '';
        return;
      }
      var hits = heroSearchMatches(q);
      var html = '<div class="hero-sr-head">' +
        '<span>“<b>' + esc(q) + '</b>” 매물 <b>' + hits.length + '</b>건</span>' +
        (hits.length ? '<button type="button" class="hero-sr-all">전체 목록으로 보기 ↓</button>' : '') +
        '</div>';
      if (!hits.length) {
        html += '<div class="hero-sr-empty">일치하는 매물이 없습니다. 다른 지역이나 브랜드로 입력해 보세요.</div>';
      } else {
        html += '<div class="hero-sr-list">';
        var shown = hits.slice(0, 15);
        for (var i = 0; i < shown.length; i++) {
          var L = shown[i];
          var parts = [];
          if (L.initial_cost) {
            var pc = costPartsOf(L);
            parts.push(pc.noPremium ? '무권리' : '권리금 ' + pc.premiumLabel);
          }
          if (L.monthly_sales && L.monthly_sales.label) parts.push('월매출 ' + String(L.monthly_sales.label).replace('월 평균 ', ''));
          if (L.profit && L.profit.label) parts.push('순수익 ' + String(L.profit.label).replace(/^월\s*/, ''));
          html += '<button type="button" class="hero-sr-item" data-id="' + esc(L.id) + '">' +
            '<div class="hero-sr-title"><span class="hero-sr-code">' + esc(codeOf(L)) + '</span><span>' + esc(L.brand) + (L.area ? ' · ' + esc(L.area) : '') + '</span></div>' +
            (parts.length ? '<div class="hero-sr-meta">' + esc(parts.join(' · ')) + '</div>' : '') +
            '</button>';
        }
        html += '</div>';
      }
      heroResults.innerHTML = html;
      heroResults.hidden = false;
    }

    if (heroSearch) {
      var ht = null;
      heroSearch.addEventListener('input', function () {
        clearTimeout(ht);
        var v = heroSearch.value;
        if (search) search.value = v;
        renderHeroResults(v);
        ht = setTimeout(function () { state.filters.q = v; state.limit = LIST_PAGE; renderListings(); }, 120);
      });
      heroSearch.addEventListener('focus', function () {
        if (heroSearch.value.trim()) renderHeroResults(heroSearch.value);
      });
    }
    if (heroResults) {
      heroResults.addEventListener('click', function (e) {
        var allBtn = e.target.closest('.hero-sr-all');
        if (allBtn) {
          heroResults.hidden = true;
          scrollToListings();
          return;
        }
        var item = e.target.closest('.hero-sr-item');
        if (item) {
          var id = item.getAttribute('data-id');
          var L = state.listings.filter(function (x) { return x.id === id; })[0];
          if (L) {
            heroResults.hidden = true;
            openModal(L, 'detail');
          }
        }
      });
    }
    document.addEventListener('click', function (e) {
      if (heroResults && !heroResults.hidden && !e.target.closest('.hero-search-wrap')) {
        heroResults.hidden = true;
      }
    });
    if (heroForm) {
      heroForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var v = heroSearch ? heroSearch.value : '';
        if (search) search.value = v;
        state.filters.q = v;
        state.limit = LIST_PAGE;
        renderListings();
        if (heroResults) heroResults.hidden = true;
        scrollToListings();
      });
    }
    if (search) {
      var t = null;
      search.addEventListener('input', function () {
        clearTimeout(t);
        var v = search.value;
        if (heroSearch) heroSearch.value = v;
        t = setTimeout(function () { state.filters.q = v; state.limit = LIST_PAGE; renderListings(); }, 120);
      });
    }
    var sort = $('#filterSort');
    if (sort) sort.addEventListener('change', function () {
      state.sort = sort.value;
      state.limit = LIST_PAGE;
      renderListings();
    });
    if (region) region.addEventListener('change', function () {
      state.filters.region = region.value;
      if (region.value) state.filters.metro = false;
      state.limit = LIST_PAGE;
      renderListings();
    });
    if (category) category.addEventListener('change', function () { state.filters.category = category.value; state.limit = LIST_PAGE; renderListings(); });
    if (budget) budget.addEventListener('change', function () { state.filters.budget = budget.value; state.limit = LIST_PAGE; renderListings(); });
    function resetFilters() {
      state.filters = { q: '', region: '', category: '', budget: '', cond: '', metro: false, profitMin: 0 };
      state.sort = '';
      state.limit = LIST_PAGE;
      if (sort) sort.value = '';
      if (heroSearch) heroSearch.value = '';
      if (search) search.value = '';
      if (region) region.value = '';
      if (category) category.value = '';
      if (budget) budget.value = '';
      renderListings();
    }
    if (reset) reset.addEventListener('click', resetFilters);
    var emptyReset = $('#emptyReset');
    if (emptyReset) emptyReset.addEventListener('click', function () {
      resetFilters();
      scrollToListings();
    });

    var grid = $('#listingGrid');
    function openFromCard(el) {
      var id = el && el.getAttribute('data-id');
      var L = state.listings.filter(function (x) { return x.id === id; })[0];
      if (L) openModal(L, 'detail');
    }
    grid.addEventListener('click', function (e) {
      var cmp = e.target.closest('[data-compare]');
      if (cmp) { e.preventDefault(); e.stopPropagation(); toggleCompare(cmp.getAttribute('data-compare')); return; }
      var card = e.target.closest('.listing-card');
      if (card) openFromCard(card);
    });
    grid.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      if (e.target.closest('[data-compare]')) return;
      var card = e.target.closest('.listing-card');
      if (card) { e.preventDefault(); openFromCard(card); }
    });
  }

  /* ---------------- 추천 운영 매물 (자동 순환) ----------------
     4.5초마다 한 장씩 천천히 넘어갑니다. 마우스를 올리거나 손으로 만지면 멈추고,
     ‹ ❚❚ › 버튼으로 직접 넘기거나 자동 넘김을 멈출 수 있습니다. */
  var recoTimer = null;
  var recoHold = false;      /* 마우스 올림·터치 중 */
  var recoPaused = false;    /* 사용자가 일시정지 버튼을 누른 상태 */

  function recoCardHTML(L) {
    return cardHTML(L).replace('class="listing-card"', 'class="listing-card reco-card"');
  }

  function renderReco() {
    var track = $('#recoTrack');
    if (!track) return;
    var byCode = {};
    (state.listings || []).forEach(function (L) {
      var c = codeOf(L);
      if (c) byCode[c] = L;
    });
    var items = recoCodes().map(function (c) { return byCode[c]; }).filter(Boolean);
    track.innerHTML = items.map(recoCardHTML).join('');
    track.scrollLeft = 0;
    startRecoAuto();
  }

  function recoStep(track) {
    var first = track.querySelector('.reco-card');
    if (!first) return track.clientWidth;
    var cs = window.getComputedStyle(track);
    var gap = parseFloat(cs.columnGap || cs.gap || '16');
    if (!isFinite(gap)) gap = 16;
    return first.getBoundingClientRect().width + gap;
  }

  function recoMove(dir) {
    var track = $('#recoTrack');
    if (!track) return;
    var step = recoStep(track);
    var max = Math.max(0, track.scrollWidth - track.clientWidth - 2);
    var next = track.scrollLeft + step * dir;
    if (dir > 0 && track.scrollLeft >= max - 4) next = 0;      /* 끝이면 처음으로 */
    if (dir < 0 && track.scrollLeft <= 4) next = max;          /* 처음이면 끝으로 */
    next = Math.max(0, Math.min(next, max));
    try { track.scrollTo({ left: next, behavior: 'smooth' }); }
    catch (e) { track.scrollLeft = next; }
  }

  function stopRecoAuto() {
    if (recoTimer) { clearInterval(recoTimer); recoTimer = null; }
  }

  function startRecoAuto() {
    stopRecoAuto();
    if (recoPaused) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    recoTimer = setInterval(function () {
      if (document.hidden || recoHold || recoPaused) return;
      recoMove(1);
    }, 4500);
  }

  function initReco() {
    var track = $('#recoTrack');
    if (!track) return;
    var prev = $('#recoPrev');
    var next = $('#recoNext');
    var play = $('#recoPlay');

    if (prev) prev.addEventListener('click', function () { recoMove(-1); });
    if (next) next.addEventListener('click', function () { recoMove(1); });
    if (play) play.addEventListener('click', function () {
      recoPaused = !recoPaused;
      play.setAttribute('aria-pressed', recoPaused ? 'true' : 'false');
      play.setAttribute('aria-label', recoPaused ? '자동 넘김 시작' : '자동 넘김 멈춤');
      play.innerHTML = '<span aria-hidden="true">' + (recoPaused ? '\u25B6' : '\u275A\u275A') + '</span>';
      if (recoPaused) stopRecoAuto(); else startRecoAuto();
    });

    /* 마우스를 올리거나 포커스·터치가 들어오면 바로 멈춥니다. */
    if (window.matchMedia && window.matchMedia('(hover: hover)').matches) {
      track.addEventListener('mouseenter', function () { recoHold = true; });
      track.addEventListener('mouseleave', function () { recoHold = false; });
    }
    track.addEventListener('focusin', function () { recoHold = true; });
    track.addEventListener('focusout', function () { recoHold = false; });
    track.addEventListener('touchstart', function () { recoHold = true; }, { passive: true });
    track.addEventListener('touchend', function () {
      setTimeout(function () { recoHold = false; }, 6000);
    }, { passive: true });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stopRecoAuto(); else startRecoAuto();
    });

    track.addEventListener('click', function (e) {
      var card = e.target.closest('.reco-card');
      if (!card) return;
      var L = state.listings.filter(function (x) { return x.id === card.getAttribute('data-id'); })[0];
      if (L) openModal(L, 'detail');
    });
    track.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var card = e.target.closest('.reco-card');
      if (!card) return;
      e.preventDefault();
      var L = state.listings.filter(function (x) { return x.id === card.getAttribute('data-id'); })[0];
      if (L) openModal(L, 'detail');
    });

    /* 월요일 00:00 KST 를 넘기면 새로고치지 않아도 이번 주 6곳으로 바뀝니다. */
    var shownWeek = recoWeekIndex();
    setInterval(function () {
      var w = recoWeekIndex();
      if (w === shownWeek) return;
      shownWeek = w;
      renderReco();
    }, 300000);
  }

  /* ---------------- PC 우측 전담 컨설턴트 카드 ----------------
     넓은 화면에서는 펼친 카드, 좁은 PC 화면에서는 프로필 동그라미로 최소화해
     매물 카드를 가리지 않습니다. 접기·펼치기는 버튼으로 직접 바꿉니다. */
  function initConsultFloat() {
    var box = $('#consultFloat');
    if (!box) return;
    var collapse = $('#consultMin');
    var expand = $('#consultMini');
    var manual = false;
    function setMin(min) {
      box.classList.toggle('is-min', min);
      if (collapse) collapse.setAttribute('aria-expanded', min ? 'false' : 'true');
    }
    if (collapse) collapse.addEventListener('click', function () { manual = true; setMin(true); });
    if (expand) expand.addEventListener('click', function () { manual = true; setMin(false); });
    function applyDefault() {
      if (manual) return;
      setMin(window.innerWidth < 1560);
    }
    applyDefault();
    window.addEventListener('resize', applyDefault);
  }

  /* ---------------- modal ---------------- */
  var modal = null;

  /* 접수 직후 회신 기준(2026-12-31 · 실험 1) — 과장·허위 약속 금지: '보통'·'순서대로'. */
  var REPLY_STD_TEXT = '평일·주말 09:00~21:00 상담 · 보통 1시간 내 회신해 드립니다';

  /* 모달 아래 고정 띠에 들어가는 담당자 안내 (프로필 · 상담 가능 시간) */
  var MODAL_HOURS = '<div class="modal-consultant">' +
      '<img src="assets/consultant-hyun.jpg" alt="" width="76" height="76" loading="lazy" />' +
      '<div><b>에이피파트너 김현율 팀장</b>' +
        '<span>평일·주말 09:00~21:00 상담 · 보통 1시간 내 회신</span></div>' +
      '<a href="' + PHONE_TEL + '">010-2885-5553</a>' +
    '</div>';

  /* 문자 원탭 — 담당자 번호가 매물에 따로 있으면 그 번호로, 없으면 대표 번호로.
     본문에는 매물번호·브랜드를 넣어 점주가 보낸 문자를 바로 알 수 있게 합니다. */
  function listingOwnerPhone(L) {
    var owner = ownerOfListing(L);
    var digits = String((owner && owner.phone) || '').replace(/[^0-9]/g, '');
    return digits || '01028855553';
  }

  function listingSmsBody(L) {
    return '[' + codeOf(L) + '] ' + ((L && L.brand) || '') + ' ' + ((L && L.area) || '') + ' 상세 내역서 요청';
  }

  function listingSmsHref(L) {
    return 'sms:' + listingOwnerPhone(L) + '?body=' + encodeURIComponent(listingSmsBody(L).replace(/\s+/g, ' ').trim());
  }

  /* PC처럼 문자 앱이 없는 기기에서는 본문을 복사해 붙여 넣도록 안내합니다. */
  function isMobileUA() {
    try { return /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent || ''); } catch (e) { return false; }
  }

  /* 2026-12-30 — 오후 12~18시(KST) 카톡 보조 유도 · 유입 5종 → 핵심 10종 브리징.
     · 전화 버튼(1.6fr)은 그대로 메인 비중을 유지하고, 오후에만 카톡 버튼을 강조합니다.
     · 유입 5종(엽떡·설빙·크린토피아·편의점·버거킹) 매물 상세에 같은 예산대 핵심 10종 공개 매물 2곳을 안내합니다(중립 문구). */
  var CORE_CLOSING_BRANDS = ['메가커피', '투썸플레이스', '컴포즈커피', '우지커피', '배스킨라빈스', '롯데리아', '맘스터치', '파리바게뜨', '서브웨이', '빽다방'];
  var FUNNEL_BAIT_BRANDS = ['동대문엽기떡볶이', '설빙', '크린토피아', '크린토피아코인워시', '버거킹', 'CU', 'GS25', '세븐일레븐', '이마트24'];
  function isKstAfternoon(nowMs) {
    var h = new Date((typeof nowMs === 'number' ? nowMs : Date.now()) + RECO_KST_OFFSET).getUTCHours();
    return h >= 12 && h < 18;
  }
  function isFunnelBaitBrand(brand) {
    return FUNNEL_BAIT_BRANDS.indexOf(String(brand || '')) !== -1;
  }
  function detailPmHintText() {
    return isKstAfternoon()
      ? ('오후 12~6시에는 카톡으로 남겨 주시면 확인하는 대로 바로 답장드립니다 · 카카오톡 ' + KAKAO_ID)
      : '오전에는 전화 상담이 가장 빠릅니다 · 010-2885-5553';
  }
  function bridgeRecoListings(L, limit) {
    limit = limit || 2;
    var base = costPartsOf(L).premiumManwon || 0;
    var pool = (state.listings || []).filter(function (x) {
      return x && x.visible !== false && x.status !== 'closed' && CORE_CLOSING_BRANDS.indexOf(x.brand) !== -1;
    });
    function sameRank(x) {
      if (L.district && x.district === L.district) return 0;
      if (L.region && x.region === L.region) return 1;
      return 2;
    }
    pool.sort(function (a, b) {
      var da = Math.abs((costPartsOf(a).premiumManwon || 0) - base);
      var db = Math.abs((costPartsOf(b).premiumManwon || 0) - base);
      if (da !== db) return da - db;
      var sa = sameRank(a), sb = sameRank(b);
      if (sa !== sb) return sa - sb;
      var pa = (a.profit && a.profit.avg_manwon) || 0, pb = (b.profit && b.profit.avg_manwon) || 0;
      if (pa !== pb) return pb - pa;
      return String(codeOf(a)).localeCompare(String(codeOf(b)));
    });
    return pool.slice(0, limit);
  }
  function bridgeRecoHTML(x) {
    var c = costPartsOf(x);
    return '<button type="button" class="closed-rec" data-bridge-open="' + esc(x.id) + '">' +
        '<span class="closed-rec-body">' +
          '<span class="closed-rec-top"><span class="closed-rec-why">비슷한 예산</span>' +
            '<span class="closed-rec-code">No. ' + esc(codeOf(x)) + '</span></span>' +
          '<b>' + esc(x.brand) + ' · ' + esc(x.district || x.region) + '</b>' +
          '<em>' + esc(x.area) + '</em>' +
        '</span>' +
        '<span class="closed-rec-meta">' + (c.noPremium ? '무권리' : esc(c.premiumLabel)) +
          '<em>' + esc(x.profit && x.profit.label ? x.profit.label : '') + '</em></span>' +
        '<span class="closed-rec-go" aria-hidden="true">›</span>' +
      '</button>';
  }
  function bridgeSectionHTML(L) {
    if (!isFunnelBaitBrand(L.brand)) return '';
    var recos = bridgeRecoListings(L, 2);
    if (!recos.length) return '';
    return '<section class="modal-section bridge-sec" data-bridge="1">' +
        '<h4>비슷한 예산·순수익으로 함께 비교할 수 있는 추천 매물</h4>' +
        '<p class="section-mini">같은 예산대로 인수할 수 있는 공개 매장 2곳을 골랐습니다. 누르면 상세 안내가 열립니다.</p>' +
        '<div class="closed-rec-list">' + recos.map(bridgeRecoHTML).join('') + '</div>' +
      '</section>';
  }

  /* 모바일(≤768px) 상세 뷰 하단 고정 바(1줄 · 전화 우선).
     전화번호는 매물 담당 컨설턴트 번호 → 없으면 대표 번호(기존 문자·상담 로직 그대로). */
  function updateDetailBar(L) {
    var bar = $('#detailBar');
    if (!bar) return;
    if (!L) { bar.hidden = true; bar.removeAttribute('data-pm'); return; }
    var call = $('#detailBarCall', bar);
    var phoneText = formatPhone(listingOwnerPhone(L));
    if (call) {
      call.setAttribute('href', 'tel:' + phoneText);
      call.setAttribute('aria-label', '전화 상담 ' + phoneText);
    }
    /* 오후 12~18시(KST)에만 data-pm="1" — 카톡 버튼 강조·한 줄 안내 표시(전화 비율 1.6fr 유지). */
    if (isKstAfternoon()) bar.setAttribute('data-pm', '1');
    else bar.removeAttribute('data-pm');
    bar.hidden = false;
  }

  /* 담당자 한 줄(프로필·상담 시간 · 오른쪽에 '비교 담기') — PC 하단 띠와 모바일 본문 안에서 함께 씁니다. */
  function modalConsultHTML(L, unlocked) {
    var on = inCompare(L.id);
    var owner = ownerOfListing(L);
    var isPrimary = !owner || !owner.id || String(owner.id).toLowerCase() === OWNER_DEFAULT.id;
    var head;
    if (isPrimary) {
      head = '<img src="assets/consultant-hyun.jpg" alt="" width="30" height="30" loading="lazy" />' +
        '<p class="modal-consult-text">' +
          '<b>에이피파트너 김현율 팀장</b>' +
          '<span class="sep" aria-hidden="true">·</span>' +
          '<span>평일·주말 09:00~21:00</span>' +
        '</p>';
    } else {
      /* 팀원 담당 매물 — 공개 화면에 기존 팀원 매물 규칙대로 담당자명·상담번호를 보여 줍니다. */
      var nm = String(owner.name || '담당자');
      var ph = String(owner.phone || '');
      head = '<span class="modal-consult-initial" aria-hidden="true">' + esc(nm.slice(-2)) + '</span>' +
        '<p class="modal-consult-text">' +
          '<b>에이피파트너 ' + esc(nm) + ' 컨설턴트</b>' +
          (ph ? '<span class="sep" aria-hidden="true">·</span><span>' + esc(ph) + '</span>' : '') +
        '</p>';
    }
    return '<div class="modal-consult">' + head +
        '<div class="modal-consult-links">' +
          (unlocked ? '<button type="button" class="modal-link" data-view-lead>내 입력 정보</button>' : '') +
          '<button type="button" class="modal-link' + (on ? ' is-on' : '') + '"' +
            ' data-compare="' + esc(L.id) + '" aria-pressed="' + (on ? 'true' : 'false') + '"' +
            (on ? ' title="비교에서 빼기"' : '') + '>' + (on ? '✓ 비교 담김' : '비교 담기') + '</button>' +
        '</div>' +
      '</div>';
  }

  /* 상세 모달 아래 고정 띠 — 담당자 한 줄(오른쪽에 작은 '비교 담기') · 메인 2버튼 · 문자 보조 링크.
     버튼을 두 개로 줄이고 전화번호는 본문 한 곳에서만 보이게 해, 광고처럼 보이지 않게 합니다.
     모바일(≤768px)에서는 이 띠를 숨기고 1줄 고정 바(#detailBar)만 쓰며, 담당자·비교 담기 줄은
     본문 안(.modal-consult-inline)으로 옮겨 보여 줍니다. */
  function modalFootDetailHTML(L, unlocked) {
    return modalConsultHTML(L, unlocked) +
      '<div class="modal-cta-row">' +
        '<a class="btn btn-navy" href="tel:' + esc(listingOwnerPhone(L)) + '"><span class="emo" aria-hidden="true">📞</span> 전화 상담</a>' +
        '<button class="btn btn-gold" type="button" data-request="' + esc(L.id) + '"><span class="emo" aria-hidden="true">📋</span> 내역서 요청</button>' +
      '</div>' +
      '<p class="modal-kakao-line modal-sms-line">' + (isKstAfternoon() ? '오후엔 카톡이 더 빠릅니다 · ' : '전화가 부담스러우시면 · ') +
        '<button class="modal-link" type="button" data-copy-kakao>카톡 상담</button> · ' +
        '<a class="modal-link" href="' + esc(listingSmsHref(L)) + '" data-sms-listing="' + esc(codeOf(L)) + '">문자 바로 보내기</a></p>';
  }

  /* 모달 골격 — 위(제목) · 가운데(스크롤) · 아래(고정 버튼). */
  function modalShell(hero, content, foot) {
    return hero +
      '<div class="modal-scroll"><div class="modal-content">' + content + '</div></div>' +
      (foot ? '<div class="modal-foot">' + foot + '</div>' : '');
  }

  function modalScroller(root) {
    if (!root) return null;
    return $('.modal-scroll', root) || $('.modal-panel', root) || root;
  }

  function detailSectionsHTML(L) {
    var detail = detailOf(L);
    var detailFailed = !detail && !!state.detailsFailed[String((L && L.id) || '')];
    var cost = costPartsOf(L);
    var costRows = [];
    if (detail && detail.deposit_label) {
      costRows.push('<div><span>점포 예치금</span><b>' + esc(detail.deposit_label) + '</b></div>');
    }
    costRows.push('<div><span>권리금</span><b>' + esc(cost.premiumLabel) + '</b></div>');
    var totalLabel = (detail && detail.initial_cost_full && detail.initial_cost_full.label)
      ? detail.initial_cost_full.label
      : '';
    var costItems = costRows.join('');
    var expenses = expensesOf(L);
    var bars;
    if (expenses.length) {
      bars = expenses.map(function (ex) {
      var pct = expensePct(L, ex);
      var width = Math.min(100, (pct[1] || 0) / 40 * 100);
      var money = expenseAmountText(L, ex);
      var pctLine = '매출의 ' + pctRangeText(pct) + '%';
      var head, share;
      if (ex.unit === 'pct') {
        /* 재료비: % + (약 OOO만 원) */
        head = pctLine + ' <em>(' + money + ')</em>';
        share = '';
      } else {
        /* 인건비·고정비·기타잡비: 금액 중심 */
        head = money;
        share = pctLine;
      }
      return '' +
        '<div class="bar-row">' +
          '<div class="bar-head"><strong>' + expenseLabelHTML(ex.label) + '</strong><span>' + head + '</span></div>' +
          '<div class="bar-track"><span class="bar-fill" style="width:' + width.toFixed(1) + '%"></span></div>' +
          (share ? '<span class="bar-share">' + share + '</span>' : '') +
        '</div>';
      }).join('');
    } else if (detailFailed) {
      /* 상세를 받아 오지 못했을 때도 "확인 중"에 머무르지 않게 상담 안내로 넘깁니다. */
      bars = consultExpenseHTML(L, '세부 지출 내역을 지금 바로 불러오지 못했습니다. 상담으로 바로 정리해 드립니다.');
    } else if (detail) {
      /* 상세는 있으나 항목별 지출 데이터가 비어 있는 매물(2026-12-07 기준 155곳 중 121곳). */
      bars = consultExpenseHTML(L,
        '매장별 정확한 원가·인건비·임대 조건은 전화나 문자로 문의하시면 바로 설명해 드립니다.',
        '점주님 요청에 따라 세부 지출 내역은 유선 상담으로만 안내해 드립니다');
    } else {
      bars = '<p class="section-mini">임대 조건과 세부 지출을 불러오는 중입니다. 잠시 후 다시 표시됩니다.</p>';
    }
    var points = (L.points || []).map(function (p) { return '<li>' + esc(publicPointText(p)) + '</li>'; }).join('');
    var deals = (L.private_deals || []).map(function (d) {
      return '<div class="private-deal"><div><strong>' + esc(d.label) + '</strong><span>' + esc(d.detail) + '</span></div><span class="pill">비공개</span></div>';
    }).join('');

    return '' +
      (storeSpecRaw(L) ? '<p class="modal-spec-line"><b>매장 규모</b> ' + esc(storeSpecRaw(L)) + '</p>' : '') +
      '<section class="modal-section">' +
        '<h4>초기 인수 비용 구성</h4>' +
        '<p class="section-mini">권리금과 점포 예치금·점포 사용 조건을 나누어 안내합니다. 목록의 예산 필터와 정렬은 권리금 기준입니다.</p>' +
        '<div class="cost-list">' + costItems +
          (totalLabel ? '<div class="cost-total"><span>초기 인수 비용 합계</span><b>' + esc(totalLabel) + '</b></div>' : '') +
        '</div>' +
      '</section>' +
      '<section class="modal-section">' +
        '<h4>월 지출 요약</h4>' +
        '<p class="section-mini">재료비는 매출 대비 비율로, 인건비·매장 고정비·기타잡비는 월 금액으로 표시합니다. 세부 항목과 원자료는 상담에서 공개됩니다.</p>' +
        bars +
        '<div class="expense-total"><span>예상 순수익 (' + esc(L.profit.note) + ')</span><b>' + esc(L.profit.label) + '</b></div>' +
      '</section>' +
      '<section class="modal-section">' +
        '<h4>확인 포인트</h4>' +
        '<ul class="check-list">' + points + '</ul>' +
        (L.check_note ? '<p class="check-note"><b>확인할 점</b><br />' + esc(L.check_note) + '</p>' : '') +
      '</section>' +
      '<section class="modal-section">' +
        '<h4>계약 전 리스크 체크리스트</h4>' +
        '<p class="section-mini">계약서에 서명하기 전에 이 네 가지는 직접 확인하세요. 확인한 자료는 날짜와 함께 남겨 두면 나중에 조건이 달라졌을 때 근거가 됩니다.</p>' +
        '<ul class="check-list risk-list">' +
          '<li><b>포스·카드 매출 직접 대조</b><br />점주가 정리한 매출 요약이 아니라 포스 결제 내역과 카드사 정산 내역을 같은 기간으로 맞춰 직접 대조합니다. 취소·환불과 배달앱 정산이 어떻게 잡혀 있는지도 함께 봅니다.</li>' +
          '<li><b>순수익 계산에서 빠진 비용 확인</b><br />점포 사용료·관리비·공과금, 인건비(점주 본인 몫 포함 여부), 재료비, 배달 수수료, 본사 로열티·가맹비가 어디까지 반영됐는지 항목별로 확인합니다.</li>' +
          '<li><b>점포 예치금·점포 사용료 기준 시점</b><br />두 금액이 어느 시점 기준인지, 인수 뒤 인상되거나 재계약 때 조건이 바뀌는지 확인합니다.</li>' +
          '<li><b>계약 조건·실제 운영 범위 미확인 항목 점검</b><br />권리금에 포함되는 집기 목록, 본사 승계 조건, 직원 승계와 근무 조건, 영업 허가 형태, 잔여 계약 기간처럼 아직 확인하지 못한 항목을 적어 두고 계약 전에 하나씩 확인합니다.</li>' +
        '</ul>' +
      '</section>' +
      (deals ? '<section class="modal-section"><h4>상담 시 추가 안내</h4><div class="private-list">' + deals + '</div></section>' : '');
  }

  /* 세부 지출 데이터가 비어 있는 매물의 안내 — "불러오는 중"이 무한히 돌지 않도록
     상담으로 바로 정리해 드린다는 안내와 전화·문자 버튼을 보여 줍니다. */
  function consultExpenseHTML(L, desc, title) {
    return '<div class="expense-empty">' +
        '<p class="expense-empty-title">' + esc(title || '이 점포의 세부 지출 내역은 상담 시 바로 정리해 드립니다') + '</p>' +
        '<p class="expense-empty-desc">' + esc(desc || '점주 제시 자료와 임대 조건을 함께 정리해 문자·전화로 보내 드립니다.') + '</p>' +
        '<div class="expense-empty-actions">' +
          '<a class="btn btn-navy" href="' + PHONE_TEL + '"><span class="emo" aria-hidden="true">📞</span> 전화 상담</a>' +
          '<a class="btn btn-gold" href="' + esc(listingSmsHref(L)) + '" data-sms-listing="' + esc(codeOf(L)) + '"><span class="emo" aria-hidden="true">✉️</span> 문자로 요청</a>' +
        '</div>' +
      '</div>';
  }

  /* 잠금 전 모달 본문 — 실제 금액·보증금·세부 지출은 그리지 않고,
     어떤 내역이 열리는지만 보여 주는 미리보기입니다. */
  function lockedSectionsHTML(L) {
    var c = costPartsOf(L);
    var skel = '<div class="lock-skel" aria-hidden="true"><span></span><span></span><span></span></div>';
    return '' +
      '<section class="modal-section">' +
        '<h4>권리금과 임대 조건</h4>' +
        '<p class="section-mini">권리금 외 임대 조건과 세부 비용은 입력 후 열립니다.</p>' +
        '<div class="cost-list">' +
          '<div><span>권리금</span><b>' + esc(c.premiumLabel) + (c.noPremium ? ' (무권리)' : '') + '</b></div>' +
          '<div><span>임대 조건</span><b>입력 후 공개</b></div>' +
          '<div><span>세부 지출 항목</span><b>입력 후 공개</b></div>' +
        '</div>' +
      '</section>' +
      '<section class="modal-section">' +
        '<h4>월 지출 요약</h4>' +
        '<p class="section-mini">재료비·인건비·매장 고정비·기타잡비의 금액과 비율은 입력 후 열립니다.</p>' +
        skel + skel + skel +
      '</section>';
  }

  /* 잠금 상태의 CTA — 스크롤 안의 맨 앞(히어로 바로 아래)에 두어 모바일·PC 첫 화면에서
     문장과 버튼이 잘리지 않고 한 번에 보이게 합니다. (2026-12-07, 기존 블러 위 오버레이는
     모바일에서 버튼이 화면 밖으로 밀렸습니다) */
  function lockedCTAHTML(L) {
    return '<div class="lock-card">' +
        '<span class="lock-badge">' + lockIcon() + '상세 내역 잠금</span>' +
        '<strong>임대 조건과 항목별 지출은<br />4항목 입력 후 열립니다</strong>' +
        '<p>희망 업종·지역·예산·연락처를 한 번만 남기시면 임대 조건과 항목별 지출 금액·비율까지 바로 보실 수 있습니다.</p>' +
        '<button class="btn btn-gold btn-lg" type="button" data-open-gate="detail">상세 지출 더 보기</button>' +
        '<span class="lock-foot">30초 이내 · 한 번 입력하면 다시 묻지 않습니다</span>' +
      '</div>';
  }

  function modalDetailHTML(L) {
    var band = budgetBand(costPartsOf(L).premiumManwon);
    var cost = costPartsOf(L);
    var unlocked = hasLead();
    var lead = unlocked ? readLead() : null;
    var leadLine = lead ? leadCriteriaText(lead.criteria) : '';
    if (unlocked) ensureDetails([L.id]);
    var detail = detailOf(L);
    var detailFailed = !detail && !!state.detailsFailed[String((L && L.id) || '')];
    /* 브랜드 공식 매장 사진 — 모달 상단 커버(없는 브랜드는 기존 네이비 히어로) */
    var photo = brandPhotoSrc(L.brand, codeOf(L));
    var tiles =
      '<div class="summary-tiles">' +
        '<div class="tile accent"><span>권리금</span><b>' + esc(cost.premiumLabel) + '</b><small>' +
          (cost.noPremium ? '무권리 매장' : '시설·영업 기반을 넘겨받는 값') + '</small></div>' +
        '<div class="tile"><span>월 평균 매출</span><b>' + esc(L.monthly_sales.label.replace('월 평균 ', '')) + '</b><small>' + (L.monthly_sales.range ? esc(L.monthly_sales.range) + ' 범위' : '점주 제시 자료 기준 · 50만 원 단위 올림') + '</small></div>' +
        '<div class="tile"><span>예상 순수익</span><b>' + esc(L.profit.label.replace('월 ', '')) + '</b><small>' + esc(L.profit.note) + '</small></div>' +
        '<div class="tile"><span>' + (unlocked ? '점포 예치금' : '임대 조건') + '</span><b>' +
          (unlocked ? (detail ? esc(cost.depositLabel) : (detailFailed ? '상담 시 안내' : '확인 중')) : '상담 안내') + '</b><small>' +
          (unlocked
            ? (detail && detail.rent_label ? esc(detail.rent_label) : '월 점포 사용료는 상담에서 안내')
            : '연락처를 남기면 상세 내역에서 확인') + '</small></div>' +
      '</div>';
    var shorts = shortsURL(L)
      ? '<div class="shorts-band"><a class="shorts-cta" href="' + esc(shortsURL(L)) + '" target="_blank" rel="noopener noreferrer">🎥 30초 영상으로 보기<span>YouTube</span></a></div>'
      : '';
    /* 잠금 상태에서는 CTA를 히어로 바로 아래에 두고, 요약 타일·블러 미리보기는 그 뒤에 이어 붙입니다. */
    var body = unlocked
      ? (state.justRequested && state.justRequested === codeOf(L)
          ? '<div class="receipt-banner" role="status"><b>✓ 내역서 요청이 접수됐습니다</b>' +
            '<span>' + esc(REPLY_STD_TEXT) + '. 21시 이후 접수는 다음 날 오전에 순서대로 안내드립니다.</span></div>'
          : '') + tiles + shorts +
        '<div class="unlock-line">' + checkIcon() + '4항목 확인 완료 · 잠금 해제' +
          (leadLine ? '<span>· ' + esc(leadLine) + '</span>' : '') + '</div>' +
        detailSectionsHTML(L)
      : lockedCTAHTML(L) + tiles + shorts +
        '<div class="detail-lock-blur" aria-hidden="true" inert>' + lockedSectionsHTML(L) + '</div>';

    return modalShell(
      '<div class="modal-hero' + (photo ? ' has-photo' : '') + '">' +
        (photo
          ? '<img class="modal-hero-photo" src="' + esc(photo) + '" alt="' + esc(L.brand) + ' 매장 참고 이미지" width="1000" height="625" decoding="async" />' +
            '<span class="modal-photo-note">브랜드 참고 이미지</span>'
          : '') +
        '<h3 id="modalTitle">' + esc(L.area) + ' · ' + esc(L.brand) + '</h3>' +
        '<p>' + storeLineHTML(L) + '</p>' +
        '<div class="modal-hero-tags">' +
          '<span class="modal-code">No. ' + esc(codeOf(L)) + '</span>' +
          '<span>' + esc(L.category) + '</span>' +
          '<span>상세 위치 비공개</span>' +
          (L.private_only ? '<span>비공개 전용</span>' : '') +
        '</div>' +
      '</div>',
      body +
      '<div class="modal-consult-inline">' + modalConsultHTML(L, unlocked) + '</div>' +
      bridgeSectionHTML(L) +
      '<p class="detail-pm-hint">' + detailPmHintText() + '</p>' +
      '<div class="privacy-box">' +
        '<strong>상세 자료와 정확한 위치는 상담에서 안내합니다</strong>' +
        '인력 운영과 배달 비중에 따라 실제 수익은 달라질 수 있으며, 상세 원자료와 정확한 위치는 유선·미팅 상담 시 공개됩니다.' +
      '</div>' +
      '<p class="modal-sample-line">현장 실사 완료 · 지점명과 상세 위치는 상담에서 안내합니다. 표시 수치는 점주 제시 자료 기준이며, 월 평균 매출은 50만 원 단위로 올려 표시했습니다. (' + esc(bandLabel(band)) + ' 구간)</p>',
      modalFootDetailHTML(L, unlocked)
    );
  }

  /* 내역서 요청 — 모바일에서 몇 번만 누르면 끝나도록 칩으로 받습니다(2026-12-06).
     이름은 받지 않고 연락처·동의만 필수이며, 제출하면 이 기기의 잠금이 함께 풀려
     바로 그 매물의 임대 조건·세부 지출까지 볼 수 있습니다. */
  function reqChipsHTML(values, group, selected, single) {
    return '<div class="chips req-chips" data-req-group="' + group + '" role="group" aria-label="' +
      (group === 'category' ? '희망 업종' : group === 'area' ? '희망 지역' : '희망 예산') + '"' +
      (single ? ' data-single="1"' : '') + '>' +
      values.map(function (v) {
        var on = single ? (v === selected) : (selected || []).indexOf(v) !== -1;
        return '<button type="button" class="chip" data-value="' + esc(v) + '" aria-pressed="' +
          (on ? 'true' : 'false') + '">' + esc(v) + '</button>';
      }).join('') +
      '</div>';
  }

  /* ---------------- 거래완료 매물 안내 (status: "closed") ----------------
     블로그·유튜브·스레드에 이미 나간 링크(?id=AP-001)로 손님이 들어와도 404·빈 화면 대신
     '거래가 완료되었습니다' 안내와 함께 같은 브랜드·지역의 진행 중인 매물을 바로 보여 주고
     상담으로 잇습니다. 특정 매물에 맞춘 코드가 아니라 closed 상태면 모두 같은 화면입니다. */
  function isClosedListing(L) {
    return !!L && L.status === 'closed';
  }

  /* 대체 추천 — 같은 브랜드 → 같은 구 → 같은 시·도 → 나머지 순으로 최대 limit곳.
     같은 브랜드 안에서도 가까운 지역(같은 구 → 같은 시·도)을 앞에 놓습니다. */
  function closedRecoListings(L, limit) {
    limit = limit || 4;
    var pool = (state.listings || []).filter(function (x) {
      return !!x && x.visible !== false && x.status !== 'closed';
    });
    function nearRank(x) {
      if (!L) return 2;
      if (x.district && x.district === L.district) return 0;
      if (x.region === L.region) return 1;
      return 2;
    }
    function byNear(a, b) {
      var d = nearRank(a) - nearRank(b);
      if (d) return d;
      return String(codeOf(a)).localeCompare(String(codeOf(b)));
    }
    var picked = [], seen = {};
    function take(list, why) {
      list = list.slice().sort(byNear);
      for (var i = 0; i < list.length && picked.length < limit; i++) {
        var x = list[i];
        if (!x || seen[x.id]) continue;
        seen[x.id] = true;
        picked.push({ L: x, why: why });
      }
    }
    if (!L) { take(pool, '지금 볼 수 있는 매물'); return picked; }
    if (L.brand) take(pool.filter(function (x) { return x.brand === L.brand; }), '같은 브랜드');
    if (L.district) take(pool.filter(function (x) { return x.district === L.district; }), '같은 지역');
    if (L.region) take(pool.filter(function (x) { return x.region === L.region; }), '같은 지역');
    take(pool, '비슷한 조건');
    return picked;
  }

  /* 대체 매물 한 줄 — 누르면 그 매물의 상세 모달이 열립니다. */
  function closedRecoHTML(rec) {
    var x = rec.L;
    var c = costPartsOf(x);
    return '<button type="button" class="closed-rec" data-closed-open="' + esc(x.id) + '">' +
        '<span class="closed-rec-body">' +
          '<span class="closed-rec-top"><span class="closed-rec-why">' + esc(rec.why) + '</span>' +
            '<span class="closed-rec-code">No. ' + esc(codeOf(x)) + '</span></span>' +
          '<b>' + esc(x.brand) + ' · ' + esc(x.district || x.region) + '</b>' +
          '<em>' + esc(x.area) + '</em>' +
        '</span>' +
        '<span class="closed-rec-meta">' + (c.noPremium ? '무권리' : esc(c.premiumLabel)) +
          '<em>' + esc(x.profit && x.profit.label ? x.profit.label : '') + '</em></span>' +
        '<span class="closed-rec-go" aria-hidden="true">›</span>' +
      '</button>';
  }

  function modalClosedHTML(L) {
    var recs = closedRecoListings(L, 4);
    var code = L ? codeOf(L) : '';
    /* L 이 없는 경우는 거래가 끝난 매물이 아니라, 주소에 적힌 번호(?id=AP-999)가
       지금 목록에 없는 경우입니다. '거래 완료' 배지 대신 '목록에 없는 매물'로 안내합니다. */
    var unknown = !L;
    var hero = '<div class="modal-hero">' +
        '<p class="modal-kicker">' + (unknown ? '목록에 없는 매물' : '거래 완료') + '</p>' +
        '<h3 id="modalTitle">' + (L ? esc(L.area) + ' · ' + esc(L.brand) : '지금 목록에 없는 매물') + '</h3>' +
        '<p>' + (L ? '이 매장은 거래가 완료되었습니다.' : '주소에 적힌 매물 번호가 지금 목록에 없습니다.') + '</p>' +
        (code ? '<div class="modal-hero-tags"><span class="modal-code">No. ' + esc(code) + '</span>' +
          (L.category ? '<span>' + esc(L.category) + '</span>' : '') +
          '<span>거래 완료</span></div>' : '') +
      '</div>';
    var body = '<div class="closed-banner">' +
        '<span class="closed-badge">' + (unknown ? '목록에 없는 매물' : '거래 완료') + '</span>' +
        (unknown
          ? '<strong>번호가 바뀌었거나 목록에서 내린 매물일 수 있습니다</strong>'
            + '<p>주소 끝의 매물 번호가 지금 목록에 없습니다. 아래에서 지금 인수할 수 있는 매물을 골라 두었으니, 찾으시는 매장이 있으면 전화나 카카오톡으로 알려 주세요.</p>'
          : '<strong>상세 수치와 임대 조건은 더 이상 안내하지 않습니다</strong>'
            + '<p>이미 거래가 끝난 매장이라 금액·조건을 다시 표시하지 않습니다. 대신 같은 브랜드와 가까운 지역에서 지금 인수할 수 있는 매물을 골라 두었습니다.</p>') +
      '</div>';
    if (recs.length) {
      body += '<section class="modal-section">' +
          '<h4>지금 진행 중인 비슷한 매물</h4>' +
          '<p class="section-mini">같은 브랜드 → 가까운 지역 순으로 골랐습니다. 누르면 상세 안내가 열립니다.</p>' +
          '<div class="closed-rec-list">' + recs.map(closedRecoHTML).join('') + '</div>' +
        '</section>';
    } else {
      body += '<section class="modal-section"><h4>지금 진행 중인 매물</h4>' +
        '<p class="section-mini">조건을 알려 주시면 맞는 매물을 바로 추려 드립니다.</p></section>';
    }
    var foot = '<div class="modal-consult">' +
        '<img src="assets/consultant-hyun.jpg" alt="" width="30" height="30" loading="lazy" />' +
        '<p class="modal-consult-text"><b>에이피파트너 김현율 팀장</b>' +
          '<span class="sep" aria-hidden="true">·</span><span>평일·주말 09:00~21:00</span></p>' +
      '</div>' +
      '<div class="modal-cta-row">' +
        '<a class="btn btn-navy" href="' + PHONE_TEL + '"><span class="emo" aria-hidden="true">📞</span> 전화 상담</a>' +
        '<button class="btn btn-gold" type="button" data-closed-request="' + esc(recs.length ? recs[0].L.id : '') + '">' +
          '<span class="emo" aria-hidden="true">📋</span> 맞춤 상담 신청</button>' +
      '</div>';
    return modalShell(hero, body +
      '<p class="modal-sample-line">' + (unknown
        ? '아래 추천 매물은 현장 실사를 마친 공개 매물입니다. 찾으시는 매물 번호나 상호를 알려 주시면 바로 찾아 드립니다.'
        : '거래가 완료된 매물은 상세 수치를 표시하지 않습니다. 아래 추천 매물은 현장 실사를 마친 공개 매물입니다.') + '</p>',
      foot);
  }

  function modalFormHTML(L) {
    var c = costPartsOf(L);
    var cats = LEAD_CATEGORY_CHIPS.indexOf(L.category) !== -1 ? [L.category] : ['기타'];
    var areas = LEAD_AREA_CHIPS.indexOf(L.region) !== -1 ? [L.region] : [];
    var budget = bandLabel(budgetBand(c.premiumManwon));
    return modalShell(
      '<div class="modal-hero">' +
        '<h3 id="modalTitle">내역서 요청</h3>' +
        '<p>No. ' + esc(codeOf(L)) + ' · ' + esc(L.area) + ' · ' + esc(L.brand) + ' · 권리금 ' + esc(c.premiumLabel) + '</p>' +
        '<div class="modal-hero-tags"><span class="modal-code">No. ' + esc(codeOf(L)) + '</span><span class="gold">현장 실사 완료</span><span>' + esc(L.category) + '</span></div>' +
      '</div>',
      '<div class="form-head">' +
        '<h4>연락처만 남기면 바로 열립니다</h4>' +
        '<p>이 점포의 임대 조건과 매출·지출 원자료 요약을 바로 보실 수 있습니다. 남겨 주신 정보는 상담 목적으로만 사용합니다.</p>' +
      '</div>' +
      '<form id="requestForm" novalidate>' +
        '<div class="req-field">' +
          '<div class="req-legend"><b>연락처</b><em>휴대폰 번호 (필수)</em></div>' +
          '<input class="gate-input" id="reqPhone" name="phone" type="tel" inputmode="numeric" autocomplete="tel" maxlength="13" placeholder="010-0000-0000" />' +
          '<label class="consent gate-consent"><input type="checkbox" id="reqConsent" />' +
            '<span><b>(필수)</b> 내역서 안내를 위한 휴대폰 번호 수집·이용에 동의합니다. 번호는 상담 목적으로만 사용합니다.</span></label>' +
        '</div>' +
        '<div class="req-field">' +
          '<div class="req-legend"><b>희망 업종 / 브랜드</b><em>복수 선택 가능</em></div>' +
          reqChipsHTML(LEAD_CATEGORY_CHIPS, 'category', cats) +
          '<input class="gate-input req-brand" id="reqBrand" type="text" autocomplete="off" maxlength="40" value="' + esc(L.brand) + '" placeholder="브랜드명 직접 입력 — 선택" />' +
        '</div>' +
        '<div class="req-field">' +
          '<div class="req-legend"><b>희망 지역</b><em>복수 선택 가능</em></div>' +
          reqChipsHTML(LEAD_AREA_CHIPS, 'area', areas) +
        '</div>' +
        '<div class="req-field">' +
          '<div class="req-legend"><b>희망 예산</b><em>권리금 기준</em></div>' +
          reqChipsHTML(LEAD_BUDGET_CHIPS, 'budget', budget, true) +
        '</div>' +
        '<p class="form-error" id="formError" hidden></p>' +
      '</form>',
      MODAL_HOURS +
      '<div class="form-actions">' +
        '<button type="button" class="btn btn-quiet" data-back="' + esc(L.id) + '">이전</button>' +
        '<button type="submit" form="requestForm" class="btn btn-gold">내역서 받기</button>' +
      '</div>'
    );
  }

  function receiptHTML(L, data) {
    /* 접수번호는 매물 고유번호(AP-001)와 헷갈리지 않게 '문의-'로 시작합니다. (화면 전용 값) */
    var nowNo = new Date();
    var no = '문의-' + nowNo.getFullYear() + '-' + pad2(nowNo.getMonth() + 1) + '-' + pad2(nowNo.getDate()) +
      '-' + String(Math.floor(Math.random() * 9000) + 1000);
    var bodyLines = [
      '[에이피파트너 상담 요청]',
      '점포: ' + storeLabel(L),
      '이름: ' + data.name,
      '연락처: ' + data.phone,
      '희망 예산: ' + (data.budget || '미선택'),
      '희망 시간: ' + (data.when || '언제든 괜찮습니다'),
      data.message ? '문의: ' + data.message : ''
    ].filter(Boolean).join('\n');
    var smsHref = PHONE_SMS + '?body=' + encodeURIComponent(bodyLines);

    return modalShell(
      '<div class="modal-hero">' +
        '<p class="modal-kicker">접수 완료</p>' +
        '<h3 id="modalTitle">상담 요청이 접수되었습니다</h3>' +
        '<p>접수번호 <b style="color:#E7D6B0">' + esc(no) + '</b></p>' +
      '</div>',
      '<div class="receipt">' +
        '<div class="receipt-icon" aria-hidden="true">' +
          '<svg width="22" height="22" viewBox="0 0 24 24"><path d="m4 12.5 5 5L20 6.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
        '</div>' +
        '<h4>확인했습니다, ' + esc(data.name) + '님</h4>' +
        '<p class="no">No. ' + esc(codeOf(L)) + ' · ' + esc(L.area) + ' · ' + esc(L.brand) + '</p>' +
        '<div class="receipt-summary">' +
          '<div><span>점포</span><b>No. ' + esc(codeOf(L)) + ' · ' + esc(L.brand) + ' · ' + esc(L.area) + '</b></div>' +
          '<div><span>연락처</span><b>' + esc(data.phone) + '</b></div>' +
          '<div><span>희망 예산</span><b>' + esc(data.budget || '미선택') + '</b></div>' +
          '<div><span>상담 희망</span><b>' + esc(data.when || '언제든 괜찮습니다') + '</b></div>' +
        '</div>' +
        '<div class="receipt-note">' +
          '<b>상담 연결 안내</b><br />입력하신 내용은 담당 컨설턴트에게 즉시 전달됩니다. ' +
          '바로 상담을 원하시면 아래 <b>전화</b> 또는 <b>문자</b> 버튼을 눌러 주세요. 문자는 입력하신 내용이 그대로 채워집니다.' +
        '</div>' +
      '</div>',
      '<div class="form-actions">' +
        '<a class="btn btn-navy" href="' + PHONE_TEL + '">전화 상담</a>' +
        '<a class="btn btn-gold" href="' + smsHref + '">문자로 보내기</a>' +
        '<button class="btn btn-quiet" type="button" data-close-modal>닫기</button>' +
      '</div>'
    );
  }

  /* ---------------- 주소(?id=) · 뒤로 가기 연동 ----------------
     카드로 상세를 열면 주소가 ?id=AP-001 이 되고, 닫기나 브라우저/폰 뒤로 가기를 누르면
     목록 화면으로 돌아오면서 필터·스크롤 위치를 그대로 지킵니다. */
  var modalHistoryOn = false;
  var listScrollY = 0;

  function listingCodeInUrl() {
    try {
      var q = new URLSearchParams(location.search || '');
      return String(q.get('id') || q.get('code') || '').trim();
    } catch (e) { return ''; }
  }

  function findListingByCode(raw) {
    var want = normalizeCode(raw);
    if (!want) return null;
    return state.listings.filter(function (L) { return codeOf(L) === want; })[0] || null;
  }

  function pushModalUrl(L) {
    if (!window.history || !history.pushState) return;
    var code = codeOf(L);
    if (!code) return;
    try {
      /* 지금 항목을 '목록'으로 되돌려 두고 그 위에 모달 항목을 쌓는다.
         ?id= 로 바로 들어온 경우에도 뒤로 가기를 누르면 목록으로 돌아옵니다. */
      if (listingCodeInUrl()) {
        var base = new URL(location.href);
        base.searchParams.delete('id');
        base.searchParams.delete('code');
        base.hash = '';
        history.replaceState({ apView: 'list' }, '', base.pathname + (base.search ? base.search : ''));
      } else {
        history.replaceState({ apView: 'list' }, '', location.pathname + location.search);
      }
      var u = new URL(location.href);
      u.searchParams.set('id', code);
      u.hash = '';
      history.pushState({ apView: 'modal', id: code }, '', u.pathname + '?' + u.searchParams.toString());
      modalHistoryOn = true;
    } catch (e) {
      modalHistoryOn = false;   /* 파일로 열었거나 history 를 쓸 수 없는 환경 */
    }
  }

  /* 히스토리 항목 없이 주소만 정리해야 하는 경우 */
  function stripModalUrl() {
    if (!listingCodeInUrl()) return;
    try {
      var u = new URL(location.href);
      u.searchParams.delete('id');
      u.searchParams.delete('code');
      u.hash = '';
      history.replaceState({ apView: 'list' }, '', u.pathname + (u.search ? u.search : ''));
    } catch (e) { /* 무시 */ }
  }

  function rememberListScroll() {
    listScrollY = window.pageYOffset || document.documentElement.scrollTop || 0;
  }

  function restoreListScroll() {
    if (!listScrollY) return;
    var y = listScrollY;
    listScrollY = 0;
    var html = document.documentElement;
    var prev = html.style.scrollBehavior;
    html.style.scrollBehavior = 'auto';    /* smooth 스크롤 때문에 복원이 늦게 끝나는 것 방지 */
    window.scrollTo(0, y);
    html.style.scrollBehavior = prev;
  }

  /* ---------------- 방문자 계측 (GA4 view_listing · 자체 인기 점포 카운터) ----------------
     점포 상세(?id=AP-001)가 열릴 때 한 번 보냅니다. track.js 가 없거나 봇이면 조용히 넘어갑니다. */
  function trackListingView(L) {
    var code = codeOf(L);
    if (!code) return;
    try {
      if (typeof window.gtag === 'function') {
        window.gtag('event', 'view_listing', {
          listing_code: code,
          listing_brand: L.brand || '',
          listing_area: L.area || '',
          listing_category: L.category || ''
        });
      }
    } catch (e) { /* 무시 */ }
    try {
      if (window.apTrack && typeof window.apTrack.listing === 'function') window.apTrack.listing(code);
    } catch (e2) { /* 무시 */ }
  }

  function openModal(L, view, opts) {
    opts = opts || {};
    if (!modal) modal = $('#modal');
    var reopening = !!(modal && !modal.hidden);
    state.currentListing = L;
    state.modalView = view || 'detail';
    state.lastFocus = document.activeElement;
    if (!opts.noHistory) {
      if (reopening) {
        /* 모달이 열린 상태에서 다른 매물(거래완료 안내의 추천 매물 등)로 바뀌면
           주소도 그 매물로 바꿉니다 — 뒤로 가기를 누르면 이전 화면으로 돌아갑니다. */
        var curCode = listingCodeInUrl();
        var nextCode = codeOf(L);
        if (nextCode && curCode && normalizeCode(curCode) !== nextCode) {
          try {
            var nu = new URL(location.href);
            nu.searchParams.set('id', nextCode);
            nu.hash = '';
            history.pushState({ apView: 'modal', id: nextCode }, '', nu.pathname + '?' + nu.searchParams.toString());
            modalHistoryOn = true;
          } catch (e) { /* 무시 */ }
        }
      } else {
        rememberListScroll();
        pushModalUrl(L);
      }
    }
    var body = $('#modalBody');
    body.innerHTML = view === 'form' ? modalFormHTML(L)
      : (view === 'closed' ? modalClosedHTML(L) : modalDetailHTML(L));
    if (modal) modal.setAttribute('data-listing-code', codeOf(L) || '');
    if (modal) modal.setAttribute('data-view', state.modalView);
    updateDetailBar(state.modalView === 'detail' ? L : null);
    if (view === 'form' && L) {
      apEvent('request_open', {
        form: 'request',
        listing_code: codeOf(L),
        listing_brand: L.brand || '',
        source: (opts && opts.source) || 'detail'
      });
    }
    modal.hidden = false;
    document.body.classList.add('modal-open');
    var scroller = modalScroller(modal);
    if (scroller) scroller.scrollTop = 0;
    /* 포커스는 닫기 버튼(X) 대신 대화상자 자체로 옮깁니다( X 버튼에 포커스 테두리가 생기는 것 방지 ). */
    var target = view === 'form' ? $('#reqPhone') : $('.modal-panel', modal);
    if (target) target.focus({ preventScroll: true });
    bindModalBody();
    if (state.modalView === 'detail' && !reopening) trackListingView(L);
    if (state.modalView === 'closed' && !reopening) {
      apEvent('view_closed_listing', {
        listing_code: codeOf(L) || '',
        listing_brand: (L && L.brand) || '',
        listing_area: (L && L.area) || ''
      });
    }
  }

  function closeModalNow() {
    if (!modal) return;
    modal.hidden = true;
    modal.removeAttribute('data-view');
    document.body.classList.remove('modal-open');
    $('#modalBody').innerHTML = '';
    updateDetailBar(null);
    state.currentListing = null;
    state.justRequested = '';
    if (state.lastFocus && state.lastFocus.focus) state.lastFocus.focus({ preventScroll: true });
  }

  function closeModal() {
    if (!modal || modal.hidden) return;
    var hadUrl = modalHistoryOn;
    modalHistoryOn = false;
    closeModalNow();
    restoreListScroll();
    if (hadUrl) {
      try { history.back(); } catch (e) { stripModalUrl(); }
    } else {
      stripModalUrl();
    }
  }

  /* 뒤로·앞으로 가기: 주소에 ?id= 가 있으면 그 점포를 열고(거래완료면 안내 화면), 없으면 모달만 닫습니다. */
  function handleModalPopState() {
    var code = listingCodeInUrl();
    if (code) {
      var L = findListingByCode(code);
      if (!L) return;
      var view = isClosedListing(L) ? 'closed' : (L.visible === false ? '' : 'detail');
      if (!view) return;
      /* 이미 그 매물이 열려 있으면 내용을 다시 그리지 않습니다. */
      if (modal && !modal.hidden && state.currentListing && codeOf(state.currentListing) === codeOf(L)) return;
      openModal(L, view, { noHistory: true });
      modalHistoryOn = true;
      return;
    }
    if (modal && !modal.hidden) {
      modalHistoryOn = false;
      closeModalNow();
      restoreListScroll();
    }
  }

  function refreshOpenModal() {
    if (!modal || modal.hidden || !state.currentListing) return;
    if (state.modalView === 'form') return;
    /* 관리자 화면에서 거래완료로 바뀐 매물이 열려 있으면 그 자리에서 안내 화면으로 바꿉니다. */
    if (isClosedListing(state.currentListing)) {
      if (state.modalView !== 'closed') state.modalView = 'closed';
    } else if (state.modalView === 'closed') {
      state.modalView = 'detail';
    }
    var scroller = modalScroller(modal);
    var keep = scroller ? scroller.scrollTop : 0;
    $('#modalBody').innerHTML = state.modalView === 'closed'
      ? modalClosedHTML(state.currentListing)
      : modalDetailHTML(state.currentListing);
    if (scroller) scroller.scrollTop = keep;
    if (modal) modal.setAttribute('data-view', state.modalView);
    updateDetailBar(state.modalView === 'detail' ? state.currentListing : null);
    bindModalBody();
  }

  function bindModalBody() {
    var body = $('#modalBody');

    $all('[data-compare]', body).forEach(function (btn) {
      btn.addEventListener('click', function () { toggleCompare(btn.getAttribute('data-compare')); });
    });

    $all('[data-open-gate]', body).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var L = state.currentListing;
        openGate('form', {
          pending: { type: 'detail', id: L ? L.id : '' },
          context: {
            source: 'detail',
            store: L,
            criteria: L ? {
              category: L.category,
              region: L.region,
              budget: bandLabel(budgetBand(costPartsOf(L).premiumManwon))
            } : null
          }
        });
      });
    });

    $all('[data-view-lead]', body).forEach(function (btn) {
      btn.addEventListener('click', function () { openGate('view'); });
    });

    $all('[data-request]', body).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-request');
        var L = state.listings.filter(function (x) { return x.id === id; })[0];
        if (L) openModal(L, 'form');
      });
    });

    $all('[data-back]', body).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-back');
        var L = state.listings.filter(function (x) { return x.id === id; })[0];
        if (L) openModal(L, 'detail');
      });
    });

    /* 거래완료 안내 — 추천 매물을 누르면 그 매물 상세가 열리고,
       '비슷한 조건 상담 신청'은 추천 1순위 매물의 내역서 요청 폼으로 잇습니다. */
    $all('[data-closed-open]', body).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-closed-open');
        var next = state.listings.filter(function (x) { return x.id === id; })[0];
        if (next && !isClosedListing(next) && next.visible !== false) openModal(next, 'detail');
      });
    });

    /* 유입 5종 브리징 카드 — 누르면 그 핵심 매물의 상세 모달이 열립니다. */
    $all('[data-bridge-open]', body).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-bridge-open');
        var next = state.listings.filter(function (x) { return x.id === id; })[0];
        if (next && !isClosedListing(next) && next.visible !== false) openModal(next, 'detail');
      });
    });

    $all('[data-closed-request]', body).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-closed-request');
        var rec = id ? state.listings.filter(function (x) { return x.id === id; })[0] : null;
        if (rec && !isClosedListing(rec) && rec.visible !== false) {
          openModal(rec, 'form');
          return;
        }
        closeModal();
        var box = $('#listings') || $('#concierge');
        if (box && box.scrollIntoView) {
          try { box.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { box.scrollIntoView(); }
        }
      });
    });

    $all('[data-close-modal]', body).forEach(function (btn) {
      btn.addEventListener('click', closeModal);
    });

    $all('[data-copy-kakao]', body).forEach(function (btn) {
      btn.addEventListener('click', copyKakao);
    });

    var form = $('#requestForm', body);
    if (form) {
      /* 칩 선택 — 한 번 더 누르면 해제, 예산은 하나만 */
      form.addEventListener('click', function (e) {
        var chip = e.target.closest('.req-chips .chip');
        if (!chip) return;
        var group = chip.parentNode;
        if (group.getAttribute('data-single') === '1') {
          var wasOn = chip.getAttribute('aria-pressed') === 'true';
          $all('.chip', group).forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
          if (!wasOn) chip.setAttribute('aria-pressed', 'true');
        } else {
          chip.setAttribute('aria-pressed', chip.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
        }
      });
      var reqPhone = $('#reqPhone', body);
      if (reqPhone) {
        reqPhone.addEventListener('input', function () {
          var atEnd = reqPhone.selectionStart === reqPhone.value.length;
          reqPhone.value = formatPhone(reqPhone.value);
          if (atEnd) { try { reqPhone.setSelectionRange(reqPhone.value.length, reqPhone.value.length); } catch (e2) { /* 무시 */ } }
          reqPhone.classList.remove('is-invalid');
        });
      }

      /* ---- 검증·전송 안내 (2026-12-07)
         모바일에서 오류 문구가 스크롤 영역 밖에 그려져 '버튼을 눌러도 아무 반응이 없다'고 보이던 문제를 고칩니다.
         오류는 폼 아래 붉은 박스에 띄우고, 문제 칸을 붉게 표시한 뒤 오류 위치로 부드럽게 스크롤합니다. */
      var reqConsent = $('#reqConsent', body);
      var reqErr = $('#formError', body);
      var reqConsentLabel = reqConsent ? reqConsent.closest('label') : null;
      var requestBusy = false;

      function clearRequestMarks() {
        if (reqPhone) reqPhone.classList.remove('is-invalid');
        if (reqConsentLabel) reqConsentLabel.classList.remove('is-invalid');
      }

      function scrollErrorIntoView(el) {
        if (!el || !el.scrollIntoView) return;
        try { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
        catch (e) { try { el.scrollIntoView(); } catch (e2) { /* 무시 */ } }
      }

      function showRequestProblem(message, phoneBad, consentBad) {
        if (reqErr) {
          reqErr.innerHTML = '<b>' + esc(message) + '</b>' +
            '<a class="form-error-call" href="' + PHONE_TEL + '">📞 전화로 바로 상담</a>';
          reqErr.hidden = false;
          reqErr.setAttribute('role', 'alert');
        }
        if (reqPhone) reqPhone.classList.toggle('is-invalid', !!phoneBad);
        if (reqConsentLabel) reqConsentLabel.classList.toggle('is-invalid', !!consentBad);
        var focusEl = phoneBad ? reqPhone : (consentBad ? reqConsent : reqPhone);
        if (focusEl && focusEl.focus) { try { focusEl.focus({ preventScroll: true }); } catch (e3) { /* 무시 */ } }
        scrollErrorIntoView(reqErr);
      }

      if (reqConsent) {
        reqConsent.addEventListener('change', function () {
          if (reqConsentLabel) reqConsentLabel.classList.remove('is-invalid');
          if (reqErr && reqErr.querySelector('.form-error-call') && !reqErr.querySelector('[data-retry-lead]')) reqErr.hidden = true;
          if (reqPhone) reqPhone.classList.remove('is-invalid');
        });
      }

      function requestSubmitButton() {
        return $('.modal-foot button[type="submit"]', modal || document);
      }

      function requestSucceeded(L, payload) {
        dequeueLead(payload);
        apEvent('request_submit', {
          form: 'request', listing_code: codeOf(L), listing_brand: L.brand || '', result: 'ok'
        });
        state.justRequested = codeOf(L);
        openModal(L, 'detail');
        toast('내역서 요청이 접수됐습니다. ' + REPLY_STD_TEXT + '. 21시 이후 접수는 다음 날 오전에 안내드립니다.');
      }

      /* 전송 실패 — '접수되었습니다'로 끝내지 않고, 재시도와 전화 안내를 함께 내보입니다. */
      function showSendFailure(L, payload) {
        if (!reqErr) {
          toast('접수 연결이 지연됩니다. 010-2885-5553으로 전화 주시면 바로 안내드립니다.');
          return;
        }
        reqErr.innerHTML = '<b>접수 연결이 잠시 원활하지 않습니다.</b>' +
          '입력하신 내용은 이 기기에 저장되어 다음 방문 때 자동으로 다시 보내 드립니다.' +
          '<span class="form-error-actions">' +
            '<button type="button" class="form-error-retry" data-retry-lead>다시 시도</button>' +
            '<a class="form-error-call" href="' + PHONE_TEL + '">📞 전화로 바로 상담</a>' +
          '</span>';
        reqErr.hidden = false;
        reqErr.setAttribute('role', 'alert');
        scrollErrorIntoView(reqErr);
        var retryBtn = $('[data-retry-lead]', reqErr);
        if (retryBtn) retryBtn.addEventListener('click', function () { retrySend(L, payload); });
      }

      function retrySend(L, payload) {
        if (requestBusy) return;
        requestBusy = true;
        var btn = requestSubmitButton();
        var label = btn ? btn.textContent : '';
        if (btn) { btn.disabled = true; btn.textContent = '보내는 중…'; }
        sendLead(payload).then(function (res) {
          requestBusy = false;
          if (btn) { btn.disabled = false; btn.textContent = label; }
          if (res && res.sent) {
            if (reqErr) reqErr.hidden = true;
            requestSucceeded(L, payload);
          } else {
            apEvent('request_submit', { form: 'request', listing_code: codeOf(L), result: 'fail', retry: true });
            toast('아직 연결이 어렵습니다. 010-2885-5553으로 전화 주시면 바로 안내드립니다.');
          }
        });
      }

      form.addEventListener('submit', function (e) {
        e.preventDefault();
        if (requestBusy) return;
        var L = state.currentListing;
        if (!L) return;
        function pressed(group) {
          return $all('.req-chips[data-req-group="' + group + '"] .chip[aria-pressed="true"]', body)
            .map(function (el) { return el.getAttribute('data-value'); });
        }
        var cats = pressed('category');
        var areas = pressed('area');
        var budget = pressed('budget')[0] || '';
        var brand = (($('#reqBrand', body) || {}).value || '').trim();
        var phoneEl = $('#reqPhone', body);
        var phone = formatPhone(phoneEl ? phoneEl.value : '');
        if (phoneEl) phoneEl.value = phone;
        var consent = $('#reqConsent', body);
        var err = $('#formError', body);
        var digits = phone.replace(/[^0-9]/g, '');

        var phoneMsg = phoneProblem(digits);
        var problem = phoneMsg || ((!consent || !consent.checked) ? '번호 수집·이용에 동의해 주세요.' : '');
        if (problem) {
          apEvent('request_submit', { form: 'request', listing_code: codeOf(L), result: 'invalid' });
          showRequestProblem(problem, !!phoneMsg, !phoneMsg);
          return;
        }
        clearRequestMarks();
        if (err) err.hidden = true;

        var now = new Date();
        var storeName = storeLabel(L);
        var data = {
          name: '미입력', phone: phone, budget: budget, when: '', message: '',
          category: cats, area: areas, brand: brand, listing: L.id, at: now.toISOString()
        };
        try {
          var saved = JSON.parse(localStorage.getItem('apPartnerRequests') || '[]');
          saved.push(data);
          localStorage.setItem('apPartnerRequests', JSON.stringify(saved.slice(-100)));
        } catch (e2) { /* 저장 실패는 무시 */ }

        /* 상세 모달 상담 요청도 다른 접수 경로와 같은 웹훅(텔레그램)으로 보냅니다.
           Apps Script 는 c = data.criteria || data 에서 industry · region · budget · phone · stores 를 읽습니다.
           이름 칸은 없어졌으므로 name 은 '미입력'으로 보내 기존 백엔드와 호환합니다. */
        var payload = {
          type: 'store_consult',
          source: 'store_detail',
          form_version: 'store-consult-v2',
          lead_id: leadId(),
          submitted_at: now.toISOString(),
          store: { id: L.id, code: codeOf(L), label: storeLabel(L), area: L.area, brand: L.brand, category: L.category, name: storeName, url: adminListingUrl(L) },
          stores: [storeAlertLabel(L)],
          store_codes: [codeOf(L)],
          store_links: [adminListingUrl(L)],
          name: '미입력',
          phone: phone,
          when: '',
          message: '',
          brand: brand || L.brand || '',
          region: areas.join('/') || L.area || '',
          criteria: {
            industry: cats.length ? cats.join('/') : (brand || L.brand || ''),
            category: cats,
            brand_text: brand,
            region: areas.join('/') || L.area || '',
            area: areas,
            budget: budget || bandLabel(budgetBand(costPartsOf(L).premiumManwon)),
            phone: phone
          },
          contact: { phone: phone, phone_digits: digits, consent: true, consent_at: now.toISOString() },
          page: location.href
        };
        var owner = ownerOfListing(L);
        payload.owner_id = owner.id;
        payload.owner_name = owner.name;
        if (owner.phone) payload.owner_phone = owner.phone;
        /* 내역서 요청을 마치면 이 기기의 잠금도 함께 풀어, 바로 이 매물의
           임대 조건(보증금)과 세부 지출을 볼 수 있게 합니다. 전송에 실패해도 입력은 남겨 둡니다. */
        saveLead(payload);

        requestBusy = true;
        var btn = requestSubmitButton();
        var btnLabel = btn ? btn.textContent : '';
        if (btn) { btn.disabled = true; btn.textContent = '보내는 중…'; }
        sendLead(payload).then(function (res) {
          requestBusy = false;
          if (btn) { btn.disabled = false; btn.textContent = btnLabel; }
          if (res && res.sent) {
            requestSucceeded(L, payload);
          } else {
            apEvent('request_submit', { form: 'request', listing_code: codeOf(L), listing_brand: L.brand || '', result: 'fail' });
            showSendFailure(L, payload);
          }
        });
      });
    }
  }

  /* ---------------- AI concierge ---------------- */
  var chatBusy = false;

  function addMessage(html, kind, extraClass) {
    var log = $('#chatLog');
    var el = document.createElement('div');
    el.className = 'msg ' + (kind === 'user' ? 'msg-user' : 'msg-bot') + (extraClass ? ' ' + extraClass : '');
    el.innerHTML = html;
    log.appendChild(el);
    log.scrollTop = log.scrollHeight;
    return el;
  }

  function addTyping() {
    var log = $('#chatLog');
    var el = document.createElement('div');
    el.className = 'msg msg-bot';
    el.id = 'typingMsg';
    el.innerHTML = '<span class="typing" aria-label="입력 중"><i></i><i></i><i></i></span>';
    log.appendChild(el);
    log.scrollTop = log.scrollHeight;
    return el;
  }

  /* 손님이 쓴 말에서 운영 계획만 뽑아낸다. (점포 데이터에는 저장하지 않음) */
  function operationIntentOf(text) {
    var t = String(text || '').toLowerCase();
    if (/반오토|반 오토/.test(t)) return '반오토';
    if (/풀오토|완전\s*오토|오토|매니저|위탁|직영이 아닌/.test(t)) return '오토';
    if (/직접\s*운영|직접\s*하|직영|내가\s*운영|사장님\s*운영|점주가\s*운영/.test(t)) return '직접 운영';
    return '';
  }

  /* 손님이 말한 지역을 지역명으로 정리합니다.
     등록 점포가 있는 지역뿐 아니라 전국 시·도를 알아듣고, 등록 점포가 없는 지역을 물었을 때
     "부산 → 서울 매물"처럼 조용히 바꿔 보여 주지 않도록 하기 위해 씁니다. */
  var REGION_WORDS = [
    { name: '서울', re: /서울|마포|강남|종로|영등포|관악|금천|송파|홍대|서초|강서|강동|용산|성동|광진|노원|은평|동작/ },
    { name: '경기', re: /경기|성남|분당|수원|용인|부천|안양|일산|위례|고양|평택|안산|남양주|하남|김포/ },
    { name: '인천', re: /인천|부평|송도|계양|미추홀|연수구|남동구/ },
    { name: '대전', re: /대전|둔산|유성/ },
    { name: '충남', re: /충남|충청남도|천안|아산|당진|서산/ },
    { name: '부산', re: /부산|해운대|광안리|남포동|동래|수영구|부산진/ },
    { name: '대구', re: /대구|동성로|수성구|달서구/ },
    { name: '광주', re: /광주|상무지구|충장로/ },
    { name: '울산', re: /울산|삼산동/ },
    { name: '세종', re: /세종|조치원/ },
    { name: '충북', re: /충북|충청북도|청주|충주|제천/ },
    { name: '전북', re: /전북|전라북도|전주|군산|익산/ },
    { name: '전남', re: /전남|전라남도|여수|순천|목포/ },
    { name: '경북', re: /경북|경상북도|포항|구미|경주/ },
    { name: '경남', re: /경남|경상남도|창원|김해|양산|진주/ },
    { name: '제주', re: /제주|서귀포/ },
    { name: '강원', re: /강원|춘천|원주|강릉/ }
  ];

  function regionOfText(text) {
    var t = String(text || '').toLowerCase().replace(/\s+/g, ' ').trim();
    if (!t) return '';
    for (var i = 0; i < REGION_WORDS.length; i++) {
      if (REGION_WORDS[i].re.test(t)) return REGION_WORDS[i].name;
    }
    return '';
  }

  /* 지금 등록된 점포가 있는 지역인지 (거래완료·비노출은 빼고 셉니다) */
  function regionHasStores(name) {
    if (!name) return true;
    return (state.listings || []).some(function (L) {
      return L.region === name && L.visible !== false && L.status !== 'closed';
    });
  }

  function parseInput(text) {
    var out = { region: '', budget: '', category: '', tokens: [] };
    var t = String(text || '').toLowerCase().replace(/\s+/g, ' ').trim();
    if (!t) return out;

    out.region = regionOfText(t);

    if (/3\s*억/.test(t)) out.budget = '3억 이상';
    else if (/1\s*억\s*미만|[5-9]\s*천|오천|육천|칠천/.test(t)) out.budget = '1억 미만';
    else if (/2\s*억/.test(t)) out.budget = '2억대';
    else if (/1\s*억/.test(t)) out.budget = '1억대';

    out.operation = operationIntentOf(t);

    if (/디저트|케이크|빵|베이커리|마카롱/.test(t)) out.category = '디저트';
    else if (/패스트푸드|햄버거|버거|피자/.test(t)) out.category = '패스트푸드';
    else if (/치킨|교촌/.test(t)) out.category = '치킨';
    else if (/식당|음식|분식|고기|국밥|주점|술집/.test(t)) out.category = '음식점';
    else if (/카페|커피/.test(t)) out.category = '카페';
    else if (/정관장|홍삼|건강식품|건강기능식품|판매|서비스/.test(t)) out.category = '판매·서비스';

    var stop = /^(서울|경기|인천|대전|충남|부산|대구|광주|울산|세종|충북|전북|전남|경북|경남|제주|강원|천안|마포|강남|종로|성남|분당|수원|부평|둔산|억|억대|만원|카페|커피|디저트|음식점|패스트푸드|치킨|판매·서비스|오토|반오토|직접|운영|매장|점포|있는|하고|싶어요|싶습니다|해주세요|추천|찾아|보여|주세요|그리고|정도|이상|미만)$/;
    out.tokens = t.split(' ').filter(function (w) { return w.length > 1 && !stop.test(w); });
    return out;
  }

  /* ---------------------------------------------------------------------
     손님이 말한 운영 계획(오토·반오토·직접 운영)은 점포 데이터에 저장하지 않는다.
     대신 매출 규모 · 인건비 비중 · 매장 규모/특징을 보고 "그 계획이 통할 점포"를
     추정해 추천 사유만 만들어 준다. 점포 카드·비교표에는 운영 구분을 표시하지 않는다.
     --------------------------------------------------------------------- */
  function laborExpense(L) {
    return expensesOf(L).filter(function (e) { return e.label === '인건비'; })[0] || null;
  }

  /* 인건비 비중(%) = 인건비 월 금액 ÷ 월 평균 매출 */
  function laborShare(L) {
    var ex = laborExpense(L);
    if (!ex) return 0;
    var p = expensePct(L, ex);
    return p[1] || p[0] || 0;
  }

  function storeHaystack(L) {
    return [
      storeSizeLabel(L) || '', L.area_note || '', (L.keywords || []).join(' '),
      (L.points || []).join(' '), L.check_note || '', (detailOf(L) && detailOf(L).store_spec) || ''
    ].join(' ');
  }

  function operationFit(L, intent) {
    var sales = (L.monthly_sales && L.monthly_sales.avg_manwon) || 0;
    var salesLabel = (L.monthly_sales && L.monthly_sales.label)
      ? L.monthly_sales.label.replace('월 평균 ', '') : manwonLabel(sales);
    var labor = laborShare(L);
    var exLabor = laborExpense(L);
    var laborPct = exLabor ? expensePct(L, exLabor) : [0, 0];
    var laborText = exLabor
      ? '인건비 월 ' + manwonRangeLabel(exLabor.amount[0], exLabor.amount[1]) + '(매출의 ' + pctRangeText(laborPct) + '%)'
      : '인건비 정보 없음';
    var hay = storeHaystack(L);
    var hasManager = /매니저|관리만|점주는 관리/.test(hay);
    var hasRotation = /16시간|파트타임|로테이션|주방 2인|3인/.test(hay);
    var ownFriendly = /테이크아웃|키오스크|소규모/.test(hay);
    var score = 0;
    var reason = '';

    if (intent === '오토') {
      /* 매출이 크고 인건비 여력이 있어 매니저에게 맡길 수 있는 규모인지 */
      if (sales >= 6000) score += 3;
      else if (sales >= 4000) score += 2;
      else if (sales >= 2500) score += 1;
      if (labor >= 12) score += 2;
      else if (labor >= 10) score += 1;
      if (hasManager) score += 2;
      if (hasRotation) score += 1;

      if (score >= 5 && (sales >= 5000 || hasManager)) {
        reason = '월 매출 ' + salesLabel + ', ' + laborText + '로 매출 규모와 인건비 여력이 있어, 매니저를 세우고 점주는 관리 중심으로 돌리는 오토 체제를 검토하기 좋은 점포입니다';
      } else if (score >= 3) {
        reason = '월 매출 ' + salesLabel + ', ' + laborText + ' 구조라 매니저 1명을 두는 오토에 가까운 운영도 검토해 볼 수 있습니다';
      }
    } else if (intent === '반오토') {
      /* 파트타임 로테이션으로 돌릴 수 있는 인력 구조인지 */
      if (labor >= 10 && labor <= 20) score += 2;
      if (hasRotation) score += 3;
      if (sales >= 2500 && sales <= 5000) score += 2;
      if (hasManager) score += 1;

      if (score >= 5 && hasRotation) {
        reason = '월 매출 ' + salesLabel + ', ' + laborText + '에 파트타임 로테이션으로 돌아가는 구조라, 점주가 매장을 비우고 인력에게 맡기는 반오토 운영에 맞습니다';
      } else if (score >= 3) {
        reason = laborText + '로 파트타임 인력을 나눠 쓰는 반오토 운영을 검토할 만한 규모입니다';
      }
    } else if (intent === '직접 운영') {
      /* 점주가 직접 서면 인건비를 아낄 수 있는 규모인지 */
      if (labor >= 16) score += 2;
      else if (labor >= 12) score += 1;
      if (sales <= 3500) score += 2;
      else if (sales <= 5000) score += 1;
      else if (sales >= 6000) score -= 2;
      if (ownFriendly) score += 2;

      if (score >= 5 && ownFriendly) {
        reason = '월 매출 ' + salesLabel + ', ' + laborText + '로 소규모·테이크아웃 구조에 가까워, 점주가 직접 서서 인건비를 줄이는 운영이 수익에 유리합니다';
      } else if (score >= 3) {
        reason = '월 매출 ' + salesLabel + ', ' + laborText + '라 점주가 직접 나서면 그만큼 지출을 줄일 수 있는 규모입니다';
      }
    }
    return { score: score, reason: reason };
  }

  function matchListings(criteria) {
    var bandOrder = { under1: 0, '1': 1, '2': 2, over3: 3 };

    // 거래완료(status: closed)·비노출 매물은 손님께 권하지 않습니다.
    var pool = (state.listings || []).filter(function (L) {
      return !!L && L.visible !== false && L.status !== 'closed';
    });

    // 지역을 말씀하셨으면 같은 지역 안에서 먼저 찾습니다.
    if (criteria.region) {
      var regional = pool.filter(function (L) { return L.region === criteria.region; });
      if (regional.length) pool = regional;
    }

    var scored = pool.map(function (L) {
      var score = 0;
      var reasons = [];
      var lb = budgetBand(costPartsOf(L).premiumManwon);

      if (criteria.region && L.region === criteria.region) { score += 4; reasons.push(L.area + ' · ' + L.area_note); }

      if (criteria.budget) {
        var want = criteria.budget === '1억 미만' ? 'under1'
          : criteria.budget === '1억대' ? '1'
          : criteria.budget === '2억대' ? '2' : 'over3';
        if (lb === want) { score += 4; reasons.push('권리금 ' + L.initial_cost.label + '으로 말씀하신 ' + criteria.budget + ' 조건에 맞습니다'); }
        else if (Math.abs(bandOrder[lb] - bandOrder[want]) === 1) {
          score += 2;
          reasons.push('권리금 ' + L.initial_cost.label + '로 예산보다 ' + (bandOrder[lb] > bandOrder[want] ? '조금 높은' : '조금 낮은') + ' 구간입니다');
        }
      }

      if (criteria.operation) {
        var fit = operationFit(L, criteria.operation);
        score += fit.score;
        if (fit.reason) reasons.push(fit.reason);
      }

      if (criteria.category) {
        var blob = searchBlob(L);
        if (L.category === criteria.category || blob.indexOf(criteria.category.toLowerCase()) !== -1) {
          score += 3;
        }
      }

      if (criteria.tokens && criteria.tokens.length) {
        var blob2 = searchBlob(L);
        var hits = criteria.tokens.filter(function (w) { return blob2.indexOf(w) !== -1; }).slice(0, 2);
        score += hits.length;
      }

      return { listing: L, score: score, reasons: reasons };
    });

    scored.sort(function (a, b) { return b.score - a.score; });
    var best = scored.filter(function (s) { return s.score >= 3; }).slice(0, 2);
    var loose = best.length === 0;
    if (loose) best = scored.slice(0, 2);
    return { matches: best, loose: loose };
  }

  function conditionLabel(c) {
    var parts = [];
    if (c.region) parts.push(c.region);
    if (c.budget) parts.push(c.budget);
    if (c.operation) parts.push(c.operation);
    if (c.category) parts.push(c.category);
    return parts.join(' · ');
  }

  function miniCardHTML(m, masked) {
    var L = m.listing;
    var title = masked ? (L.region + ' · 지역 비공개') : (L.area + ' · ' + L.brand);
    var reason = masked
      ? L.category
      : (m.reasons.join(' / ') || L.area_note);
    function fig(label, value) {
      return '<div><span>' + label + '</span><b>' + (masked ? '입력 후 공개' : esc(value)) + '</b></div>';
    }
    return '' +
      '<div class="mini-list">' +
        '<button type="button" class="mini-card' + (masked ? ' is-masked' : '') + '"' +
          (masked ? ' tabindex="-1" aria-hidden="true"' : ' data-open="' + esc(L.id) + '"') + '>' +
          '<div class="mini-top">' +
            '<span class="mini-code">No. ' + esc(codeOf(L)) + '</span>' +
            '<strong>' + esc(title) + '</strong>' +
            '<span class="mini-tag">' + (masked ? '비공개 대기' : 'MATCH') + '</span>' +
          '</div>' +
          '<p class="mini-reason">' + esc(reason) + '</p>' +
          '<div class="mini-figures">' +
            fig('권리금', costPartsOf(L).premiumLabel) +
            fig('매장 규모', storeSizeLabel(L) || '상담 안내') +
            fig('월 매출', L.monthly_sales.label.replace('월 평균 ', '')) +
            fig('예상 순수익', L.profit.label.replace('월 ', '')) +
          '</div>' +
          '<span class="mini-more">' + (masked ? '4항목 입력 후 확인' : '상세 보기 →') + '</span>' +
        '</button>' +
      '</div>';
  }

  function teaserHTML(matches, note) {
    var rows = matches.map(function (m) {
      var L = m.listing;
      return '' +
        '<div class="teaser-row">' +
          '<span class="tr-lock" aria-hidden="true">' + lockIcon() + '</span>' +
          '<div class="tr-main">' +
            '<strong>' + esc(L.region) + ' · 지역 비공개</strong>' +
            '<span>No. ' + esc(codeOf(L)) + ' · ' + esc(L.category) + '</span>' +
          '</div>' +
          '<span class="tr-open">초기 인수<br />입력 후 공개</span>' +
        '</div>';
    }).join('');

    return '' +
      '<div class="teaser">' +
        '<div class="teaser-head">' +
          '<span class="lock-badge">' + lockIcon() + '4가지 입력 후 공개</span>' +
          '<strong>후보 ' + matches.length + '곳이 준비됐습니다</strong>' +
          '<p>희망 업종·지역·예산·연락처를 남기면 매칭 이유와 상세 요약이 바로 열립니다.</p>' +
        '</div>' +
        '<div class="teaser-rows">' + rows + '</div>' +
        (note ? '<p class="teaser-note">' + esc(note) + '</p>' : '') +
        '<button class="btn btn-gold teaser-cta" type="button" data-open-gate="match">AI 맞춤 매칭 결과 확인</button>' +
      '</div>';
  }

  /* 응답 뒤에는 사용자 질문이 아니라 '방금 온 답변과 다음 동작 버튼'이 보이도록 채팅 로그를 내립니다.
     (예전에는 마지막 질문 자리로 되돌려 답변·CTA가 로그 아래로 잘렸습니다)
     상단 고정 헤더에 가려지는 부분은 보이는 영역에서 제외합니다. */
  function visibleLogTop(log, logRect) {
    var top = logRect.top;
    var head = document.querySelector('.site-header');
    if (head) {
      var hs = window.getComputedStyle(head);
      if (hs.position === 'fixed' || hs.position === 'sticky') {
        top = Math.max(top, head.getBoundingClientRect().bottom);
      }
    }
    return top;
  }

  function scrollChatToAction(actionEl) {
    var log = $('#chatLog');
    if (!log) return;
    var target = actionEl || log.lastElementChild;
    if (!target) return;
    var lr = log.getBoundingClientRect();
    var tr = target.getBoundingClientRect();
    var viewTop = visibleLogTop(log, lr);
    var visH = lr.bottom - viewTop;
    if (visH < 80) visH = lr.height;   // 헤더에 다 가려진 예외 상황은 로그 높이 기준으로
    var hidden = Math.max(0, viewTop - lr.top);
    var top = tr.top - lr.top + log.scrollTop;
    var bottom = tr.bottom - lr.top + log.scrollTop;
    var pad = 10;
    if (bottom - top <= visH - pad) {
      /* 답변 블록이 보이는 영역에 다 들어오면 위쪽에 맞춘다 */
      log.scrollTop = Math.max(0, top - hidden - pad);
    } else {
      /* 길면 버튼이 있는 아래쪽이 보이도록 내린다 */
      log.scrollTop = Math.max(0, bottom - hidden - visH + pad);
    }
  }

  function respond(criteria) {
    var cond = conditionLabel(criteria);
    var res = matchListings(criteria);
    var ctaId = res.matches.length ? res.matches[0].listing.id
      : ((state.listings || []).filter(function (L) { return L.visible !== false && L.status !== 'closed'; })[0] || {}).id;
    state.lastCriteria = criteria;
    state.lastMatches = res.matches.map(function (m) { return m.listing; });

    var regionMissing = (criteria.region && !regionHasStores(criteria.region)) ? criteria.region : '';

    var intro;
    if (regionMissing) {
      /* 등록 점포가 없는 지역을 물었을 때는 조용히 다른 지역 매물만 보여 주지 않고 먼저 밝힙니다. */
      intro = '<p>현재 <b>' + esc(regionMissing) + '</b>에 공개 등록된 점포가 없습니다. ' +
        '조건을 남겨 주시면 비공개 매물 입고 시 먼저 안내드리며, 참고용으로 조건이 비슷한 다른 지역 점포를 함께 보여 드립니다.</p>';
    } else if (!cond) {
      intro = '<p>조건을 조금 더 알려주시면 딱 맞는 후보를 골라 드릴 수 있어요. 우선 <b>등록된 점포</b> 중에서 조건을 넓게 봤을 때 비교적 무난한 두 곳을 골랐습니다.</p>';
    } else if (res.loose) {
      intro = '<p>말씀하신 <b>' + esc(cond) + '</b> 조건에 정확히 맞는 점포는 아직 등록되어 있지 않습니다. 대신 조건에 가까운 순서로 <b>' + res.matches.length + '곳</b>을 추렸습니다.</p>';
    } else {
      intro = '<p>말씀하신 <b>' + esc(cond) + '</b> 조건으로 등록된 점포를 비교했어요. 조건에 가까운 후보 <b>' + res.matches.length + '곳</b>입니다.</p>';
    }
    if (criteria.operation) {
      intro += '<p class="op-note">점포마다 운영 형태를 따로 표시하지는 않습니다. 대신 <b>매출 규모 · 인건비 비중 · 매장 규모</b>를 보고 말씀하신 운영 계획이 통할 점포를 골라, 아래 카드에 판단 이유를 적었습니다.</p>';
    }

    // 잠금 안내: 매칭 결과 상세는 4가지 입력 후에 공개됩니다.
    if (!hasLead() && res.matches.length) {
      addMessage(intro);
      var teaserMsg = addMessage(teaserHTML(res.matches, regionMissing
        ? regionMissing + '에는 공개 등록 점포가 없어, 조건이 비슷한 다른 지역 후보를 참고용으로 보여 드립니다.'
        : ''), 'bot', 'msg-wide');
      addMessage(
        '<p>희망 업종·지역·예산·연락처 4가지를 남기시면 매칭 이유와 상세 요약이 바로 열립니다. 한 번 입력하면 이 브라우저에서는 다시 묻지 않습니다.</p>' +
        '<div class="msg-cta">' +
          '<a class="btn btn-navy" href="' + PHONE_TEL + '">전화 상담 010-2885-5553</a>' +
        '</div>'
      );
      bindChatActions();
      scrollChatToAction(teaserMsg.querySelector('.teaser') || teaserMsg);
      return;
    }

    addMessage(intro);
    if (res.matches.length) {
      addMessage(res.matches.map(function (m) { return miniCardHTML(m); }).join(''));
      addMessage(
        '<p>세부 수익 구조와 실제 위치는 여기에서 공개하지 않습니다. 표시된 수치는 점주 제시 자료 기준의 값이고, 인력 운영과 배달 비중에 따라 실제 수익은 달라집니다.</p>' +
        '<div class="msg-cta">' +
          '<a class="btn btn-navy" href="' + PHONE_TEL + '">전화 상담 010-2885-5553</a>' +
          '<button class="btn btn-gold" type="button" data-open-request="' + esc(ctaId) + '">1:1 상담 요청</button>' +
        '</div>'
      );
    } else {
      addMessage(
        '<p>지금은 조건에 맞는 등록 점포가 없습니다. 어떤 조건까지 조정 가능한지 알려주시면 후보를 다시 정리해 드릴게요.</p>' +
        '<div class="msg-cta"><a class="btn btn-navy" href="' + PHONE_TEL + '">전화 상담 010-2885-5553</a></div>'
      );
    }
    bindChatActions();
    scrollChatToAction();
  }

  function bindChatActions() {
    var log = $('#chatLog');
    $all('[data-open-gate]', log).forEach(function (btn) {
      if (btn.dataset.bound) return;
      btn.dataset.bound = '1';
      btn.addEventListener('click', function () {
        openGate('form', {
          pending: { type: 'match', criteria: state.lastCriteria },
          context: { source: 'matching', criteria: state.lastCriteria, stores: state.lastMatches || [] }
        });
      });
    });
    $all('[data-open]', log).forEach(function (btn) {
      if (btn.dataset.bound) return;
      btn.dataset.bound = '1';
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-open');
        var L = state.listings.filter(function (x) { return x.id === id; })[0];
        if (L) openModal(L, 'detail');
      });
    });
    $all('[data-open-request]', log).forEach(function (btn) {
      if (btn.dataset.bound) return;
      btn.dataset.bound = '1';
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-open-request');
        var L = state.listings.filter(function (x) { return x.id === id; })[0];
        if (L) openModal(L, 'form');
      });
    });
  }

  function submitConcierge(rawText) {
    if (chatBusy) return;
    chatBusy = true;

    var parsed = parseInput(rawText);
    var criteria = {
      region: parsed.region || state.chips.region,
      budget: parsed.budget || state.chips.budget,
      operation: parsed.operation || '',
      category: parsed.category,
      tokens: parsed.tokens
    };

    var cond = conditionLabel(criteria);
    var userLine = cond || rawText.trim();
    if (!userLine) {
      toast('지역·예산을 고르거나 "서울 2억대 카페"처럼 문장으로 적어 주세요.');
      chatBusy = false;
      return;
    }
    addMessage('<p>' + esc(userLine) + '</p>', 'user');

    var typing = addTyping();
    var delay = 550 + Math.random() * 450;
    setTimeout(function () {
      if (typing && typing.parentNode) typing.parentNode.removeChild(typing);
      respond(criteria);
      chatBusy = false;
    }, delay);
  }

  function initConcierge() {
    var form = $('#conciergeForm');
    var input = $('#conciergeInput');

    $all('.chips').forEach(function (group) {
      var key = group.getAttribute('data-group');
      group.addEventListener('click', function (e) {
        var chip = e.target.closest('.chip');
        if (!chip) return;
        var value = chip.getAttribute('data-value');
        var already = chip.getAttribute('aria-pressed') === 'true';
        $all('.chip', group).forEach(function (c) { c.setAttribute('aria-pressed', 'false'); });
        if (already) {
          state.chips[key] = '';
        } else {
          chip.setAttribute('aria-pressed', 'true');
          state.chips[key] = value || '';
        }
      });
    });

    $all('.example').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var text = btn.getAttribute('data-example') || '';
        if (input) input.value = text;
        // 예시 문장은 입력값으로만 쓰고, 칩 선택은 초기화합니다.
        $all('.chips .chip').forEach(function (c) { c.setAttribute('aria-pressed', 'false'); });
        state.chips = { region: '', budget: '' };
        submitConcierge(text);
      });
    });

    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var text = input ? input.value : '';
        submitConcierge(text);
        if (input) input.value = '';
      });
    }
  }

  /* ---------------- 내 조건 매장 찾기 바로가기 ---------------- */
  function initAiJump() {
    var links = $all('[data-jump-concierge]');
    if (!links.length) return;
    links.forEach(function (link) {
      link.addEventListener('click', function (e) {
        var section = $('#concierge');
        var input = $('#conciergeInput');
        if (!section) return;
        e.preventDefault();
        section.scrollIntoView({ behavior: 'smooth', block: 'start' });
        if (history.replaceState) history.replaceState(null, '', '#concierge');
        if (!input) return;
        /* 스크롤이 끝난 뒤 입력창에 커서를 둔다. 모바일 키보드가 같이 올라온다. */
        window.setTimeout(function () {
          try { input.focus({ preventScroll: true }); } catch (err) { input.focus(); }
        }, 520);
      });
    });
  }

  /* ---------------- misc ---------------- */
  function initHeader() {
    var toggle = $('.nav-toggle');
    var nav = $('#mainNav');
    if (!toggle || !nav) return;
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
    });
    $all('a', nav).forEach(function (a) {
      a.addEventListener('click', function () {
        nav.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  function initModalGlobal() {
    modal = $('#modal');
    if (!modal) return;

    /* 뒤로·앞으로 가기로 모달을 닫거나 다시 엽니다. */
    window.addEventListener('popstate', handleModalPopState);

    $all('[data-close-modal]', modal).forEach(function (el) {
      el.addEventListener('click', closeModal);
    });

    document.addEventListener('keydown', function (e) {
      var bmEl = $('#budgetModal');
      if (bmEl && !bmEl.hidden) {
        if (e.key === 'Escape') { e.preventDefault(); closeBudgetFinder(); return; }
        if (e.key === 'Tab') {
          var bFocus = $all('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])', bmEl)
            .filter(function (el) { return el.offsetParent !== null; });
          if (!bFocus.length) return;
          var bFirst = bFocus[0];
          var bLast = bFocus[bFocus.length - 1];
          if (e.shiftKey && document.activeElement === bFirst) { e.preventDefault(); bLast.focus(); }
          else if (!e.shiftKey && document.activeElement === bLast) { e.preventDefault(); bFirst.focus(); }
        }
        return;
      }
      if (gateEl && !gateEl.hidden) {
        if (e.key === 'Escape') { e.preventDefault(); closeGate(); return; }
        if (e.key === 'Tab') {
          var gFocus = $all('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])', gateEl)
            .filter(function (el) { return el.offsetParent !== null; });
          if (!gFocus.length) return;
          var gFirst = gFocus[0];
          var gLast = gFocus[gFocus.length - 1];
          if (e.shiftKey && document.activeElement === gFirst) { e.preventDefault(); gLast.focus(); }
          else if (!e.shiftKey && document.activeElement === gLast) { e.preventDefault(); gFirst.focus(); }
        }
        return;
      }
      var cmEl = $('#compareModal');
      if (cmEl && !cmEl.hidden) {
        if (e.key === 'Escape') { e.preventDefault(); closeCompare(); return; }
        return;
      }
      var smEl = $('#sellModal');
      if (smEl && !smEl.hidden) {
        if (e.key === 'Escape') { e.preventDefault(); closeSell(); return; }
        return;
      }
      if (e.key === 'Escape' && modal && !modal.hidden) closeModal();
      if (e.key === 'Tab' && modal && !modal.hidden) {
        var focusables = $all('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])', modal)
          .filter(function (el) { return el.offsetParent !== null; });
        if (!focusables.length) return;
        var first = focusables[0];
        var last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  }

  function initKakao() {
    $all('[data-copy-kakao]').forEach(function (btn) {
      btn.addEventListener('click', copyKakao);
    });
  }

  /* 문자 원탭 — 모바일은 sms: 로 문자 앱을 바로 열고,
     PC처럼 문자 앱이 없는 기기는 본문을 복사해 붙여 넣도록 안내합니다. */
  function initSmsFallback() {
    document.addEventListener('click', function (e) {
      var a = e.target && e.target.closest ? e.target.closest('a[data-sms-listing]') : null;
      if (!a || isMobileUA()) return;
      e.preventDefault();
      var code = a.getAttribute('data-sms-listing');
      var L = (state.listings || []).filter(function (x) { return codeOf(x) === code; })[0] || state.currentListing;
      var text = L ? listingSmsBody(L) : '';
      copyText(text).then(function () {
        toast('문자 내용을 복사했어요. 010-2885-5553으로 붙여넣어 보내 주세요.');
      }).catch(function () {
        toast('010-2885-5553으로 문자 주시면 바로 안내드립니다.');
      });
    });
  }

  /* ---------------- 링크로 들어온 물건 바로 열기 ----------------
     텔레그램 알림의 링크(?id=AP-005 · ?id=ap-005 · #AP-005)를 누르면
     목록에서 그 물건을 찾아 상세 창을 바로 보여 줍니다. */
  /* 2026-12-14 중복 정리로 내린 번호 — 같은 매장이 다른 번호로 남아 있습니다.
     예전 링크(?id=AP-177)로 들어와도 '거래 완료'가 아니라 실제 매물이 열리게 합니다. */
  var MERGED_LISTING_CODES = { 'AP-177': 'AP-006', 'AP-181': 'AP-009', 'AP-185': 'AP-011' };

  function requestedListingFromUrl() {
    var raw = '';
    try {
      var q = new URLSearchParams(location.search || '');
      raw = q.get('id') || q.get('code') || '';
    } catch (e) { raw = ''; }
    if (!raw) {
      var h = String(location.hash || '').replace(/^#!?\/?/, '');
      if (/^(?:ap-?)?[0-9]{1,5}$/i.test(h)) {
        raw = h;
      } else {
        var m = h.match(/(?:^|[&?])id=([A-Za-z0-9%\-]+)/);
        if (m) {
          try { raw = decodeURIComponent(m[1]); } catch (e2) { raw = m[1]; }
        }
      }
    }
    raw = String(raw || '').trim();
    if (!raw) return null;
    var want = normalizeCode(raw);
    if (MERGED_LISTING_CODES[want]) want = MERGED_LISTING_CODES[want];
    /* 2027-01-01 — 공개 중복으로 숨긴 번호의 옛 링크(?id=AP-3018 · #id=AP-3018)는
       같은 매장 대표 번호(duplicate_of, 예: AP-151)로 자동 이동합니다. */
    if (PUBLIC_HIDDEN[want]) want = PUBLIC_HIDDEN[want];
    var wantLower = raw.toLowerCase();
    return state.listings.filter(function (L) {
      if (want && codeOf(L) === want) return true;
      if (L.id && String(L.id).toLowerCase() === wantLower) return true;
      if (L.code && String(L.code).toLowerCase() === wantLower) return true;
      return false;
    })[0] || null;
  }

  function openListingFromUrl() {
    var L = requestedListingFromUrl();
    if (!L) return false;
    if (isClosedListing(L)) { openModal(L, 'closed'); return true; }
    if (L.visible === false) return false;
    /* 2026-12-31 — 실험 1: #inquiry(또는 ?inquiry=1)로 들어오면 상세가 아니라 내역서 요청 폼을 바로 연다.
       정적 점포 페이지의 '내역서 요청' 버튼과 블로그 CTA(/stores/ap-0xx.html#inquiry)가 같은 자리로 이어집니다. */
    if (inquiryIntentInUrl()) { openModal(L, 'form', { source: 'store_detail' }); return true; }
    openModal(L, 'detail');
    return true;
  }

  function inquiryIntentInUrl() {
    try {
      var h = String(location.hash || '').toLowerCase();
      if (h === '#inquiry' || h === '#request') return true;
      var q = new URLSearchParams(location.search || '');
      if (q.get('inquiry') === '1') return true;
    } catch (e) { /* 무시 */ }
    return false;
  }

  /* 주소에 ?id= 가 있는데 지금 목록에 없는 매물(예전에 내렸거나 삭제한 매물)이면
     빈 화면 대신 '지금 진행 중인 매물' 안내로 받아 줍니다.
     관리자 화면에서 새로 올린 매물을 서버 동기화로 먼저 받아 온 뒤에 판단합니다. */
  function openUnknownListingFromUrl() {
    if (!listingCodeInUrl()) return false;
    if (modal && !modal.hidden) return false;
    if (requestedListingFromUrl()) return false;
    if (!(state.listings || []).length) return false;
    openModal(null, 'closed');
    return true;
  }

  /* ---------------- PWA · 홈 화면 앱 추가 ----------------
     - 서비스워커 등록: 재방문 시 빠르게 열리고, 오프라인에서도 마지막 화면이 뜹니다.
     - 안드로이드·크롬: beforeinstallprompt 를 잡아 두었다가 '앱 설치' 버튼으로 띄웁니다.
     - 아이폰 사파리: 설치 API가 없어 '공유 → 홈 화면에 추가' 안내로 대신합니다.
     - 이미 앱으로 열려 있거나(standalone) 최근에 닫았으면 배너를 띄우지 않습니다.
     ------------------------------------------------------ */
  var PWA_DISMISS_KEY = 'apPartnerPwaDismissed';
  var PWA_DISMISS_DAYS = 120;
  var pwaDeferredPrompt = null;
  var pwaBanner = null;

  function isStandalone() {
    try {
      if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return true;
    } catch (e) { /* 무시 */ }
    return !!(window.navigator && window.navigator.standalone === true);
  }

  function isIosDevice() {
    var ua = String(navigator.userAgent || '');
    var ios = /iPad|iPhone|iPod/.test(ua);
    if (!ios && /Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ios = true; /* iPadOS */
    return ios;
  }

  function isIosSafari() {
    var ua = String(navigator.userAgent || '');
    if (!isIosDevice()) return false;
    /* 크롬·파이어폭스·엣지·네이버·카카오 등 인앱 브라우저는 홈 화면 추가 메뉴가 다릅니다. */
    return !/CriOS|FxiOS|EdgiOS|Whale|NAVER|KAKAO|DaumApps|Instagram|FBAN|FBAV/i.test(ua);
  }

  function pwaDismissed() {
    try {
      var t = Number(localStorage.getItem(PWA_DISMISS_KEY) || 0);
      return t > 0 && (Date.now() - t) < PWA_DISMISS_DAYS * 86400000;
    } catch (e) { return false; }
  }

  function rememberPwaDismiss() {
    try { localStorage.setItem(PWA_DISMISS_KEY, String(Date.now())); } catch (e) { /* 무시 */ }
  }

  function showPwaBanner(mode) {
    if (!pwaBanner || isStandalone() || pwaDismissed()) return;
    var cta = $('#pwaInstallBtn');
    var note = $('#pwaBannerNote');
    if (mode === 'ios') {
      if (cta) cta.textContent = '추가 방법';
      if (note) note.textContent = '아이폰은 공유 버튼으로 홈 화면에 추가할 수 있어요.';
    }
    pwaBanner.hidden = false;
    document.body.classList.add('pwa-on');
    /* 다음 프레임에 show 를 붙여야 아래에서 올라오는 효과가 살아납니다. */
    window.requestAnimationFrame(function () { pwaBanner.classList.add('show'); });
  }

  function hidePwaBanner(remember) {
    if (remember) rememberPwaDismiss();
    if (!pwaBanner) return;
    pwaBanner.classList.remove('show');
    document.body.classList.remove('pwa-on');
    setTimeout(function () {
      if (pwaBanner && !pwaBanner.classList.contains('show')) pwaBanner.hidden = true;
    }, 320);
  }

  /* 설치 이벤트는 DOM 준비 전에 올 수도 있어, 스크립트가 실행되는 즉시 잡아 둡니다. */
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    pwaDeferredPrompt = e;
    showPwaBanner('android');
  });

  window.addEventListener('appinstalled', function () {
    pwaDeferredPrompt = null;
    hidePwaBanner(true);
    toast('홈 화면에 추가되었습니다. 앱 아이콘으로 바로 열 수 있어요.');
  });

  function initPwa() {
    pwaBanner = $('#pwaBanner');

    if (pwaBanner) {
      var closeBtn = $('#pwaBannerClose');
      if (closeBtn) closeBtn.addEventListener('click', function () { hidePwaBanner(true); });

      var cta = $('#pwaInstallBtn');
      if (cta) cta.addEventListener('click', function () {
        if (pwaDeferredPrompt) {
          var prompt = pwaDeferredPrompt;
          pwaDeferredPrompt = null;
          try { prompt.prompt(); } catch (e) { /* 무시 */ }
          var done = function () { hidePwaBanner(true); };
          if (prompt.userChoice && prompt.userChoice.then) prompt.userChoice.then(done, done);
          else done();
          return;
        }
        /* 설치 창을 띄울 수 없는 환경: 직접 추가하는 방법을 안내합니다. */
        var note = $('#pwaBannerNote');
        if (note) note.textContent = isIosDevice()
          ? '사파리 아래 공유(□↑) 버튼 → “홈 화면에 추가”를 눌러 주세요.'
          : '브라우저 오른쪽 위 ⋮ 메뉴 → “앱 설치” 또는 “홈 화면에 추가”를 눌러 주세요.';
        cta.textContent = '확인';
      });
    }

    /* 페이지를 여는 도중 이미 beforeinstallprompt 가 잡혔다면 바로 배너를 띄웁니다. */
    if (pwaDeferredPrompt) showPwaBanner('android');

    /* 설치 API가 없는 아이폰 사파리에서는 잠시 뒤 조용히 안내 배너를 띄웁니다. */
    if (!isStandalone() && isIosSafari()) {
      setTimeout(function () {
        if (!pwaDeferredPrompt) showPwaBanner('ios');
      }, 3200);
    }

    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('sw.js').catch(function () { /* 등록 실패는 조용히 무시 */ });
      });
    }
  }

  /* ---------------- 빠른 조건 칩 · 지역별 현황 ----------------
     2026-11-28 추가: 히어로 아래 빠른 조건 칩과 시·도별 점포 건수 보드.
     둘 다 같은 state.filters 를 고치므로 목록·지역 선택·예산 선택과 항상 같이 움직입니다. */
  var REGION_ORDER = ['서울', '경기', '인천', '대전', '충남', '충북', '대구', '강원', '경북', '경남', '전북', '광주', '부산', '세종', '울산', '전남', '제주'];
  var METRO_REGIONS = ['서울', '경기', '인천'];

  function syncCondChips() {
    var f = state.filters;
    var counts = (state.listings && state.listings.length) ? condCounts() : null;
    $all('#condChips .cond-chip').forEach(function (chip) {
      var val = chip.getAttribute('data-cond') || '';
      chip.setAttribute('aria-pressed', (f.cond || '') === val ? 'true' : 'false');
      var n = chip.querySelector('.cond-n');
      if (n) {
        if (counts) n.textContent = String((val === '' ? counts.all : (counts[val] || 0)));
        else n.textContent = '';
      }
    });
    var budget = $('#filterBudget');
    if (budget) budget.value = f.budget || '';
    var region = $('#filterRegion');
    if (region) region.value = f.region || '';
    var category = $('#filterCategory');
    if (category) category.value = f.category || '';
    syncListingChips();
    syncRegionBoard();
  }

  /* ---------------- 목록 필터 칩 (PC) --------------
     2026-12-06 추가: #listings 의 지역·업종·예산을 PC(769px 이상)에서는 원클릭 칩으로,
     휴대폰(768px 이하)에서는 기존 드롭다운으로 씁니다. 두 컨트롤은 같은 state.filters 를
     고치므로 어느 쪽을 눌러도 목록·건수·초기화·위쪽 빠른 조건 칩이 함께 움직입니다. */
  function syncListingChips() {
    var box = $('#filterChips');
    if (!box) return;
    var f = state.filters;
    $all('#filterChips .opt-chip').forEach(function (chip) {
      var group = chip.getAttribute('data-chip');
      var val = chip.getAttribute('data-value') || '';
      var on = false;
      if (group === 'region') on = val ? f.region === val : !f.region;
      else if (group === 'category') on = (f.category || '') === val;
      else if (group === 'budget') on = (f.budget || '') === val;
      chip.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    fillRegionChipCounts();
  }

  /* 지역 칩 옆 건수 — 다른 조건(업종·예산·빠른 조건·검색어)을 건 상태에서 그 지역이
     몇 곳 남는지를 보여 줍니다. 누르기 전에 결과가 얼마나 될지 보이게 하려는 것입니다. */
  function regionChipCounts() {
    var f = state.filters;
    var q = String(f.q || '').trim().toLowerCase();
    var tokens = q.split(/\s+/).filter(Boolean);
    var counts = {};
    var total = 0;
    state.listings.forEach(function (L) {
      if (L.visible === false || L.status === 'closed') return;
      if (f.region && L.region !== f.region) return;
      if (f.category && L.category !== f.category) return;
      if (f.budget && budgetBand(costPartsOf(L).premiumManwon) !== f.budget) return;
      if (!matchesCond(L)) return;
      if (tokens.length) {
        var blob = searchBlob(L);
        for (var i = 0; i < tokens.length; i++) {
          if (blob.indexOf(tokens[i]) === -1) return;
        }
      }
      var r = L.region || '기타';
      counts[r] = (counts[r] || 0) + 1;
      total++;
    });
    return { counts: counts, total: total };
  }

  function fillRegionChipCounts() {
    var res = regionChipCounts();
    $all('#filterChips .opt-chip[data-chip="region"]').forEach(function (chip) {
      var n = chip.querySelector('.chip-n');
      if (!n) return;
      var val = chip.getAttribute('data-value') || '';
      n.textContent = String(val ? (res.counts[val] || 0) : res.total);
    });
  }

  function initListingChips() {
    var box = $('#filterChips');
    if (!box) return;
    box.addEventListener('click', function (e) {
      var chip = e.target.closest('.opt-chip');
      if (!chip) return;
      var group = chip.getAttribute('data-chip');
      var val = chip.getAttribute('data-value') || '';
      var f = state.filters;
      if (group === 'region') {
        f.region = (f.region === val) ? '' : val;
        if (f.region) f.metro = false;
      } else if (group === 'category') {
        f.category = (f.category === val) ? '' : val;
      } else if (group === 'budget') {
        f.budget = (f.budget === val) ? '' : val;
      }
      state.limit = LIST_PAGE;
      renderListings();
    });
  }

  function syncRegionBoard() {
    var active = state.filters.region || '';
    var all = !state.filters.region && !state.filters.metro;
    $all('#regionGrid [data-region]').forEach(function (card) {
      var r = card.getAttribute('data-region') || '';
      card.setAttribute('aria-pressed', (r ? r === active : all) ? 'true' : 'false');
    });
    $all('#regionBoard .map-region').forEach(function (group) {
      var r = group.getAttribute('data-region') || '';
      group.classList.toggle('is-active', r === active);
      group.classList.toggle('is-metro', !!state.filters.metro && METRO_REGIONS.indexOf(r) !== -1);
    });
  }

  /* 지도 라벨·음영·상단 합계 — 목록과 같은 집계를 씁니다. */
  function updateRegionMap(counts, total) {
    var metro = 0;
    METRO_REGIONS.forEach(function (r) { metro += counts[r] || 0; });
    var elTotal = $('#regionMapTotal');
    if (elTotal) elTotal.textContent = total;
    var elMetro = $('#regionMapMetro');
    if (elMetro) elMetro.textContent = metro;
    $all('#regionBoard .map-region').forEach(function (group) {
      var r = group.getAttribute('data-region') || '';
      var c = counts[r] || 0;
      var num = group.querySelector('.mr-num');
      if (num) num.textContent = c;
      var lvl = c >= 30 ? 4 : (c >= 10 ? 3 : (c >= 3 ? 2 : (c >= 1 ? 1 : 0)));
      group.classList.remove('lvl-0', 'lvl-1', 'lvl-2', 'lvl-3', 'lvl-4');
      group.classList.add('lvl-' + lvl);
    });
  }

  function renderRegionBoard() {
    var grid = $('#regionGrid');
    if (!grid) return;
    var counts = {};
    var total = 0;
    state.listings.forEach(function (L) {
      if (L.visible === false || L.status === 'closed') return;
      var r = L.region || '기타';
      counts[r] = (counts[r] || 0) + 1;
      total++;
    });
    /* 시·도 17곳을 모두 같은 순서로 보여 줍니다(점포가 없는 지역은 0곳). */
    var keys = REGION_ORDER.slice();
    Object.keys(counts).forEach(function (r) {
      if (keys.indexOf(r) === -1) keys.push(r);
    });
    keys.sort(function (a, b) {
      if ((counts[b] || 0) !== (counts[a] || 0)) return (counts[b] || 0) - (counts[a] || 0);
      return REGION_ORDER.indexOf(a) - REGION_ORDER.indexOf(b);
    });
    var max = 1;
    keys.forEach(function (r) { if ((counts[r] || 0) > max) max = counts[r]; });
    var html = '<button class="region-card" type="button" data-region="" aria-pressed="false">' +
      '<span class="rc-name">전체</span>' +
      '<span class="rc-bar" aria-hidden="true"><span class="rc-bar-fill" style="width:100%"></span></span>' +
      '<span class="rc-count">' + total + '<em>곳</em></span></button>';
    html += keys.map(function (r) {
      var c = counts[r] || 0;
      var w = c ? Math.max(8, Math.round(Math.sqrt(c / max) * 100)) : 0;
      return '<button class="region-card" type="button" data-region="' + esc(r) + '" aria-pressed="false">' +
        '<span class="rc-name">' + esc(r) + '</span>' +
        '<span class="rc-bar" aria-hidden="true"><span class="rc-bar-fill" style="width:' + w + '%"></span></span>' +
        '<span class="rc-count">' + c + '<em>곳</em></span></button>';
    }).join('');
    grid.innerHTML = html;
    updateRegionMap(counts, total);
    syncRegionBoard();
  }

  /* 지도·목록 어느 쪽을 눌러도 같은 필터가 걸리고 목록으로 이동합니다. */
  function selectRegion(r) {
    state.filters.region = r;
    state.filters.metro = false;
    state.limit = LIST_PAGE;
    renderListings();
    var list = $('#listingGrid');
    if (list) list.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* 2026-12-28 — 첫 화면 조건 태그 칩(전체 · 소자본 · 고수익 · 빠른 회수).
     한 칩만 선택되고(전체로 돌아가기 포함), 기존 검색·지역·업종·예산 필터와 AND 로 묶입니다.
     누르면 목록으로 이동하고 칩의 건수는 검색·지역·업종·예산만 반영해 다시 셉니다. */
  function initCondChips() {
    var wrap = $('#condChips');
    if (!wrap) return;
    wrap.addEventListener('click', function (e) {
      var chip = e.target.closest('.cond-chip');
      if (!chip) return;
      var val = chip.getAttribute('data-cond') || '';
      var f = state.filters;
      f.cond = (f.cond === val) ? '' : val;
      state.limit = LIST_PAGE;
      renderListings();
      scrollToListings();
    });
  }

  /* ---------------- TODAY PICK (오늘의 알짜 매물 1곳) ----------------
     2026-12-28 — 첫 화면(히어로 바로 아래) 스포트라이트 카드 1곳.
     · 조건: status "live" · 공개, 수익 숫자 있음(빈 칸 금지), 권리금 > 0, 회수 20개월 이하,
             상세 카드가 충분한 매물(포인트 8개 이상 · 점검 문구에 수치 차이 없음)
     · 현율님 직접 관리(AP-001~2999)를 우선하고, 없을 때만 팀원 등록 매물로 넘어갑니다.
     · KST 날짜(일)로 정해진 순번을 골라 매일 1곳씩 결정적으로 바뀝니다(회수 빠른 순).
     · 카드에는 공개 가능한 값(브랜드·지역·업종·권리금·월 순수익·회수 기간)만 넣습니다. */
  function todayPickDayIndex(nowMs) {
    var t = (typeof nowMs === 'number' ? nowMs : Date.now()) + RECO_KST_OFFSET;
    return Math.floor(t / 86400000);
  }
  function todayPickPool() {
    var own = [], other = [];
    (state.listings || []).forEach(function (L) {
      if (!L || L.visible === false || L.status !== 'live') return;
      var prem = listingPremium(L), prof = listingProfit(L);
      if (!(prem > 0) || !(prof >= 1000)) return;                 /* 수익 숫자 없는 매물 제외 */
      var months = prem / prof;
      if (!(months <= 20)) return;
      if ((L.points || []).length < 8) return;
      if (/차이가/.test(String(L.check_note || ''))) return;
      var n = recoNum(codeOf(L));
      (n >= 1 && n <= 2999 ? own : other).push({ L: L, months: months });
    });
    var pool = own.length ? own : other;
    pool.sort(function (a, b) {
      if (a.months !== b.months) return a.months - b.months;
      return codeOf(a.L) < codeOf(b.L) ? -1 : 1;
    });
    return pool.map(function (x) { return x.L; });
  }
  function todayPickListing(nowMs) {
    var pool = todayPickPool();
    if (!pool.length) return null;
    var idx = todayPickDayIndex(nowMs) % pool.length;
    return pool[idx];
  }
  function todayPickHTML(L, nowMs) {
    var photo = brandPhotoSrc(L.brand, codeOf(L));
    var c = costPartsOf(L);
    var prof = listingProfit(L);
    var months = Math.round((listingPremium(L) / prof) * 10) / 10;
    var d = new Date((typeof nowMs === 'number' ? nowMs : Date.now()) + RECO_KST_OFFSET);
    var dateTxt = (d.getUTCMonth() + 1) + '.' + d.getUTCDate() + ' (' + '일월화수목금토'.charAt(d.getUTCDay()) + ')';
    var profitTxt = String((L.profit && L.profit.label) || '').replace(/^월\s*(약\s*)?/, '$1') || ('약 ' + comma(prof) + '만 원');
    return '<div class="tp-thumb' + (photo ? ' is-photo' : '') + '">' +
        (photo
          ? '<img src="' + esc(photo) + '" alt="' + esc(L.brand) + ' 브랜드 참고 이미지" width="1000" height="625" loading="lazy" decoding="async" />'
          : '<span>' + esc(L.brand) + '</span>') +
      '</div>' +
      '<div class="tp-body">' +
        '<div class="tp-meta"><span class="tp-badge">TODAY PICK</span><span class="tp-date">' + esc(dateTxt) + '</span><span class="tp-code">No. ' + esc(codeOf(L)) + '</span></div>' +
        '<h3 class="tp-title">' + esc(L.brand) + '</h3>' +
        '<p class="tp-sub">' + esc(L.area || '') + (L.category ? ' · ' + esc(L.category) : '') + '</p>' +
        '<div class="tp-figs">' +
          '<span class="tp-rec">회수 약 ' + esc(String(months)) + '개월</span>' +
          '<span>권리금 <b>' + esc(c.premiumLabel) + '</b></span>' +
          '<span>월 순수익 <b>' + esc(profitTxt) + '</b></span>' +
        '</div>' +
      '</div>' +
      '<span class="tp-go" aria-hidden="true">›</span>';
  }
  function renderTodayPick() {
    var sec = $('#todayPick');
    var card = $('#todayPickCard');
    if (!sec || !card) return;
    var L = todayPickListing();
    if (!L) {
      sec.hidden = true;
      card.innerHTML = '';
      card.removeAttribute('data-id');
      return;
    }
    card.innerHTML = todayPickHTML(L);
    card.setAttribute('data-id', L.id);
    card.setAttribute('aria-label', 'TODAY PICK ' + storeLabel(L) + ' 상세 보기');
    sec.hidden = false;
  }
  function initTodayPick() {
    var sec = $('#todayPick');
    if (!sec) return;
    function openFromCard(e) {
      var card = e.target.closest('.tp-card');
      if (!card) return;
      var id = card.getAttribute('data-id');
      var L = state.listings.filter(function (x) { return x.id === id; })[0];
      if (L) openModal(L, 'detail');
    }
    sec.addEventListener('click', openFromCard);
    sec.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      if (!e.target.closest('.tp-card')) return;
      e.preventDefault();
      openFromCard(e);
    });
  }

  function initRegionBoard() {
    var board = $('#regionBoard');
    if (!board) return;
    board.addEventListener('click', function (e) {
      var target = e.target.closest('[data-region]');
      if (!target) return;
      selectRegion(target.getAttribute('data-region') || '');
    });
  }

  /* ---------------- 휴대폰(768px 이하) 접기/더보기 ----------------
     · 지역별 점포 현황: 지도 카드는 기본 접힘, 토글로 펼침/전기
     · 브랜드별 보기: 앞 8개만 보이고 '브랜드 더보기'로 나머지 펼침
     데스크톱(769px 이상)은 CSS로 늘 펼쳐져 있어 상태 클래스가 영향이 없습니다. */
  var MOBILE_QUERY = '(max-width: 768px)';

  function initCollapsibles() {
    var layout = $('.region-map-layout');
    var mapToggle = $('#regionMapToggle');
    var brandWrap = $('#storeIndexBrands');
    var brandToggle = $('#storeIndexMore');
    var setMapOpen = function () {};
    var setBrandsOpen = function () {};

    if (layout && mapToggle) {
      setMapOpen = function (open) {
        layout.classList.toggle('is-map-collapsed', !open);
        mapToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        mapToggle.textContent = open ? '🗺️ 전국 지도 접기' : '🗺️ 전국 지도 보기';
      };
      setMapOpen(false);
      mapToggle.addEventListener('click', function () {
        setMapOpen(layout.classList.contains('is-map-collapsed'));
      });
    }

    if (brandWrap && brandToggle) {
      var hiddenBrands = Math.max(0, brandWrap.querySelectorAll('a').length - 8);
      setBrandsOpen = function (open) {
        brandWrap.classList.toggle('is-open', open);
        brandToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        brandToggle.textContent = open
          ? '브랜드 접기'
          : '브랜드 더보기 (+' + hiddenBrands + '개)';
      };
      setBrandsOpen(false);
      brandToggle.addEventListener('click', function () {
        setBrandsOpen(!brandWrap.classList.contains('is-open'));
      });
    }

    /* 화면 폭이 바뀌어도 모바일에서는 늘 접힌 상태로 시작하게 맞춥니다. */
    if (window.matchMedia) {
      var mq = window.matchMedia(MOBILE_QUERY);
      var onChange = function (e) {
        if (e.matches) return;
        setMapOpen(false);
        setBrandsOpen(false);
      };
      if (mq.addEventListener) mq.addEventListener('change', onChange);
      else if (mq.addListener) mq.addListener(onChange);
    }
  }

  /* ---------------- 하단 상담 폼 (매장 인수 / 내 매장 매각) ----------------
     인수는 기존 4항목 게이트와 같은 type:'lead' 페이로드,
     매각은 기존 양도 의뢰와 같은 type:'sell_request' 페이로드를 그대로 보냅니다.
     (Apps Script · 텔레그램 · 관리자 손님 DB/양도 의뢰 탭과 호환) */
  var applyState = { mode: 'buy' };

  function setApplyMode(mode) {
    var m = mode === 'sell' ? 'sell' : 'buy';
    applyState.mode = m;
    $all('.apply-tab').forEach(function (t) {
      var on = t.getAttribute('data-apply-mode') === m;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $all('#applyForm .apply-panel').forEach(function (p) {
      p.hidden = p.getAttribute('data-panel') !== m;
    });
    var submit = $('#applySubmit');
    if (submit) submit.textContent = m === 'sell' ? '양도 접수하기' : '상담 접수하기';
    var err = $('#applyError');
    if (err) err.hidden = true;
  }

  function goApply(mode) {
    setApplyMode(mode);
    var target = $('#apply');
    if (target) {
      /* 페이지가 길어(점포 144곳) 부드러운 스크롤이 몇 초씩 걸립니다.
         두 화면 이상 떨어져 있으면 바로 이동하고, 가까우면 부드럽게 움직입니다. */
      var top = target.getBoundingClientRect().top + window.pageYOffset;
      var far = Math.abs(top - window.pageYOffset) > window.innerHeight * 2.2;
      if (far) {
        /* html{scroll-behavior:smooth} 때문에 'auto'도 부드럽게 움직입니다.
           긴 페이지에서 몇 초씩 흘러가는 것을 막으려고 잠깐 즉시 이동으로 바꿉니다. */
        var docEl = document.documentElement;
        var prev = docEl.style.scrollBehavior;
        docEl.style.scrollBehavior = 'auto';
        window.scrollTo(0, top - 90);
        window.requestAnimationFrame(function () { docEl.style.scrollBehavior = prev || ''; });
      } else {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
    setTimeout(function () {
      var first = mode === 'sell' ? $('#applySellBrand') : $('#applyCategory');
      if (first && first.focus) { try { first.focus({ preventScroll: true }); } catch (e) { /* 무시 */ } }
    }, 360);
  }

  function applyReceiptHTML(payload, mode) {
    var rows;
    if (mode === 'sell') {
      var rentTotal = (Number(payload.rent_manwon) || 0) + (Number(payload.maintenance_manwon) || 0);
      rows = [
        ['이름', payload.owner_name],
        ['브랜드 / 지역', (payload.brand || '') + ' · ' + (payload.area || '')],
        ['월 매출', manwonLabel(payload.monthly_sales_manwon)],
        ['점포 예치금', manwonLabel(payload.deposit_manwon)],
        ['월 임차료 · 관리비', manwonLabel(rentTotal)],
        ['희망 권리금', manwonLabel(payload.premium_manwon)],
        ['연락처', payload.contact.phone]
      ];
    } else {
      rows = [
        ['희망 업종', payload.criteria.industry || '전체'],
        ['희망 지역', payload.criteria.region || '전체'],
        ['희망 예산 (권리금 기준)', payload.criteria.budget || '미지정'],
        ['연락처', payload.contact.phone]
      ];
    }
    var extra = mode === 'sell' && payload.detail_count
      ? '<p class="apply-receipt-extra">실평수·층·순수익·인건비·재료비·공과금 등 세부 항목 ' + payload.detail_count + '개도 함께 접수됐습니다.</p>'
      : '';
    return '<div class="receipt">' +
      '<div class="receipt-icon" aria-hidden="true">' + checkIcon() + '</div>' +
      '<h3>' + (mode === 'sell' ? '양도 접수가 완료됐습니다' : '상담 접수가 완료됐습니다') + '</h3>' +
      '<p class="no">접수번호 <b>' + esc(displayReceiptNo(payload.request_id || payload.lead_id)) + '</b></p>' +
      '<div class="receipt-summary">' + rows.map(function (r) {
        return '<div><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></div>';
      }).join('') + '</div>' + extra +
      '<div class="receipt-note"><b>다음 단계</b><br />접수 내용은 담당자에게 바로 전달되었습니다. 김현율 팀장이 확인 후 남겨주신 번호로 연락드립니다.</div>' +
      '<div class="form-actions">' +
        '<a class="btn btn-navy" href="' + PHONE_TEL + '">전화 상담</a>' +
        '<button class="btn btn-quiet" type="button" data-apply-restart>새로 접수하기</button>' +
      '</div>' +
      '</div>';
  }

  /* 숫자 입력칸: 빈 칸은 null, 숫자가 아니면 NaN */
  function applyNum(id) {
    var el = $('#' + id);
    if (!el) return null;
    var raw = String(el.value == null ? '' : el.value).trim();
    if (raw === '') return null;
    var n = Number(raw.replace(/,/g, ''));
    return isFinite(n) ? n : null;
  }

  function applyText(id) {
    var el = $('#' + id);
    return el ? String(el.value || '').trim() : '';
  }

  function onApplySubmit(e) {
    e.preventDefault();
    var mode = applyState.mode;
    var phoneEl = $('#applyPhone');
    var phone = formatPhone(phoneEl ? phoneEl.value : '');
    if (phoneEl) phoneEl.value = phone;
    var consent = $('#applyConsent');
    var err = $('#applyError');
    var problem = '';
    var brand = '';
    var area = '';

    if (mode === 'sell') {
      brand = applyText('applySellBrand');
      area = applyText('applySellArea');
      if (applyText('applySellName').length < 1) problem = '이름을 입력해 주세요.';
      else if (brand.length < 2) problem = '브랜드나 업종을 입력해 주세요.';
      else if (area.length < 2) problem = '지역과 지점명을 입력해 주세요. (예: 서울 마포구 ○○점)';
      else if (applyNum('applySellPyeong') === null) problem = '매장 규모(평)를 숫자로 입력해 주세요.';
      else if (!applyText('applySellFloor')) problem = '매장 위치를 입력해 주세요. (예: 지상)';
      else if (applyNum('applySellSales') === null) problem = '월 매출을 만 원 단위로 입력해 주세요.';
      else if (applyNum('applySellDeposit') === null) problem = '점포 예치금을 입력해 주세요. (없으면 0)';
      else if (applyNum('applySellRent') === null) problem = '월 임차료를 입력해 주세요. (없으면 0)';
      else if (applyNum('applySellMaintenance') === null) problem = '관리비를 입력해 주세요. (없으면 0)';
      else if (applyNum('applySellPremium') === null) problem = '희망 권리금 금액을 입력해 주세요. (없으면 0)';
      else if (applyNum('applySellProfit') === null) problem = '월 순수익을 입력해 주세요. (없으면 0)';
      else if (applyNum('applySellLabor') === null) problem = '인건비를 입력해 주세요. (없으면 0)';
      else if (applyNum('applySellMaterial') === null) problem = '재료비 비율(%)을 입력해 주세요. (없으면 0)';
      else if (!(applyNum('applySellMaterial') >= 0 && applyNum('applySellMaterial') <= 100)) problem = '재료비 비율은 0~100 사이로 입력해 주세요.';
      else if (applyNum('applySellUtility') === null) problem = '공과금을 입력해 주세요. (없으면 0)';
    }
    if (!problem) {
      var applyPhoneMsg = phoneProblem(phone);
      if (applyPhoneMsg) problem = applyPhoneMsg;
    }
    if (!problem && (!consent || !consent.checked)) problem = '연락처 수집·이용에 동의해 주세요.';

    if (problem) {
      if (err) { err.textContent = problem; err.hidden = false; }
      return;
    }
    if (err) err.hidden = true;

    var now = new Date();
    var payload;

    if (mode === 'sell') {
      var owner = applyText('applySellName');
      var pyeong = applyNum('applySellPyeong');
      var floor = applyText('applySellFloor');
      var sales = applyNum('applySellSales');
      var deposit = applyNum('applySellDeposit');
      var rent = applyNum('applySellRent');
      var maintenance = applyNum('applySellMaintenance');
      var premium = applyNum('applySellPremium');
      var profit = applyNum('applySellProfit');
      var labor = applyNum('applySellLabor');
      var material = applyNum('applySellMaterial');
      var utility = applyNum('applySellUtility');
      var delivery = applyNum('applySellDelivery') || 0;
      var etcCost = applyNum('applySellEtc') || 0;
      var openYm = applyText('applySellOpenYm');
      var hours = applyText('applySellHours');
      var lease = applyText('applySellLease');
      var vat = applyText('applySellVat');
      var parking = applyText('applySellParking');
      var facility = applyText('applySellFacility');
      var recentSales = applyText('applySellRecentSales');
      var reason = applyText('applySellReason');
      var when = applyText('applySellWhen');
      var note = applyText('applySellNote').slice(0, 300);
      var rentTotal = (rent || 0) + (maintenance || 0);

      /* 물건표 순서대로 한 줄씩 — 텔레그램·시트에 그대로 옮겨 쓸 수 있게 */
      var detail = [];
      var line = function (label, value) {
        if (value !== '' && value !== null && value !== undefined) detail.push('· ' + label + ': ' + value);
      };
      line('이름', owner);
      line('브랜드 / 지역', brand + ' · ' + area);
      line('실평수', pyeong + '평');
      line('층수', floor);
      line('월 매출', manwonLabel(sales));
      line('점포 예치금', manwonLabel(deposit));
      line('월 임차료', manwonLabel(rent));
      line('관리비', manwonLabel(maintenance));
      line('희망 권리금', manwonLabel(premium));
      line('월 순수익', manwonLabel(profit));
      line('인건비', manwonLabel(labor));
      line('재료비', material + '%');
      line('공과금', manwonLabel(utility));
      line('배달비', manwonLabel(delivery));
      line('기타비용', manwonLabel(etcCost));
      line('오픈 시기', openYm);
      line('영업시간', hours);
      line('계약 기간', lease);
      line('부가세', vat);
      line('주차', parking);
      line('시설 상태', facility);
      line('최근 월별 매출', recentSales);
      line('양도 사유', reason);
      line('희망 양도 시기', when);
      line('시설 · 운영 특이사항', note);
      var detailText = detail.join('\n');
      var messageLine = detail.map(function (s) { return s.replace(/^· /, ''); }).join(' | ');

      payload = {
        type: 'sell_request',
        source: 'sell',
        form_version: 'sell-request-v3',
        request_id: 'SELL-' + leadStamp(now) + '-' + String(Math.floor(Math.random() * 9000) + 1000),
        submitted_at: now.toISOString(),
        owner_name: owner,
        name: owner,
        brand: brand,
        region: area,
        area: area,
        phone: phone,
        monthly_sales: '월 ' + manwonLabel(sales),
        key_money: '권리금 ' + manwonLabel(premium) + ' / 점포 예치금 ' + manwonLabel(deposit) + ' / 월 ' + manwonLabel(rentTotal),
        monthly_sales_manwon: Math.round(sales),
        premium_manwon: Math.round(premium),
        deposit_manwon: Math.round(deposit),
        rent_manwon: Math.round(rent),
        maintenance_manwon: Math.round(maintenance),
        profit_manwon: Math.round(profit),
        labor_manwon: Math.round(labor),
        material_pct: material,
        utility_manwon: Math.round(utility),
        delivery_manwon: Math.round(delivery),
        etc_manwon: Math.round(etcCost),
        store_pyeong: Math.round(pyeong),
        store_floor: floor,
        open_ym: openYm,
        business_hours: hours,
        lease_term: lease,
        vat: vat,
        parking: parking,
        facility_state: facility,
        monthly_sales_recent: recentSales,
        sell_reason: reason,
        sell_when: when,
        facility_note: note,
        message: messageLine,
        memo: note,
        detail_text: detailText,
        detail_count: detail.length,
        page_location: 'home_apply',
        contact: { phone: phone, consent: true, consent_at: now.toISOString() },
        page: location.href
      };
      try {
        var list = safeParse(localStorage.getItem(SELL_KEY));
        if (!(list instanceof Array)) list = [];
        list.unshift(payload);
        localStorage.setItem(SELL_KEY, JSON.stringify(list.slice(0, 200)));
      } catch (e2) { /* 무시 */ }
    } else {
      var cat = (($('#applyCategory') || {}).value) || '';
      var region = (($('#applyRegion') || {}).value) || '';
      var band = (($('#applyBudget') || {}).value) || '';
      var brandText = (($('#applyBrand') || {}).value || '').trim();
      payload = buildLeadPayload({
        category: cat ? [cat] : [],
        brand: brandText,
        area: region ? [region] : [],
        budget: band ? bandLabel(band) : '',
        phone: phone
      }, { source: 'site' });
      recordLeadEntry(payload);
    }

    sendLead(payload);
    var form = $('#applyForm');
    var done = $('#applyDone');
    if (form) form.hidden = true;
    if (done) {
      done.innerHTML = applyReceiptHTML(payload, mode);
      done.hidden = false;
      $all('[data-apply-restart]', done).forEach(function (b) {
        b.addEventListener('click', function () {
          done.hidden = true;
          done.innerHTML = '';
          if (form) form.hidden = false;
          var first = mode === 'sell' ? $('#applySellBrand') : $('#applyCategory');
          if (first && first.focus) { try { first.focus(); } catch (e) { /* 무시 */ } }
        });
      });
    }
    toast(mode === 'sell' ? '양도 접수가 완료되었습니다. 담당자가 확인합니다.' : '상담 접수가 완료되었습니다. 담당자가 확인합니다.');
  }

  function initApplyForm() {
    $all('[data-apply-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var mode = btn.getAttribute('data-apply-mode');
        /* 폼 안의 탭은 페이지만 움직이지 않고 모드만 바꿉니다. */
        if (btn.closest('.apply-card')) { setApplyMode(mode); return; }
        goApply(mode);
      });
    });
    var form = $('#applyForm');
    if (!form) return;
    form.addEventListener('submit', onApplySubmit);
    /* 한 번 안내한 오류는 고치는 즉시 내립니다(오래된 오류 문구가 남지 않게). */
    form.addEventListener('input', function () {
      var err = $('#applyError');
      if (err && !err.hidden) err.hidden = true;
    });
    form.addEventListener('change', function () {
      var err = $('#applyError');
      if (err && !err.hidden) err.hidden = true;
    });
    var phone = $('#applyPhone');
    if (phone) {
      phone.addEventListener('input', function () {
        var atEnd = phone.selectionStart === phone.value.length;
        phone.value = formatPhone(phone.value);
        if (atEnd) { try { phone.setSelectionRange(phone.value.length, phone.value.length); } catch (e) { /* 무시 */ } }
      });
    }
    setApplyMode('buy');
  }

  /* ---------------- boot ---------------- */
  document.addEventListener('DOMContentLoaded', function () {
    initHeader();
    initModalGlobal();
    initGateGlobal();
    initBudgetFinder();
    initLeadStatus();
    initCompare();
    initSell();
    updateLeadStatus();
    initKakao();
    initConcierge();
    initAiJump();
    initListingFilters();
    initListingChips();
    initListMore();
    initReco();
    initTodayPick();
    initConsultFloat();
    initCondChips();
    initRegionBoard();
    initCollapsibles();
    initApplyForm();
    initPwa();
    initSmsFallback();
    /* 전송하지 못해 남은 접수는 첫 화면이 다 그려진 뒤 조용히 다시 보냅니다. */
    setTimeout(flushLeadQueue, 1800);

    loadListings().then(function (result) {
      state.listings = result.listings;
      state.usingFallback = result.local;
      loadCompare();
      renderCompareBar();
      if (result.local) {
        var notice = document.createElement('p');
        notice.className = 'sample-notice-fallback';
        notice.style.cssText = 'margin:-8px 0 18px;font-size:12px;color:#8A6D3B;';
        notice.textContent = '지금은 파일로 직접 열려 예비 데이터를 보여드리고 있습니다. 로컬 서버나 배포 환경에서는 data/listings.json 내용이 그대로 반영됩니다.';
        var anchor = $('.listing-caption') || $('.filter-bar');
        if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(notice, anchor.nextSibling);
      }
      renderListings();
      renderReco();
      renderTodayPick();
      renderRegionBoard();
      /* 예산 맞춤 모달이 목록보다 먼저 열렸으면 도착한 매물로 다시 계산합니다. */
      var bm = $('#budgetModal');
      if (bm && !bm.hidden) renderBudgetResult();
      /* 텔레그램 링크로 들어온 경우 해당 물건 상세 창을 바로 연다. */
      openListingFromUrl();
      /* 목록이 늦게 채워지면 해시로 들어온 위치가 위로 밀리므로 한 번 더 맞춘다. */
      if (location.hash && !listingCodeInUrl()) {
        var hashTarget = document.getElementById(location.hash.slice(1));
        if (hashTarget) requestAnimationFrame(function () { hashTarget.scrollIntoView(); });
      }
    }).then(function () {
      /* 관리자 화면에서 바뀐 내용(신규·수정·거래완료·삭제)을 서버에서 받아 덮어 그립니다. */
      return applyCatalogSync();
    }).then(function () {
      /* 동기화 뒤에도 주소의 매물을 찾지 못하면(내렸거나 삭제한 매물) 안내 화면으로 받아 줍니다. */
      openUnknownListingFromUrl();
    });

    window.addEventListener('hashchange', function () { openListingFromUrl(); });
  });
})();
