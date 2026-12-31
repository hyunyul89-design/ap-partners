/* ==========================================================================
   AP PARTNERS · 에이피파트너 — 관리자 (site/admin.html)
   - 로그인: 관리자 아이디 + 비밀번호(SHA-256 해시 검증) → sessionStorage 유지
   - 권한: master(최종관리자) / consultant(일반 컨설턴트) → 계정·권한 탭은 master 전용
   - 계정 관리: 최종관리자만 계정 추가·권한 변경·비밀번호 초기화/삭제 → localStorage 'apAdminAccounts'
   - 매장 관리: 카드 목록 · 비공개 지점명 배지 · 담당 컨설턴트 필터 → localStorage 'apPartnerCatalog'
     비공개 지점명은 관리자 전용 'apAdminBranches'에만 두고 손님 화면에는 내보내지 않습니다.
   - 손님 DB: index.html 4항목 게이트가 'apPartnerLeads' 에 쌓은 DB → 상태 변경 · CSV 다운로드
   ========================================================================== */
(function () {
  'use strict';

  /* ---------------- 관리자 계정 · 비밀번호 ----------------
     공개 저장소 소스에 평문 비밀번호를 두지 않도록 SHA-256 해시로만 검증합니다.
     기본 최종관리자 1명(초기 비밀번호 = 기존 관리자 비밀번호)으로 시작하고,
     로그인 후 상단의 '내 비밀번호'에서 바로 바꿀 수 있습니다. */
  var ACCOUNTS_KEY = 'apAdminAccounts';
  var AUTH_KEY = 'apAdminAuth';
  var DEFAULT_ACCOUNT = {
    id: 'hyunyul89',
    name: '김현율',
    role: 'master',
    /* 초기 비밀번호의 SHA-256 해시 — 평문은 소스에 남기지 않습니다. */
    password_hash: '915956364fe3af76659b5f53bdfbedf3260f1c6d44729a0a31ec139eff18288b',
    created_at: '2026-11-26T00:00:00.000Z',
    must_change: true
  };

  /* ---------------- 관리자 전용 비공개 지점명 ----------------
     지점명은 손님 화면(index.html · app.js · data/listings.json)에 절대 넣지 않고,
     공개 소스(this admin.js)에도 하드코딩하지 않습니다.
     관리자 로그인 직후 Apps Script(getBranches)가 비공개 Drive 폴더의
     ap-admin-branches.json 을 읽어 주고, 받은 값만 이 브라우저의 관리자 전용
     저장소(apAdminBranches · apAdminBranchInfo)에 보관합니다.
     apAdminBranchInfo 에는 changupdv 원가·매물번호가 들어가며 카드에 '창업물건 참고'로만 보입니다. */
  var BRANCH_KEY = 'apAdminBranches';
  var BRANCH_INFO_KEY = 'apAdminBranchInfo';
  var BRANCH_SYNC_KEY = 'apAdminBranchSync';
  var DEFAULT_CONSULTANT_ID = 'hyunyul89';
  var CATALOG_KEY = 'apPartnerCatalog';
  var LEAD_ALL_KEY = 'apPartnerLeads';
  var LEAD_ONE_KEY = 'apPartnerLead';
  var LEAD_STATUS_KEY = 'apPartnerLeadStatus';
  var LEAD_DELETED_KEY = 'apPartnerLeadsDeleted';   /* 관리자가 지운 접수 번호 — 단일 접수(apPartnerLead)가 다시 섞이지 않게 */
  var SELL_KEY = 'apPartnerSellRequests';
  var SELL_CACHE_KEY = 'apPartnerSellCache';   /* 비공개 Drive에서 받은 양도 의뢰 마지막 사본 */
  var TG_KEY = 'apTelegramConfig';

  /* ---------------- 물건카드 (비공개 Google Drive) ----------------
     원본 이미지는 현율 님 구글 계정의 비공개 폴더(AP파트너_물건카드_비공개)에만 두고,
     관리자 화면은 LEAD_ENDPOINT(Apps Script)의 getCard / saveCard 로만 읽고 씁니다.
     공개 저장소(site/)에는 이미지를 올리지 않습니다. */
  var CARD_CONFIG_KEY = 'apPropertyCardConfig';
  var CARD_ENDPOINT_DEFAULT = 'https://script.google.com/macros/s/AKfycby46wERwxPPkkGeOXVO0zyerX4DWgua0tqBRbtgN3eh-aDJGLJ7ggNewUUY8sTl7EGHUA/exec';
  /* 2026-12-06 — 공개 listings.json 에서 뺀 보증금·평수·층수·지출을 관리자 화면에서도
     보려면 이 비공개 API(연동 키 필요)에서 받아 state.listings 에 채웁니다. */
  var DETAIL_ENDPOINT_DEFAULT = 'https://script.google.com/macros/s/AKfycbyqZbmYIUCWzwL6apvT-KmOeoCtNcYi-oHstbpTWFGRkUP1_hYMLlLmvVn6xKsr-GDY-w/exec';
  var CARD_SECRET_DEFAULT = '';   /* 공개 소스에 키를 두지 않습니다. 관리자 화면에서 1회 입력해 이 브라우저에만 저장합니다. */
  var CARD_FOLDER_LABEL = 'AP파트너_물건카드_비공개';
  var CARD_MAX_SIDE = 1600;
  var CARD_CACHE_MS = 60000;
  var cardSecretPrompted = false;
  /* 2026-12-31 — /admin QA P1: 목록은 초기 일부만 렌더 + '더보기'로 늘림, 검색 입력은 200ms 디바운스.
     · PC(>820px): 초기 50건·더보기 50건
     · 모바일(≤820px): 초기 20건·더보기 20건 — 모바일 DOM 노드를 ~3,000개 이하로 맞추기 위해(실측 카드당 31노드). */
  var LIST_PAGE_SIZE = 50;
  var LIST_PAGE_SIZE_MOBILE = 20;
  var SEARCH_DEBOUNCE_MS = 200;
  var CARD_KEY_BANNER_KEY = 'apCardKeyBannerDismissed';
  function listPageSize() {
    try {
      return (window.matchMedia && window.matchMedia('(max-width: 820px)').matches) ? LIST_PAGE_SIZE_MOBILE : LIST_PAGE_SIZE;
    } catch (e) { return LIST_PAGE_SIZE; }
  }

  var state = {
    accounts: [],
    listings: [],
    managed: false,
    /* 2026-12-09 — 서버 최신본과 병합한 결과(추가·동기화 건수). 화면 안내에만 씁니다. */
    catalogSync: { added: 0, synced: 0, total: 0, version: '' },
    leads: [],
    leadStatus: {},
    leadFilter: 'all',
    /* 손님 DB 담당자 필터 — '' 전체 | 계정 아이디 */
    leadOwner: '',
    sell: [],
    sellSyncedAt: '',
    /* 양도 의뢰 보기 — open(미처리·기본) | done(완료) | all(전체) */
    sellView: 'open',
    tg: null,
    editingId: null,
    bulk: null,
    tabIndex: 0,
    /* 상단 새 문의 알림 띠 — 이번 접속 동안 숨김 여부 */
    alertDismissed: false,
    /* 매장 DB 필터 — mine: null(자동) | true(내 매물) | false(전체 매물). 최종관리자는 consultant 칩을 씁니다. */
    storeFilters: { q: '', region: '', category: '', status: '', consultant: '', mine: null },
    /* 목록 렌더 상한 — 0 이면 아직 안 정한 것(기기 폭에 맞는 기본값 listPageSize()), '더보기'를 누를 때마다 늘립니다 */
    storeLimit: 0,
    ownerLimit: 0,
    /* 텔레그램 알림의 admin.html?id=AP-xxx 딥링크 */
    deepCode: '',
    /* 물건카드: 고유번호별 조회 결과 캐시 · 모달 상태 · 새 매장 폼에서 고른 이미지 */
    cards: {},
    card: { code: '', listingId: '', status: 'idle', dataUrl: '', updated: '', zoom: false, busy: false },
    formCard: null,
    /* 📞 점주 연락처 DB — 비공개 Drive에서 받은 연락처(브라우저 저장소에는 남기지 않음) */
    owner: { contacts: [], updated: '', fileId: '', source_note: '', loaded: false, busy: false, pending: null },
    /* 점주 DB 지역(시·도)·브랜드 필터 — 통합 검색어와 함께 조합합니다 */
    ownerFilters: { region: '', brand: '' },
    ownerEditId: null,
    /* 🛡️ 관리자 접속 기록 — 비공개 Drive에서 받은 목록(브라우저 저장소에는 남기지 않음) */
    access: { entries: [], updated: '', loaded: false, busy: false, pending: null },
    /* 📝 블로그 복붙함 — 원고·사진도 비공개 Drive에서만 받아 화면 메모리에만 둡니다 */
    blog: {
      drafts: [], updated: '', loaded: false, busy: false, pending: null,
      /* view: wait(복붙 대기·기본) | done(예약·발행 완료) | all(전체) */
      q: '', blogNo: '', view: 'wait', imgs: {}, imgBusy: {}, imgQueue: [],
      /* 30초 영상 파일(Blob) 캐시 — 한 번 받은 영상은 다시 내려받지 않고 바로 저장합니다 */
      vids: {},
      /* 원고별 복사 옵션 — photo: 이미지 자리 표시 포함, color: 핵심 숫자 강조색 유지 */
      opts: {}
    },
    /* 🕵️ 타사 매물 추론함 — 최종관리자 전용. 비공개 Drive에서 받은 추론 건을 화면 메모리에만 둡니다. */
    infer: { cases: [], updated: '', loaded: false, busy: false, pending: null, view: 'all', formOpen: false, phone010: false, expanded: {} },
    /* 📞 AB 매물 × 점주 연락처 매칭 — 최종관리자 전용. 비공개 Drive에서 받은 분류표를 화면 메모리에만 둡니다. */
    abMatch: { rows: [], weak: [], summary: null, generated: '', updated: '', loaded: false, busy: false, pending: null, view: 'A', phone010: false },
    /* 💎 타사 알짜 매물 — 최종관리자 전용. 마이프차·점포라인·아싸 분석 결과를 비공개 Drive에서 받아 화면 메모리에만 둡니다. */
    alpha: { deals: [], lower: [], summary: null, generated: '', updated: '', loaded: false, busy: false, pending: null, view: 'new', phone010: false }
  };

  /* ---------------- utils ---------------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function safeParse(raw) { try { return raw ? JSON.parse(raw) : null; } catch (e) { return null; } }
  function readStore(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function writeStore(key, val) { try { localStorage.setItem(key, val); return true; } catch (e) { return false; } }
  function removeStore(key) { try { localStorage.removeItem(key); } catch (e) { /* 무시 */ } }
  function readSession(key) { try { return sessionStorage.getItem(key); } catch (e) { return null; } }
  function writeSession(key, val) {
    try {
      if (val == null) sessionStorage.removeItem(key);
      else sessionStorage.setItem(key, val);
      return true;
    } catch (e) { return false; }
  }

  /* ---------------- SHA-256 ----------------
     https 환경에서는 window.crypto.subtle 을 쓰고, 파일로 직접 열었을 때처럼
     crypto.subtle 이 없는 환경에서는 아래 순수 JS 구현으로 같은 해시를 만듭니다. */
  var SHA256_K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }

  function utf8Bytes(str) {
    var out = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c < 0x80) {
        out.push(c);
      } else if (c < 0x800) {
        out.push(0xC0 | (c >> 6), 0x80 | (c & 63));
      } else if (c >= 0xD800 && c <= 0xDBFF && i + 1 < str.length) {
        var c2 = str.charCodeAt(++i);
        var cp = 0x10000 + ((c - 0xD800) << 10) + (c2 - 0xDC00);
        out.push(0xF0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
      } else {
        out.push(0xE0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      }
    }
    return out;
  }

  function sha256Fallback(text) {
    var bytes = utf8Bytes(String(text == null ? '' : text));
    var bitLen = bytes.length * 8;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    var hi = Math.floor(bitLen / 0x100000000);
    var lo = bitLen % 0x100000000;
    bytes.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255);
    bytes.push((lo >>> 24) & 255, (lo >>> 16) & 255, (lo >>> 8) & 255, lo & 255);

    var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var w = new Array(64);
    for (var off = 0; off < bytes.length; off += 64) {
      for (var i = 0; i < 16; i++) {
        w[i] = ((bytes[off + i * 4] << 24) | (bytes[off + i * 4 + 1] << 16) | (bytes[off + i * 4 + 2] << 8) | bytes[off + i * 4 + 3]) | 0;
      }
      for (i = 16; i < 64; i++) {
        var s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        var s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (i = 0; i < 64; i++) {
        var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        var ch = (e & f) ^ (~e & g);
        var t1 = (h + S1 + ch + SHA256_K[i] + w[i]) | 0;
        var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        var maj = (a & b) ^ (a & c) ^ (b & c);
        var t2 = (S0 + maj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }
    return H.map(function (x) { return ('00000000' + (x >>> 0).toString(16)).slice(-8); }).join('');
  }

  function sha256Hex(text) {
    var msg = String(text == null ? '' : text);
    var subtle = (window.crypto && window.crypto.subtle) || null;
    if (subtle && typeof subtle.digest === 'function' && typeof TextEncoder !== 'undefined') {
      return subtle.digest('SHA-256', new TextEncoder().encode(msg))
        .then(function (buf) {
          var arr = new Uint8Array(buf);
          var out = '';
          for (var i = 0; i < arr.length; i++) out += ('0' + arr[i].toString(16)).slice(-2);
          return out;
        })
        .catch(function () { return sha256Fallback(msg); });
    }
    return Promise.resolve(sha256Fallback(msg));
  }

  /* ---------------- 관리자 계정 저장소 ----------------
     권한은 두 가지입니다.
       master     = 최종관리자 (계정·권한 관리까지 사용)
       consultant = 일반 컨설턴트 (매장 DB 관리만, 계정 관리는 막힘)
     예전에 저장된 '대표 관리자 / 팀원 관리자' 표기는 아래에서 새 권한으로 옮깁니다. */
  function normalizeRole(role) {
    var r = String(role == null ? '' : role).trim().toLowerCase();
    if (r === 'master' || r === '최종관리자' || r === '대표 관리자' || r === '대표관리자') return 'master';
    if (r === 'manager' || r === '관리자' || r === '매니저') return 'manager';
    return 'consultant';
  }

  function roleLabel(role) {
    var r = normalizeRole(role);
    return r === 'master' ? '최종관리자' : r === 'manager' ? '관리자' : '컨설턴트';
  }

  /* 현재 로그인 계정의 직급 — master(최종관리자) · manager(관리자) · consultant(컨설턴트) */
  function role() {
    var a = currentAccount();
    return a ? normalizeRole(a.role) : 'consultant';
  }

  function cloneAccount(a) {
    var id = String(a.id);
    var role = normalizeRole(a.role);
    var name = String(a.name || a.id);
    /* 예전 기본 계정 이름('김현율 팀장')은 표시명 '김현율'로 맞춥니다. */
    if (role === 'master' && id.toLowerCase() === DEFAULT_CONSULTANT_ID && /^김현율\s*(팀장|팀원|대표|관리자)?$/.test(name)) name = '김현율';
    return {
      id: id,
      name: name,
      role: role,
      phone: String(a.phone || ''),
      password_hash: String(a.password_hash || '').toLowerCase(),
      created_at: a.created_at || '',
      password_changed_at: a.password_changed_at || '',
      must_change: a.must_change === true,
      /* 3,000번대 고유번호 구간의 시작값(1 · 3001 · 6001 …) — 서버가 저장·반환 */
      code_start: Number(a.code_start) || 0
    };
  }

  /* 계정 목록은 이제 비공개 Drive(ap-admin-accounts.json)가 원본입니다.
     이 브라우저에는 서버가 준 목록을 '표시용 캐시'로만 두고, 비밀번호 해시는 저장하지 않습니다. */
  var ACCOUNTS_CACHE_KEY = 'apAdminAccountsCache';

  function readAccounts() {
    var raw = safeParse(readStore(ACCOUNTS_CACHE_KEY));
    if (raw && raw.accounts instanceof Array && raw.accounts.length) {
      return raw.accounts.filter(function (a) { return a && a.id; }).map(cloneAccount);
    }
    var legacy = safeParse(readStore(ACCOUNTS_KEY));
    if (legacy && legacy.accounts instanceof Array) {
      var list = legacy.accounts.filter(function (a) { return a && a.id && /^[0-9a-f]{64}$/i.test(String(a.password_hash || '')); }).map(cloneAccount);
      if (list.length) return list;
    }
    return [cloneAccount(DEFAULT_ACCOUNT)];
  }

  function writeAccounts(list) {
    state.accounts = list;
    writeStore(ACCOUNTS_CACHE_KEY, JSON.stringify({
      version: 'admin-accounts-2',
      updated_at: new Date().toISOString(),
      accounts: (list || []).map(function (a) { return { id: a.id, name: a.name, role: a.role, phone: a.phone || '', created_at: a.created_at || '', password_changed_at: a.password_changed_at || '', must_change: a.must_change === true, code_start: Number(a.code_start) || 0 }; })
    }));
    return true;
  }

  /* 서버 계정이 아직 없을 때 처음 만들 계정 — 이 기기에 남아 있는 예전 계정(해시 포함) 또는 기본 최종관리자 */
  function bootstrapAccounts() {
    var legacy = safeParse(readStore(ACCOUNTS_KEY));
    if (legacy && legacy.accounts instanceof Array) {
      var list = legacy.accounts.filter(function (a) { return a && a.id && /^[0-9a-f]{64}$/i.test(String(a.password_hash || '')); });
      if (list.length) return list.map(function (a) { return { id: a.id, name: a.name, role: normalizeRole(a.role), phone: a.phone || '', password_hash: a.password_hash }; });
    }
    return [{ id: DEFAULT_ACCOUNT.id, name: DEFAULT_ACCOUNT.name, role: 'master', phone: '010-2885-5553', password_hash: DEFAULT_ACCOUNT.password_hash }];
  }

  function findAccount(id) {
    var key = String(id == null ? '' : id).trim().toLowerCase();
    if (!key) return null;
    var list = readAccounts();
    for (var i = 0; i < list.length; i++) {
      if (String(list[i].id).toLowerCase() === key) return list[i];
    }
    return null;
  }

  function representativeCount(list) {
    return list.filter(function (a) { return normalizeRole(a.role) === 'master'; }).length;
  }

  /* 세션에 적힌 직급은 서버(로그인·세션 확인)가 준 값입니다.
     이 기기의 계정 캐시는 이름·연락처 표시용으로만 쓰고, 권한은 세션 값을 따릅니다. */
  function currentAccount() {
    var s = safeParse(readSession(AUTH_KEY));
    if (!s || !s.id) return null;
    var found = findAccount(s.id);
    return {
      id: String(s.id),
      name: (found && found.name) || s.name || String(s.id),
      role: normalizeRole(s.role || (found && found.role)),
      phone: (found && found.phone) || s.phone || '',
      /* 내 고유번호 구간 — 서버가 로그인 때 실어 준 값(없으면 0) */
      code_start: Number((found && found.code_start) || s.code_start) || 0,
      must_change: !!(found && found.must_change)
    };
  }

  /* 최종관리자 여부 — 계정·권한 관리·블로그 복붙함·유입 통계·점주 DB 삭제는 이 값이 참일 때만 열립니다. */
  function isMaster() {
    return role() === 'master';
  }

  /* 관리자 이상(최종관리자 포함) — 점주 연락처 DB·양도 의뢰·접속 기록 */
  function isManagerUp() {
    return role() === 'master' || role() === 'manager';
  }

  /* 이 기기에서 로그인할 때 쓰는 세션 토큰(서버가 발급) */
  function sessionToken() {
    var s = safeParse(readSession(AUTH_KEY));
    return (s && s.token) ? String(s.token) : '';
  }

  /* 서버에 보내는 신원 정보 — 세션 토큰이 있으면 토큰, 없으면 예전 연동 키 */
  function authFields() {
    var out = {};
    var tok = sessionToken();
    if (tok) out.token = tok;
    /* 연동 키가 저장된 기기(현율님 PC)는 키도 함께 보내 예전 경로(물건카드·블로그 등)가 그대로 동작하게 합니다. */
    if (cardConfig().secret) out.key = cardConfig().secret;
    return out;
  }

  /* Apps Script(웹 앱) POST — 계정·권한 요청은 연동 키 없이도 됩니다. */
  function serverPost(payload) {
    var body = JSON.stringify(payload || {});
    return fetch(CARD_ENDPOINT_DEFAULT, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: body
    }).then(function (res) {
      return res.text().then(function (t) {
        var j = safeParse(t);
        if (j && typeof j === 'object') return j;
        return { ok: false, reason: res.ok ? 'bad_response' : ('HTTP ' + res.status) };
      });
    }).catch(function (err) {
      return { ok: false, reason: 'network', message: String((err && err.message) || err) };
    });
  }

  function adminApi(action, extra) {
    var p = extra || {};
    p.action = action;
    var af = authFields();
    for (var k in af) if (Object.prototype.hasOwnProperty.call(af, k)) p[k] = af[k];
    return serverPost(p);
  }

  /* 매장의 담당 컨설턴트. 예전 6곳처럼 지정이 없으면 기본 담당(김현율)으로 둡니다. */
  function consultantOf(L) {
    var id = String((L && L.consultant_id) || '').trim();
    if (id) {
      var acc = findAccount(id);
      return { id: id, name: String((L && L.consultant_name) || (acc && acc.name) || id) };
    }
    var def = findAccount(DEFAULT_CONSULTANT_ID);
    return { id: DEFAULT_CONSULTANT_ID, name: (def && def.name) || '김현율' };
  }

  function consultantLabel(name) {
    var n = String(name || '').trim();
    return n ? n + ' 컨설턴트' : '담당 미정';
  }

  /* 매장 수정·삭제·상태변경 권한 — 최종관리자이거나 그 매장의 담당자일 때만 */
  function canEditListing(L) {
    if (!L) return false;
    if (isMaster()) return true;
    var me = currentAccount();
    if (!me) return false;
    return String(consultantOf(L).id).toLowerCase() === String(me.id).toLowerCase();
  }

  /* ---------------- 비공개 지점명 (관리자 전용) ---------------- */
  function readBranches() {
    var raw = safeParse(readStore(BRANCH_KEY));
    return (raw && typeof raw === 'object' && !(raw instanceof Array)) ? raw : {};
  }

  function branchOf(L) {
    var code = codeOf(L);
    if (!code) return '';
    var map = readBranches();
    return Object.prototype.hasOwnProperty.call(map, code) ? String(map[code] || '') : '';
  }

  /* ---------------- 비공개 지점명·원가 동기화 (Apps Script getBranches) ----------------
     로그인 직후 한 번 받아 위 저장소에만 채웁니다. 값은 공개 저장소 어디에도 남지 않습니다. */
  function readBranchInfo() {
    var raw = safeParse(readStore(BRANCH_INFO_KEY));
    return (raw && typeof raw === 'object' && !(raw instanceof Array)) ? raw : {};
  }

  function branchInfoOf(code) {
    if (!code) return null;
    var map = readBranchInfo();
    return Object.prototype.hasOwnProperty.call(map, code) ? map[code] : null;
  }

  function applyBranchData(list, updated) {
    if (!list || !list.length) return 0;
    var names = readBranches();
    var info = readBranchInfo();
    var n = 0;
    list.forEach(function (it) {
      var code = String((it && it.code) || '').toUpperCase();
      if (!/^AP-\d{3,4}$/.test(code)) return;
      var branch = String((it && it.branch) || '').trim();
      if (branch) names[code] = branch;
      info[code] = {
        lnd_seq: String((it && it.lnd_seq) || ''),
        orig_premium: (it && it.orig_premium != null) ? Number(it.orig_premium) : null,
        up_premium: (it && it.up_premium != null) ? Number(it.up_premium) : null
      };
      n++;
    });
    writeStore(BRANCH_KEY, JSON.stringify(names));
    writeStore(BRANCH_INFO_KEY, JSON.stringify(info));
    writeStore(BRANCH_SYNC_KEY, JSON.stringify({ at: new Date().toISOString(), updated: updated || '', count: n }));
    return n;
  }

  function syncAdminBranches() {
    if (!cardConfig().endpoint) return Promise.resolve({ ok: false, reason: 'no-endpoint' });
    return cardGet('getBranches', '').then(function (r) {
      if (r && r.ok && r.data && r.data.branches && r.data.branches.length) {
        return { ok: true, count: applyBranchData(r.data.branches, r.updated), updated: r.updated || '' };
      }
      return { ok: false, reason: (r && r.reason) || 'bad_response' };
    }).catch(function (err) {
      return { ok: false, reason: 'network', message: String((err && err.message) || err) };
    });
  }

  function branchSyncLabel() {
    var s = safeParse(readStore(BRANCH_SYNC_KEY));
    if (!s || !s.at) return '비공개 지점명·원가를 아직 받지 않았습니다.';
    return '비공개 지점명·원가 ' + (s.count || 0) + '건 동기화(' + kst(s.at, true) + ') — 이 화면에만 표시됩니다.';
  }

  /* 빈 값으로 저장하면 그 매장의 지점명 배지를 감춥니다(지점명을 지우고 싶을 때).
     다음 로그인 때 Drive 매핑에 값이 있으면 다시 채워집니다. */
  function setBranch(code, name) {
    if (!code) return;
    var map = readBranches();
    map[code] = String(name == null ? '' : name).trim();
    writeStore(BRANCH_KEY, JSON.stringify(map));
  }

  /* 지점명 비교용 정규화 — 모든 공백을 지우고 대소문자를 무시합니다.
     '○○대점'과 '○○대 점'은 같은 지점명으로 봅니다. */
  function normBranch(name) {
    return String(name == null ? '' : name).replace(/\s+/g, '').toLowerCase();
  }

  /* 같은 담당 컨설턴트 안에서만 같은 비공개 지점명을 찾습니다.
     담당자가 다르면 각자의 DB로 보므로 중복이 아닙니다. */
  function findBranchListing(branchName, consultantId, excludeId) {
    var key = normBranch(branchName);
    if (!key) return null;
    var owner = String(consultantId == null ? '' : consultantId).trim();
    var found = state.listings.filter(function (L) {
      if (excludeId && L.id === excludeId) return false;
      if (normBranch(branchOf(L)) !== key) return false;
      return String(consultantOf(L).id || '').trim() === owner;
    })[0];
    return found || null;
  }

  /* 점포 데이터에 남기는 작성자 표기: '김현율 팀장 (hyunyul89)' */
  function authorLabel() {
    var a = currentAccount();
    return a ? (a.name + ' (' + a.id + ')') : '';
  }

  function tempPassword() {
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    var out = 'ap';
    for (var i = 0; i < 6; i++) out += chars.charAt(Math.floor(Math.random() * chars.length));
    return out;
  }

  function num(id) {
    var el = $(id);
    if (!el) return 0;
    var v = parseFloat(String(el.value || '').replace(/[^0-9.]/g, ''));
    return isNaN(v) ? 0 : v;
  }
  function val(id) { var el = $(id); return el ? String(el.value || '').trim() : ''; }
  function comma(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  /* 만 원 단위 → '2억 1,000만 원' */
  function wonLabel(manwon) {
    var m = Math.round(manwon || 0);
    if (m <= 0) return '0만 원';
    if (m >= 10000) {
      var eok = Math.floor(m / 10000);
      var rest = m % 10000;
      return eok + '억' + (rest ? ' ' + comma(rest) + '만' : '') + ' 원';
    }
    return comma(m) + '만 원';
  }

  /* 만 원 금액 범위 → '480~560만 원' */
  function wonRange(a, b) {
    a = Math.round(a || 0);
    b = Math.round(b || 0);
    if (!a && !b) return '';
    if (!b) b = a;
    var lo = Math.min(a, b), hi = Math.max(a, b);
    if (lo === hi) return wonLabel(lo);
    if (hi < 10000) return comma(lo) + '~' + comma(hi) + '만 원';
    return wonLabel(lo) + '~' + wonLabel(hi);
  }

  /* 매출 대비 비중(%) 문자열 */
  function pctRange(a, b) {
    var lo = Math.round((Number(a) || 0) * 10) / 10;
    var hi = Math.round((Number(b == null ? a : b)) * 10) / 10;
    return lo === hi ? String(lo) : lo + '~' + hi;
  }

  /* ---------------- 매장 규모 (층수 · 평수) ----------------
     입력은 층수·평수 두 칸으로 나누고, 저장·표시는 '1층 · 13평' 한 줄로 한다. */
  var SPEC_EMPTY = '상담 시 안내';
  var NOTE_EMPTY = '상담 시 상권 설명';

  function normalizeFloor(v) {
    var s = String(v == null ? '' : v).trim().replace(/\s+/g, ' ');
    if (!s) return '';
    if (/^[0-9]+$/.test(s)) return s + '층';
    return s;
  }

  function normalizePyeong(v) {
    var n = String(v == null ? '' : v).replace(/[^0-9.]/g, '');
    if (!n) return '';
    var num = parseFloat(n);
    if (isNaN(num)) return '';
    return String(num).replace(/\.0$/, '');
  }

  function composeSpec(floor, pyeong) {
    var f = normalizeFloor(floor);
    var p = normalizePyeong(pyeong);
    return [f, p ? p + '평' : ''].filter(Boolean).join(' · ');
  }

  /* ---------------- 매물 고유번호 (AP-001 … AP-3001 …) ----------------
     사이트 카드·비교·알림이 쓰는 공개 번호를 관리자에서도 같은 규칙으로 다룹니다.
     번호는 담당자마다 3,000개씩 구간을 나눠 씁니다(hyunyul89 1~2999 · 다음 담당자 3001~5999 …).
     1,000 미만은 세 자리(AP-001), 그 이상은 그대로(AP-3001) 적습니다. */
  var CODE_SPAN = 3000;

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

  /* 계정의 번호 구간 시작값 — 서버가 준 code_start 가 있으면 그 값,
     없으면(서버 반영 전) 계정 목록 순서(만든 순)으로 1 · 3001 · 6001 … 을 씁니다.
     관리자·컨설턴트 기기처럼 계정 목록이 없는 곳은 기기에 기억한 번호대(apAdminCodeStarts)를 씁니다. */
  var CODE_START_KEY = 'apAdminCodeStarts';

  function readCodeStarts() {
    var o = safeParse(readStore(CODE_START_KEY));
    return (o && typeof o === 'object' && !(o instanceof Array)) ? o : {};
  }

  /* 번호대 시작값 기억 — 1 · 3001 · 6001 … 꼴만 받습니다. */
  function rememberCodeStart(id, start) {
    var n = Number(start);
    if (!id || !(n > 0) || (n - 1) % CODE_SPAN !== 0) return false;
    var map = readCodeStarts();
    var key = String(id).toLowerCase();
    if (Number(map[key]) === n) return true;
    map[key] = n;
    writeStore(CODE_START_KEY, JSON.stringify(map));
    return true;
  }

  /* 팀원 기기 설정용 주소: admin.html?cs=6001 → 로그인한 담당자의 번호대로 기억 */
  function adoptCodeStartFromUrl(id) {
    if (!id) return false;
    var raw = '';
    try { raw = new URLSearchParams(location.search || '').get('cs') || ''; } catch (e) { raw = ''; }
    return raw ? rememberCodeStart(id, raw) : false;
  }

  /* 매물의 고유번호로 그 담당자 매물이 실제로 쓰고 있는 3,000번대 구간의 시작값을 찾는다.
     서버가 code_start 를 내려주지 않는 동안에도(2026-12-27 Apps Script admin-accounts.gs 재배포 전)
     이미 AP-6001~6327 로 등록된 매물이 있으면 6001 을 정확히 알아낸다. */
  function codeStartFromListings(id) {
    var want = String(id || '').toLowerCase();
    if (!want) return 0;
    var counts = {};
    (state.listings || []).forEach(function (L) {
      if (!L) return;
      var owner = String(L.consultant_id || '').trim().toLowerCase() || String(DEFAULT_CONSULTANT_ID).toLowerCase();
      if (owner !== want) return;
      var c = codeOf(L);
      var m = String(c || '').match(/(\d+)/);
      if (!m) return;
      var n = parseInt(m[1], 10);
      if (!(n > 0)) return;
      var start = Math.floor((n - 1) / CODE_SPAN) * CODE_SPAN + 1;
      counts[start] = (counts[start] || 0) + 1;
    });
    var best = 0, bestN = 0;
    Object.keys(counts).forEach(function (k) {
      var n = counts[k], v = Number(k);
      if (n > bestN || (n === bestN && v < best)) { best = v; bestN = n; }
    });
    return best;
  }

  /* 서버가 내려준 계정의 code_start 를 기기 캐시와 기억값에도 반영한다. */
  function rememberAccountCodeStart(account) {
    try {
      var id = String((account && account.id) || '').toLowerCase();
      var start = Number(account && account.code_start);
      if (!id || !(start > 0) || (start - 1) % CODE_SPAN !== 0) return;
      rememberCodeStart(id, start);
      var raw = safeParse(readStore(ACCOUNTS_CACHE_KEY));
      if (raw && raw.accounts instanceof Array) {
        var changed = false;
        raw.accounts.forEach(function (a) {
          if (a && String(a.id || '').toLowerCase() === id && Number(a.code_start) !== start) {
            a.code_start = start;
            changed = true;
          }
        });
        if (changed) writeAccounts(raw.accounts);
      }
    } catch (e) { /* 번호대 기억 실패는 무시 */ }
  }

  function codeStartOf(idOrAccount) {
    var id = String(((idOrAccount && typeof idOrAccount === 'object') ? idOrAccount.id : idOrAccount) || '').toLowerCase();
    var list = readAccounts();
    var foundIdx = -1;
    for (var i = 0; i < list.length; i++) {
      if (String(list[i].id || '').toLowerCase() !== id) continue;
      var stored = Number(list[i].code_start);
      if (stored > 0) return stored;
      foundIdx = i;
      break;
    }
    /* 2026-12-27 — 캐시에 code_start 없이 들어온 계정(0)이 목록 0번이어도
       1번대로 고정하지 않는다. 로그인 세션 값 → 기기에 기억한 값(?cs= 링크) →
       이미 등록된 내 매물의 번호대 순으로 확실한 값을 먼저 본다. */
    var me = currentAccount();
    if (me && String(me.id).toLowerCase() === id && Number(me.code_start) > 0) return Number(me.code_start);
    var saved = Number(readCodeStarts()[id]);
    if (saved > 0) return saved;
    var fromListings = codeStartFromListings(id);
    if (fromListings > 0) return fromListings;
    /* 진짜 계정 목록(최종관리자가 서버에서 받은 여러 계정)이 있을 때만 순서로 추정한다. */
    if (foundIdx >= 0 && list.length > 1) return 1 + foundIdx * CODE_SPAN;
    if (foundIdx < 0) return 1 + list.length * CODE_SPAN;
    return 1;
  }

  /* 구간 안에서 마지막 번호 다음 번호 — 지운 번호(예: AP-118)를 다시 쓰지 않고, 구간을 다 채우면 다음 3,000번대 구간으로 넘어갑니다. */
  function nextFreeCode(startId, isUsed) {
    var start = codeStartOf(startId);
    for (var block = 0; block < 40; block++) {
      var s = start + block * CODE_SPAN;
      var last = s - 1;
      for (var n = s; n <= s + CODE_SPAN - 1; n++) {
        if (isUsed(formatCode(n))) last = n;
      }
      var next = last + 1;
      if (next <= s + CODE_SPAN - 1) return formatCode(next);
    }
    return '';
  }

  /* `+ 새 매장 등록`이 채울 다음 번호 — 로그인한 담당자의 구간 기준 */
  function nextCode(accountId) {
    var used = {};
    state.listings.forEach(function (L) { var c = codeOf(L); if (c) used[c] = true; });
    var me = currentAccount();
    var id = accountId || (me && me.id) || DEFAULT_CONSULTANT_ID;
    return nextFreeCode(id, function (c) { return !!used[c]; });
  }

  /* 고유번호 칸 아래 안내 — (지정한) 담당자의 구간과 다음 번호 */
  function updateCodeNote(accountId) {
    var note = $('#fCodeNote');
    if (!note) return;
    var me = currentAccount();
    var id = accountId || (me && me.id) || DEFAULT_CONSULTANT_ID;
    var acc = findAccount(id);
    var start = codeStartOf(id);
    var end = start + CODE_SPAN - 2;
    var who = (acc && acc.name) || id;
    var next = nextCode(id) || '-';
    note.innerHTML = '<b>' + esc(who) + '</b> 담당 번호대 <b>' + esc(formatCode(start)) + ' ~ ' + esc(formatCode(end)) +
      '</b> · 다음 번호 <b>' + esc(next) + '</b>' +
      (id !== ((me && me.id) || '') ? ' <span>(이 담당자 매물로 등록됩니다)</span>' : '');
  }

  /* 새 매장 폼에서 고른 담당자 — 최종관리자는 드롭다운, 그 외는 본인 */
  function formConsultantId() {
    var me = currentAccount();
    if (!isMaster()) return (me && me.id) || DEFAULT_CONSULTANT_ID;
    var v = val('#fConsultant');
    return v || (me && me.id) || DEFAULT_CONSULTANT_ID;
  }

  /* 최종관리자가 담당자를 바꾸면, 번호를 아직 안 고쳤을 때 그 담당자의 다음 번호로 바꿉니다. */
  function syncCodeWithConsultant() {
    var field = $('#fCode');
    if (!field) return;
    if (field.getAttribute('data-auto') === '1') field.value = nextCode(formConsultantId());
    updateCodeNote(formConsultantId());
  }

  /* '1층 · 12평 · 테이크아웃 중심' 같은 기존 문자열에서 층수·평수·나머지를 나눈다. */
  function specParts(L) {
    L = L || {};
    var floor = normalizeFloor(L.store_floor);
    var pyeong = normalizePyeong(L.store_pyeong);
    var extras = [];
    var raw = String(L.store_spec || '').trim();
    if (raw && raw !== SPEC_EMPTY) {
      raw.split('·').map(function (s) { return s.trim(); }).filter(Boolean).forEach(function (seg) {
        var hasFloor = /층/.test(seg);
        var hasPyeong = /평/.test(seg);
        if (hasFloor && !hasPyeong) {
          if (!floor) floor = normalizeFloor(seg);
          return;
        }
        if (hasPyeong && !hasFloor) {
          if (!pyeong) pyeong = normalizePyeong(seg);
          return;
        }
        extras.push(seg);
      });
    }
    return { floor: floor, pyeong: pyeong, extras: extras };
  }

  function updateSpecPreview() {
    var out = $('#fSpecPreview');
    if (!out) return;
    var spec = composeSpec(val('#fFloor'), val('#fPyeong'));
    out.textContent = spec ? '→ ' + spec : '층수 · 평수 순서로 입력 (예: 1층 · 13평)';
  }

  function pad2(n) { return String(n).length < 2 ? '0' + n : String(n); }

  /* ISO(UTC) → KST 'YYYY-MM-DD HH:MM' */
  function kst(iso, shortStyle) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    var t = new Date(d.getTime() + 9 * 3600 * 1000);
    var md = pad2(t.getUTCMonth() + 1) + '-' + pad2(t.getUTCDate());
    var hm = pad2(t.getUTCHours()) + ':' + pad2(t.getUTCMinutes());
    return shortStyle ? (md + ' ' + hm) : (t.getUTCFullYear() + '-' + md + ' ' + hm);
  }

  /* 접수번호 표시용: 저장·전송에 쓰는 값(lead_id·request_id)은 그대로 두고 화면에만 한글 접두어로 보여 줍니다.
     텔레그램 알림 원문과 대조할 수 있게 원래 값은 title 로 붙입니다. */
  function displayReceiptNo(id) {
    var s = String(id || '');
    var m = s.match(/^(LEAD|SELL|REQ)-(\d{4})(\d{2})(\d{2})-(\d+)$/);
    if (m) {
      var label = m[1] === 'LEAD' ? '상담' : m[1] === 'SELL' ? '양도' : '문의';
      return label + '-' + m[2] + '-' + m[3] + '-' + m[4] + '-' + m[5];
    }
    return s.replace(/^LEAD-/, '상담-').replace(/^SELL-/, '양도-').replace(/^REQ-/, '문의-');
  }

  var toastTimer = null;
  function toast(msg) {    var el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 3200);
  }

  /* ---------------- auth ---------------- */
  function isAuthed() {
    var s = safeParse(readSession(AUTH_KEY));
    return !!(s && s.id);
  }
  function setAuthed(account, token) {
    if (account) {
      writeSession(AUTH_KEY, JSON.stringify({
        id: account.id, name: account.name, role: normalizeRole(account.role), phone: account.phone || '',
        code_start: Number(account.code_start) || 0,
        token: token || '', at: new Date().toISOString()
      }));
      rememberAccountCodeStart(account);
    } else {
      writeSession(AUTH_KEY, null);
    }
  }

  /* ---------------- 이 기기에서 로그인 유지 (자동 로그인) ----------------
     체크박스가 켜져 있으면 세션을 sessionStorage 뿐 아니라 localStorage 에도 남겨,
     브라우저를 완전히 껐다 켜도 다시 로그인하지 않습니다.
     비밀번호 원문은 저장하지 않고, 계정의 비밀번호 해시로 만든 '세션 토큰'만 저장합니다.
     그래서 비밀번호가 바뀌거나 계정이 삭제되면 저장된 토큰이 맞지 않아 자동으로 풀립니다. */
  /* ---------------- 관리자 기기 방문 제외
     관리자로 로그인한 기기(브라우저)는 같은 localStorage 와 쿠키에 표시를 남겨,
     track.js 가 GA4·자체 방문자 카운터 어디에도 기록하지 않게 합니다.
     로그인 성공 때와, 저장된 로그인으로 admin.html 이 바로 열릴 때 모두 남깁니다.
     2026-12-20 — IP 가 아니라 브라우저 기준이라 5G ↔ 와이파이로 IP 가 바뀌어도 제외됩니다.
     localStorage 가 비워지는 인앱 브라우저를 대비해 쿠키(1년)도 함께 남깁니다. */
  var EXCLUDE_TRACK_KEY = 'apExcludeTrack';
  function markTrackExcluded() {
    writeStore(EXCLUDE_TRACK_KEY, '1');
    try {
      document.cookie = EXCLUDE_TRACK_KEY + '=1; path=/; max-age=31536000; SameSite=Lax';
    } catch (e) { /* 쿠키를 막은 브라우저는 localStorage 만 */ }
  }

  var REMEMBER_KEY = 'apAdminRememberSession';
  var REMEMBER_CHOICE_KEY = 'apAdminRememberChoice';
  var LAST_ID_KEY = 'apAdminLastId';
  var REMEMBER_DAYS = 30;

  function readRemember() {
    var rec = safeParse(readStore(REMEMBER_KEY));
    if (!rec || !rec.id || !rec.token) return null;
    return rec;
  }

  /* 이 기기에서 로그인 유지 — 서버가 발급한 세션 토큰만 남깁니다(비밀번호·해시 저장 안 함). */
  function saveRemember(account, token) {
    if (!account || !token) return false;
    writeStore(REMEMBER_KEY, JSON.stringify({
      v: 2,
      id: account.id,
      name: account.name,
      role: normalizeRole(account.role),
      token: token,
      saved_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + REMEMBER_DAYS * 86400000).toISOString()
    }));
    writeStore(LAST_ID_KEY, account.id);
    return true;
  }

  function clearRemember() {
    removeStore(REMEMBER_KEY);
  }

  function rememberFor(id) {
    var rec = readRemember();
    return !!rec && rec.id.toLowerCase() === String(id || '').toLowerCase();
  }

  /* 저장된 자동 로그인 토큰을 서버에 확인해 세션을 다시 엽니다. 맞지 않으면 지우고 false. */
  function restoreRemember() {
    var rec = readRemember();
    if (!rec) return Promise.resolve(false);
    var expired = !!(rec.expires_at && Date.parse(rec.expires_at) < Date.now());
    if (expired) { clearRemember(); return Promise.resolve(false); }
    return adminApi('adminSession', { token: rec.token }).then(function (r) {
      if (r && r.ok && r.account) {
        writeAccounts([r.account]);
        setAuthed(r.account, r.token);
        return true;
      }
      if (r && r.reason === 'network') {
        /* 서버에 닿지 못해도 이 기기에 남은 토큰·직급으로 화면을 엽니다(권한 상승 없음). */
        setAuthed({ id: rec.id, name: rec.name, role: rec.role }, rec.token);
        return true;
      }
      clearRemember();
      return false;
    });
  }

  function showLogin() {
    $('#adminLogin').hidden = false;
    $('#adminApp').hidden = true;
    $('#logoutBtn').hidden = true;
    var pwBtn = $('#myPwBtn');
    if (pwBtn) pwBtn.hidden = true;
    closePwModal();
    var who = $('#currentAdmin');
    if (who) { who.hidden = true; who.textContent = ''; }
    var pw = $('#adminPw');
    if (pw) pw.value = '';
    /* 보안: 로그인 화면에는 아이디를 미리 채우지 않습니다(직전 아이디 노출 방지). */
    var idEl = $('#adminId');
    if (idEl) idEl.value = '';
    var remember = $('#loginRemember');
    if (remember) {
      var choice = readStore(REMEMBER_CHOICE_KEY);
      remember.checked = choice === null || choice === undefined ? true : choice === '1';
    }
  }

  function renderHeaderUser(account) {
    var who = $('#currentAdmin');
    if (!who) return;
    if (!account) { who.hidden = true; who.textContent = ''; return; }
    who.hidden = false;
    /* 최종관리자만 직급 이름을 봅니다. 그 외에는 모두 '이름 컨설턴트 · 아이디'로 보여
       본인 화면에서 직급 등급(관리자/컨설턴트) 차이가 드러나지 않게 합니다. */
    var isM = normalizeRole(account.role) === 'master';
    var tag = isM ? roleLabel(account.role) : '컨설턴트';
    if (isM) {
      who.innerHTML = '<b>' + esc(account.name) + '</b><em> · ' + esc(account.id) + ' · ' + esc(tag) + '</em>';
      who.title = account.name + ' · ' + account.id + ' · ' + tag;
    } else {
      who.innerHTML = '<b>' + esc(account.name) + ' ' + esc(tag) + '</b><em> · ' + esc(account.id) + '</em>';
      who.title = account.name + ' ' + tag + ' · ' + account.id;
    }
  }

  function enterApp() {
    var account = currentAccount();
    if (!account) { showLogin(); return; }
    /* `admin.html?cs=6001` 로 한 번 열면 이 기기가 그 담당자의 번호대를 기억합니다.
       (서버가 code_start 를 실어 주기 전에도 새 기기에서 맞는 번호대를 쓰게 하는 장치) */
    adoptCodeStartFromUrl(account.id);
    /* 보안이 강화되어 예전(토큰 없는) 로그인은 한 번만 다시 받습니다. */
    if (!sessionToken()) {
      showLogin();
      var le = $('#loginError');
      if (le) { le.textContent = '로그인 방식이 바뀌었습니다. 한 번만 다시 로그인해 주세요.'; le.hidden = false; }
      var idEl0 = $('#adminId');
      if (idEl0) idEl0.value = account.id;
      return;
    }
    $('#adminLogin').hidden = true;
    $('#adminApp').hidden = false;
    $('#logoutBtn').hidden = false;
    var pwBtn = $('#myPwBtn');
    if (pwBtn) pwBtn.hidden = false;
    renderHeaderUser(account);
    markTrackExcluded();
    refreshSessionRole();
    /* 저장된 로그인·자동 로그인으로 화면을 열 때도 세션당 한 번 기록합니다. */
    accessLogOnce(account, 'enter');
    applyRoleVisibility();
    /* 2026-12-31 — 로그인 뒤 연동 키 없는 기기에 1회성 안내 띠를 띄우기 위해 다시 읽습니다. */
    loadCardSettings();
    initAlertBand();
    selectTab(0);
    renderAccounts();
    /* 비공개 상세(보증금·평수·지출)를 먼저 받아 둔 뒤 목록을 그립니다.
       그래야 수정 화면을 바로 열어도 빈 칸으로 덮어쓰지 않습니다. */
    loadData().then(function () {
      return hydrateListingDetails();
    }).then(function () {
      loadTelegram();
      renderStats();
      syncVisitorStats();
      renderStores();
      /* 2026-12-09: 서버 최신본에서 새로 들어온 매물이 있으면 알려 줍니다. */
      if (state.catalogSync && state.catalogSync.added > 0) {
        toast('공개 사이트 최신 목록에서 새 매장 ' + state.catalogSync.added + '곳을 불러왔습니다.');
      }
      /* 서버 동기화 상태 안내 + 못 올린 수정이 있으면 다시 보냅니다. */
      updateCatalogNote();
      retryPendingSync();
      renderLeads();
      if (isMaster()) sellLoad();
      wlLoad(false);
      if (state.deepCode) focusStoreByCode(state.deepCode);
      /* 비공개 지점명·원가는 최종관리자 화면에서만 받습니다(직급이 낮아 권한 안내가 뜨지 않게). */
      if (isMaster()) syncBranchBadges();
      /* 최종관리자: 계정 목록을 한 번 새로 받아 담당자 칩에 새로 만든 팀원까지 바로 나오게 */
      if (isMaster()) {
        refreshAccountsFromServer().then(function (ok) {
          if (ok) { renderAccounts(); renderStores(); }
        });
      }
      /* 📞 점주 연락처 DB 탭 배지·건수를 로그인 직후에도 맞춰 둡니다(관리자 이상 + 연동 키·세션). */
      if (canOwnerDb() && (cardConfig().secret || sessionToken())) ownerLoad(false);
      /* 🛡️ 접속 기록 탭 배지 — 최종관리자이고 연동 키가 있을 때만 미리 받아 둡니다. */
      if (isMaster() && cardConfig().secret) accessLoad();
      /* 🕵️ 타사 매물 추론함 탭 배지 — 최종관리자만(팀원 계정은 요청 자체를 보내지 않습니다). */
      if (isMaster() && cardConfig().secret) inferLoad(false);
      /* 📞 AB 매물 × 점주 연락처 매칭 탭 배지 — 최종관리자만 */
      if (isMaster() && cardConfig().secret) abMatchLoad(false);
      /* 💎 타사 알짜 매물 탭 배지 — 최종관리자만 */
      if (isMaster() && cardConfig().secret) alphaLoad(false);
    });
  }

  /* 로그인 직후 비공개 지점명·원가를 한 번 받아 카드 배지를 채웁니다.
     받지 못해도 이전에 받아 둔 값이 있으면 그대로 보입니다. */
  function syncBranchBadges() {
    var note = $('#branchSyncNote');
    if (note) { note.hidden = false; note.textContent = '비공개 지점명·원가를 확인하는 중…'; }
    syncAdminBranches().then(function (res) {
      if (res && res.ok) {
        renderStores();
        /* 지점명이 늦게 도착해도 블로그 검수 배지가 '대조 전'으로 남지 않게 다시 그립니다. */
        if (state.blog.loaded) blogRender();
        if (note) {
          note.hidden = false;
          note.textContent = branchSyncLabel() + ' (파일 ' + (res.updated ? kst(res.updated, true) : '-') + ' 기준)';
        }
        return;
      }
      if (note) {
        note.hidden = false;
        var why = (res && res.reason) || 'error';
        if (why === 'no-secret') why = '연동 키 미입력 — 알림 설정 → 물건카드 연동에 키를 저장하면 다시 받아옵니다';
        note.textContent = branchSyncLabel() + ' 이번 로그인에서는 받지 못했습니다(' + why + ').';
      }
    });
  }

  /* ---------------- 서버 로그인 ----------------
     계정 목록·비밀번호는 비공개 Drive(ap-admin-accounts.json)에 있고, 로그인은 서버가 확인합니다.
     그래서 현율님이 만든 계정은 어느 PC·폰에서든 그대로 로그인됩니다. */
  function serverLogin(id, hash) {
    return serverPost({ action: 'adminLogin', id: id, password_hash: hash });
  }

  function finishLogin(account, token) {
    var btn = $('#loginForm') ? $('button[type="submit"]', $('#loginForm')) : null;
    if (btn) { btn.disabled = false; btn.textContent = '로그인'; }
    var err = $('#loginError');
    if (err) err.hidden = true;
    writeStore(LAST_ID_KEY, account.id);
    writeSession(ACCESS_SESSION_KEY, new Date().toISOString());
    accessLog('success', account.id, 'login');
    var remember = $('#loginRemember');
    var keep = !!(remember && remember.checked);
    writeStore(REMEMBER_CHOICE_KEY, keep ? '1' : '0');
    setAuthed(account, token);
    if (keep && token) saveRemember(account, token); else clearRemember();
    markTrackExcluded();
    enterApp();
    toast(account.name + (normalizeRole(account.role) === 'master' ? '님, 관리자 화면을 열었습니다.' : ' 컨설턴트님, 관리자 화면을 열었습니다.'));
    if (account.must_change) {
      toast('아직 최초·임시 비밀번호입니다. 오른쪽 위 "내 비밀번호"에서 바로 바뀌 주세요.');
    }
  }

  /* 서버에 계정 파일이 아직 없을 때(첫 배포) 이 기기 계정으로 한 번 만듭니다. 연동 키 필요. */
  function bootstrapLogin(id, hash, fail) {
    var key = cardConfig().secret;
    if (!key) {
      fail('서버에 아직 계정이 없습니다. 이 기기에서 한 번만 [알림 설정 → 물건카드 연동]에 연동 키를 넣고 저장한 뒤 다시 로그인해 주세요.');
      return;
    }
    return serverPost({ action: 'adminBootstrap', key: key, accounts: bootstrapAccounts() }).then(function (b) {
      if (!b || !b.ok) { fail('계정을 서버에 만들지 못했습니다 (' + ((b && b.reason) || 'error') + ').'); return; }
      if (b.accounts && b.accounts.length) writeAccounts(b.accounts);
      return serverLogin(id, hash).then(function (r) {
        if (r && r.ok && r.token) { finishLogin(r.account, r.token); return; }
        fail('계정을 서버에 만들었습니다. 다시 로그인해 주세요.');
      });
    });
  }

  /* 서버 비밀번호와 이 기기에서 입력한 비밀번호가 다를 때 —
     이 기기에 예전 계정(해시)이 남아 있고 연동 키가 있으면, 현율님 확인을 받고 이 기기 비밀번호로 서버를 맞춥니다. */
  function offerDeviceSync(id, hash, fail) {
    var local = null;
    var legacy = safeParse(readStore(ACCOUNTS_KEY));
    if (legacy && legacy.accounts instanceof Array) {
      local = legacy.accounts.filter(function (a) { return a && String(a.id).toLowerCase() === String(id).toLowerCase(); })[0] || null;
    }
    var key = cardConfig().secret;
    if (!local || !key || String(local.password_hash).toLowerCase() !== String(hash).toLowerCase()) {
      accessLog('fail', id, 'login');
      fail('아이디 또는 비밀번호가 맞지 않습니다.');
      return;
    }
    if (!window.confirm('이 기기에 저장된 비밀번호와 서버 비밀번호가 다릅니다.\n이 기기에서 방금 입력한 비밀번호로 서버 계정을 맞출까요?\n(이 기기에 연동 키가 저장된 관리자만 할 수 있습니다.)')) {
      accessLog('fail', id, 'login');
      fail('아이디 또는 비밀번호가 맞지 않습니다.');
      return;
    }
    return serverPost({ action: 'adminDevicePassword', key: key, id: id, password_hash: hash }).then(function (r) {
      if (!r || !r.ok) { fail('서버 비밀번호를 맞추지 못했습니다 (' + ((r && r.reason) || 'error') + ').'); return; }
      return serverLogin(id, hash).then(function (r2) {
        if (r2 && r2.ok && r2.token) { finishLogin(r2.account, r2.token); return; }
        fail('서버 비밀번호를 맞췄습니다. 다시 로그인해 주세요.');
      });
    });
  }

  function initLogin() {
    var form = $('#loginForm');
    if (!form) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var id = val('#adminId').trim();
      var pw = val('#adminPw');
      var err = $('#loginError');
      var btn = $('button[type="submit"]', form);
      function fail(msg) {
        if (btn) { btn.disabled = false; btn.textContent = '로그인'; }
        if (err) { err.textContent = msg; err.hidden = false; }
      }
      if (!id) { fail('아이디를 입력해 주세요.'); return; }
      if (!pw) { fail('비밀번호를 입력해 주세요.'); return; }
      if (err) err.hidden = true;
      if (btn) { btn.disabled = true; btn.textContent = '확인 중…'; }
      sha256Hex(pw).then(function (hash) {
        return serverLogin(id, hash).then(function (r) {
          if (r && r.ok && r.account && r.token) { finishLogin(r.account, r.token); return; }
          if (r && r.reason === 'no_store') return bootstrapLogin(id, hash, fail);
          if (r && r.reason === 'bad_login') return offerDeviceSync(id, hash, fail);
          if (r && r.reason === 'network') {
            fail('서버에 연결하지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
            return;
          }
          accessLog('fail', id, 'login');
          fail('아이디 또는 비밀번호가 맞지 않습니다.');
        });
      });
    });
    var logout = $('#logoutBtn');
    if (logout) logout.addEventListener('click', function () {
      setAuthed(null);
      writeSession(ACCESS_SESSION_KEY, null);
      clearRemember();
      clearSensitiveCachesOnLogout();
      if ($('#bulkPanel')) closeBulk();
      closePwModal();
      showLogin();
      toast('로그아웃했습니다.');
    });
  }

  /* 2026-12-31 — 공용 기기에서 이전 계정 데이터가 남지 않도록 로그아웃 매 민감 캐시를 지웁니다.
     · 지점명·원가(apAdminBranches·apAdminBranchInfo) · 계정 캐시 · 손님·대기 손님 캐시 · 양도 의뢰 캐시(연락처 포함)
     · 매장 목록(apPartnerCatalog: 비공개 금액 포함)은 서버에 못 올린 수정(_pending)이 있으면 그 항목만 남깁니다.
     · 물건카드 연동 설정·텔레그램 설정은 이 기기의 연결 설정이라 그대로 둡니다. */
  function clearSensitiveCachesOnLogout() {
    [ACCOUNTS_CACHE_KEY, BRANCH_KEY, BRANCH_INFO_KEY, BRANCH_SYNC_KEY,
      LEAD_ALL_KEY, LEAD_ONE_KEY, LEAD_STATUS_KEY, 'apWaitlistCache',
      SELL_KEY, SELL_CACHE_KEY].forEach(function (k) { removeStore(k); });
    try {
      var cat = safeParse(readStore(CATALOG_KEY));
      var pending = !!(cat && cat.listings instanceof Array && cat.listings.some(function (L) { return L && L._pending; }));
      if (!pending) {
        removeStore(CATALOG_KEY);
      } else {
        cat.listings = cat.listings.filter(function (L) { return L && L._pending; });
        writeStore(CATALOG_KEY, JSON.stringify(cat));
      }
    } catch (e) { /* 무시 */ }
    state.accounts = [];
    state.listings = [];
    state.leads = [];
    state.sell = [];
    state.owner.contacts = [];
    state.blog.drafts = [];
    state.access.entries = [];
  }

  /* ---------------- 계정 · 권한 패널 (최종관리자 전용) ---------------- */
  /* 서버(비공개 Drive)의 계정 목록을 이 기기 캐시에 다시 받아 둡니다. */
  function accountSignature(list) {
    return (list || []).map(function (a) { return [a.id, a.name, a.role, a.phone || '', a.must_change ? 1 : 0].join('|'); }).sort().join(';');
  }

  function refreshAccountsFromServer() {
    if (!isMaster()) return Promise.resolve(false);
    if (state._accountsBusy) return Promise.resolve(false);
    state._accountsBusy = true;
    return adminApi('adminAccounts').then(function (r) {
      state._accountsBusy = false;
      if (!(r && r.ok && r.accounts instanceof Array)) return false;
      writeAccounts(r.accounts);
      state.accounts = r.accounts;
      if (state._accountsShown !== accountSignature(r.accounts)) {
        state._accountsShown = accountSignature(r.accounts);
        renderAccounts();
      }
      return true;
    });
  }

  function showAccountMsg(msg, isError) {
    var el = $('#accountMsg');
    if (!el) return;
    el.hidden = false;
    el.textContent = msg;
    el.classList.toggle('is-error', !!isError);
  }

  function renderAccounts() {
    /* 최종관리자가 아니면 계정 목록 자체를 그리지 않습니다. */
    if (!isMaster()) {
      var hiddenBody = $('#accountRows');
      if (hiddenBody) hiddenBody.innerHTML = '';
      var hiddenNotice = $('#pwNotice');
      if (hiddenNotice) { hiddenNotice.hidden = true; hiddenNotice.innerHTML = ''; }
      return;
    }
    var list = readAccounts();
    state.accounts = list;
    var me = currentAccount();
    var meKey = me ? me.id.toLowerCase() : '';
    var body = $('#accountRows');

    if (body) {
      var masters = representativeCount(list);
      body.innerHTML = list.map(function (a) {
        var isMe = a.id.toLowerCase() === meKey;
        var isMasterRow = normalizeRole(a.role) === 'master';
        var lastMaster = isMasterRow && masters <= 1;
        return '' +
          '<tr data-account="' + esc(a.id) + '">' +
            '<td data-label="아이디" class="code-cell">' + esc(a.id) +
              (isMe ? ' <span class="status-badge live">나</span>' : '') +
              ' <span class="lead-detail-sub">' + esc(formatCode(codeStartOf(a.id))) + '~</span></td>' +
            '<td data-label="이름">' + esc(a.name) + (a.phone ? ' <span class="lead-detail-sub">' + esc(a.phone) + '</span>' : '') + '</td>' +
            '<td data-label="권한"><div class="role-cell">' +
              '<select class="role-select" data-role="' + esc(a.id) + '" aria-label="' + esc(a.name) + ' 계정 권한"' +
                (lastMaster ? ' disabled' : '') + '>' +
                '<option value="master"' + (isMasterRow ? ' selected' : '') + '>최종관리자</option>' +
                '<option value="manager"' + (normalizeRole(a.role) === 'manager' ? ' selected' : '') + '>관리자</option>' +
                '<option value="consultant"' + (normalizeRole(a.role) === 'consultant' ? ' selected' : '') + '>컨설턴트</option>' +
              '</select>' +
              (a.must_change ? ' <span class="status-badge sample">초기 비밀번호</span>' : '') +
              (lastMaster ? ' <span class="status-badge closed">마지막 최종관리자</span>' : '') +
            '</div></td>' +
            '<td data-label="등록일">' + esc(a.created_at ? kst(a.created_at).slice(0, 10) : '-') + '</td>' +
            '<td data-label="관리"><div class="row-actions">' +
              '<button type="button" data-cs-link="' + esc(a.id) + '">번호대 링크</button>' +
              '<button type="button" class="gold" data-reset="' + esc(a.id) + '">비밀번호 초기화</button>' +
              '<button type="button" class="danger" data-del-account="' + esc(a.id) + '">삭제</button>' +
            '</div></td>' +
          '</tr>';
      }).join('');

      $all('[data-reset]', body).forEach(function (b) {
        b.addEventListener('click', function () { resetAccountPassword(b.getAttribute('data-reset')); });
      });
      $all('[data-del-account]', body).forEach(function (b) {
        b.addEventListener('click', function () { deleteAccount(b.getAttribute('data-del-account')); });
      });
      $all('[data-role]', body).forEach(function (sel) {
        sel.addEventListener('change', function () { changeAccountRole(sel.getAttribute('data-role'), sel.value); });
      });
      /* 팀원 기기에 그 담당자의 번호대를 기억시키는 링크 — admin.html?cs=6001 */
      $all('[data-cs-link]', body).forEach(function (b) {
        b.addEventListener('click', function () {
          var id = b.getAttribute('data-cs-link');
          var url = location.origin + location.pathname + '?cs=' + codeStartOf(id);
          var done = function () { toast(formatCode(codeStartOf(id)) + '~ 번호대 링크를 복사했습니다. 팀원 기기에서 한 번만 열면 됩니다.'); };
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(url).then(done, function () { toast(url); });
          } else {
            toast(url);
          }
        });
      });
    }

    var who = $('#pwWho');
    if (who && me) who.textContent = me.name + ' · ' + me.id;

    var notice = $('#pwNotice');
    if (notice) {
      var pending = list.filter(function (a) { return a.must_change; });
      if (pending.length) {
        notice.hidden = false;
        notice.innerHTML = '<b>비밀번호 변경 안내</b> · ' + esc(pending.map(function (a) { return a.id; }).join(', ')) +
          ' 계정이 아직 최초·임시 비밀번호를 쓰고 있습니다. 본인이 오른쪽 위 <b>내 비밀번호</b>에서 새 비밀번호로 바꾸면 표시가 사라집니다.';
      } else {
        notice.hidden = true;
        notice.innerHTML = '';
      }
    }
  }

  /* 권한 변경 — 마지막 최종관리자는 컨설턴트로 낼릴 수 없습니다. */
  function changeAccountRole(id, role) {
    if (!isMaster()) { renderAccounts(); return; }
    var list = readAccounts();
    var acc = list.filter(function (a) { return a.id === id; })[0];
    if (!acc) { renderAccounts(); return; }
    var nextRole = normalizeRole(role);
    if (normalizeRole(acc.role) === nextRole) return;
    if (normalizeRole(acc.role) === 'master' && nextRole !== 'master' && representativeCount(list) <= 1) {
      showAccountMsg('마지막 최종관리자는 다른 직급으로 바꿀 수 없습니다. 다른 계정을 먼저 최종관리자로 지정해 주세요.', true);
      renderAccounts();
      return;
    }
    if (!window.confirm('"' + acc.name + ' (' + acc.id + ')" 계정의 권한을 ' + roleLabel(nextRole) + '(으)로 바꿀까요?')) {
      renderAccounts();
      return;
    }
    adminApi('adminSetRole', { id: acc.id, role: nextRole }).then(function (r) {
      if (!r || !r.ok) {
        showAccountMsg('권한을 바꾸지 못했습니다 (' + ((r && r.reason) || 'error') + ').', true);
        renderAccounts();
        return;
      }
      showAccountMsg(acc.name + ' (' + acc.id + ') 계정의 권한을 ' + roleLabel(nextRole) + '(으)로 바꿨습니다. 본인 화면도 다음 접속 때 이 직급으로 열립니다.');
      toast('계정 권한을 바꿨습니다.');
      refreshAccountsFromServer();
      if (acc.id.toLowerCase() === ((currentAccount() || {}).id || '').toLowerCase()) refreshSessionRole();
    });
  }

  function resetAccountPassword(id) {
    if (!isMaster()) { showAccountMsg('팀원 계정 관리는 최종관리자만 할 수 있습니다.', true); return; }
    var acc = findAccount(id);
    if (!acc) return;
    if (!window.confirm('"' + acc.name + ' (' + acc.id + ')" 계정의 비밀번호를 새 임시 비밀번호로 초기화할까요?\n' +
      '화면에 나오는 임시 비밀번호를 본인에게 전달하고, 로그인 후 바꾸도록 안내하세요.')) return;
    var temp = tempPassword();
    sha256Hex(temp).then(function (hash) {
      return adminApi('adminResetPassword', { id: acc.id, password_hash: hash }).then(function (r) {
        if (!r || !r.ok) {
          showAccountMsg('비밀번호를 초기화하지 못했습니다 (' + ((r && r.reason) || 'error') + ').', true);
          return;
        }
        /* 임시 비밀번호로 바뀐 계정의 저장된 자동 로그인은 풀립니다. */
        if (rememberFor(acc.id)) clearRemember();
        showAccountMsg(acc.id + ' 계정의 임시 비밀번호는 "' + temp + '" 입니다. 본인에게 전달하고 첫 로그인 후 바꾸도록 안내하세요.');
        toast(acc.name + ' 계정의 비밀번호를 초기화했습니다.');
        refreshAccountsFromServer();
      });
    });
  }

  function deleteAccount(id) {
    if (!isMaster()) { showAccountMsg('팀원 계정 관리는 최종관리자만 할 수 있습니다.', true); return; }
    var list = readAccounts();
    var acc = list.filter(function (a) { return a.id === id; })[0];
    if (!acc) return;
    var me = currentAccount();
    if (me && me.id.toLowerCase() === acc.id.toLowerCase()) {
      showAccountMsg('지금 로그인한 계정은 삭제할 수 없습니다. 다른 최종관리자로 로그인한 뒤 삭제해 주세요.', true);
      return;
    }
    if (normalizeRole(acc.role) === 'master' && representativeCount(list) <= 1) {
      showAccountMsg('마지막 최종관리자는 삭제할 수 없습니다. 먼저 다른 계정을 최종관리자로 바꾸거나 새 최종관리자를 추가해 주세요.', true);
      return;
    }
    if (!window.confirm('"' + acc.name + ' (' + acc.id + ')" 관리자 계정을 삭제할까요?\n삭제 후에는 되돌릴 수 없습니다.')) return;
    adminApi('adminDeleteAccount', { id: acc.id }).then(function (r) {
      if (!r || !r.ok) {
        showAccountMsg('계정을 삭제하지 못했습니다 (' + ((r && r.reason) || 'error') + ').', true);
        return;
      }
      showAccountMsg(acc.id + ' 계정을 삭제했습니다. 다른 기기에서도 이 계정으로 로그인할 수 없습니다.');
      toast('관리자 계정을 삭제했습니다.');
      refreshAccountsFromServer();
      renderAccounts();
    });
  }

  /* ---------------- 내 비밀번호 변경 (모든 관리자 본인 계정) ----------------
     팀원 계정 관리 탭은 최종관리자만 보이므로, 컨설턴트도 쓸 수 있는
     비밀번호 변경은 헤더의 '내 비밀번호' 버튼으로 따로 뺐습니다. */
  function openPwModal() {
    var me = currentAccount();
    if (!me) { showLogin(); return; }
    var modal = $('#pwModal');
    if (!modal) return;
    var who = $('#pwWho');
    if (who) who.textContent = me.name + ' · ' + me.id + ' · ' + (normalizeRole(me.role) === 'master' ? roleLabel(me.role) : '컨설턴트');
    ['#pwCur', '#pwNew', '#pwNew2'].forEach(function (id) { var el = $(id); if (el) el.value = ''; });
    var err = $('#pwError'); if (err) { err.hidden = true; err.textContent = ''; }
    var res = $('#pwResult'); if (res) { res.hidden = true; res.textContent = ''; }
    modal.hidden = false;
    var first = $('#pwCur');
    if (first) first.focus({ preventScroll: true });
  }

  function closePwModal() {
    var modal = $('#pwModal');
    if (modal) modal.hidden = true;
  }

  function initPwModal() {
    var open = $('#myPwBtn');
    if (open) open.addEventListener('click', openPwModal);
    $all('[data-close-pw]').forEach(function (b) { b.addEventListener('click', closePwModal); });
    document.addEventListener('keydown', function (e) {
      var modal = $('#pwModal');
      if (e.key === 'Escape' && modal && !modal.hidden) closePwModal();
    });

    var pwForm = $('#pwForm');
    if (!pwForm) return;
    pwForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var err = $('#pwError');
      var res = $('#pwResult');
      if (err) err.hidden = true;
      if (res) { res.hidden = true; res.textContent = ''; }
      function fail(msg) { if (err) { err.textContent = msg; err.hidden = false; } }
      var me = currentAccount();
      if (!me) { fail('로그인이 풀렸습니다. 다시 로그인해 주세요.'); return; }
      var cur = val('#pwCur');
      var nw = val('#pwNew');
      var nw2 = val('#pwNew2');
      if (!cur) { fail('현재 비밀번호를 입력해 주세요.'); return; }
      if (nw.length < 4) { fail('새 비밀번호는 4자 이상으로 정해 주세요.'); return; }
      if (nw !== nw2) { fail('새 비밀번호 확인이 일치하지 않습니다.'); return; }
      if (nw === cur) { fail('지금 쓰는 비밀번호와 다른 비밀번호로 바꿔 주세요.'); return; }
      Promise.all([sha256Hex(cur), sha256Hex(nw)]).then(function (hs) {
        return adminApi('adminChangePassword', { current_hash: hs[0], new_hash: hs[1] }).then(function (r) {
          if (!r || !r.ok) {
            fail(r && r.reason === 'bad_current' ? '현재 비밀번호가 맞지 않습니다.'
              : '비밀번호를 바꾸지 못했습니다 (' + ((r && r.reason) || 'error') + ').');
            return;
          }
          /* 서버가 새 세션 토큰을 발급합니다 — 이 기기의 자동 로그인도 새 토큰으로 맞춥니다. */
          if (r.token) {
            setAuthed(r.account, r.token);
            if (rememberFor(me.id)) saveRemember(r.account, r.token);
            var keepEl = $('#loginRemember');
            var keep = keepEl ? !!keepEl.checked : true;
            if (keep) saveRemember(r.account, r.token);
          }
          pwForm.reset();
          toast('비밀번호를 바꿨습니다. 다른 기기에서는 새 비밀번호로 로그인하세요.');
          closePwModal();
          refreshAccountsFromServer();
        });
      });
    });
  }

  function initAccountsPanel() {
    var memberForm = $('#memberForm');
    if (memberForm) memberForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var err = $('#memberError');
      var res = $('#memberResult');
      if (err) err.hidden = true;
      if (res) { res.hidden = true; res.textContent = ''; }
      function fail(msg) { if (err) { err.textContent = msg; err.hidden = false; } }
      /* 계정 추가·권한 부여는 오직 최종관리자만 */
      if (!isMaster()) { fail('컨설턴트 계정 추가는 최종관리자만 할 수 있습니다.'); return; }
      var name = val('#mName');
      var id = val('#mId').toLowerCase();
      var role = normalizeRole(val('#mRole'));
      var pw = val('#mPw');
      var pw2 = val('#mPw2');
      if (name.length < 2) { fail('이름을 2자 이상 입력해 주세요. (예: 박지훈)'); return; }
      if (!/^[a-z0-9][a-z0-9._-]{2,19}$/.test(id)) { fail('아이디는 영문 소문자·숫자로 시작해 3~20자로 정해 주세요. (영문·숫자·._- 사용)'); return; }
      if (findAccount(id)) { fail('아이디 "' + id + '"는 이미 사용 중입니다.'); return; }
      if (pw.length < 4) { fail('비밀번호는 4자 이상으로 정해 주세요.'); return; }
      if (pw !== pw2) { fail('비밀번호 확인이 일치하지 않습니다.'); return; }
      var phone = val('#mPhone');
      sha256Hex(pw).then(function (hash) {
        return adminApi('adminAddAccount', {
          account: { id: id, name: name, role: role, phone: phone, password_hash: hash }
        }).then(function (r) {
          if (!r || !r.ok) {
            fail(r && r.reason === 'duplicate_id' ? '아이디 "' + id + '"는 이미 사용 중입니다.'
              : '계정을 추가하지 못했습니다 (' + ((r && r.reason) || 'error') + ').');
            return;
          }
          memberForm.reset();
          if (res) { res.hidden = false; res.textContent = name + ' (' + id + ') 계정을 ' + roleLabel(role) + '(으)로 서버에 저장했습니다. 이 아이디로 어느 PC·폰에서든 로그인할 수 있습니다.'; }
          toast(roleLabel(role) + ' 계정을 추가했습니다.');
          refreshAccountsFromServer();
        });
      });
    });

    var exp = $('#btnAccountsExport');
    if (exp) exp.addEventListener('click', function () {
      if (!isMaster()) { showAccountMsg('계정 설정 내보내기는 최종관리자만 할 수 있습니다.', true); return; }
      var payload = {
        type: 'ap-admin-accounts',
        version: 'admin-accounts-2',
        site: 'ap-partners',
        exported_at: new Date().toISOString(),
        note: '계정은 이제 비공개 Drive에 저장됩니다. 이 파일은 목록 백업용이며 비밀번호는 들어 있지 않습니다.',
        accounts: readAccounts().map(function (a) { return { id: a.id, name: a.name, role: a.role, phone: a.phone || '', created_at: a.created_at || '', must_change: a.must_change === true }; })
      };
      saveText('ap-admin-accounts-' + todayStamp() + '.json', JSON.stringify(payload, null, 2), 'application/json;charset=utf-8;');
      showAccountMsg('계정 ' + payload.accounts.length + '개 목록을 JSON으로 내보냈습니다(비밀번호 없음 · 백업용). 이제 계정은 서버에 있어 기기끼리 불러오지 않아도 됩니다.');
      toast('계정 설정을 내보냈습니다.');
    });

    var imp = $('#btnAccountsImport');
    var file = $('#accountsFile');
    if (imp && file) {
      imp.addEventListener('click', function () { file.value = ''; file.click(); });
      file.addEventListener('change', function () {
        if (!isMaster()) { showAccountMsg('계정 설정 불러오기는 최종관리자만 할 수 있습니다.', true); file.value = ''; return; }
        var f = file.files && file.files[0];
        if (!f) return;
        var reader = new FileReader();
        reader.onload = function () {
          var raw = safeParse(String(reader.result || ''));
          var incoming = raw && raw.accounts instanceof Array ? raw.accounts : (raw instanceof Array ? raw : null);
          if (!incoming) {
            showAccountMsg('불러올 수 없는 파일입니다. 이 화면에서 내보낸 계정 JSON 파일을 선택해 주세요.', true);
            return;
          }
          var valid = incoming.filter(function (a) {
            return a && a.id && /^[0-9a-f]{64}$/i.test(String(a.password_hash || ''));
          }).map(cloneAccount);
          if (!valid.length) { showAccountMsg('불러올 계정이 없는 파일입니다.', true); return; }
          if (!representativeCount(valid)) {
            showAccountMsg('최종관리자가 없는 계정 목록은 불러올 수 없습니다. 최종관리자가 포함된 파일을 선택해 주세요.', true);
            return;
          }
          if (!window.confirm('계정 ' + valid.length + '개를 불러옵니다.\n같은 아이디는 이 기기의 계정 정보(비밀번호 포함)를 덮어씁니다. 계속할까요?')) return;
          var list = readAccounts();
          valid.forEach(function (a) {
            var idx = -1;
            for (var i = 0; i < list.length; i++) {
              if (list[i].id.toLowerCase() === a.id.toLowerCase()) { idx = i; break; }
            }
            if (idx >= 0) list[idx] = a; else list.push(a);
          });
          writeAccounts(list);
          renderAccounts();
          showAccountMsg(valid.map(function (a) { return a.id; }).join(', ') + ' — ' + valid.length + '개 계정을 불러왔습니다.');
          toast('계정 설정을 불러왔습니다.');
        };
        reader.onerror = function () { showAccountMsg('파일을 읽지 못했습니다. 잠시 후 다시 시도해 주세요.', true); };
        reader.readAsText(f, 'utf-8');
      });
    }
  }

  /* ---------------- data ----------------
     2026-12-09 수정: 이 기기에 저장된 목록(localStorage)이 있으면 data/listings.json 을 아예
     받지 않아서, 새 매물(AP-148~AP-161 등)이 몇 주째 화면에 뜨지 않았습니다.
     이제는 저장본이 있어도 항상 서버 최신본을 함께 받아(code:'no-store') 병합하고,
     그 위에 비공개 서버(ap-catalog-sync.json)의 등록·수정·거래완료·삭제 변경분을 덮어 그립니다.
       · 공개 서버(data/listings.json)에만 있는 매물 → 이 기기 목록에 추가
       · 공개 서버가 거래완료·비노출(closed / visible:false)로 바꾼 매물 → 서버 상태를 그대로 따름
       · 비공개 서버(다른 팀원이 바꾼 내용) → 항상 우선 (내가 저장하지 못한 더 최신 수정은 보존) */
  function catalogKey(L) {
    return String((L && (L.code || L.id)) || '').toUpperCase();
  }

  function mergeCatalogs(localList, serverList) {
    var merged = [];
    var index = {};
    (localList || []).forEach(function (L) {
      if (!L || typeof L !== 'object') return;
      var k = catalogKey(L);
      if (!k || index[k]) return;
      index[k] = L;
      merged.push(L);
    });
    var added = 0, synced = 0;
    (serverList || []).forEach(function (S) {
      if (!S || typeof S !== 'object') return;
      var k = catalogKey(S);
      if (!k) return;
      var cur = index[k];
      if (!cur) { index[k] = S; merged.push(S); added++; return; }
      /* 거래완료·비노출은 공개 사이트 기준이 정답이므로 서버 상태로 맞춥니다. */
      if (S.status === 'closed' || S.visible === false) {
        if (cur.status !== S.status) { cur.status = S.status; synced++; }
        if (cur.visible !== S.visible) { cur.visible = S.visible; synced++; }
      }
      /* 손대지 않아 비어 있는 공개 항목은 서버 값으로 채웁니다. */
      Object.keys(S).forEach(function (f) {
        if (f === 'status' || f === 'visible') return;
        var v = cur[f];
        if (v === undefined || v === null || v === '') { cur[f] = S[f]; synced++; }
      });
    });
    return { listings: merged, added: added, synced: synced };
  }

  function fetchCatalog() {
    return fetch('data/listings.json', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (json) {
        return { listings: (json && json.listings) || [], version: (json && json.version) || '' };
      });
  }

  /* ---------------- 서버 동기화 (2026-12-09) ----------------
     매물 등록·수정·거래완료·삭제를 비공개 Drive(ap-catalog-sync.json)에 저장해
     손님 사이트와 모든 팀원 /admin 화면이 같은 내용을 보게 합니다.
       · 쓰기 saveCatalogSync — 세션 토큰 또는 연동 키, 담당자 권한은 서버가 확인
       · 읽기 getCatalogSync&full=1 — 내 담당 매물은 보증금·평수까지 원본 그대로
     저장에 실패한 기기 수정은 _pending 으로 남겨 두고 다음에 열 때 다시 보냅니다. */
  function fetchCatalogSync() {
    var af = authFields();
    var qs = '?action=getCatalogSync&full=1&_=' + Date.now();
    if (af.token) qs += '&token=' + encodeURIComponent(af.token);
    if (af.key) qs += '&key=' + encodeURIComponent(af.key);
    if (!af.token && !af.key) return Promise.resolve(null);
    return fetch(CARD_ENDPOINT_DEFAULT + qs, { cache: 'no-store' })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (j) { return (j && j.ok) ? j : null; })
      .catch(function () { return null; });
  }

  /* 서버 변경분을 이 기기 목록에 반영합니다. (삭제된 고유번호는 빼고, 덮어쓴다) */
  function applyServerSync(list, sync) {
    var base = list || [];
    if (!sync) return { listings: base, applied: 0, removed: 0 };
    var pubs = sync.listings || {};
    var fulls = sync.full || {};
    var times = sync.times || {};
    var deleted = {};
    (sync.deleted || []).forEach(function (c) { deleted[String(c || '').toUpperCase()] = true; });
    var out = [];
    var have = {};
    var removed = 0;
    var applied = 0;
    base.forEach(function (L) {
      var c = catalogKey(L);
      have[c] = true;
      if (deleted[c]) { removed += 1; return; }
      var S = fulls[c] || pubs[c] || null;
      if (!S) { out.push(L); return; }
      /* 2026-12-31 — 저장에 실패해 _pending 이 남은 기기 수정은 서버 사본으로 덮지 않습니다.
         retryPendingSync()가 서버 저장에 성공한 뒤에만 서버본으로 바뀝니다. */
      if (L._pending) { out.push(L); return; }
      var merged = {};
      Object.keys(L).forEach(function (k) { if (k.charAt(0) === '_') merged[k] = L[k]; });
      Object.keys(S).forEach(function (k) { merged[k] = S[k]; });
      out.push(merged);
      applied += 1;
    });
    var added = [];
    Object.keys(pubs).forEach(function (c) {
      if (have[c] || deleted[c]) return;
      added.push(fulls[c] || pubs[c]);
      applied += 1;
    });
    return { listings: added.reverse().concat(out), applied: applied, removed: removed };
  }

  /* 서버로 보낼 매물 원본 — 기기 전용 표시값(_)은 빼고 보냅니다. */
  function syncPayload(L) {
    var out = {};
    Object.keys(L || {}).forEach(function (k) {
      if (k.charAt(0) === '_') return;
      out[k] = L[k];
    });
    out.code = codeOf(L);
    return out;
  }

  /* 25건씩 나눠 저장합니다. */
  function pushCatalogSync(changes) {
    var rest = (changes || []).slice();
    var results = [];
    function step() {
      if (!rest.length) return Promise.resolve(results);
      var chunk = rest.splice(0, 25);
      return adminApi('saveCatalogSync', { changes: chunk }).then(function (r) {
        results.push(r || { ok: false, reason: 'network' });
        if (!r || !r.ok) return results;
        return step();
      });
    }
    return step();
  }

  /* 저장 결과 안내 — 실패하면 이 기기에만 반영됐다고 알립니다. */
  function syncNote(results, label) {
    var refused = [];
    (results || []).forEach(function (r) {
      ((r && r.refused) || []).forEach(function (x) { refused.push(x); });
    });
    if (refused.length) {
      toast(label + ' 서버 저장이 거부되었습니다(' + (refused[0].reason || 'forbidden') + '). 담당자 권한을 확인해 주세요.');
      return false;
    }
    var ok = (results || []).some(function (r) { return r && r.ok; });
    if (!ok) {
      toast(label + '을(를) 서버에 저장하지 못했습니다. 이 기기에만 반영되었습니다.');
      return false;
    }
    return true;
  }

  /* 매물 여러 건을 서버에 저장합니다. */
  function pushListings(items, label) {
    var list = (items instanceof Array) ? items : [items];
    var changes = [];
    list.forEach(function (L) {
      if (!L || !codeOf(L)) return;
      if (!canEditListing(L)) return;
      L._pending = true;
      L._saved_at = new Date().toISOString();
      changes.push({ code: codeOf(L), listing: syncPayload(L) });
    });
    if (!changes.length) return Promise.resolve(false);
    /* 서버 저장에 실패해도 이 기기에는 남도록 먼저 저장해 둡니다. */
    persist();
    return pushCatalogSync(changes).then(function (results) {
      var ok = syncNote(results, label || '매물 변경');
      if (ok) {
        list.forEach(function (L) { if (L) { delete L._pending; L._saved_at = new Date().toISOString(); } });
        persist();
      }
      return ok;
    });
  }

  /* 매물 삭제를 서버에 알립니다. */
  function pushDelete(L) {
    var code = codeOf(L);
    if (!code) return Promise.resolve(false);
    return pushCatalogSync([{ code: code, deleted: true }]).then(function (results) {
      return syncNote(results, code + ' 삭제');
    });
  }

  /* 이 기기에 남은, 서버에 못 올린 수정을 다시 보냅니다. */
  function retryPendingSync() {
    var pending = (state.listings || []).filter(function (L) { return L && L._pending; });
    if (!pending.length) return;
    pushListings(pending, '매물 변경').then(function () { renderStores(); });
  }

  function saveCatalogLocal() {
    writeStore(CATALOG_KEY, JSON.stringify({
      updated_at: new Date().toISOString(),
      version: 'admin-1',
      listings: state.listings
    }));
  }

  function loadData() {
    var cat = safeParse(readStore(CATALOG_KEY));
    var local = (cat && cat.listings instanceof Array) ? cat.listings : null;
    return fetchCatalog().then(function (server) {
      return fetchCatalogSync().then(function (sync) {
        var m = local ? mergeCatalogs(local, server.listings)
                      : { listings: server.listings, added: 0, synced: 0 };
        var s = applyServerSync(m.listings, sync);
        state.listings = s.listings;
        state.managed = !!local || s.applied > 0;
        state.catalogSync = {
          added: m.added, synced: m.synced, total: s.listings.length, version: server.version,
          server: s.applied, removed: s.removed, updated: (sync && sync.updated_at) || '', online: !!sync
        };
        /* 병합 결과를 다시 저장해야 다음에 열 때도 새 매물이 남아 있습니다. */
        saveCatalogLocal();
      });
    }).catch(function () {
      /* 목록을 못 받으면(오프라인 등) 이 기기 저장본으로 계속 씁니다. */
      state.listings = local || [];
      state.managed = !!local;
      state.catalogSync = { added: 0, synced: 0, total: state.listings.length, version: '', server: 0, removed: 0, updated: '', online: false };
    });
  }

  /* '최신 목록 다시 불러오기' — 이 기기 저장본을 버리고 공개 data/listings.json 그대로 다시 채웁니다.
     (이 기기에서만 고쳐 둔 내용이 사라지므로 확인을 받습니다.) */
  function reloadCatalogFromServer() {
    var msg = '이 기기에 저장된 매장 목록을 버리고 공개 사이트(data/listings.json)와 서버 동기화 최신본으로 다시 채웁니다.\n' +
              '이 기기에서만 고쳐 둔 내용(상태 변경·메모 등)이 사라집니다. 계속할까요?';
    if (!window.confirm(msg)) return Promise.resolve(false);
    return fetchCatalog().then(function (server) {
      return fetchCatalogSync().then(function (sync) {
        var s = applyServerSync(server.listings, sync);
        state.listings = s.listings;
        state.managed = s.applied > 0;
        state.catalogSync = {
          added: 0, synced: 0, total: s.listings.length, version: server.version,
          server: s.applied, removed: s.removed, updated: (sync && sync.updated_at) || '', online: !!sync
        };
        removeStore(CATALOG_KEY);
        saveCatalogLocal();
        /* 새로 들어온 매물도 비공개 상세(보증금·평수·지출)를 다시 채우도록 초기화합니다. */
        state._detailsHydrated = false;
      });
    }).then(function () {
      return hydrateListingDetails();
    }).then(function () {
      renderStats();
      renderStores();
      var note = $('#catalogNote');
      if (note) note.hidden = false;
      toast('최신 목록 ' + state.listings.length + '곳을 다시 불러왔습니다.');
      return true;
    }).catch(function () {
      toast('목록을 받지 못했습니다. 잠시 후 다시 시도해 주세요.');
      return false;
    });
  }

  function persist() {
    writeStore(CATALOG_KEY, JSON.stringify({
      updated_at: new Date().toISOString(),
      version: 'admin-1',
      listings: state.listings
    }));
    state.managed = true;
    updateCatalogNote();
  }

  /* 매장 DB 머리의 안내문 — 서버 동기화 상태를 보여 줍니다. */
  function updateCatalogNote() {
    var note = $('#catalogNote');
    if (!note) return;
    var s = state.catalogSync || {};
    note.hidden = false;
    if (!s.online) {
      note.innerHTML = '<b>등록 데이터</b> · 서버 최신 목록을 받지 못해 이 기기에 저장된 목록으로 보여 줍니다. ' +
        '여기서 바꾼 내용은 <b>이 기기에만</b> 남고, 목록을 다시 열면 저장하지 못한 변경을 다시 보냅니다.';
      return;
    }
    var when = s.updated ? kst(s.updated, true) : '';
    note.innerHTML = '<b>등록 데이터</b> · 공개 사이트 <code>data/listings.json</code> 최신본' +
      (s.server ? ' + 서버 변경 ' + s.server + '건' : '') + '을 합쳐 보여 줍니다.' +
      ' 여기서 등록·수정·<b>거래완료</b>·삭제하면 <b>손님 사이트와 모든 팀원 화면에 함께 반영</b>됩니다.' +
      (when ? ' (최근 서버 저장 ' + esc(when) + ')' : '');
  }

  /* ---------------- stats / tabs ---------------- */
  function liveCount() {
    return state.listings.filter(function (L) { return L.visible !== false && L.status !== 'closed'; }).length;
  }

  function renderStats() {
    $('#statTotal').innerHTML = state.listings.length + '<small>곳</small>';
    $('#statLive').innerHTML = liveCount() + '<small>곳</small>';
    $('#statLeads').innerHTML = state.leads.length + '<small>건</small>';
    var newCnt = state.leads.filter(function (l) { return (state.leadStatus[l.lead_id] || 'new') === 'new'; }).length;
    $('#statNew').innerHTML = newCnt + '<small>건</small>';
    $('#statSell').innerHTML = state.sell.length + '<small>건</small>';
    $('#tabStoreCount').textContent = String(isMaster() ? state.listings.length : state.listings.filter(function (L) {
      return String(consultantOf(L).id).toLowerCase() === String((currentAccount() || {}).id || '').toLowerCase();
    }).length);
    $('#tabLeadCount').textContent = String(state.leads.length);
    $('#tabSellCount').textContent = String(sellCountOf('open'));
    var wlCount = $('#tabWaitlistCount');
    if (wlCount) wlCount.textContent = String(state.wl.customers.length);
    var note = $('#catalogNote');
    if (note) note.hidden = state.managed;
    /* 손님·양도 목록이 갱신될 때마다 상단 새 문의 띠도 함께 맞춥니다. */
    renderAlertBand();
  }

  /* ---------------- 방문자·인기 점포 (자체 카운터: Apps Script getStats) ----------------
     admin.html 접속은 기록하지 않습니다(방문 통계 오염 방지).
     getStats 는 기존 비공개 연동 키(CARD_SECRET_KEY)로 인증합니다.
     2026-12-11: [하루 | 일주일 | 한달 | 90일 | 전체] 기간 버튼 — Apps Script 가 기간별
     합계를 periods 로 내려 주고, 이 화면은 한 번 받은 값에서 골라 그립니다(버튼은 다시 받지 않음). */
  var VISIT_CACHE_KEY = 'apVisitorStats';
  var VISIT_PERIOD_KEY = 'apVisitPeriod';

  /* 기간 버튼 정의 — Apps Script APV_PERIODS 와 같은 키·순서(days 는 오늘 포함 일수, 0=전체) */
  var VISIT_PERIODS = [
    { key: '1d', label: '하루', days: 1 },
    { key: '7d', label: '일주일', days: 7 },
    { key: '30d', label: '한달', days: 30 },
    { key: '90d', label: '90일', days: 90 },
    { key: 'all', label: '전체', days: 0 }
  ];

  function visitPeriodDef(key) {
    for (var i = 0; i < VISIT_PERIODS.length; i++) {
      if (VISIT_PERIODS[i].key === key) return VISIT_PERIODS[i];
    }
    return VISIT_PERIODS[2];   /* 기본 '한달' */
  }

  function visitPeriod() {
    return visitPeriodDef(readStore(VISIT_PERIOD_KEY)).key;
  }

  /* 기간 이름 — '오늘' · '최근 7일' · '전체 12일' (버튼이 고른 기간 이름을 그대로 씁니다) */
  function periodRangeText(p, key) {
    if (key === 'all') {
      var days = Number((p && p.days) || 0);
      return days > 0 ? '전체 ' + days + '일' : '전체';
    }
    if (key === '1d') return '오늘';
    return '최근 ' + visitPeriodDef(key).days + '일';
  }

  /* 서버가 아직 periods 를 내려 주지 않는 옛 배포여도 화면이 비지 않게 하루·7일·30일을 맞춰 봅니다. */
  function legacyPeriod(s, key) {
    if (!s) return null;
    if (key === '1d' && s.today) {
      return { visitors: s.today.visitors, pv: s.today.pv, days: 1, from: s.today.date, to: s.today.date };
    }
    var w = (key === '7d') ? s.win7 : (key === '30d' ? s.win30 : null);
    if (w) return { visitors: w.visitors, pv: w.pv, days: key === '7d' ? 7 : 30 };
    return null;
  }

  /* 유입 경로 한국어 라벨 — track.js 가 보내는 키 · Apps Script getStats.sources7d */
  var SOURCE_LABELS = {
    blog1: '블로그1 · 에이피파트너',
    blog2: '블로그2 · 창업의 법칙',
    blog3: '블로그3 · 창업의 시선',
    naver_clip: '네이버 클립',
    chatgptcom: 'ChatGPT',
    youtube_hub: '유튜브 허브',
    threads: '스레드',
    youtube: '유튜브',
    insta: '인스타그램',
    naver_search: '네이버 검색',
    naver_blog: '네이버 블로그(기타)',
    google_search: '구글 검색',
    bing_search: '빙 검색',
    kakao_daum: '카카오 · 다음',
    direct: '직접 접속',
    etc: '기타 외부 유입'
  };

  function sourceLabel(key) {
    if (!key) return '';
    /* 네이버 블로그 게시글 번호가 utm_source 로 찍힌 경우('blog318972528000')는 읽을 수 있게 바꿉니다. */
    if (/^blog\d{5,}$/.test(String(key))) return '네이버 블로그(게시글 링크)';
    return SOURCE_LABELS[key] || String(key);
  }

  /* 예전 링크에 남아 있던 'ig'·'instagram' 유입은 'insta' 한 키로 모아 셉니다
     (track.js 가 2026-12-01 부터 새 유입을 'insta' 로만 보냅니다). */
  function normSourceKey(key) {
    var s = String(key || '').trim().toLowerCase();
    if (s === 'ig' || s === 'instagram' || s === 'insta') return 'insta';
    return s;
  }

  function readVisitCache() {
    var raw = safeParse(readStore(VISIT_CACHE_KEY));
    return (raw && typeof raw === 'object' && !(raw instanceof Array)) ? raw : null;
  }

  function visitNum(n) {
    return String(Number(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  /* 들어온 사이트 도메인 → 사람이 읽는 이름 (모르는 도메인은 도메인 그대로) */
  var REF_LABELS = [
    [/(^|\.)blog\.naver\.com$/, '네이버 블로그'],
    [/(^|\.)search\.naver\.com$/, '네이버 검색'],
    [/(^|\.)naver\.com$/, '네이버'],
    [/(^|\.)google\./, '구글'],
    [/(^|\.)bing\.com$|(^|\.)bing\.net$/, '빙'],
    [/(^|\.)instagram\.com$/, '인스타그램'],
    [/(^|\.)threads\.(com|net)$/, '스레드'],
    [/(^|\.)youtube\.com$|^youtu\.be$/, '유튜브'],
    [/(^|\.)t\.co$|(^|\.)x\.com$|(^|\.)twitter\.com$/, 'X(트위터)'],
    [/(^|\.)facebook\.com$|(^|\.)fb\.me$/, '페이스북'],
    [/(^|\.)band\.us$/, '밴드'],
    [/kakao|(^|\.)daum\.net$/, '카카오·다음']
  ];
  function refLabel(host) {
    var h = String(host || '');
    for (var i = 0; i < REF_LABELS.length; i++) {
      if (REF_LABELS[i][0].test(h)) return REF_LABELS[i][1];
    }
    return h;
  }

  /* 막대 폭 — 가장 큰 값 대비 %. 값이 있는 줄은 최소 4% 는 보이게 합니다. */
  function barWidth(n, max) {
    if (!max || !n) return 0;
    return Math.max(4, Math.round(Number(n) / Number(max) * 100));
  }

  function renderVisitorStats(s) {
    s = s || readVisitCache();
    var key = visitPeriod();
    var def = visitPeriodDef(key);
    var has = !!(s && s.periods && s.periods[key]);
    var p = has ? s.periods[key] : legacyPeriod(s, key);
    var t = (s && s.today) || {};
    var y = (s && s.yesterday) || {};
    var tot = (s && s.total) || {};
    var setv = function (id, v) { var el = $(id); if (el) el.innerHTML = v; };
    var setText = function (id, v) { var el = $(id); if (el) el.textContent = v; };

    /* 기간 버튼 — 선택한 것만 진하게 */
    var btns = document.querySelectorAll('#vPeriodTabs .apv-period-btn');
    for (var bi = 0; bi < btns.length; bi++) {
      var on = btns[bi].getAttribute('data-period') === key;
      if (on) btns[bi].classList.add('is-on');
      else btns[bi].classList.remove('is-on');
      btns[bi].setAttribute('aria-pressed', on ? 'true' : 'false');
    }

    /* 핵심 요약 — 선택한 기간의 방문자·페이지 조회·일평균·점포 조회 */
    setText('#vPeriodLabel', key === 'all' ? '전체 방문자' : (key === '1d' ? '오늘 방문자' : '최근 ' + def.days + '일 방문자'));
    setv('#vPeriodVisitors', p ? visitNum(p.visitors) + '<small>명</small>' : '—');
    setv('#vPeriodPv', p ? visitNum(p.pv) + '<small>회</small>' : '—');
    var avgHtml = '—';
    if (p) {
      var forAvg = Number(p.visitors_basis === 'unique' && p.daily_visitors != null ? p.daily_visitors : p.visitors) || 0;
      var dd = Number(p.days || def.days || 1) || 1;
      var av = forAvg / dd;
      var avTx = (Math.abs(av - Math.round(av)) < 0.05) ? visitNum(Math.round(av)) : visitNum(Math.round(av * 10) / 10);
      avgHtml = avTx + '<small>명</small>';
    }
    setv('#vPeriodAvg', avgHtml);
    var views = 0;
    if (p && p.views != null) {
      /* 서버가 기간 합계를 직접 내려 줍니다(인기 점포 목록은 상위 20건만이라 합계로는 모자람). */
      views = Number(p.views) || 0;
    } else if (p && p.listings instanceof Array) {
      p.listings.forEach(function (r) { views += Number((r && r.views) || 0); });
    } else if (s && s.listings instanceof Array) {
      s.listings.forEach(function (r) {
        views += Number((r && (key === '1d' ? r.today : (key === 'all' ? r.total : r.week))) || 0);
      });
    }
    setv('#vPeriodViews', p ? visitNum(views) + '<small>건</small>' : '—');
    setText('#vPeriodPvNote', key === 'all' ? '누적 총계' : '선택 기간 합계');

    /* 전화 클릭(2026-12-26) — 선택 기간의 tel_click 합계. 서버가 clicks 를 안 내려 주는 옛 배포면 '—' */
    var telClicks = null;
    if (p && p.clicks instanceof Array) {
      telClicks = 0;
      p.clicks.forEach(function (r) { if (r && r.event === 'tel_click') telClicks += Number(r.count || 0); });
    }
    setv('#vPeriodClicks', (telClicks != null) ? visitNum(telClicks) + '<small>회</small>' : '—');
    setText('#vPeriodClicksNote', key === 'all' ? '누적 총계' : '선택 기간 합계');
    var rangeTx = '';
    if (p && p.from) {
      rangeTx = (p.from === p.to ? p.from : p.from + ' ~ ' + p.to) + (p.visitors_basis === 'unique' ? ' · 중복 제거' : '');
      /* 버튼이 고른 기간보다 실제 기록이 짧으면 그 사실을 같이 적습니다.
         (기록이 오늘부터 다시 쌓이면 '일주일'도 하루치와 같은 숫자가 되어 오류처럼 보입니다.) */
      var wantDays = Number(def.days || 0);
      var gotDays = Number(p.days || 0);
      if (wantDays > 1 && gotDays > 0 && gotDays < wantDays) {
        rangeTx += ' · 기록은 ' + p.from + '부터 ' + gotDays + '일치';
      }
    } else if (s) {
      rangeTx = 'Apps Script 방문자 코드를 새 버전으로 배포하면 기간 합계가 표시됩니다';
    }
    setText('#vPeriodRange', rangeTx);
    var heroCard = document.querySelector('.apv-card.hero');
    if (heroCard) {
      heroCard.title = '일별 순 방문자 합계입니다. 같은 사람이 여러 날 오면 날마다 한 번씩 세므로 누적 방문자(중복 제거)보다 클 수 있습니다.';
      if (p && p.visitors_basis === 'unique') heroCard.title = '중복을 제거한 누적 순 방문자입니다.';
    }

    /* 오늘·어제·누적은 기간과 상관없이 한 줄로 함께 보여 줍니다 */
    var todayViews = 0;
    if (t && t.views != null) {
      todayViews = Number(t.views) || 0;
    } else if (s && s.listings instanceof Array) {
      s.listings.forEach(function (r) { todayViews += Number((r && r.today) || 0); });
    }
    setText('#vMini', '오늘 ' + visitNum(t.visitors) + '명 · 어제 ' + visitNum(y.visitors) + '명 · 누적 ' + visitNum(tot.visitors) + '명 · 오늘 점포 조회 ' + visitNum(todayViews) + '건');

    renderVisitorTop(s, key, p);
    renderVisitorClicks(s, key, p);
    renderVisitorSources(s, key, p);
    renderVisitorRefs(s, key, p);
    renderVisitorDaily(s, key, p);

    var note = $('#visitorNote');
    if (note && s && s.updated) {
      var base = '기준 ' + kst(s.updated, true) + ' · 비공개 Drive에 저장된 방문 기록입니다(GA4와 별도 집계). 지점명은 이 화면에만 표시됩니다.';
      /* 서버(getStats)가 아직 기간 합계를 내려 주지 않는 옛 버전이면 그 사실을 조용히 알려 줍니다. */
      if (!has) base += ' 기간별 합계·기간 버튼은 Apps Script 방문자 코드를 새 버전으로 배포하면 표시됩니다.';
      /* 기록이 오늘부터 다시 쌓인 경우(통계 파일이 새로 만들어진 날)에도 숫자가 0처럼 보이지 않게 밝혀 둡니다. */
      var dstart = s.data_start ? String(s.data_start) : '';
      var todayTx2 = (s.today && s.today.date) ? String(s.today.date) : '';
      if (has && dstart && todayTx2 && dstart === todayTx2) {
        base += ' 방문 기록은 ' + dstart + '부터 다시 쌓이고 있습니다.';
      }
      note.textContent = base;
    }
  }

  /* 인기 점포 TOP 5 — 선택한 기간의 점포 상세 열기 합계 */
  function renderVisitorTop(s, key, p) {
    var ol = $('#vTopList');
    if (!ol) return;
    var range = $('#vTopRange');
    if (range) range.textContent = '(' + (p ? periodRangeText(p, key) : '최근 7일') + ' 조회 기준)';
    var rows = [];
    if (p && p.listings instanceof Array) {
      p.listings.forEach(function (r) {
        var n = Number((r && r.views) || 0);
        if (n > 0) rows.push({ code: String((r && r.code) || ''), views: n });
      });
    } else if (s && s.listings instanceof Array) {
      s.listings.forEach(function (r) {
        var n = Number((r && (key === '1d' ? r.today : (key === 'all' ? r.total : r.week))) || 0);
        if (n > 0) rows.push({ code: String((r && r.code) || ''), views: n });
      });
    }
    rows = rows.slice(0, 5);
    if (!rows.length) {
      ol.innerHTML = '<li class="apv-empty">이 기간에는 아직 조회 기록이 없습니다.</li>';
      return;
    }
    ol.innerHTML = rows.map(function (r, i) {
      var code = r.code;
      var L = state.listings.filter(function (x) { return codeOf(x) === code; })[0] || null;
      var label = L ? (code + ' · ' + (L.brand || '') + ' · ' + (L.area || '')) : code;
      var branch = L ? branchOf(L) : '';
      if (branch) label += ' · ' + branch;
      return '<li><b>' + (i + 1) + '</b> ' + esc(label) + ' <em>' + visitNum(r.views) + '회</em></li>';
    }).join('');
  }

  /* 전화 클릭 페이지 TOP 5(2026-12-26) — 서버 getStats.click_pages 의 path('/brands/…', '/stores/ap-…')를
     사람이 읽는 한글 페이지 이름으로 바꿔 보여 줍니다. 표는 공개 페이지 제목에서만 뽑았습니다. */
  var CLICK_PAGE_BRANDS = {"baeksojeong":"백소정","baekuk-coffee":"백억커피","baskin-robbins":"배스킨라빈스","bbq":"BBQ치킨","bhc":"BHC치킨","bonjuk":"본죽","bonwooribansang":"본우리반상","cafe16oz":"카페16온스","coffeebean":"커피빈","compose-coffee":"컴포즈커피","daedongjip":"대동집","dunkin":"던킨도너츠","ediya-coffee":"이디야커피","followedu":"팔로우에듀","gibon-study-cafe":"기본스터디카페","gongcha":"공차","gontran-cherrier":"곤트란쉐리에","goobne":"굽네치킨","halmaebeer":"역전할머니맥주","hansot":"한솥도시락","hasamdong-coffee":"하삼동커피","hollys":"할리스커피","isaac-toast":"이삭토스트","jeonggwanjang":"정관장","jigong-study-cafe":"지공스터디카페","jokbal-yasijang":"족발야시장&무청감자탕","kyochon":"교촌치킨","lehaim-study-cafe":"르하임스터디카페","lotteria":"롯데리아","mammoth-coffee":"매머드커피","mega-coffee":"메가커피","momstouch":"맘스터치","myeongrang":"명랑핫도그","nobel-study-cafe":"노벨스터디카페","norang-tongdak":"노랑통닭","paikdabang":"빽다방","paris-baguette":"파리바게뜨","pascucci":"파스쿠찌","plan-a-study-cafe":"플랜에이독서실&스터디카페","puradak":"푸라닭","qooqoo":"쿠우쿠우","salady":"샐러디","seolbing":"설빙","sinjeon":"신전떡볶이","study-cafe":"무인 스터디카페","study-n-cafe":"스터디앤카페","subway":"서브웨이","tenpercent":"텐퍼센트커피","theventi":"더벤티","tous-les-jours":"뚜레쥬르","twosome":"투썸플레이스","vieable-study-cafe":"비에이블스터디카페","wooahan-pilates":"우아한필라테스","wooji-coffee":"우지커피","yeopgi-tteokbokki":"동대문엽기떡볶이","yom-cafe":"욤카페"};
  var CLICK_PAGE_GUIDES = {"acquisition-checklist-guide":"프랜차이즈 인수 전 체크리스트","brand-payback-guide":"브랜드별 양도양수 권리금·회수 기간 비교 2026","budget-transfer-guide":"예산별 양도양수 가이드 2026","cafe-vs-chicken-guide":"카페 vs 치킨·주점 창업비용·회수 기간 비교 2026","category-payback-guide":"업종별 양도양수 권리금·회수 기간 비교 2026","contract-caution-guide":"양도양수 계약 체크포인트","franchise-faq":"프랜차이즈 양도양수 FAQ 30문항","gyeonggi-transfer-guide":"경기도 양도양수 시세 가이드 2026","incheon-transfer-guide":"인천 양도양수 시세 가이드 2026","no-premium-guide":"무권리 매장 가이드","payback-guide":"권리금 회수 기간 계산법","premium-negotiation-guide":"양도양수 권리금 협상 가이드","seoul-transfer-guide":"서울 양도양수 시세 가이드 2026","transfer-process-guide":"프랜차이즈 양도양수 절차 가이드","verified-cases-guide":"익명 실거래 사례"};
  var CLICK_PAGE_AREAS = {"chungbuk-chungju-yeopgi-tteokbokki":"충북 충주시 동대문엽기떡볶이","chungbuk-yeopgi-tteokbokki":"충북 동대문엽기떡볶이","chungnam-bhc":"충남 BHC치킨","chungnam-bonjuk":"충남 본죽","chungnam-cheonan-bhc":"충남 천안시 BHC치킨","chungnam-cheonan-kyochon":"충남 천안시 교촌치킨","chungnam-dangjin-bonjuk":"충남 당진시 본죽","chungnam-dangjin-twosome":"충남 당진시 투썸플레이스","chungnam-kyochon":"충남 교촌치킨","chungnam-twosome":"충남 투썸플레이스","daejeon-mega-coffee":"대전 메가커피","daejeon-momstouch":"대전 맘스터치","daejeon-paikdabang":"대전 빽다방","daejeon-seo-momstouch":"대전 서구 맘스터치","gangwon-gangneung-twosome":"강원 강릉시 투썸플레이스","gangwon-twosome":"강원 투썸플레이스","gwangju-compose-coffee":"광주 컴포즈커피","gyeongbuk-gumi-paris-baguette":"경북 구미시 파리바게뜨","gyeongbuk-paris-baguette":"경북 파리바게뜨","gyeonggi-ansan-baskin-robbins":"경기 안산시 배스킨라빈스","gyeonggi-ansan-mega-coffee":"경기 안산시 메가커피","gyeonggi-ansan-twosome":"경기 안산시 투썸플레이스","gyeonggi-anyang-bonjuk":"경기 안양시 본죽","gyeonggi-anyang-paris-baguette":"경기 안양시 파리바게뜨","gyeonggi-baskin-robbins":"경기 배스킨라빈스","gyeonggi-bbq":"경기 BBQ치킨","gyeonggi-bhc":"경기 BHC치킨","gyeonggi-bonjuk":"경기 본죽","gyeonggi-brand-4dfd37":"경기 이디야커피","gyeonggi-compose-coffee":"경기 컴포즈커피","gyeonggi-ediya-coffee":"경기 이디야커피","gyeonggi-gimpo-bonjuk":"경기 김포시 본죽","gyeonggi-gimpo-paris-baguette":"경기 김포시 파리바게뜨","gyeonggi-gimpo-twosome":"경기 김포시 투썸플레이스","gyeonggi-goyang-compose-coffee":"경기 고양시 컴포즈커피","gyeonggi-goyang-mega-coffee":"경기 고양시 메가커피","gyeonggi-goyang-paris-baguette":"경기 고양시 파리바게뜨","gyeonggi-gwangju-gyeonggi-baskin-robbins":"경기 광주시 배스킨라빈스","gyeonggi-gwangju-gyeonggi-compose-coffee":"경기 광주시 컴포즈커피","gyeonggi-gwangju-gyeonggi-mega-coffee":"경기 광주시 메가커피","gyeonggi-halmaebeer":"경기 역전할머니맥주","gyeonggi-hwaseong-mega-coffee":"경기 화성시 메가커피","gyeonggi-hwaseong-momstouch":"경기 화성시 맘스터치","gyeonggi-lotteria":"경기 롯데리아","gyeonggi-mega-coffee":"경기 메가커피","gyeonggi-momstouch":"경기 맘스터치","gyeonggi-namyangju-compose-coffee":"경기 남양주시 컴포즈커피","gyeonggi-namyangju-subway":"경기 남양주시 서브웨이","gyeonggi-osan-mega-coffee":"경기 오산시 메가커피","gyeonggi-osan-paikdabang":"경기 오산시 빽다방","gyeonggi-paikdabang":"경기 빽다방","gyeonggi-paju-wooji-coffee":"경기 파주시 우지커피","gyeonggi-paris-baguette":"경기 파리바게뜨","gyeonggi-puradak":"경기 푸라닭","gyeonggi-seongnam-compose-coffee":"경기 성남시 컴포즈커피","gyeonggi-seongnam-lotteria":"경기 성남시 롯데리아","gyeonggi-seongnam-mega-coffee":"경기 성남시 메가커피","gyeonggi-seongnam-twosome":"경기 성남시 투썸플레이스","gyeonggi-study-cafe":"경기 무인 스터디카페","gyeonggi-subway":"경기 서브웨이","gyeonggi-suwon-bhc":"경기 수원시 BHC치킨","gyeonggi-suwon-halmaebeer":"경기 수원시 역전할머니맥주","gyeonggi-suwon-mega-coffee":"경기 수원시 메가커피","gyeonggi-suwon-momstouch":"경기 수원시 맘스터치","gyeonggi-tenpercent":"경기 텐퍼센트커피","gyeonggi-theventi":"경기 더벤티","gyeonggi-twosome":"경기 투썸플레이스","gyeonggi-uijeongbu-ediya-coffee":"경기 의정부시 이디야커피","gyeonggi-uijeongbu-mega-coffee":"경기 의정부시 메가커피","gyeonggi-uijeongbu-theventi":"경기 의정부시 더벤티","gyeonggi-wooji-coffee":"경기 우지커피","gyeonggi-yeopgi-tteokbokki":"경기 동대문엽기떡볶이","gyeonggi-yongin-ediya-coffee":"경기 용인시 이디야커피","gyeonggi-yongin-twosome":"경기 용인시 투썸플레이스","gyeonggi-yongin-wooji-coffee":"경기 용인시 우지커피","incheon-baskin-robbins":"인천 배스킨라빈스","incheon-bhc":"인천 BHC치킨","incheon-bonjuk":"인천 본죽","incheon-brand-73f16a":"인천 맘스터치","incheon-compose-coffee":"인천 컴포즈커피","incheon-goobne":"인천 굽네치킨","incheon-gyeyang-baskin-robbins":"인천 계양구 배스킨라빈스","incheon-gyeyang-mega-coffee":"인천 계양구 메가커피","incheon-halmaebeer":"인천 역전할머니맥주","incheon-mega-coffee":"인천 메가커피","incheon-michuhol-mega-coffee":"인천 미추홀구 메가커피","incheon-michuhol-twosome":"인천 미추홀구 투썸플레이스","incheon-momstouch":"인천 맘스터치","incheon-namdong-goobne":"인천 남동구 굽네치킨","incheon-namdong-halmaebeer":"인천 남동구 역전할머니맥주","incheon-namdong-mega-coffee":"인천 남동구 메가커피","incheon-paikdabang":"인천 빽다방","incheon-paris-baguette":"인천 파리바게뜨","incheon-seo-mega-coffee":"인천 서구 메가커피","incheon-twosome":"인천 투썸플레이스","index":"지역+브랜드 점포 찾기 — 151곳 프랜차이즈","jeonnam-theventi":"전남 더벤티","jeonnam-yeosu-theventi":"전남 여수시 더벤티","seoul-baeksojeong":"서울 백소정","seoul-baskin-robbins":"서울 배스킨라빈스","seoul-bbq":"서울 BBQ치킨","seoul-bhc":"서울 BHC치킨","seoul-bonjuk":"서울 본죽","seoul-bonwooribansang":"서울 본우리반상","seoul-brand-4dfd37":"서울 이디야커피","seoul-brand-73f16a":"서울 맘스터치","seoul-compose-coffee":"서울 컴포즈커피","seoul-dobong-mega-coffee":"서울 도봉구 메가커피","seoul-ediya-coffee":"서울 이디야커피","seoul-gangdong-compose-coffee":"서울 강동구 컴포즈커피","seoul-gangdong-mega-coffee":"서울 강동구 메가커피","seoul-gangnam-mega-coffee":"서울 강남구 메가커피","seoul-gangseo-baskin-robbins":"서울 강서구 배스킨라빈스","seoul-gangseo-mega-coffee":"서울 강서구 메가커피","seoul-geumcheon-ediya-coffee":"서울 금천구 이디야커피","seoul-geumcheon-mega-coffee":"서울 금천구 메가커피","seoul-guro-compose-coffee":"서울 구로구 컴포즈커피","seoul-guro-mega-coffee":"서울 구로구 메가커피","seoul-gwanak-mega-coffee":"서울 관악구 메가커피","seoul-gwangjin-compose-coffee":"서울 광진구 컴포즈커피","seoul-gwangjin-ediya-coffee":"서울 광진구 이디야커피","seoul-gwangjin-mega-coffee":"서울 광진구 메가커피","seoul-halmaebeer":"서울 역전할머니맥주","seoul-hansot":"서울 한솥도시락","seoul-hollys":"서울 할리스커피","seoul-isaac-toast":"서울 이삭토스트","seoul-jongno-mega-coffee":"서울 종로구 메가커피","seoul-jung-bonwooribansang":"서울 중구 본우리반상","seoul-jung-twosome":"서울 중구 투썸플레이스","seoul-jungnang-ediya-coffee":"서울 중랑구 이디야커피","seoul-jungnang-mega-coffee":"서울 중랑구 메가커피","seoul-kyochon":"서울 교촌치킨","seoul-lotteria":"서울 롯데리아","seoul-mammoth-coffee":"서울 매머드커피","seoul-mapo-bonjuk":"서울 마포구 본죽","seoul-mapo-theventi":"서울 마포구 더벤티","seoul-mega-coffee":"서울 메가커피","seoul-momstouch":"서울 맘스터치","seoul-nowon-mega-coffee":"서울 노원구 메가커피","seoul-paikdabang":"서울 빽다방","seoul-paris-baguette":"서울 파리바게뜨","seoul-seocho-baeksojeong":"서울 서초구 백소정","seoul-seodaemun-compose-coffee":"서울 서대문구 컴포즈커피","seoul-seongdong-mega-coffee":"서울 성동구 메가커피","seoul-songpa-halmaebeer":"서울 송파구 역전할머니맥주","seoul-songpa-paikdabang":"서울 송파구 빽다방","seoul-theventi":"서울 더벤티","seoul-twosome":"서울 투썸플레이스","seoul-wooji-coffee":"서울 우지커피","seoul-yangcheon-bhc":"서울 양천구 BHC치킨","seoul-yangcheon-kyochon":"서울 양천구 교촌치킨","seoul-yangcheon-mega-coffee":"서울 양천구 메가커피","seoul-yeongdeungpo-ediya-coffee":"서울 영등포구 이디야커피","seoul-yongsan-compose-coffee":"서울 용산구 컴포즈커피","seoul-yongsan-mega-coffee":"서울 용산구 메가커피","seoul-yongsan-paris-baguette":"서울 용산구 파리바게뜨"};
  var CLICK_PAGE_REGIONS = {"busan":"부산 프랜차이즈","busan-gangseo":"부산 강서구","busan-saha":"부산 사하구","busan-suyeong":"부산 수영구","chungbuk":"충북 프랜차이즈","chungbuk-cheongju":"충북 청주시","chungbuk-chungju":"충북 충주시","chungbuk-jincheongun":"충북 진천군","chungnam":"충남 프랜차이즈","chungnam-asan":"충남 아산시","chungnam-cheonan":"충남 천안시","chungnam-dangjin":"충남 당진시","chungnam-hongseonggun":"충남 홍성군","daegu":"대구 프랜차이즈","daegu-dalseong":"대구 달성군","daegu-suseong":"대구 수성구","daejeon":"대전 프랜차이즈","daejeon-daedeok":"대전 대덕구","daejeon-dong":"대전 동구","daejeon-jung":"대전 중구","daejeon-seo":"대전 서구","daejeon-yuseong":"대전 유성구","gangwon":"강원 프랜차이즈","gangwon-gangneung":"강원 강릉시","gangwon-wonju":"강원 원주시","gwangju":"광주 프랜차이즈","gwangju-buk":"광주 북구","gwangju-gwangsan":"광주 광산구","gyeongbuk":"경북 프랜차이즈","gyeongbuk-gumi":"경북 구미시","gyeongbuk-ngyecheongun":"경북 예천군","gyeonggi":"경기 프랜차이즈","gyeonggi-ansan":"경기 안산시","gyeonggi-anseong":"경기 안성시","gyeonggi-anyang":"경기 안양시","gyeonggi-bucheon":"경기 부천시","gyeonggi-dongducheon":"경기 동두천시","gyeonggi-gimpo":"경기 김포시","gyeonggi-goyang":"경기 고양시","gyeonggi-gunpo":"경기 군포시","gyeonggi-gwangju-gyeonggi":"경기 광주시","gyeonggi-gwangmyeong":"경기 광명시","gyeonggi-hanam":"경기 하남시","gyeonggi-hwaseong":"경기 화성시","gyeonggi-icheon":"경기 이천시","gyeonggi-namyangju":"경기 남양주시","gyeonggi-osan":"경기 오산시","gyeonggi-paju":"경기 파주시","gyeonggi-pyeongtaek":"경기 평택시","gyeonggi-seongnam":"경기 성남시","gyeonggi-siheung":"경기 시흥시","gyeonggi-suwon":"경기 수원시","gyeonggi-uijeongbu":"경기 의정부시","gyeonggi-yeoju":"경기 여주시","gyeonggi-yongin":"경기 용인시","gyeongnam":"경남 프랜차이즈","gyeongnam-haman":"경남 함안군","gyeongnam-tongyeong":"경남 통영시","incheon":"인천 프랜차이즈","incheon-bupyeong":"인천 부평구","incheon-dong":"인천 동구","incheon-ganghwa":"인천 강화군","incheon-geomdangu":"인천 검단구","incheon-gyeyang":"인천 계양구","incheon-michuhol":"인천 미추홀구","incheon-namdong":"인천 남동구","incheon-seo":"인천 서구","incheon-yeonsu":"인천 연수구","index":"지역별 점포 찾기 — 시·도·구·시 프랜차이즈","jeonbuk":"전북 프랜차이즈","jeonbuk-jeonju":"전북 전주시","jeonnam":"전남 프랜차이즈","jeonnam-yeosu":"전남 여수시","sejong":"세종 프랜차이즈","seoul":"서울 프랜차이즈","seoul-dobong":"서울 도봉구","seoul-dongdaemun":"서울 동대문구","seoul-dongjak":"서울 동작구","seoul-eunpyeong":"서울 은평구","seoul-gangbuk":"서울 강북구","seoul-gangdong":"서울 강동구","seoul-gangnam":"서울 강남구","seoul-gangseo":"서울 강서구","seoul-geumcheon":"서울 금천구","seoul-guro":"서울 구로구","seoul-gwanak":"서울 관악구","seoul-gwangjin":"서울 광진구","seoul-jongno":"서울 종로구","seoul-jung":"서울 중구","seoul-jungnang":"서울 중랑구","seoul-mapo":"서울 마포구","seoul-nowon":"서울 노원구","seoul-seocho":"서울 서초구","seoul-seodaemun":"서울 서대문구","seoul-seongbuk":"서울 성북구","seoul-seongdong":"서울 성동구","seoul-songpa":"서울 송파구","seoul-yangcheon":"서울 양천구","seoul-yeongdeungpo":"서울 영등포구","seoul-yongsan":"서울 용산구"};
  function clickPageLabel(path) {
    var p = String(path || '').split('?')[0].split('#')[0];
    if (!p) return '알 수 없음';
    if (p === '/' || p === '/index.html') return '홈';
    if (p === '/compare.html') return '비교 계산기';
    if (p === '/market-report.html') return '시세 리포트';
    if (p === '/brands/index.html') return '브랜드관 목록';
    if (p === '/stores/index.html') return '점포 색인';
    if (p === '/guides/index.html') return '가이드 목록';
    if (p === '/areas/index.html' || p === '/regions/index.html') return '지역별 보기';
    var m;
    if ((m = p.match(/^\/stores\/(ap-\d{3,4})\.html$/i))) {
      var cd = String(m[1]).toUpperCase();
      var L = null;
      try { L = state.listings.filter(function (x) { return codeOf(x) === cd; })[0] || null; } catch (e0) { L = null; }
      return L ? (cd + ' · ' + (L.brand || '') + (L.district ? ' · ' + L.district : '')) : (cd + ' 점포 페이지');
    }
    if ((m = p.match(/^\/brands\/([a-z0-9-]+)\.html$/i))) return '브랜드관 · ' + (CLICK_PAGE_BRANDS[m[1].toLowerCase()] || m[1]);
    if ((m = p.match(/^\/guides\/([a-z0-9-]+)\.html$/i))) return '가이드 · ' + (CLICK_PAGE_GUIDES[m[1].toLowerCase()] || m[1]);
    if ((m = p.match(/^\/areas\/([a-z0-9-]+)\.html$/i))) return '지역관 · ' + (CLICK_PAGE_AREAS[m[1].toLowerCase()] || m[1]);
    if ((m = p.match(/^\/regions\/([a-z0-9-]+)\.html$/i))) return '지역 시세 · ' + (CLICK_PAGE_REGIONS[m[1].toLowerCase()] || m[1]);
    return p;
  }

  function renderVisitorClicks(s, key, p) {
    var ol = $('#vClickList');
    if (!ol) return;
    var range = $('#vClickRange');
    if (range) range.textContent = '(' + (p ? periodRangeText(p, key) : '최근 30일') + ' · 전화 버튼 클릭 기준)';
    var rows = (p && p.click_pages instanceof Array) ? p.click_pages.slice() : [];
    rows = rows.filter(function (r) { return r && r.event === 'tel_click' && String(r.path || '') && Number(r.count || 0) > 0; });
    rows.sort(function (a, b) { return Number(b.count || 0) - Number(a.count || 0); });
    rows = rows.slice(0, 5);
    if (!rows.length) {
      ol.innerHTML = '<li class="apv-empty">이 기간에는 아직 전화 클릭 기록이 없습니다.</li>';
      return;
    }
    ol.innerHTML = rows.map(function (r, i) {
      var raw = String(r.path || '');
      var label = (raw === 'etc') ? '기타 페이지' : clickPageLabel(raw);
      return '<li title="' + esc(raw + ' · ' + visitNum(r.count) + '회') + '"><b>' + (i + 1) + '</b> ' + esc(label) + ' <em>' + visitNum(r.count) + '회</em></li>';
    }).join('');
  }

  /* 유입 경로 — 선택한 기간의 첫 방문 기준 합계, 건수 많은 순 막대 + 건수 + % 비중 */
  function renderVisitorSources(s, key, p) {
    var box = $('#vSourceList');
    if (!box) return;
    var range = $('#vSourceRange');
    if (range) range.textContent = '(' + (p ? periodRangeText(p, key) : '최근 30일') + ' · 첫 방문 기준)';
    var rows;
    if (p && p.sources instanceof Array) rows = p.sources;
    else if (s && s.sources30d instanceof Array) rows = s.sources30d;
    else rows = (s && s.sources7d instanceof Array) ? s.sources7d : [];
    rows = rows.filter(function (r) { return r && r.source && Number(r.count || 0) > 0; });
    if (!rows.length) {
      box.innerHTML = '<li class="apv-empty">이 기간에는 아직 유입 기록이 없습니다.</li>';
      return;
    }
    /* 같은 곳으로 보는 키는 한 줄로 합칩니다 (ig + instagram + insta → 인스타그램). */
    var mergedSrc = {}, orderSrc = [];
    rows.forEach(function (r) {
      var k = normSourceKey(r.source);
      if (!(k in mergedSrc)) { mergedSrc[k] = 0; orderSrc.push(k); }
      mergedSrc[k] += Number(r.count || 0);
    });
    rows = orderSrc.map(function (k) { return { source: k, count: mergedSrc[k] }; });
    rows.sort(function (a, b) { return Number(b.count || 0) - Number(a.count || 0); });
    var max = 0, sum = 0;
    rows.forEach(function (r) {
      var n = Number(r.count || 0);
      if (n > max) max = n;
      sum += n;
    });
    box.innerHTML = rows.slice(0, 10).map(function (r) {
      var n = Number(r.count || 0);
      var label = sourceLabel(r.source);
      var share = sum > 0 ? Math.round(n / sum * 100) : 0;
      return '<li class="apv-src-row" title="' + esc(label + ' · ' + visitNum(n) + '건 · ' + share + '%') + '">' +
        '<span class="apv-src-name">' + esc(label) + '</span>' +
        '<span class="apv-src-bar"><i style="width:' + barWidth(n, max) + '%"></i></span>' +
        '<span class="apv-src-n">' + visitNum(n) + '<small>건</small><em class="apv-share">' + share + '%</em></span></li>';
    }).join('');
  }

  /* 들어온 사이트 — 선택한 기간의 referrer 도메인별 막대 */
  function renderVisitorRefs(s, key, p) {
    var box = $('#vRefList');
    if (!box) return;
    var range = $('#vRefRange');
    if (range) range.textContent = '(' + (p ? periodRangeText(p, key) : '최근 30일') + ' · 도메인별)';
    var rows;
    if (p && p.refs instanceof Array) rows = p.refs;
    else rows = (s && s.refs30d instanceof Array) ? s.refs30d : [];
    rows = rows.filter(function (r) { return r && r.host && Number(r.count || 0) > 0; });
    if (!rows.length) {
      box.innerHTML = '<li class="apv-empty">이 기간에는 아직 도메인 기록이 없습니다. 새 방문부터 쌓입니다.</li>';
      return;
    }
    rows.sort(function (a, b) { return Number(b.count || 0) - Number(a.count || 0); });
    var max = 0, sum = 0;
    rows.forEach(function (r) {
      var n = Number(r.count || 0);
      if (n > max) max = n;
      sum += n;
    });
    box.innerHTML = rows.slice(0, 10).map(function (r) {
      var n = Number(r.count || 0);
      var host = String(r.host || '');
      var name = refLabel(host);
      var share = sum > 0 ? Math.round(n / sum * 100) : 0;
      return '<li class="apv-src-row" title="' + esc(host + ' · ' + visitNum(n) + '건 · ' + share + '%') + '">' +
        '<span class="apv-src-name">' + esc(name) + (name !== host ? '<em class="apv-host">' + esc(host) + '</em>' : '') + '</span>' +
        '<span class="apv-src-bar"><i style="width:' + barWidth(n, max) + '%"></i></span>' +
        '<span class="apv-src-n">' + visitNum(n) + '<small>건</small></span></li>';
    }).join('');
  }

  /* 날짜별 방문 — 선택한 기간의 날짜(최근 날짜가 위). 막대는 그날 페이지 조회, 옆에 방문자·조회수 */
  function renderVisitorDaily(s, key, p) {
    var box = $('#vDailyList');
    if (!box) return;
    var range = $('#vDailyRange');
    if (range) range.textContent = '(' + (p ? periodRangeText(p, key) : '최근 14일') + ' · 방문자 · 페이지 조회)';
    var rows = (s && s.days instanceof Array && s.days.length) ? s.days.slice()
      : ((s && s.days14 instanceof Array) ? s.days14.slice() : []);
    if (p && p.from) rows = rows.filter(function (r) { return r && String(r.date || '') >= p.from; });
    /* 날짜가 12일을 넘으면 목록 안에서 스크롤합니다(폰 화면을 너무 길게 늘이지 않게). */
    box.className = 'apv-daily-list' + (rows.length > 12 ? ' scroll' : '');
    if (!rows.length) {
      box.innerHTML = '<li class="apv-empty">아직 날짜별 기록이 없습니다. Apps Script 방문자 코드 새 버전을 배포하면 표시됩니다.</li>';
      return;
    }
    var max = 0;
    rows.forEach(function (r) { max = Math.max(max, Number((r && r.pv) || 0)); });
    var todayTx = String((s && s.today && s.today.date) || '');
    /* 최근 날짜가 맨 위에 오도록 뒤집어 그립니다. */
    var out = rows.slice().reverse().map(function (r, i) {
      var date = String((r && r.date) || '');
      var parts = date.split('-');
      var label = (parts.length === 3) ? (Number(parts[1]) + '월 ' + parts[2] + '일') : date;
      var vis = Number((r && r.visitors) || 0);
      var pv = Number((r && r.pv) || 0);
      var isToday = (date && date === todayTx) || (i === 0 && key === '1d');
      var cls = 'apv-day-row' + (isToday ? ' today' : '') + ((vis || pv) ? '' : ' zero');
      return '<li class="' + cls + '" title="' + esc(date) + ' · 방문자 ' + visitNum(vis) + '명 · 페이지 조회 ' + visitNum(pv) + '회">' +
        '<span class="apv-day-date">' + esc(label) + (isToday ? ' <b>오늘</b>' : '') + '</span>' +
        '<span class="apv-src-bar"><i style="width:' + barWidth(pv, max) + '%"></i></span>' +
        '<span class="apv-day-n">' + visitNum(vis) + '명<em> · ' + visitNum(pv) + '회</em></span></li>';
    }).join('');
    box.innerHTML = out;
  }

  function syncVisitorStats() {
    var note = $('#visitorNote');
    renderVisitorStats();          /* 먼저 이 브라우저에 남은 마지막 값을 보여 줍니다 */
    if (!cardConfig().endpoint) {
      if (note) note.textContent = '연동 주소가 없어 방문 기록을 불러오지 못했습니다.';
      return Promise.resolve({ ok: false, reason: 'no-endpoint' });
    }
    if (!cardConfig().secret) {
      if (note) note.textContent = '연동 키를 입력하면 방문자·인기 점포가 표시됩니다 ([알림 설정 → 물건카드 연동]).';
      return Promise.resolve({ ok: false, reason: 'no-secret' });
    }
    if (note) note.textContent = '비공개 Drive의 방문 기록을 확인하는 중…';
    return cardGet('getStats', '').then(function (r) {
      if (r && r.ok) {
        writeStore(VISIT_CACHE_KEY, JSON.stringify(r));
        renderVisitorStats(r);
        return r;
      }
      renderVisitorStats();
      if (note) {
        var why = (r && r.reason) || 'error';
        if (why === 'unauthorized') why = '연동 키가 Apps Script와 다릅니다';
        else if (why === 'unknown_action') why = 'Apps Script에 visitor-stats 코드(새 버전)가 아직 배포되지 않았습니다';
        else if (why === 'network') why = '웹훅에 연결하지 못했습니다';
        note.textContent = '방문 기록을 받지 못했습니다 (' + why + ').';
      }
      return r;
    }).catch(function (err) {
      renderVisitorStats();
      if (note) note.textContent = '방문 기록을 받지 못했습니다 (network).';
      return { ok: false, reason: 'network', message: String((err && err.message) || err) };
    });
  }

  /* 새로고침 버튼 · 기간 버튼(하루·일주일·한달·90일·전체) */
  function initVisitorStats() {
    var tabs = $('#vPeriodTabs');
    if (tabs) {
      tabs.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('.apv-period-btn') : null;
        if (!btn || !tabs.contains(btn)) return;
        var key = btn.getAttribute('data-period') || '30d';
        if (key === visitPeriod()) return;
        writeStore(VISIT_PERIOD_KEY, key);
        renderVisitorStats();
      });
    }
    var btn = $('#btnVisitorRefresh');
    if (!btn) return;
    btn.addEventListener('click', function () {
      btn.disabled = true;
      syncVisitorStats().then(function () {
        setTimeout(function () { btn.disabled = false; }, 400);
      });
    });
  }

  /* ---------------- 상단 새 문의 알림 띠 ----------------
     아직 상담하지 않은 손님 접수(신규)나 아직 열어 보지 않은 양도 의뢰가 1건 이상이면
     관리자 화면 맨 위에 띠를 띄우고, 누르면 해당 탭으로 바로 이동합니다.
     0건이면 조용히 숨겨 화면을 가리지 않습니다. */
  var SELL_SEEN_KEY = 'apSellSeenIds';     /* 이 기기에서 이미 확인한 양도 의뢰 번호 */
  var ALERT_HIDE_KEY = 'apAlertHide';      /* 이번 접속 동안만 숨기기 */

  function sellSeenIds() {
    var a = safeParse(readStore(SELL_SEEN_KEY));
    return (a instanceof Array) ? a.map(String) : [];
  }

  function markSellsSeen() {
    var ids = sellSeenIds();
    state.sell.forEach(function (x) {
      var id = String((x && x.id) || '');
      if (id && ids.indexOf(id) === -1) ids.push(id);
    });
    writeStore(SELL_SEEN_KEY, JSON.stringify(ids.slice(-400)));
    renderAlertBand();
  }

  /* 확인할 건수 — 새 손님 접수(신규) + 아직 처리하지 않은 양도 의뢰.
     양도 의뢰는 미처리 탭과 같은 기준(status != done)으로 셉니다. */
  function alertCounts() {
    var known = {};
    var leads = 0;
    state.leads.forEach(function (L) {
      var id = String((L && L.lead_id) || '');
      if (id) known[id] = 1;
      if (leadStatusOf(L) !== 'done') leads += 1;
    });
    /* 비공개 Drive에만 있는 접수(다른 기기·다른 방문자)도 신규로 셉니다. */
    var remote = (state.wl && state.wl.leads instanceof Array) ? state.wl.leads : [];
    remote.forEach(function (L) {
      var id = String((L && L.lead_id) || '');
      if (id && known[id]) return;
      leads += 1;
    });
    var sells = state.sell.filter(function (x) {
      return x && sellStatusOf(x) !== 'done';
    }).length;
    return { leads: leads, sells: sells };
  }

  /* 2026-12-31 — sticky 탭 바가 상단 알림 띠에 가리지 않도록, 띠 높이를 CSS 변수(--ab-band-h)로 넘깁니다. */
  function setAlertBandOffset(band) {
    try {
      var h = (band && !band.hidden) ? Math.round(band.getBoundingClientRect().height) + 1 : 0;
      document.documentElement.style.setProperty('--ab-band-h', h + 'px');
    } catch (e) { /* 무시 */ }
  }

  function renderAlertBand() {
    var band = $('#adminAlertBand');
    if (!band) return;
    var c = alertCounts();
    if (state.alertDismissed || (!c.leads && !c.sells)) {
      band.hidden = true;
      band.innerHTML = '';
      setAlertBandOffset(null);
      return;
    }
    var parts = [];
    if (c.leads) {
      parts.push('<a class="ab-link" href="#panelLeads" data-alert-tab="#tabLeads">🔔 새 상담 신청 <b>' + c.leads + '건</b> 확인하기 <span class="ab-arrow">›</span></a>');
    }
    if (c.sells) {
      parts.push('<a class="ab-link alt" href="#panelSell" data-alert-tab="#tabSell">📥 미처리 양도 의뢰 <b>' + c.sells + '건</b> 확인하기 <span class="ab-arrow">›</span></a>');
    }
    band.innerHTML = '<span class="ab-live">확인할 새 문의</span>' + parts.join('') +
      '<button type="button" class="ab-close" title="이번 접속 동안 숨기기" aria-label="이번 접속 동안 숨기기">✕</button>';
    band.hidden = false;
    setAlertBandOffset(band);
    $all('[data-alert-tab]', band).forEach(function (a) {
      a.addEventListener('click', function (ev) {
        if (ev) ev.preventDefault();
        alertGo(a.getAttribute('data-alert-tab'));
      });
    });
    var close = $('.ab-close', band);
    if (close) {
      close.addEventListener('click', function () {
        state.alertDismissed = true;
        writeSession(ALERT_HIDE_KEY, '1');
        band.hidden = true;
        setAlertBandOffset(null);
      });
    }
  }

  function tabIndexOf(sel) {
    for (var i = 0; i < TABS.length; i++) {
      if (TABS[i].tab === sel) return i;
    }
    return -1;
  }

  /* 알림 띠에서 탭으로 이동 — 상담 신청은 '신규' 필터로 바로 보여 줍니다. */
  function alertGo(tabSel) {
    if (tabSel === '#tabLeads') {
      state.leadFilter = 'new';
      renderLeads();
    }
    if (tabSel === '#tabSell') {
      state.sellView = 'open';
      renderSell();
      markSellsSeen();
    }
    var idx = tabIndexOf(tabSel);
    if (idx >= 0) selectTab(idx);
    var panel = $(tabSel === '#tabLeads' ? '#panelLeads' : '#panelSell');
    if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function initAlertBand() {
    state.alertDismissed = readSession(ALERT_HIDE_KEY) === '1';
    renderAlertBand();
    try {
      window.addEventListener('resize', function () { setAlertBandOffset($('#adminAlertBand')); });
    } catch (e) { /* 무시 */ }
  }

  /* ---------------- 탭 · 권한별 화면 ---------------- */
  var TABS = [
    { tab: '#tabStores', panel: '#panelStores' },
    { tab: '#tabOwner', panel: '#panelOwner', roles: ['master', 'manager'] },
    { tab: '#tabBlog', panel: '#panelBlog', roles: ['master'] },
    { tab: '#tabLeads', panel: '#panelLeads' },
    { tab: '#tabWaitlist', panel: '#panelWaitlist' },
    /* 양도 의뢰는 최종관리자 전용(서버 getSell 도 master 만 허용) */
    { tab: '#tabSell', panel: '#panelSell', roles: ['master'] },
    { tab: '#tabAccounts', panel: '#panelAccounts', roles: ['master'] },
    /* 알림 설정(물건카드 연동 키·텔레그램)은 최종관리자 전용 — manager·컨설턴트는 세션 토큰으로 카드를 불러옵니다. */
    { tab: '#tabNotify', panel: '#panelNotify', roles: ['master'] },
    { tab: '#tabAccess', panel: '#panelAccess', roles: ['master'] },
    /* 🕵️ 타사 매물 추론함 — 최종관리자 전용(팀원 계정에는 탭도 데이터도 없음) */
    { tab: '#tabInfer', panel: '#panelInfer', roles: ['master'] },
    /* 📞 AB 매물 × 점주 연락처 매칭 — 최종관리자 전용(팀원 계정에는 탭도 데이터도 없음) */
    { tab: '#tabAbMatch', panel: '#panelAbMatch', roles: ['master'] },
    /* 💎 타사 알짜 매물 — 최종관리자 전용(팀원 계정에는 탭도 데이터도 없음) */
    { tab: '#tabAlpha', panel: '#panelAlpha', roles: ['master'] }
  ];

  /* 지금 직급이 이 탭을 쓸 수 있는지 */
  function canUseTab(t) {
    if (!t) return false;
    if (!t.roles) return true;
    return t.roles.indexOf(role()) !== -1;
  }

  /* 점주 연락처 DB는 최종관리자·관리자만 */
  function canOwnerDb() { return isManagerUp(); }

  function selectTab(index) {
    if (TABS[index] && !canUseTab(TABS[index])) {
      toast('이 메뉴를 사용할 권한이 없습니다.');
      index = 0;
    }
    TABS.forEach(function (t, j) {
      var tabEl = $(t.tab), panelEl = $(t.panel);
      if (!tabEl || !panelEl) return;
      var on = (j === index) && canUseTab(t);
      tabEl.setAttribute('aria-selected', on ? 'true' : 'false');
      panelEl.hidden = !on;
    });
    state.tabIndex = index;
    var curTab = (TABS[index] && TABS[index].tab) || '';
    /* 2026-12-31 — 모바일 가로 스와이프 탭 바에서 지금 고른 탭이 보이도록 가로 위치만 맞춥니다.
       (세로 scrollIntoView 는 페이지를 튀게 해서 탭 바 컨테이너만 가로로 스크롤합니다) */
    var curEl = curTab ? $(curTab) : null;
    if (curEl && curEl.parentElement) {
      var bar = curEl.parentElement;
      if (bar.scrollWidth > bar.clientWidth + 1) {
        var br = bar.getBoundingClientRect();
        var cr = curEl.getBoundingClientRect();
        var left = bar.scrollLeft + (cr.left - br.left) - Math.round((bar.clientWidth - curEl.offsetWidth) / 2);
        left = Math.max(0, left);
        try { bar.scrollTo({ left: left, behavior: 'smooth' }); } catch (e) { bar.scrollLeft = left; }
      }
    }
    if (curTab === '#tabAccounts') { renderAccounts(); refreshAccountsFromServer(); }
    /* 매장 DB로 돌아올 때마다 담당 컨설턴트·필터 선택지를 최신 계정 기준으로 다시 그립니다. */
    if (curTab === '#tabStores') renderStores();
    /* 양도 의뢰 탭을 열 때마다 비공개 Drive에서 최신 접수를 다시 받아옵니다.
       받아온 목록은 '확인함'으로 남겨 상단 새 문의 띠에서 빠지게 합니다. */
    if (curTab === '#tabSell') {
      var sellP = sellLoad();
      if (sellP && sellP.then) sellP.then(function () { markSellsSeen(); });
    }
    /* 점주 연락처 DB는 열 때마다 비공개 Drive에서 최신 연락처를 다시 받습니다(관리자 이상). */
    if (curTab === '#tabOwner' && canOwnerDb()) ownerLoad(false);
    /* 블로그 복붙함도 열 때마다 비공개 Drive에서 최신 원고를 다시 받습니다. */
    if (curTab === '#tabBlog') blogLoad(false);
    /* 접속 기록도 열 때마다 비공개 Drive에서 최신 목록을 다시 받습니다. */
    if (curTab === '#tabAccess') accessLoad();
    /* 타사 매물 추론함도 열 때마다 비공개 Drive에서 최신 목록을 다시 받습니다(최종관리자 전용). */
    if (curTab === '#tabInfer') inferLoad(false);
    if (curTab === '#tabAbMatch') abMatchLoad(false);
    if (curTab === '#tabAlpha') alphaLoad(false);
  }

  /* 로그인 직후 서버에서 현재 직급을 다시 받아, 직급이 바뀌었으면 화면도 즉시 맞춥니다. */
  function refreshSessionRole() {
    if (!sessionToken()) return;
    adminApi('adminSession').then(function (r) {
      if (!r || !r.ok || !r.account) return;
      setAuthed(r.account, sessionToken());
      renderHeaderUser(currentAccount());
      applyRoleVisibility();
      renderAccounts();
      if (!canUseTab(TABS[state.tabIndex])) selectTab(0);
    });
  }

  /* 최종관리자 전용 탭은 일반 관리자·컨설턴트에게는 아예 감춥니다. */
  function applyRoleVisibility() {
    TABS.forEach(function (t) {
      var usable = canUseTab(t);
      var tabEl = $(t.tab), panelEl = $(t.panel);
      if (tabEl) tabEl.hidden = !usable;
      if (!usable && panelEl) panelEl.hidden = true;
    });
    /* 유입 통계 띠(방문자·유입 경로·인기 점포)는 최종관리자만 봅니다. */
    var band = $('#visitorBand');
    if (band) band.hidden = !isMaster();
    /* 점주 DB 전체 내려받기(CSV)는 최종관리자만 */
    var ocsv = $('#btnOwnerCsv');
    if (ocsv) ocsv.hidden = !isMaster();
    /* 양도 의뢰는 최종관리자 전용 — 일반 관리자에게는 상단 양도 의뢰 통계 카드도 감춥니다. */
    var sellStat = $('#statSell');
    if (sellStat && sellStat.parentElement) sellStat.parentElement.hidden = !isMaster();
    /* 예전에 이 기기(일반 관리자 계정)에 받아 둔 양도 의뢰 사본이 남지 않게 지웁니다. */
    if (!isMaster()) removeStore(SELL_CACHE_KEY);
    /* 매장 DB 담당자 칩 — 최종관리자는 전체/담당자별, 그 외는 내 매물/전체 매물 전환 */
    var chips = $('#storeOwnerChips');
    if (chips) chips.hidden = false;
    /* 담당자 칩 줄 — 휴대폰에서는 최종관리자만 드롭다운을 쓰므로 칩 줄을 감춥니다.
       (일반 관리자·컨설턴트는 드롭다운이 없어 내 매물/전체 매물 칩을 그대로 씁니다.) */
    var ownerRow = $('#storeOwnerRow');
    if (ownerRow) ownerRow.classList.toggle('is-master-owner', isMaster());
    /* 담당 컨설턴트 드롭다운은 최종관리자 전용 — 일반 관리자·컨설턴트는 위 칩으로 바꿉니다. */
    var consSel = $('#storeFilterConsultant');
    if (consSel && consSel.parentElement) {
      consSel.parentElement.hidden = !isMaster();
      /* .filter-select 의 display 가 [hidden] 을 덮어써서 인라인 스타일로 함께 감춥니다. */
      consSel.parentElement.style.display = isMaster() ? '' : 'none';
    }
    if (!isMaster()) {
      state.storeFilters.consultant = '';
      if (state.storeFilters.mine === null) state.storeFilters.mine = true;
    }
  }

  function initTabs() {
    TABS.forEach(function (t, i) {
      var tabEl = $(t.tab);
      if (!tabEl) return;
      tabEl.addEventListener('click', function () {
        if (!canUseTab(t)) { toast('이 메뉴를 사용할 권한이 없습니다.'); return; }
        selectTab(i);
      });
    });
  }

  /* ---------------- 공개 문구 자동 검사 ----------------
     손님 사이트에 그대로 노출되는 입력칸(지역구·상권, 브랜드·유형, 특징·한줄평, 확인할 점, 상세 특징)에
     비공개 정보(동 이름·평수·층수·호수·연락처)나 금지어가 들어가지 않도록 저장 전에 검사합니다.
       · 팀원(consultant · manager) : 걸리면 저장을 막고, 어느 칸의 어떤 단어인지 알려 줍니다.
       · 최종관리자(master) : 같은 목록을 confirm 경고로 보여 주고, 확인을 누르면 그대로 저장합니다.
     규칙은 scripts/verify_listings.py · scripts/verify_static_site.py 와 맞춥니다. */
  var PUBLIC_BANNED_WORDS = [
    '부동산', '투자', '보증금', '월세', '임대', '바닥권', '실매물', '100%',
    '확정', '보장', '무조건', '풀오토', '오토운영',
    /* verify_listings.py 와 같은 공개 금지어 */
    '예치금', '중개'
  ];

  /* 'OO동'으로 끝나는 동 이름 중 일반 어휘·구 이름과 헷갈리는 말은 검사에서 뺍니다. */
  var PUBLIC_DONG_EXEMPT = {
    '공동': 1, '유동': 1, '활동': 1, '변동': 1, '자동': 1, '수동': 1, '해동': 1,
    '이동': 1, '노동': 1, '운동': 1, '행동': 1, '감동': 1, '진동': 1, '충동': 1,
    '혼동': 1, '소동': 1, '대동': 1, '부동': 1, '기동': 1, '발동': 1, '생동': 1,
    '반동': 1, '관동': 1, '근동': 1, '극동': 1, '가동': 1, '연동': 1, '작동': 1,
    '합동': 1, '협동': 1, '경동': 1, '역동': 1, '전자동': 1,
    /* 구 이름(강동구·성동구·남동구)에서 '동'만 떼어 놓은 경우 */
    '강동': 1, '성동': 1, '남동': 1, '북동': 1
  };

  /* 항목별 짧은 대체 가이드 — 오류 메시지 한 줄만 보고 바로 고칠 수 있게 */
  var PUBLIC_GUIDES = {
    banned: '금지어는 빼거나 대체어로 (예: 100%→"대부분", 보장→"일반적인 편", 보증금·월세→"상담 시 안내")',
    size: '평수·층수는 빼고 소형·중형·대형 매장으로만 (예: 중형 매장)',
    dong: '동 이름은 빼고 시+구까지만 (예: 서울 강남구)',
    unit: '㎡는 빼고 소형·중형·대형 매장으로만',
    address: '호수·번지·지번은 빼고 상권 수준으로만 (예: 대학가 인근 상권)',
    phone: '전화번호는 빼고 공식 상담번호로만 안내'
  };

  var PUBLIC_FIELD_IDS = ['fDistrict', 'fBrand', 'fNote', 'fCheckNote', 'fPoints'];

  /* 공개 문구 한 칸을 검사해 [ { category, word } ] 목록을 돌려줍니다. */
  function scanPublicText(raw) {
    var text = String(raw == null ? '' : raw);
    var found = [], seen = {};
    function add(category, word) {
      var key = category + '|' + word;
      if (seen[key]) return;
      seen[key] = true;
      found.push({ category: category, word: word });
    }
    if (!text) return found;

    /* 1) 금지어 — '본사 예치금'은 가맹본사에 내는 돈이라 허용(verify_listings.py와 동일) */
    var cleaned = text.replace(/본사\s*예치금/g, '');
    PUBLIC_BANNED_WORDS.forEach(function (w) {
      if (w === '100%') {
        if (/(?:^|[^0-9])100\s*%/.test(cleaned)) add('banned', '100%');
        return;
      }
      if (cleaned.indexOf(w) !== -1) add('banned', w);
    });

    /* 2) 평수 · 층수 */
    var m;
    var rxPyeong = /\d+(?:\.\d+)?\s*평/g;
    while ((m = rxPyeong.exec(text))) add('size', m[0].replace(/\s+/g, ''));
    if (text.indexOf('평수') !== -1) add('size', '평수');
    var rxFloor = /(?:지하\s*)?(?:B\s*)?\d+\s*층/gi;
    while ((m = rxFloor.exec(text))) add('size', m[0].replace(/\s+/g, ''));

    /* 3) 면적 단위 ㎡ */
    if (text.indexOf('㎡') !== -1) add('unit', '㎡');

    /* 4) 비공개 동 이름 — '강동구'(다음 글자 구)·'유동인구'(다음 글자 인)처럼
          동 이름이 아닌 말이 걸리지 않도록 낱말 경계와 예외 목록을 함께 봅니다. */
    var rxDong = /(?:^|[^가-힣])([가-힣]{1,4})동(?=$|[^가-힣]|에|에서|에는|에도|은|는|이|가|을|를|의|도|와|과|로|으로|까지|부터|일대|인근|주변|소재|위치|상권|앞|뒤|옆|근처)/g;
    while ((m = rxDong.exec(text))) {
      var dong = m[1] + '동';
      if (PUBLIC_DONG_EXEMPT[dong]) continue;
      add('dong', dong);
    }

    /* 5) 상세 호수 · 번지 (verify_listings.py와 동일, 단 '1호선'·'1호점'은 제외) */
    var rxHo = /(?:^|[^A-Za-z0-9-])(\d{1,4})\s*호(?!기|선|점)/g;
    while ((m = rxHo.exec(text))) add('address', m[1] + '호');
    var rxAddr = /번지|지번|번길/g;
    while ((m = rxAddr.exec(text))) add('address', m[0]);

    /* 6) 전화번호 — 사이트 공식 상담번호(계정 전화번호)는 허용 */
    var allowed = { '01028855553': true };
    try {
      readAccounts().forEach(function (a) {
        var d = String(a.phone || '').replace(/[^0-9]/g, '');
        if (d) allowed[d] = true;
      });
    } catch (e) { /* 계정 목록을 못 읽어도 공식 대표번호는 허용 */ }
    var rxPhone = /01[016789][-.\s]?\d{3,4}[-.\s]?\d{4}/g;
    while ((m = rxPhone.exec(text))) {
      var digits = m[0].replace(/[^0-9]/g, '');
      if (allowed[digits]) continue;
      add('phone', m[0]);
    }
    return found;
  }

  /* 입력칸 목록 [ { fieldId, label, text } ] → 걸린 항목 목록 */
  function publicTextIssues(values) {
    var issues = [];
    (values || []).forEach(function (v) {
      scanPublicText(v.text).forEach(function (hit) {
        issues.push({
          fieldId: v.fieldId || '',
          label: v.label,
          category: hit.category,
          word: hit.word,
          guide: PUBLIC_GUIDES[hit.category] || ''
        });
      });
    });
    return issues;
  }

  function publicIssueText(it) {
    return '[' + it.label + '] "' + it.word + '" → ' + it.guide;
  }

  function clearPublicInvalid() {
    PUBLIC_FIELD_IDS.forEach(function (id) {
      var el = $('#' + id);
      if (el) el.removeAttribute('aria-invalid');
    });
  }

  /* 팀원이면 저장 차단, 최종관리자면 confirm 후 계속. 저장 직전에만 부릅니다. */
  function guardPublicText(values, messageEl) {
    clearPublicInvalid();
    var issues = publicTextIssues(values);
    if (!issues.length) return true;

    issues.forEach(function (it) {
      if (!it.fieldId) return;
      var el = $('#' + it.fieldId);
      if (el) el.setAttribute('aria-invalid', 'true');
    });

    var lines = issues.map(publicIssueText);
    var master = isMaster();
    if (master) {
      var ask = '공개 문구 자동 검사에서 ' + issues.length + '건이 걸렸습니다.\n\n• ' + lines.join('\n• ') +
        '\n\n확인을 누르면 이대로 저장하고, 취소하면 저장하지 않습니다.';
      if (window.confirm(ask)) return true;
    }
    if (messageEl) {
      var head = master
        ? '저장을 취소했습니다. 아래 공개 문구를 고쳐 다시 저장해 주세요.'
        : '⛔ 공개 문구에 비공개 정보·금지 표현이 있어 저장하지 않았습니다.';
      var tail = '손님 사이트에 그대로 노출되는 칸입니다. 고친 뒤 다시 저장해 주세요.';
      messageEl.innerHTML = '<b>' + esc(head) + '</b><br />' +
        lines.map(function (ln) { return '• ' + esc(ln); }).join('<br />') +
        '<br />' + esc(tail);
      messageEl.hidden = false;
      try { messageEl.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
    }
    return false;
  }

  /* ---------------- 점포 폼 ---------------- */
  function openForm(L) {
    if (L && !canEditListing(L)) {
      toast('담당자만 수정할 수 있습니다. (담당: ' + consultantLabel(consultantOf(L).name) + ')');
      return;
    }
    state.editingId = L ? L.id : null;
    $('#storeForm').hidden = false;
    $('#storeFormTitle').textContent = L ? '매장 수정' : '새 매장 등록';

    if (!L) {
      $('#fRegion').value = '서울';
      $('#fCategory').value = '카페';
      $('#fPrivate').value = 'N';
      /* 자동으로 붙인 번호라는 표시 — 사용자가 직접 고친 번호와 구분해
         같은 담당자·같은 지점명 중복 체크를 할지 판단합니다. */
      $('#fCode').value = nextCode();
      $('#fCode').setAttribute('data-auto', '1');
      ['#fDistrict', '#fBrand', '#fNote', '#fFloor', '#fPyeong', '#fDeposit', '#fPremium',
        '#fSales', '#fProfit', '#fMat', '#fLabor', '#fFixed', '#fEtc', '#fCheckNote', '#fPoints']
        .forEach(function (id) { var el = $(id); if (el) el.value = ''; });
      $('#fMat').value = '34';
      $('#fLabor').value = '520';
      $('#fFixed').value = '180';
      $('#fEtc').value = '115';
    } else {
      $('#fRegion').value = ['서울', '경기', '인천', '대전', '충남', '충북', '대구', '경북', '경남', '전북', '광주', '부산', '세종'].indexOf(L.region) !== -1 ? L.region : '기타';
      $('#fCategory').value = ['카페', '디저트', '음식점', '패스트푸드', '치킨', '판매·서비스'].indexOf(L.category) !== -1 ? L.category : '기타';
      $('#fPrivate').value = L.private_only ? 'Y' : 'N';
      $('#fCode').value = codeOf(L);
      $('#fCode').removeAttribute('data-auto');      $('#fDistrict').value = L.district || '';
      $('#fBrand').value = L.brand || '';
      /* 매장 규모: 층수·평수 칸에 나눠 넣고, 기존 문자열의 나머지 설명은 한줄평으로 옮긴다. */
      var sp = specParts(L);
      $('#fFloor').value = sp.floor || '';
      $('#fPyeong').value = sp.pyeong || '';
      var note = String(L.area_note || '').trim();
      if (note === NOTE_EMPTY) note = '';
      var extrasText = sp.extras.join(' · ');
      if (extrasText) note = note ? (note + ' · ' + extrasText) : extrasText;
      $('#fNote').value = note;
      var items = (L.initial_cost && L.initial_cost.items) || [];
      /* 2026-12-28 수정 — 배열 순서가 아니라 라벨로 채웁니다(onSaveStore 의 기존 상세 복원부와 같은 기준).
         예치금/보증금 → 예치금 칸, 권리금/시설 → 권리금 칸. '권리금·시설' 하나만 남은 매물
         (AP-6860 등)을 열면 예치금 칸에 권리금이 들어가 저장 시 데이터가 오염되던 버그.
         라벨을 하나도 알아보지 못한 예전 형식만 기존 배열 순서로 폴백합니다. */
      var depItem = null, premItem = null, labeled = false;
      items.forEach(function (it) {
        var lb = String((it && it.label) || '');
        if (lb.indexOf('예치금') >= 0 || lb.indexOf('보증금') >= 0) {
          if (!depItem) depItem = it;
          labeled = true;
        } else if (lb.indexOf('권리금') >= 0 || lb.indexOf('시설') >= 0) {
          if (!premItem) premItem = it;
          labeled = true;
        }
      });
      if (!labeled) {
        depItem = items[0] || null;
        premItem = items[1] || null;
      }
      var dep = depItem ? amountRange(depItem.value) : null;
      var prem = premItem ? amountRange(premItem.value) : null;
      $('#fDeposit').value = dep ? Math.round(dep[0]) : '';
      $('#fPremium').value = prem ? Math.round(prem[1] || prem[0]) : '';
      $('#fSales').value = (L.monthly_sales && L.monthly_sales.avg_manwon) || '';
      $('#fProfit').value = profitValue(L);
      var byLabel = {};
      (L.expenses || []).forEach(function (ex) { byLabel[expLabel(ex)] = ex; });
      var salesAvg = (L.monthly_sales && L.monthly_sales.avg_manwon) || 0;
      setExp('#fMat', byLabel['재료비'], 'pct', salesAvg);
      setExp('#fLabor', byLabel['인건비'], 'manwon', salesAvg);
      setExp('#fFixed', byLabel['매장 고정비'], 'manwon', salesAvg);
      setExp('#fEtc', byLabel['기타잡비'], 'manwon', salesAvg);
      $('#fCheckNote').value = L.check_note || '';
      $('#fPoints').value = (L.points || []).join('\n');
    }

    updateTotals();
    updateSpecPreview();
    renderConsultantField(L);
    /* 새 등록일 때만 번호대 안내 — 수정은 번호가 이미 고정 */
    if (L) { var cn = $('#fCodeNote'); if (cn) cn.innerHTML = ''; } else { updateCodeNote(formConsultantId()); }
    clearFormCard();
    var branchInput = $('#fBranch');
    if (branchInput) branchInput.value = L ? branchOf(L) : '';
    updatePublicPreview();
    var form = $('#storeForm');
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('#fDistrict').focus({ preventScroll: true });
    var err = $('#storeError');
    if (err) err.hidden = true;
  }

  function digits(s) {
    var m = String(s || '').replace(/[^0-9]/g, '');
    return m;
  }

  /* 담당 컨설턴트 선택칸 — 최종관리자는 모든 계정 중에서 고르고,
     일반 컨설턴트는 본인(수정 시에는 기존 담당)으로 고정됩니다. */
  function renderConsultantField(L) {
    var sel = $('#fConsultant');
    if (!sel) return;
    var me = currentAccount();
    if (isMaster()) {
      var opts = consultantOptions();
      sel.innerHTML = opts.map(function (o) {
        return '<option value="' + esc(o.id) + '">' + esc(consultantLabel(o.name)) + ' (' + esc(o.id) + ')</option>';
      }).join('');
      var want = L ? consultantOf(L).id : ((me && me.id) || DEFAULT_CONSULTANT_ID);
      sel.value = want;
      sel.disabled = false;
      return;
    }
    var owner = L ? consultantOf(L) : { id: (me && me.id) || '', name: (me && me.name) || '' };
    sel.innerHTML = '<option value="' + esc(owner.id) + '">' + esc(consultantLabel(owner.name)) + '</option>';
    sel.value = owner.id;
    sel.disabled = true;
  }

  /* 손님 화면에 실제로 보일 표기 미리보기 (지역 + 지역구·상권) */
  function updatePublicPreview() {
    var out = $('#fPublicPreview');
    if (!out) return;
    var text = [val('#fRegion'), val('#fDistrict')].filter(Boolean).join(' ');
    out.textContent = text || '지역구·상권을 입력하면 표시됩니다';
  }

  function expLabel(ex) {
    var label = String((ex && ex.label) || '').trim();
    var alias = { '배달·기타': '기타잡비', '배달·본사 비용': '기타잡비', '기타': '기타잡비' };
    return alias[label] || label;
  }

  /* 지출 항목 값 → 입력칸 채우기. 재료비는 %, 나머지는 만 원 금액.
     예전 데이터가 범위(480~560)면 평균치를 하나 넣는다. */
  function setExp(id, ex, unit, sales) {
    var el = $(id);
    if (!el) return;
    if (!ex) { el.value = ''; return; }
    if (unit === 'pct') {
      var pct = null;
      if (ex.pct instanceof Array) {
        pct = [Number(ex.pct[0]) || 0, Number(ex.pct[1] != null ? ex.pct[1] : ex.pct[0]) || 0];
      } else if (ex.amount && sales) {
        var amtPct = amountRange(ex.amount);
        if (amtPct) pct = [amtPct[0] / sales * 100, (amtPct[1] || amtPct[0]) / sales * 100];
      }
      el.value = pct ? (Math.round((pct[0] + pct[1]) / 2 * 10) / 10) : '';
      return;
    }
    var range = amountRange(ex.amount || ex.range);
    if (!range && ex.pct && sales) range = [sales * ex.pct[0] / 100, sales * (ex.pct[1] || ex.pct[0]) / 100];
    if (!range) { el.value = ''; return; }
    el.value = Math.round((range[0] + (range[1] || range[0])) / 2);
  }

  /* 예상 월 수익 → 입력칸 값(평균). 예전 범위 데이터는 두 값의 평균을 쓴다. */
  function profitValue(L) {
    var p = (L && L.profit) || {};
    var avg = Number(p.avg_manwon);
    if (avg > 0) return Math.round(avg);
    var vals = (String(p.label || '').match(/[0-9][0-9,]*(?:\.[0-9]+)?/g) || [])
      .map(function (s) { return parseFloat(s.replace(/,/g, '')); })
      .filter(function (n) { return !isNaN(n) && n > 0; });
    if (!vals.length) return '';
    return Math.round(vals.reduce(function (a, b) { return a + b; }, 0) / vals.length);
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

  function closeForm() {
    $('#storeForm').hidden = true;
    state.editingId = null;
    clearFormCard();
  }

  function updateTotals() {
    var total = num('#fDeposit') + num('#fPremium');
    $('#fTotal').textContent = wonLabel(total);
    var sales = num('#fSales');

    /* 재료비: % → 월 금액 */
    var matOut = $('#fMatWon');
    if (matOut) {
      var ma = num('#fMat');
      matOut.textContent = (sales && ma)
        ? ('약 ' + wonLabel(sales * ma / 100))
        : '금액 자동 계산';
    }

    /* 인건비·매장 고정비·기타잡비: 만 원 → 매출 대비 % */
    [['#fLabor', '#fLaborWon'], ['#fFixed', '#fFixedWon'], ['#fEtc', '#fEtcWon']]
      .forEach(function (row) {
        var a = num(row[0]);
        var out = $(row[1]);
        if (!out) return;
        if (!sales || !a) { out.textContent = '매출 대비 비중 자동 계산'; return; }
        out.textContent = '매출의 ' + pctRange(a / sales * 100) + '%';
      });

    /* 예상 월 수익: 매출 대비 순수익 비중 */
    var profitOut = $('#fProfitShare');
    if (profitOut) {
      var p = num('#fProfit');
      profitOut.textContent = (sales && p)
        ? ('매출의 ' + pctRange(p / sales * 100) + '% · 순수익률')
        : '매출 대비 순수익률 자동 계산';
    }
  }

  function initForm() {
    $('#btnNewStore').addEventListener('click', function () { openForm(null); });
    $all('[data-cancel-store]').forEach(function (b) { b.addEventListener('click', closeForm); });
    ['#fDeposit', '#fPremium', '#fSales', '#fProfit', '#fMat', '#fLabor', '#fFixed', '#fEtc']
      .forEach(function (id) {
        var el = $(id);
        if (el) el.addEventListener('input', updateTotals);
      });
    ['#fFloor', '#fPyeong'].forEach(function (id) {
      var el = $(id);
      if (el) el.addEventListener('input', updateSpecPreview);
    });
    ['#fRegion', '#fDistrict'].forEach(function (id) {
      var el = $(id);
      if (el) {
        el.addEventListener('input', updatePublicPreview);
        el.addEventListener('change', updatePublicPreview);
      }
    });
    var codeInput = $('#fCode');
    if (codeInput) {
      codeInput.addEventListener('input', function () { codeInput.removeAttribute('data-auto'); });
    }
    /* 공개 문구 검사에 걸린 칸은 고치기 시작하면 빨간 표시를 바로 없앱니다. */
    PUBLIC_FIELD_IDS.forEach(function (id) {
      var el = $('#' + id);
      if (el) el.addEventListener('input', function () { el.removeAttribute('aria-invalid'); });
    });
    /* 최종관리자가 담당자를 바꾸면 자동 번호도 그 담당자 구간으로 */
    var consPick = $('#fConsultant');
    if (consPick) consPick.addEventListener('change', syncCodeWithConsultant);
    $('#storeForm').addEventListener('submit', onSaveStore);
  }

  function onSaveStore(e) {
    e.preventDefault();
    var formCard = state.formCard;
    var existing = state.editingId ? findListing(state.editingId) : null;
    var region = val('#fRegion');
    var district = val('#fDistrict');
    var brand = val('#fBrand');
    var floor = normalizeFloor(val('#fFloor'));
    var pyeong = normalizePyeong(val('#fPyeong'));
    var storeSpec = composeSpec(floor, pyeong);
    var note = val('#fNote');
    var sales = num('#fSales');
    var deposit = num('#fDeposit');
    var premium = num('#fPremium');
    var pMin = num('#fProfit');
    /* 수정 중에 비공개 상세가 늦게 도착했거나 칸을 비워 둔 경우,
       기존에 저장돼 있던 보증금·권리금·평수·지출을 덮어쓰지 않습니다. */
    if (existing) {
      var exDep = 0, exPrem = 0;
      ((existing.initial_cost && existing.initial_cost.items) || []).forEach(function (it) {
        var lb = String((it && it.label) || '');
        var rg = amountRange(it && it.value);
        var v = rg ? Math.round(rg[0]) : 0;
        if (lb.indexOf('예치금') >= 0 || lb.indexOf('보증금') >= 0) exDep = v;
        else if (lb.indexOf('권리금') >= 0 || lb.indexOf('시설') >= 0) exPrem = v;
      });
      if (!val('#fDeposit') && !deposit && exDep) deposit = exDep;
      if (!val('#fPremium') && !premium && exPrem) premium = exPrem;
      if (!floor && existing.store_floor) floor = normalizeFloor(existing.store_floor);
      if (!pyeong && existing.store_pyeong) pyeong = normalizePyeong(existing.store_pyeong);
    }
    var err = $('#storeError');

    var problem = '';
    if (!district) problem = '지역구·상권을 입력해 주세요.';
    else if (!brand) problem = '브랜드·유형을 입력해 주세요.';
    else if (!sales) problem = '월 평균 매출을 입력해 주세요.';
    else if (!deposit && !premium) problem = '점포 예치금이나 권리금 중 하나는 입력해 주세요.';
    else if (existing && !existing.store_spec && !cardConfig().secret) {
      problem = '이 기기에는 비공개 상세 연동 키가 없어 보증금·평수·층수를 불러오지 못했습니다. 저장하면 기존 상세가 지워질 수 있으니, [알림 설정 → 물건카드 연동]에서 연동 키를 먼저 저장해 주세요.';
    }
    if (problem) {
      if (err) { err.textContent = problem; err.hidden = false; }
      return;
    }
    if (err) err.hidden = true;

    var total = deposit + premium;
    if (!storeSpec && existing && existing.store_spec) storeSpec = existing.store_spec;
    var expDefs = [
      ['재료비', num('#fMat'), 'pct'],
      ['인건비', num('#fLabor'), 'manwon'],
      ['매장 고정비', num('#fFixed'), 'manwon'],
      ['기타잡비', num('#fEtc'), 'manwon']
    ];
    var expenses = expDefs.filter(function (d) { return d[1] > 0; }).map(function (d) {
      var v = d[1];
      if (d[2] === 'pct') {
        return {
          label: d[0],
          unit: 'pct',
          pct: [v, v],
          range: sales ? wonRange(sales * v / 100, sales * v / 100) : '상담 시 안내',
          share: '매출의 ' + pctRange(v) + '%'
        };
      }
      return {
        label: d[0],
        unit: 'manwon',
        amount: [v, v],
        range: wonRange(v, v),
        share: sales ? '매출의 ' + pctRange(v / sales * 100) + '%' : ''
      };
    });
    if (!expenses.length && existing && (existing.expenses || []).length) expenses = existing.expenses;

    var points = val('#fPoints').split('\n').map(function (s) { return s.trim(); }).filter(Boolean);

    /* 고유번호: 비우면 다음 번호를 붙이고, 이미 쓰는 번호면 저장하지 않습니다. */
    var codeRaw = val('#fCode');
    var code = normalizeCode(codeRaw) || (existing ? codeOf(existing) : nextCode());
    var dupCode = state.listings.filter(function (L) {
      return (!existing || L.id !== existing.id) && codeOf(L) === code;
    })[0];

    if (dupCode) {
      if (err) {
        err.textContent = '고유번호 ' + code + '는 이미 "' + dupCode.area + ' ' + dupCode.brand + '" 점포가 쓰고 있습니다. 다른 번호를 적거나 비워 두세요.';
        err.hidden = false;
      }
      return;
    }

    /* 공개 문구 자동 검사 — 손님 사이트에 그대로 노출되는 칸만 봅니다.
       팀원은 걸리면 저장 차단, 최종관리자는 confirm 후 저장. */
    var guardOk = guardPublicText([
      { fieldId: 'fDistrict', label: '지역구·상권', text: district },
      { fieldId: 'fBrand', label: '브랜드·유형', text: brand },
      { fieldId: 'fNote', label: '특징·한줄평', text: note },
      { fieldId: 'fCheckNote', label: '확인할 점', text: val('#fCheckNote') },
      { fieldId: 'fPoints', label: '상세 특징', text: points.join('\n') }
    ], err);
    if (!guardOk) return;

    var meAcc = currentAccount();
    var owner = existing ? consultantOf(existing) : null;
    var consultantId = '';
    var consultantName = '';
    if (isMaster()) {
      var pickId = val('#fConsultant');
      var picked = pickId ? findAccount(pickId) : null;
      consultantId = (picked && picked.id) || pickId || ((meAcc && meAcc.id) || DEFAULT_CONSULTANT_ID);
      consultantName = (picked && picked.name) || (meAcc && meAcc.name) || '김현율';
    } else {
      /* 컨설턴트는 본인이 등록한 매장만 담당으로 잡히고, 남의 매장을 수정할 때는 담당을 그대로 둡니다. */
      consultantId = (owner && owner.id) || (meAcc && meAcc.id) || DEFAULT_CONSULTANT_ID;
      consultantName = (owner && owner.name) || (meAcc && meAcc.name) || '김현율';
    }

    /* 같은 담당 컨설턴트 + 같은 비공개 지점명이면 새 번호로 중복 등록하지 않고
       기존 AP-xxx 매장의 내용·수치만 업데이트합니다.
       고유번호를 직접 적은 경우(사용자가 새 번호를 일부러 지정)와 담당자가 다른 경우는 그대로 신규 등록합니다. */
    var branchText = val('#fBranch');
    var branchMatched = false;
    var codeField = $('#fCode');
    var codeTyped = !!(codeField && codeField.getAttribute('data-auto') !== '1' && String(codeField.value || '').trim());
    if (!existing && !codeTyped && normBranch(branchText)) {
      var sameBranch = findBranchListing(branchText, consultantId, null);
      if (sameBranch) {
        var closedNote = (sameBranch.status === 'closed' || sameBranch.visible === false) ? ' (지금은 거래완료·비노출 상태입니다)' : '';
        var askText = '이미 [' + codeOf(sameBranch) + ' · ' + branchOf(sameBranch) + '] 매장이 있습니다' + closedNote + '. 새 번호로 등록하지 않고 기존 매장을 최신 내용으로 업데이트할까요?';
        if (!window.confirm(askText)) {
          if (err) {
            err.textContent = '등록을 중단했습니다. 기존 ' + codeOf(sameBranch) + ' 매장을 업데이트하려면 다시 저장하고 확인을 눌러 주세요. 같은 지점명으로 새 번호를 따로 만들어야 하면 고유번호 칸에 원하는 번호를 직접 적어 주세요.';
            err.hidden = false;
          }
          return;
        }
        existing = sameBranch;
        branchMatched = true;
        owner = consultantOf(existing);
        code = codeOf(existing);
      }
    }

    /* 비공개 지점명은 관리자 전용 저장소에만 남깁니다. 고유번호가 바뀌면 새 번호로 옮깁니다. */
    setBranch(code, branchText);
    if (existing) {
      var prevCode = codeOf(existing);
      if (prevCode && prevCode !== code) setBranch(prevCode, '');
    }

    var listing = {
      id: existing ? existing.id : 'ap-' + Date.now().toString(36),
      code: code,
      status: existing ? (existing.status === 'closed' ? 'closed' : (existing.status || 'active')) : 'active',
      visible: existing ? existing.visible !== false : true,
      /* 담당 컨설턴트 — 등록한 사람, 또는 최종관리자가 고른 계정 */
      consultant_id: consultantId,
      consultant_name: consultantName,
      region: region,
      district: district,
      area: region + ' ' + district,
      area_note: note || NOTE_EMPTY,
      category: val('#fCategory'),
      brand: brand,
      brand_note: (existing && existing.brand_note) ? existing.brand_note : '직접 등록',
      store_spec: storeSpec || SPEC_EMPTY,
      store_floor: floor,
      store_pyeong: pyeong ? Number(pyeong) : '',
      initial_cost: {
        total_manwon: total,
        label: wonLabel(total),
        items: [
          { label: '점포 예치금', value: wonLabel(deposit) },
          { label: '권리금·시설', value: wonLabel(premium) }
        ]
      },
      monthly_sales: {
        avg_manwon: sales,
        label: '월 평균 ' + wonLabel(sales),
        range: ''
      },
      profit: pMin > 0 ? {
        label: '월 약 ' + comma(pMin) + '만 원',
        avg_manwon: Math.round(pMin),
        note: '점주 제시 자료 기준'
      } : {
        /* 예상 월 수익을 비워 둔 매물 — 빈칸·0원 대신 유선 상담 안내로 공개 */
        label: PROFIT_EMPTY_LABEL,
        avg_manwon: 0,
        note: PROFIT_EMPTY_NOTE
      },
      expenses: expenses,
      points: points,
      check_note: val('#fCheckNote'),
      keywords: [],
      private_deals: existing && existing.private_deals ? existing.private_deals : [],
      private_only: val('#fPrivate') === 'Y',
      /* 작성자 기록 — 누가 등록·수정했는지 남깁니다. */
      registered_by: existing ? (existing.registered_by || '') : authorLabel(),
      updated_by: authorLabel()
    };

    /* 쇼츠 링크(shorts_url)는 사이트 데이터에서만 넣는 값이라, 매장을 수정해도 지우지 않고 그대로 살립니다. */
    if (existing && existing.shorts_url) listing.shorts_url = existing.shorts_url;

    if (existing) {
      state.listings = state.listings.map(function (L) { return L.id === existing.id ? listing : L; });
    } else {
      state.listings = [listing].concat(state.listings);
    }
    persist();
    /* 손님 사이트·모든 팀원 화면에 바로 반영되도록 서버에 저장합니다. */
    pushListings([listing], existing ? '매장 수정' : '새 매장');
    closeForm();
    renderStats();
    renderStores();
    if (branchMatched) {
      toast('이미 등록된 ' + code + ' 매장을 새 번호 없이 최신 내용으로 업데이트했습니다. 사이트 목록에 반영됩니다.');
    } else {
      toast(existing ? '매장을 수정했습니다. 사이트 목록에 반영됩니다.' : '새 매장을 등록했습니다. 사이트 목록에 반영됩니다.');
    }
    /* 새 매물·수정 매물이 대기 손님 조건에 맞는지 바로 확인합니다. */
    try { wlAfterStoreSave(listing); } catch (e) { /* 매칭 표시 실패가 저장을 막지 않게 */ }

    /* 폼에서 고른 물건카드는 매장 저장이 끝난 뒤 고유번호(AP-000)로 비공개 Drive에 올립니다. */
    if (formCard && formCard.dataUrl && code) {
      saveCardRemote(code, formCard.dataUrl).then(function (res) {
        if (res && res.ok) {
          var body = (res.body && res.body.ok) ? res.body : {};
          state.cards[code] = { ok: true, dataUrl: formCard.dataUrl, updated: body.updated || new Date().toISOString(), size: body.size || formCard.bytes || 0, ts: Date.now() };
          toast(code + ' 물건카드를 비공개 Drive에 저장했습니다.');
        } else {
          toast(code + ' 매장은 저장했지만 물건카드는 올리지 못했습니다. 카드의 [물건카드]에서 다시 시도해 주세요.');
        }
      });
    }
  }

  function findListing(id) {
    return state.listings.filter(function (L) { return L.id === id; })[0] || null;
  }

  /* ---------------- 엑셀(CSV) 일괄 등록 ---------------- */
  var BULK_MAX_BYTES = 5 * 1024 * 1024;
  var BULK_MAX_ROWS = 300;
  var CSV_CATEGORIES = ['카페', '디저트', '음식점', '패스트푸드', '치킨', '판매·서비스', '기타'];
  var REGION_ALIAS = {
    '서울': '서울', '서울시': '서울', '서울특별시': '서울',
    '경기': '경기', '경기도': '경기',
    '인천': '인천', '인천시': '인천', '인천광역시': '인천',
    '대전': '대전', '대전시': '대전', '대전광역시': '대전',
    '대구': '대구', '대구시': '대구', '대구광역시': '대구',
    '충남': '충남', '충청남도': '충남', '충청': '충남', '천안': '충남', '천안시': '충남',
    '충북': '충북', '충청북도': '충북', '청주': '충북', '청주시': '충북',
    '경북': '경북', '경상북도': '경북', '경남': '경남', '경상남도': '경남',
    '전북': '전북', '전라북도': '전북', '광주': '광주', '광주시': '광주', '광주광역시': '광주',
    '부산': '부산', '부산시': '부산', '부산광역시': '부산',
    '세종': '세종', '세종시': '세종'
  };

  /* 2026-12-27 — 예상수익(월 순수익)이 빈 매물의 공개 표시.
     월평균매출은 필수(sales > 0)로 유지하고, 예상수익만 비운 CSV 행은 그대로 등록하되
     손님 화면(app.js normalizeProfit)·정적 페이지(build_seo_pages.py)와 같은 문구로 안내합니다.
     빈칸·0원·NaN 을 내보내지 않습니다. */
  var PROFIT_EMPTY_LABEL = '유선 상담 안내';
  var PROFIT_EMPTY_NOTE = '점주님 요청에 따라 유선 상담으로만 안내';

  /* 양식 열 순서 · 별칭 · 필수 여부
     예상수익은 평균치 한 열이다. 예전 양식의 최소·최대 두 열(template:false)이 오면 평균을 쓴다. */
  var CSV_COLS = [
    { key: 'code', label: '고유번호', required: false, aliases: ['코드', '번호', '고유 번호', 'no', 'No.', 'NO', 'AP번호', 'AP 번호'] },
    { key: 'area', label: '지역', required: true, aliases: ['지역명', '상권'] },
    { key: 'category', label: '업종', required: true, aliases: ['카테고리'] },
    { key: 'brand', label: '브랜드', required: true,
      aliases: ['유형/브랜드', '브랜드/유형', '유형·브랜드', '브랜드·유형', '유형/브랜드명', '브랜드명'] },
    { key: 'floor', label: '층수', required: false, aliases: ['층', '층수(예: 1층)', '매장층수', '매장 층수'] },
    { key: 'pyeong', label: '평수(평)', required: false, aliases: ['평수', '면적(평)', '평'] },
    { key: 'deposit', label: '점포예치금(만원)', required: true, aliases: ['점포예치금', '점포 예치금(만원)', '예치금(만원)'] },
    { key: 'premium', label: '권리금(만원)', required: true, aliases: ['권리금', '권리금·시설(만원)', '시설·영업권(만원)'] },
    { key: 'sales', label: '월평균매출(만원)', required: true, aliases: ['월평균매출', '월 평균 매출(만원)', '월매출(만원)', '월매출'] },
    { key: 'profit', label: '예상수익(만원)', required: false,
      aliases: ['예상수익', '예상 수익(만원)', '예상수익금액(만원)', '예상월수익(만원)', '예상 월 수익(만원)',
        '예상순수익(만원)', '예상순수익', '예상순수익금액(만원)'] },
    { key: 'mat', label: '재료비비율(%)', required: false, aliases: ['재료비비율', '재료비(%)', '재료비'] },
    { key: 'labor', label: '인건비(만원)', required: false, aliases: ['인건비비율', '인건비비율(%)', '인건비(%)', '인건비', '인건비금액(만원)'] },
    { key: 'fixed', label: '고정비(만원)', required: false, aliases: ['고정비비율', '고정비비율(%)', '고정비(%)', '고정비', '매장고정비(만원)', '매장고정비비율(%)'] },
    { key: 'etc', label: '기타잡비(만원)', required: false, aliases: ['기타비율', '기타비율(%)', '기타(%)', '기타잡비', '기타', '기타잡비(만원)'] },
    { key: 'note', label: '특징한줄평', required: false,
      aliases: ['한줄특징', '한 줄 특징', '한줄 특징', '특징', '특징·한줄평', '특징 한줄평'] },
    { key: 'private', label: '비공개전용(Y/N)', required: false, aliases: ['비공개전용', '비공개 전용'] },
    /* 관리자 전용 비공개 지점명 — 같은 담당 컨설턴트 안에서 기존 매장을 찾는 열쇠 (선택 열) */
    { key: 'branch', label: '비공개지점명', required: false,
      aliases: ['비공개 지점명', '지점명', '매장지점명', '매장 지점명', '비공개지점'] },
    /* 예전 양식 호환용 (양식 파일에는 넣지 않는다) */
    { key: 'profit_min', label: '예상수익최소(만원)', required: false, template: false,
      aliases: ['예상수익최소', '예상수익 최소(만원)', '예상순수익최소(만원)', '예상수익최소금액(만원)'] },
    { key: 'profit_max', label: '예상수익최대(만원)', required: false, template: false,
      aliases: ['예상수익최대', '예상수익 최대(만원)', '예상순수익최대(만원)', '예상수익최대금액(만원)'] }
  ];

  var TEMPLATE_COLS = CSV_COLS.filter(function (c) { return c.template !== false; });

  var TEMPLATE_ROWS = [
    ['AP-001', '서울 마포구', '카페', '메가커피', '1층', '13', '1000', '20000', '3200', '1250', '34', '520', '180', '115',
      '대학가 인접 상권 · 평일 08:00~19:30 영업', 'N', ''],
    ['AP-002', '경기 성남시 분당구', '디저트', '설빙', '1층', '15', '1500', '15000', '2600', '900', '36', '620', '370', '520',
      '주차 2대 · 매일 09:00~01:30 영업', 'Y', '']
  ];

  function csvField(v) {
    var s = String(v == null ? '' : v);
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function saveText(filename, text, mime) {
    var blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8;' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }

  function downloadTemplate() {
    var lines = [TEMPLATE_COLS.map(function (c) { return csvField(c.label); }).join(',')];
    TEMPLATE_ROWS.forEach(function (r) { lines.push(r.map(csvField).join(',')); });
    saveText('ap-partner-listings-template.csv', '\ufeff' + lines.join('\r\n') + '\r\n', 'text/csv;charset=utf-8;');
    toast('샘플 양식(CSV)을 내려받았습니다. 층수·평수는 나눠 적고, 예상수익·지출은 평균치 하나만 적으면 됩니다. 예상수익은 비워도 됩니다(월평균매출은 필수).');
  }

  function normHeader(s) {
    return String(s == null ? '' : s)
      .replace(/^\ufeff/, '')
      .replace(/（/g, '(').replace(/）/g, ')')
      .replace(/\s+/g, '')
      .toLowerCase();
  }

  function findHeaderIndex(headerCells, col, used) {
    var names = [col.label].concat(col.aliases || []).map(normHeader);
    for (var i = 0; i < headerCells.length; i++) {
      if (used[i]) continue;
      if (names.indexOf(normHeader(headerCells[i])) !== -1) return i;
    }
    return -1;
  }

  /* 따움표 · 콤마 · 줄바꿈을 지키는 CSV 파서 (RFC 4180) */
  function parseCsvRows(text) {
    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
    var rows = [], row = [], cell = '', inQuotes = false;
    var line = 1, rowLine = 1, i = 0;
    while (i < text.length) {
      var ch = text.charAt(i);
      if (inQuotes) {
        if (ch === '"') {
          if (text.charAt(i + 1) === '"') { cell += '"'; i += 2; continue; }
          inQuotes = false; i++; continue;
        }
        if (ch === '\n') line++;
        cell += ch; i++; continue;
      }
      if (ch === '"') { inQuotes = true; i++; continue; }
      if (ch === ',') { row.push(cell); cell = ''; i++; continue; }
      if (ch === '\r' || ch === '\n') {
        if (ch === '\r' && text.charAt(i + 1) === '\n') i++;
        row.push(cell); cell = '';
        rows.push({ line: rowLine, cells: row });
        row = []; line++; rowLine = line; i++;
        continue;
      }
      cell += ch; i++;
    }
    row.push(cell);
    rows.push({ line: rowLine, cells: row });
    return rows;
  }

  function decodeCsvBuffer(buf) {
    var bytes = new Uint8Array(buf);
    if (bytes.length >= 3 && bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) {
      return { text: new TextDecoder('utf-8').decode(buf), encoding: 'UTF-8 (BOM)' };
    }
    if (bytes.length >= 2 && bytes[0] === 0xFF && bytes[1] === 0xFE) {
      return { text: new TextDecoder('utf-16le').decode(buf), encoding: 'UTF-16 (BOM)' };
    }
    if (bytes.length >= 2 && bytes[0] === 0xFE && bytes[1] === 0xFF) {
      return { text: new TextDecoder('utf-16be').decode(buf), encoding: 'UTF-16 (BOM)' };
    }
    try {
      return { text: new TextDecoder('utf-8', { fatal: true }).decode(buf), encoding: 'UTF-8' };
    } catch (e) {
      try {
        return { text: new TextDecoder('euc-kr').decode(buf), encoding: 'EUC-KR' };
      } catch (e2) { /* 다음 방식 */ }
    }
    return { text: new TextDecoder('utf-8').decode(buf), encoding: 'UTF-8' };
  }

  function csvNumber(raw) {
    var s = String(raw == null ? '' : raw).replace(/[\s,]/g, '');
    if (!s) return null;
    s = s.replace(/원$/, '').replace(/%$/, '');
    var eok = s.match(/^([0-9]+(?:\.[0-9]+)?)억(?:([0-9]+(?:\.[0-9]+)?)만?)?$/);
    if (eok) return parseFloat(eok[1]) * 10000 + (eok[2] ? parseFloat(eok[2]) : 0);
    s = s.replace(/만$/, '');
    if (!/^[0-9]+(?:\.[0-9]+)?$/.test(s)) return NaN;
    return parseFloat(s);
  }

  function readAmount(raw, label, out) {
    var v = csvNumber(raw);
    if (v !== null && isNaN(v)) {
      out.errors.push(label + ' "' + raw + '"을(를) 숫자로 읽지 못했습니다.');
      return 0;
    }
    return v == null ? null : v;
  }

  function readPct(raw, label, out) {
    var v = csvNumber(raw);
    if (v === null) return 0;
    if (isNaN(v) || v < 0 || v > 100) {
      out.errors.push(label + '은(는) 0~100 사이 숫자로 적어 주세요. (입력: ' + raw + ')');
      return 0;
    }
    return v;
  }

  /* '34~(33') 또는 '34~36' 같은 칸을 숫자 목록으로 나눈다 (범위는 평균을 쓴다). */
  function splitNums(raw) {
    var got = { vals: [], bad: false, empty: true };
    var s = String(raw == null ? '' : raw).trim();
    if (!s) return got;
    got.empty = false;
    s.split('~').forEach(function (p) {
      var part = String(p).trim();
      if (!part) return;
      var v = csvNumber(part);
      if (v === null || isNaN(v)) { got.bad = true; return; }
      got.vals.push(v);
    });
    return got;
  }

  function avgOf(vals) {
    var sum = vals.reduce(function (a, b) { return a + b; }, 0);
    return Math.round(sum / vals.length * 10) / 10;
  }

  /* 평균 금액(만 원). '480~560'처럼 범위가 오면 두 값의 평균을 쓴다. */
  function readAvgAmount(raw, label, out, convert) {
    var got = splitNums(raw);
    if (got.empty) return null;
    if (got.bad || !got.vals.length) {
      out.errors.push(label + ' "' + raw + '"을(를) 숫자로 읽지 못했습니다.');
      return null;
    }
    if (convert) got.vals = got.vals.map(convert);
    var avg = avgOf(got.vals);
    if (got.vals.length > 1) {
      out.notes.push(label + ' "' + String(raw).trim() + '" 범위를 평균 ' + comma(avg) + '만 원으로 등록합니다.');
    }
    return avg;
  }

  /* 평균 비율(%). 0~100 밖이면 오류. */
  function readAvgPct(raw, label, out) {
    var got = splitNums(raw);
    if (got.empty) return null;
    if (got.bad || !got.vals.length || got.vals.some(function (v) { return v < 0 || v > 100; })) {
      out.errors.push(label + '은(는) 0~100 사이 숫자로 적어 주세요. (입력: ' + raw + ')');
      return null;
    }
    var avg = avgOf(got.vals);
    if (got.vals.length > 1) {
      out.notes.push(label + ' "' + String(raw).trim() + '" 범위를 평균 ' + avg + '%로 등록합니다.');
    }
    return avg;
  }

  function buildBulkRow(cells, map, lineNo) {
    var out = {
      line: lineNo, ok: false, errors: [], notes: [], listing: null, branch: '', action: 'new', targetId: '',
      view: { code: '', area: '', category: '', brand: '', spec: '', cost: '', sales: '', profit: '' }
    };
    function get(key) {
      var idx = map[key];
      if (idx == null || idx < 0) return '';
      return String(cells[idx] == null ? '' : cells[idx]).trim();
    }

    /* 고유번호: 적혀 있으면 그 번호를, 비어 있으면 빈 번호 다음 번호를 쓴다(중복 검사는 파일 전체를 본 뒤 applyBulkParsed에서). */
    var codeRaw = get('code');
    var code = normalizeCode(codeRaw);
    if (codeRaw && !code) out.notes.push('고유번호 "' + codeRaw + '"를 번호로 읽지 못해 빈 번호 다음 번호로 붙입니다.');
    out.view.code = code || '';

    /* 지역 → 지역 · 지역구 */
    var areaRaw = get('area').replace(/\s+/g, ' ').trim();
    out.view.area = areaRaw;
    var region = '', district = '', area = '';
    if (!areaRaw) {
      out.errors.push('지역이 비어 있습니다. 예: 서울 마포구');
    } else {
      var parts = areaRaw.split(' ');
      if (parts.length === 1) {
        /* '서울마포구'처럼 붙여 쓴 경우 지역명 경계에서 나눈다 */
        var keys = Object.keys(REGION_ALIAS).sort(function (a, b) { return b.length - a.length; });
        for (var ki = 0; ki < keys.length; ki++) {
          if (areaRaw.indexOf(keys[ki]) === 0 && areaRaw.length > keys[ki].length) {
            parts = [keys[ki], areaRaw.slice(keys[ki].length)];
            break;
          }
        }
      }
      var known = REGION_ALIAS[parts[0]];
      if (known) {
        region = known;
        district = parts.slice(1).join(' ');
        if (!district) out.errors.push('지역구를 함께 적어 주세요. 예: ' + region + ' 마포구');
        else area = region + ' ' + district;
      } else {
        region = '기타';
        district = areaRaw;
        area = areaRaw;
        out.notes.push('지역 "' + areaRaw + '"은(는) 서울·경기·인천·대전·충남이 아니라 기타로 분류됩니다.');
      }
    }

    /* 업종 */
    var catRaw = get('category');
    out.view.category = catRaw;
    var category = '';
    if (!catRaw) out.errors.push('업종이 비어 있습니다. (카페·디저트·음식점·치킨·기타)');
    else if (CSV_CATEGORIES.indexOf(catRaw) !== -1) category = catRaw;
    else {
      category = '기타';
      out.notes.push('업종 "' + catRaw + '"은(는) 목록에 없어 기타로 등록합니다.');
    }

    /* 브랜드 */
    var brand = get('brand');
    out.view.brand = brand;
    if (!brand) out.errors.push('브랜드가 비어 있습니다.');

    /* 매장 규모: 층수 + 평수 → '1층 · 13평' */
    var floorRaw = get('floor');
    var pyeongRaw = get('pyeong');
    var floor = normalizeFloor(floorRaw);
    var pyeong = normalizePyeong(pyeongRaw);
    if (pyeongRaw && !pyeong) {
      out.notes.push('평수 "' + pyeongRaw + '"를 숫자로 읽지 못해 매장 규모에서 뺐습니다.');
    }
    var spec = composeSpec(floor, pyeong);
    out.view.spec = spec || '-';

    /* 금액 */
    var deposit = readAmount(get('deposit'), '점포예치금', out) || 0;
    var premium = readAmount(get('premium'), '권리금', out) || 0;
    if (!(deposit > 0 || premium > 0)) out.errors.push('점포예치금이나 권리금 중 하나는 0보다 크게 적어 주세요.');

    var sales = readAmount(get('sales'), '월평균매출', out) || 0;
    if (!(sales > 0)) out.errors.push('월평균매출을 0보다 크게 적어 주세요.');

    /* 예상수익: 평균치 한 열. 예전 양식의 최소·최대 두 열이나 '1,100~1,400' 범위도 평균으로 받는다.
       2026-12-27 — 예상수익 빈 칸 허용(월평균매출 sales > 0 은 그대로 필수).
       비어 있으면 유선 상담 안내로 공개하고, 0이나 숫자가 아닌 값을 적은 행은 계속 오류로 막는다. */
    var profitRaw = get('profit');
    var pAvg = readAvgAmount(profitRaw, '예상수익', out);
    var profitMissing = false;
    if (pAvg === null) {
      if (profitRaw) {
        pAvg = 0;  /* 숫자로 읽지 못한 오류는 이미 기록됨 */
      } else {
        var pMin = readAmount(get('profit_min'), '예상수익최소', out);
        var pMax = readAmount(get('profit_max'), '예상수익최대', out);
        if (pMin === null && pMax === null) {
          profitMissing = true;  /* 빈 칸 — 오류로 막지 않고 유선 상담 안내로 공개 */
          pAvg = 0;
          out.notes.push('예상수익이 비어 있어 공개 화면에 "' + PROFIT_EMPTY_LABEL + '"로 표시됩니다.');
        } else {
          if (pMin === null) { pMin = pMax; out.notes.push('예상수익최소가 비어 있어 최대값으로 채웠습니다.'); }
          if (pMax === null) { pMax = pMin; out.notes.push('예상수익최대가 비어 있어 최소값으로 채웠습니다.'); }
          if (pMax < pMin) { var tp = pMin; pMin = pMax; pMax = tp; out.notes.push('예상수익 최소·최대가 뒤바뀌어 순서를 바꿨습니다.'); }
          pAvg = Math.round((pMin + pMax) / 2);
          if (pMin !== pMax) {
            out.notes.push('예상수익 최소·최대 ' + comma(pMin) + '~' + comma(pMax) + '의 평균 ' + comma(pAvg) + '만 원으로 등록합니다.');
          }
        }
      }
    }
    if (!profitMissing && !(pAvg > 0)) out.errors.push('예상수익은 0보다 크게 적어 주세요. (모르면 빈 칸으로 두세요)');

    /* 지출: 재료비는 매출 대비 %, 인건비·매장 고정비·기타잡비는 만 원 금액 (평균치 하나) */
    var matPct = readAvgPct(get('mat'), '재료비비율', out);
    var expenses = [];
    if (matPct !== null) {
      expenses.push({
        label: '재료비',
        unit: 'pct',
        pct: [matPct, matPct],
        range: wonRange(sales * matPct / 100, sales * matPct / 100),
        share: '매출의 ' + pctRange(matPct) + '%'
      });
    }
    [['인건비', 'labor'], ['매장 고정비', 'fixed'], ['기타잡비', 'etc']].forEach(function (d) {
      var legacyPct = map[d[1] + '__pct'] && sales;  /* 예전 '인건비비율(%)' 같은 열 */
      var v = readAvgAmount(get(d[1]), d[0], out, legacyPct ? function (p) { return sales * p / 100; } : null);
      if (v === null || !v) return;
      expenses.push({
        label: d[0],
        unit: 'manwon',
        amount: [v, v],
        range: wonRange(v, v),
        share: sales ? '매출의 ' + pctRange(v / sales * 100) + '%' : ''
      });
    });

    /* 비공개전용 */
    var pvRaw = get('private').replace(/\s+/g, '');
    var pv = pvRaw.toUpperCase();
    var privateOnly = false;
    if (pvRaw) {
      if (['Y', 'YES', 'TRUE', '1', '예', '비공개', '비공개전용'].indexOf(pv) !== -1) privateOnly = true;
      else if (['N', 'NO', 'FALSE', '0', '아니오', '아니요', '공개'].indexOf(pv) !== -1) privateOnly = false;
      else out.errors.push('비공개전용은 Y 또는 N으로 적어 주세요. (입력: ' + pvRaw + ')');
    }

    var areaNote = get('note') || '상담 시 상권 설명';

    /* 비공개 지점명(관리자 전용) — 같은 담당 컨설턴트 안에서 기존 매장을 찾는 데 씁니다. */
    out.branch = get('branch').replace(/\s+/g, ' ').trim();

    out.view.cost = (deposit || premium) ? wonLabel(deposit + premium) : '-';
    out.view.sales = sales > 0 ? wonLabel(sales) : '-';
    out.view.profit = pAvg > 0 ? comma(pAvg) : (profitMissing ? PROFIT_EMPTY_LABEL : '-');
    out.view.area = area || areaRaw;

    if (!out.errors.length) {
      out.ok = true;
      out.listing = {
        code: code,
        status: 'active',
        visible: true,
        region: region,
        district: district,
        area: area,
        area_note: areaNote,
        category: category,
        brand: brand,
        brand_note: 'CSV 일괄 등록',
        store_spec: spec || SPEC_EMPTY,
        store_floor: floor,
        store_pyeong: pyeong ? Number(pyeong) : '',
        initial_cost: {
          total_manwon: deposit + premium,
          label: wonLabel(deposit + premium),
          items: [
            { label: '점포 예치금', value: wonLabel(deposit) },
            { label: '권리금·시설', value: wonLabel(premium) }
          ]
        },
        monthly_sales: {
          avg_manwon: sales,
          label: '월 평균 ' + wonLabel(sales),
          range: ''
        },
        profit: pAvg > 0 ? {
          label: '월 약 ' + comma(pAvg) + '만 원',
          avg_manwon: Math.round(pAvg),
          note: '점주 제시 자료 기준'
        } : {
          label: PROFIT_EMPTY_LABEL,
          avg_manwon: 0,
          note: PROFIT_EMPTY_NOTE
        },
        expenses: expenses,
        points: [],
        check_note: '상세 매출·지출 원자료와 정확한 위치는 상담에서 안내합니다.',
        keywords: [],
        private_deals: [],
        private_only: privateOnly
      };
    }

    /* 공개 문구 자동 검사 — 팀원은 오류 행으로 막고, 최종관리자는 미리보기에 경고를 남긴 뒤 commitBulk에서 confirm */
    if (out.ok && out.listing) {
      var bulkIssues = publicTextIssues([
        { label: '지역', text: out.listing.district || '' },
        { label: '브랜드', text: out.listing.brand || '' },
        { label: '특징한줄평', text: out.listing.area_note && out.listing.area_note !== NOTE_EMPTY ? out.listing.area_note : '' }
      ]);
      if (bulkIssues.length) {
        out.publicIssues = bulkIssues;
        if (isMaster()) {
          bulkIssues.forEach(function (it) { out.notes.push('⚠ 공개 문구: ' + publicIssueText(it)); });
        } else {
          bulkIssues.forEach(function (it) { out.errors.push('⛔ 공개 문구: ' + publicIssueText(it)); });
          out.ok = false;
        }
      }
    }
    return out;
  }

  function showBulkError(msg) {
    var el = $('#bulkError');
    if (el) { el.textContent = msg; el.hidden = false; }
  }
  function clearBulkError() {
    var el = $('#bulkError');
    if (el) { el.textContent = ''; el.hidden = true; }
  }

  function resetBulk() {
    state.bulk = null;
    var result = $('#bulkResult'); if (result) result.hidden = true;
    var body = $('#bulkRows'); if (body) body.innerHTML = '';
    clearBulkError();
    var btn = $('#btnBulkCommit');
    if (btn) { btn.disabled = true; btn.textContent = '일괄 등록하기'; }
    var info = $('#bulkFileInfo'); if (info) info.textContent = '';
    var plan = $('#bulkPlan'); if (plan) plan.textContent = '';
    var legacy = $('#bulkLegacy'); if (legacy) { legacy.hidden = true; legacy.textContent = ''; }
    var file = $('#bulkFile'); if (file) file.value = '';
    var summary = $('#bulkTotalRows'); if (summary) summary.textContent = '0';
  }

  function openBulk() {
    $('#bulkPanel').hidden = false;
    $('#btnCsvBulk').setAttribute('aria-expanded', 'true');
    $('#bulkPanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('#bulkDrop').focus({ preventScroll: true });
  }

  function closeBulk() {
    $('#bulkPanel').hidden = true;
    $('#btnCsvBulk').setAttribute('aria-expanded', 'false');
    resetBulk();
  }

  function handleCsvFile(file) {
    clearBulkError();
    if (!file) return;
    var nameOk = /\.csv$/i.test(file.name || '');
    var typeOk = /csv|excel|text\/plain/i.test(file.type || '');
    if (/\.(xlsx|xls)$/i.test(file.name || '')) {
      showBulkError('엑셀 파일(.xlsx·.xls)은 올릴 수 없습니다. 엑셀에서 "CSV UTF-8(쉼표로 분리)"로 저장한 뒤 올려 주세요.');
      return;
    }
    if (!nameOk && !typeOk) {
      showBulkError('CSV 파일만 올릴 수 있습니다. 엑셀 파일(.xlsx)은 "CSV UTF-8(쉼표로 분리)"로 저장한 뒤 올려 주세요.');
      return;
    }
    if (file.size > BULK_MAX_BYTES) {
      showBulkError('파일이 너무 큽니다. 5MB 이하 CSV만 올릴 수 있습니다.');
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      try {
        applyBulkParsed(decodeCsvBuffer(reader.result), file.name);
      } catch (e) {
        showBulkError('CSV를 읽는 중 문제가 생겼습니다. 파일을 다시 확인해 주세요.');
      }
    };
    reader.onerror = function () {
      showBulkError('파일을 읽지 못했습니다. 다시 시도해 주세요.');
    };
    reader.readAsArrayBuffer(file);
  }

  function applyBulkParsed(decoded, fileName) {
    var text = decoded.text || '';
    if (!text.trim()) { showBulkError('파일이 비어 있습니다.'); return; }

    var parsed = parseCsvRows(text).filter(function (r) {
      return r.cells.some(function (c) { return String(c).trim() !== ''; });
    });
    if (!parsed.length) { showBulkError('파일에 내용이 없습니다.'); return; }

    var header = parsed[0];
    var dataRows = parsed.slice(1);
    if (!dataRows.length) { showBulkError('열 이름 아래에 점포 행이 없습니다.'); return; }
    if (dataRows.length > BULK_MAX_ROWS) {
      showBulkError('한 번에 최대 ' + BULK_MAX_ROWS + '행까지 등록할 수 있습니다. (현재 ' + dataRows.length + '행) 파일을 나눠 주세요.');
      return;
    }

    var map = {}, used = {}, missing = [];
    CSV_COLS.forEach(function (col) {
      var idx = findHeaderIndex(header.cells, col, used);
      map[col.key] = idx;
      if (idx >= 0) {
        used[idx] = true;
        /* 예전 양식처럼 열 이름이 '%'·'비율'이면 그 값을 비율로 읽어 금액으로 환산한다 */
        map[col.key + '__pct'] = /%|비율/.test(String(header.cells[idx] == null ? '' : header.cells[idx]));
      } else if (col.required) missing.push(col.label);
    });
    if (missing.length) {
      showBulkError('필수 열이 없습니다: ' + missing.join(', ') + '. 샘플 양식(CSV)을 내려받아 열 이름을 맞춰 주세요.');
      return;
    }

    /* 예전 양식의 '운영방식' 열은 받지 않는다. 파일에 남아 있으면 무시하고 한 번 안내한다. */
    var legacyOp = header.cells.some(function (h) {
      return normHeader(h).indexOf('운영') === 0;
    });
    var legacyEl = $('#bulkLegacy');
    if (legacyEl) {
      legacyEl.hidden = !legacyOp;
      legacyEl.textContent = legacyOp
        ? '이 파일의 "운영방식" 열은 이제 쓰지 않습니다. 그 열은 비운 채(또는 그대로 둔 채) 등록하면 무시되고, 나머지 열 값만 저장됩니다.'
        : '';
    }

    var rows = dataRows.map(function (r, i) { return buildBulkRow(r.cells, map, i + 2); });
    var seen = {};
    var usedCodes = {};
    state.listings.forEach(function (L) { var c = codeOf(L); if (c) usedCodes[c] = true; });
    var bulkMe = currentAccount();
    var bulkOwnerId = (bulkMe && bulkMe.id) || DEFAULT_CONSULTANT_ID;
    /* 같은 파일 안에서 같은 지점명이 다시 나오면 앞 행이 등록·업데이트한 매장을 대상으로 삼습니다. */
    var fileBranch = {};
    rows.forEach(function (row) {
      if (!row.ok || !row.listing) return;
      row.action = 'new';
      row.targetId = '';
      var key = normBranch(row.branch);
      var target = key ? (fileBranch[key] || findBranchListing(row.branch, bulkOwnerId, null)) : null;
      if (target) {
        var targetCode = codeOf(target) || target.code || '';
        if (row.listing.code && row.listing.code !== targetCode) {
          row.notes.push('고유번호 ' + row.listing.code + ' 대신 기존 매장 번호 ' + targetCode + '로 업데이트합니다.');
        }
        row.notes.push('같은 담당자·같은 비공개 지점명(' + row.branch + ')의 기존 매장 ' + targetCode + '을(를) 새 번호 없이 업데이트합니다.');
        if (target.status === 'closed' || target.visible === false) {
          row.notes.push('기존 매장이 거래완료·비노출 상태입니다. 내용만 업데이트되고 사이트에는 보이지 않습니다.');
        }
        row.action = target.id ? 'update' : 'update-new';
        row.targetId = target.id || '';
        row.listing.code = targetCode;
        row.view.code = targetCode;
        if (target.id) usedCodes[targetCode] = true;
        fileBranch[key] = target;
        return;
      }
      var rowCode = row.listing.code;
      if (rowCode && usedCodes[rowCode]) {
        row.notes.push('고유번호 ' + rowCode + '는 이미 쓰고 있어 새 번호로 붙입니다.');
        rowCode = '';
      }
      if (!rowCode) {
        rowCode = nextFreeCode(bulkOwnerId, function (c) { return !!usedCodes[c]; });
        if (!row.listing.code) row.notes.push('고유번호 ' + rowCode + '를 자동으로 붙였습니다.');
      }
      usedCodes[rowCode] = true;
      row.listing.code = rowCode;
      row.view.code = rowCode;
      if (key) fileBranch[key] = { id: '', code: rowCode };
    });
    rows.forEach(function (row) {
      if (!row.ok || !row.listing) return;
      var key = row.listing.area + '|' + row.listing.brand;
      if (seen[key]) row.notes.push('같은 파일 ' + seen[key] + '행과 지역·브랜드가 같습니다.');
      else seen[key] = row.line;
      var dupExisting = state.listings.some(function (L) {
        return L.area === row.listing.area && L.brand === row.listing.brand;
      });
      if (dupExisting) row.notes.push('이미 등록된 점포와 지역·브랜드가 같습니다.');
    });

    state.bulk = { fileName: fileName, encoding: decoded.encoding, rows: rows };
    renderBulkPreview();
  }

  /* CSV 결과 요약 문구 — '신규 N건 · 업데이트 M건' */
  function bulkPlanLabel(rows) {
    var okRows = rows.filter(function (r) { return r.ok; });
    var newCount = okRows.filter(function (r) { return r.action !== 'update' && r.action !== 'update-new'; }).length;
    var updCount = okRows.filter(function (r) { return r.action === 'update'; }).length;
    return { newCount: newCount, updCount: updCount, label: '신규 ' + newCount + '건 · 업데이트 ' + updCount + '건' };
  }

  function renderBulkPreview() {
    var bulk = state.bulk;
    if (!bulk) return;
    var okRows = bulk.rows.filter(function (r) { return r.ok; });
    var badCount = bulk.rows.length - okRows.length;

    $('#bulkResult').hidden = false;
    $('#bulkTotalRows').textContent = String(bulk.rows.length);
    $('#bulkOkRows').textContent = String(okRows.length);
    $('#bulkErrRows').textContent = String(badCount);
    $('#bulkFileInfo').textContent = bulk.fileName + ' · ' + bulk.encoding + ' · ' + bulk.rows.length + '행';
    var plan = bulkPlanLabel(bulk.rows);
    var planEl = $('#bulkPlan');
    if (planEl) planEl.textContent = plan.label;

    $('#bulkRows').innerHTML = bulk.rows.map(function (r) {
      var note;
      if (r.errors.length) {
        note = '<span class="bulk-note err">' + r.errors.map(esc).join('<br />') + '</span>';
      } else if (r.notes.length) {
        note = '<span class="bulk-note">' + r.notes.map(esc).join('<br />') + '</span>';
      } else {
        note = '<span class="bulk-note">-</span>';
      }
      var badge = '<span class="status-badge error">오류</span>';
      if (r.ok) {
        if (r.action === 'update') badge = '<span class="status-badge sample">업데이트</span>';
        else if (r.action === 'update-new') badge = '<span class="status-badge sample">같은 파일 통합</span>';
        else badge = '<span class="status-badge live">신규</span>';
      }
      return '' +
        '<tr class="' + (r.ok ? '' : 'is-bad') + '">' +
          '<td data-label="행" class="bulk-no">' + r.line + '</td>' +
          '<td data-label="상태">' + badge + '</td>' +
          '<td data-label="고유번호" class="code-cell">' + esc(r.view.code || '-') + '</td>' +
          '<td data-label="지역">' + esc(r.view.area || '-') + '</td>' +
          '<td data-label="업종">' + esc(r.view.category || '-') + '</td>' +
          '<td data-label="브랜드">' + esc(r.view.brand || '-') + '</td>' +
          '<td data-label="매장 규모">' + esc(r.view.spec || '-') + '</td>' +
          '<td data-label="초기 인수" class="num">' + esc(r.view.cost || '-') + '</td>' +
          '<td data-label="월 매출" class="num">' + esc(r.view.sales || '-') + '</td>' +
          '<td data-label="예상 수익(만원)" class="num">' + esc(r.view.profit || '-') + '</td>' +
          '<td data-label="확인">' + note + '</td>' +
        '</tr>';
    }).join('');

    var btn = $('#btnBulkCommit');
    btn.disabled = okRows.length === 0;
    btn.textContent = okRows.length ? '일괄 등록하기 (' + okRows.length + '곳)' : '일괄 등록하기';
  }

  function commitBulk() {
    if (!state.bulk) return;
    var okRows = state.bulk.rows.filter(function (r) { return r.ok && r.listing; });
    if (!okRows.length) {
      showBulkError('등록할 수 있는 행이 없습니다. 오류 행을 고쳐 다시 올려 주세요.');
      return;
    }
    /* 최종관리자: 공개 문구 검사에 걸린 행이 있으면 한 번에 보여 주고 confirm */
    if (isMaster()) {
      var bulkWarn = [];
      okRows.forEach(function (r) {
        (r.publicIssues || []).forEach(function (it) {
          bulkWarn.push(r.line + '행 ' + publicIssueText(it));
        });
      });
      if (bulkWarn.length) {
        var bulkAsk = '공개 문구 자동 검사에서 ' + bulkWarn.length + '건이 걸렸습니다.\n\n• ' + bulkWarn.join('\n• ') +
          '\n\n확인을 누르면 이대로 일괄 등록하고, 취소하면 등록하지 않습니다.';
        if (!window.confirm(bulkAsk)) {
          showBulkError('일괄 등록을 취소했습니다. 위 공개 문구를 고친 뒤 CSV를 다시 올려 주세요.');
          return;
        }
      }
    }
    var stamp = Date.now().toString(36);
    var bulkMe = currentAccount();
    var bulkOwner = { id: (bulkMe && bulkMe.id) || DEFAULT_CONSULTANT_ID, name: (bulkMe && bulkMe.name) || '김현율' };
    var byId = {};
    state.listings.forEach(function (L) { byId[L.id] = L; });
    var fresh = [];
    var freshByCode = {};
    var touchedByCode = {};
    var added = 0, updated = 0;

    okRows.forEach(function (r) {
      var L = {};
      for (var k in r.listing) {
        if (Object.prototype.hasOwnProperty.call(r.listing, k)) L[k] = r.listing[k];
      }
      var base = r.targetId ? byId[r.targetId] : null;
      var keepCode = base ? codeOf(base) : String(r.listing.code || '');
      if (base) {
        /* 기존 AP-xxx 번호·상태·작성자·비공개 메모는 유지하고 내용·수치만 최신으로 업데이트 */
        L.id = base.id;
        L.code = keepCode;
        L.status = base.status === 'closed' ? 'closed' : (base.status || 'active');
        L.visible = base.visible !== false;
        L.registered_by = base.registered_by || '';
        L.private_deals = base.private_deals ? base.private_deals : [];
        L.consultant_id = base.consultant_id || bulkOwner.id;
        L.consultant_name = base.consultant_name || bulkOwner.name;
        L.updated_by = authorLabel();
        byId[base.id] = L;
        updated++;
      } else if (freshByCode[keepCode]) {
        /* 같은 파일 안에서 같은 지점명이 다시 나오면 나중 행 내용으로 합칩니다. */
        var idx = fresh.indexOf(freshByCode[keepCode]);
        L.id = freshByCode[keepCode].id;
        L.code = keepCode;
        L.consultant_id = bulkOwner.id;
        L.consultant_name = bulkOwner.name;
        L.registered_by = authorLabel();
        L.updated_by = authorLabel();
        L.private_deals = L.private_deals || [];
        fresh[idx] = L;
        freshByCode[keepCode] = L;
      } else {
        L.id = 'ap-' + stamp + '-' + pad2(fresh.length + 1);
        L.code = keepCode;
        L.consultant_id = bulkOwner.id;
        L.consultant_name = bulkOwner.name;
        L.registered_by = authorLabel();
        L.updated_by = authorLabel();
        L.private_deals = L.private_deals || [];
        fresh.push(L);
        freshByCode[keepCode] = L;
        added++;
      }
      if (r.branch) setBranch(keepCode, r.branch);
      touchedByCode[keepCode] = L;
    });

    state.listings = fresh.concat(state.listings.map(function (L) { return byId[L.id] || L; }));
    persist();
    renderStats();
    renderStores();
    closeBulk();
    /* 손님 사이트·모든 팀원 화면에도 같이 반영되도록 서버에 저장합니다. */
    var touched = Object.keys(touchedByCode).map(function (c) { return touchedByCode[c]; });
    pushListings(touched, 'CSV 일괄 등록');
    toast('신규 ' + added + '건 · 업데이트 ' + updated + '건을 반영했습니다. 손님 사이트와 팀원 화면에도 함께 반영됩니다.');
  }

  function initBulk() {
    var openBtn = $('#btnCsvBulk');
    if (!openBtn) return;
    openBtn.addEventListener('click', openBulk);
    $('#btnBulkClose').addEventListener('click', closeBulk);
    $('#btnCsvTemplate').addEventListener('click', downloadTemplate);

    var drop = $('#bulkDrop');
    var input = $('#bulkFile');
    drop.addEventListener('click', function () { input.click(); });
    drop.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); }
    });
    ['dragenter', 'dragover'].forEach(function (ev) {
      drop.addEventListener(ev, function (e) {
        e.preventDefault(); e.stopPropagation();
        drop.classList.add('is-over');
      });
    });
    ['dragleave', 'dragend'].forEach(function (ev) {
      drop.addEventListener(ev, function () { drop.classList.remove('is-over'); });
    });
    drop.addEventListener('drop', function (e) {
      e.preventDefault(); e.stopPropagation();
      drop.classList.remove('is-over');
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) handleCsvFile(f);
    });
    input.addEventListener('change', function () {
      var f = input.files && input.files[0];
      if (f) handleCsvFile(f);
      input.value = '';
    });
    document.addEventListener('dragover', function (e) {
      if (!$('#bulkPanel').hidden) e.preventDefault();
    });
    document.addEventListener('drop', function (e) {
      if (!$('#bulkPanel').hidden) e.preventDefault();
    });

    $('#btnBulkCommit').addEventListener('click', commitBulk);
    $('#btnBulkReset').addEventListener('click', function () { resetBulk(); input.click(); });
  }

  /* ---------------- 매장 DB 목록 (카드 · 필터) ---------------- */
  function statusBadge(L) {
    if (L.status === 'closed' || L.visible === false) return '<span class="status-badge closed">거래완료 · 비노출</span>';
    if (L.status === 'sample') return '<span class="status-badge sample">샘플 · 노출 중</span>';
    return '<span class="status-badge live">노출 중</span>';
  }

  /* 담당 컨설턴트 후보 — 등록된 계정(최종관리자 먼저) + 예전 매장에 남은 담당 이름 */
  function consultantOptions() {
    var out = [];
    readAccounts().forEach(function (a) {
      out.push({ id: a.id, name: a.name, role: normalizeRole(a.role) });
    });
    state.listings.forEach(function (L) {
      var c = consultantOf(L);
      if (!out.some(function (o) { return o.id === c.id; })) {
        out.push({ id: c.id, name: c.name, role: 'consultant' });
      }
    });
    out.sort(function (a, b) {
      var am = a.role === 'master' ? 0 : 1;
      var bm = b.role === 'master' ? 0 : 1;
      if (am !== bm) return am - bm;
      return String(a.name).localeCompare(String(b.name), 'ko');
    });
    return out;
  }

  function fillFilterSelect(sel, values, allLabel, current) {
    if (!sel) return;
    var html = ['<option value="">' + allLabel + '</option>'];
    values.forEach(function (v) {
      html.push('<option value="' + esc(v.value) + '">' + esc(v.label) + '</option>');
    });
    sel.innerHTML = html.join('');
    sel.value = values.some(function (v) { return v.value === current; }) ? current : '';
  }

  function renderStoreFilters() {
    var regions = ['서울', '경기', '인천', '대전', '충남', '기타'];
    state.listings.forEach(function (L) {
      var r = String(L.region || '').trim();
      if (r && regions.indexOf(r) === -1) regions.push(r);
    });
    if (state.storeFilters.region && regions.indexOf(state.storeFilters.region) === -1) state.storeFilters.region = '';
    fillFilterSelect($('#storeFilterRegion'), regions.map(function (r) { return { value: r, label: r }; }),
      '전체 지역', state.storeFilters.region);
    renderStoreRegionChips(regions);

    var cats = ['카페', '디저트', '음식점', '치킨', '기타'];
    state.listings.forEach(function (L) {
      var c = String(L.category || '').trim();
      if (c && cats.indexOf(c) === -1) cats.push(c);
    });
    if (state.storeFilters.category && cats.indexOf(state.storeFilters.category) === -1) state.storeFilters.category = '';
    fillFilterSelect($('#storeFilterCategory'), cats.map(function (c) { return { value: c, label: c }; }),
      '전체 업종', state.storeFilters.category);

    var owners = consultantOptions();
    if (state.storeFilters.consultant && !owners.some(function (o) { return o.id === state.storeFilters.consultant; })) {
      state.storeFilters.consultant = '';
    }
    fillFilterSelect($('#storeFilterConsultant'), owners.map(function (o) {
      return { value: o.id, label: consultantLabel(o.name) };
    }), '매장 전체', state.storeFilters.consultant);

    /* 상태 드롭다운(휴대폰)도 칩과 같은 상태를 보여 주도록 값을 맞춥니다. */
    var statusSel = $('#storeFilterStatus');
    if (statusSel) statusSel.value = state.storeFilters.status || '';

    renderStoreStatusChips();
    renderStoreOwnerChips();
  }

  /* 매장 DB 칩 건수 — 다른 조건(검색어·담당자·내 매물)은 그대로 두고
     그 칩만 골랐을 때 몇 곳인지 세어 칩 옆 숫자로 보여 줍니다. */
  function storeCountFor(patch) {
    var f = state.storeFilters;
    var prev = {};
    Object.keys(patch).forEach(function (k) { prev[k] = f[k]; f[k] = patch[k]; });
    var n = filteredListings().length;
    Object.keys(patch).forEach(function (k) { f[k] = prev[k]; });
    return n;
  }

  /* 매장 DB 지역 칩 — PC 원클릭(휴대폰은 같은 상태를 드롭다운이 보여 줍니다).
     같은 칩을 한 번 더 누르거나 전체를 누르면 풀립니다. */
  function renderStoreRegionChips(regions) {
    var box = $('#storeRegionChips');
    if (!box) return;
    var cur = String(state.storeFilters.region || '');
    var items = [{ value: '', label: '전체' }].concat((regions || []).map(function (r) {
      return { value: r, label: r };
    }));
    box.innerHTML = items.map(function (it) {
      var n = storeCountFor({ region: it.value });
      return '<button class="chip" type="button" data-store-region="' + esc(it.value) + '" aria-pressed="' +
        (cur === it.value ? 'true' : 'false') + '">' + esc(it.label) + ' <b>' + n + '</b></button>';
    }).join('');
    $all('[data-store-region]', box).forEach(function (b) {
      b.addEventListener('click', function () {
        var v = b.getAttribute('data-store-region') || '';
        state.storeFilters.region = (v && cur === v) ? '' : v;
        state.storeLimit = 0;
        renderStores();
      });
    });
  }

  /* 매장 DB 상태 칩 — 전체 · 노출 중 · 거래완료 · 비공개전용 */
  var STORE_STATUS_CHIPS = [
    { value: '', label: '전체' },
    { value: 'live', label: '노출 중' },
    { value: 'closed', label: '거래완료' },
    { value: 'private', label: '비공개전용' }
  ];
  function renderStoreStatusChips() {
    var box = $('#storeStatusChips');
    if (!box) return;
    var cur = String(state.storeFilters.status || '');
    box.innerHTML = STORE_STATUS_CHIPS.map(function (it) {
      var n = storeCountFor({ status: it.value });
      return '<button class="chip" type="button" data-store-status="' + esc(it.value) + '" aria-pressed="' +
        (cur === it.value ? 'true' : 'false') + '">' + esc(it.label) + ' <b>' + n + '</b></button>';
    }).join('');
    $all('[data-store-status]', box).forEach(function (b) {
      b.addEventListener('click', function () {
        var v = b.getAttribute('data-store-status') || '';
        state.storeFilters.status = (v && cur === v) ? '' : v;
        state.storeLimit = 0;
        renderStores();
      });
    });
  }

  /* 매장 DB 담당자 칩
     · 최종관리자: 전체 | 김현율 152 | 박상현 0 … (누구 매물인지 바로 걸러 보기)
     · 관리자·컨설턴트: 내 매물(기본) | 전체 매물 (남의 매물은 참고만, 수정·삭제는 잠금) */
  function renderStoreOwnerChips() {
    var box = $('#storeOwnerChips');
    if (!box) return;
    /* 칩 줄 라벨 — 최종관리자는 담당자별 칩, 그 외는 내 매물/전체 매물 전환이라 '보기' */
    var ownerRowEl = $('#storeOwnerRow');
    var ownerRowLabel = ownerRowEl ? ownerRowEl.querySelector('.store-chip-label') : null;
    if (ownerRowLabel) ownerRowLabel.textContent = isMaster() ? '담당자' : '보기';
    var me = currentAccount() || {};
    var meId = String(me.id || '').toLowerCase();
    var mineCount = state.listings.filter(function (L) {
      return String(consultantOf(L).id).toLowerCase() === meId;
    }).length;
    var items = [];
    if (!isMaster()) {
      var mineView = state.storeFilters.mine !== false;
      items = [
        { key: 'mine', label: '내 매물', n: mineCount },
        { key: 'all', label: '전체 매물', n: state.listings.length }
      ];
      box.hidden = false;
      box.innerHTML = items.map(function (it) {
        var on = (it.key === 'mine') === mineView;
        return '<button class="chip" type="button" data-store-owner="' + it.key + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
          esc(it.label) + ' <b>' + it.n + '</b></button>';
      }).join('');
      $all('[data-store-owner]', box).forEach(function (b) {
        b.addEventListener('click', function () {
          state.storeFilters.mine = b.getAttribute('data-store-owner') === 'mine';
          if (state.storeFilters.mine) state.storeFilters.consultant = '';
          state.storeLimit = 0;
          renderStores();
        });
      });
      return;
    }
    /* 최종관리자 — 계정별 건수 (계정이 아닌 담당 이름도 함께) */
    var counts = {};
    state.listings.forEach(function (L) {
      var id = String(consultantOf(L).id).toLowerCase();
      counts[id] = (counts[id] || 0) + 1;
    });
    var owners = consultantOptions();
    owners.forEach(function (o) {
      var id = String(o.id).toLowerCase();
      items.push({ key: id, label: consultantLabel(o.name).replace(/\s*컨설턴트$/, ''), n: counts[id] || 0 });
    });
    Object.keys(counts).forEach(function (id) {
      if (owners.some(function (o) { return String(o.id).toLowerCase() === id; })) return;
      items.push({ key: id, label: id, n: counts[id] });
    });
    var cur = String(state.storeFilters.consultant || '').toLowerCase();
    box.hidden = false;
    box.innerHTML =
      '<button class="chip" type="button" data-store-owner="" aria-pressed="' + (cur ? 'false' : 'true') + '">전체 <b>' + state.listings.length + '</b></button>' +
      items.map(function (it) {
        return '<button class="chip" type="button" data-store-owner="' + esc(it.key) + '" aria-pressed="' + (cur === it.key ? 'true' : 'false') + '">' +
          esc(it.label) + ' <b>' + it.n + '</b></button>';
      }).join('');
    $all('[data-store-owner]', box).forEach(function (b) {
      b.addEventListener('click', function () {
        state.storeFilters.consultant = b.getAttribute('data-store-owner') || '';
        state.storeFilters.mine = null;
        state.storeLimit = 0;
        renderStores();
      });
    });
  }

  function filteredListings() {
    var f = state.storeFilters;
    var q = String(f.q || '').toLowerCase();
    var meId = String((currentAccount() || {}).id || '').toLowerCase();
    var mineView = !isMaster() && f.mine !== false;
    return state.listings.filter(function (L) {
      if (f.region && String(L.region || '') !== f.region) return false;
      if (f.category && String(L.category || '') !== f.category) return false;
      var closed = L.status === 'closed' || L.visible === false;
      if (f.status === 'live' && closed) return false;
      if (f.status === 'closed' && !closed) return false;
      if (f.status === 'private' && !L.private_only) return false;
      var owner = consultantOf(L);
      if (f.consultant && owner.id !== f.consultant) return false;
      /* 관리자·컨설턴트는 기본으로 내 담당 매물만 — 전체 매물은 칩으로 전환 */
      if (mineView && String(owner.id).toLowerCase() !== meId) return false;
      if (q) {
        var hay = [codeOf(L), L.area, L.brand, L.category, L.district, L.area_note, branchOf(L), owner.name]
          .join(' ').toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function storeCardHTML(L) {
    var closed = L.status === 'closed' || L.visible === false;
    var code = codeOf(L);
    var branch = branchOf(L);
    var owner = consultantOf(L);
    /* 본인 담당 매장만 수정·삭제·상태변경 — 최종관리자는 전체 가능 */
    var meId = (currentAccount() && currentAccount().id) || '';
    var mine = isMaster() || String(owner.id).toLowerCase() === String(meId).toLowerCase();
    var cost = (L.initial_cost && L.initial_cost.label) || '-';
    var sales = String((L.monthly_sales && L.monthly_sales.label) || '').replace(/^월 평균\s*/, '') || '-';
    var profitRaw = (L.profit && (L.profit.label || L.profit.avg_manwon)) || '';
    var profit = profitRaw
      ? (String(L.profit.label || '').replace(/^월 약\s*/, '') || (comma(L.profit.avg_manwon) + '만 원'))
      : '-';
    var by = (L.registered_by || L.updated_by)
      ? '등록 ' + (L.registered_by || '-') + (L.updated_by && L.updated_by !== L.registered_by ? ' · 수정 ' + L.updated_by : '')
      : '';
    /* changupdv 원가·매물번호 — 관리자 로그인 때 받은 비공개 값(손님 화면에는 없음). */
    var info = branchInfoOf(code);
    var costBits = [];
    if (info && info.lnd_seq) costBits.push('매물번호 ' + esc(info.lnd_seq));
    if (info && info.orig_premium) costBits.push('원가 ' + wonLabel(info.orig_premium));
    if (info && info.up_premium && info.up_premium !== info.orig_premium) costBits.push('게시 ' + wonLabel(info.up_premium));
    var costLine = costBits.length ? '창업물건 참고 · ' + costBits.join(' · ') : '';
    return '' +
      '<article class="store-card' + (closed ? ' is-closed' : '') + '" data-code="' + esc(code) + '" data-id="' + esc(L.id) + '" data-consultant="' + esc(owner.id) + '">' +
        '<div class="store-card-head">' +
          '<div class="store-card-title">' +
            '<span class="store-code">No. ' + esc(code || '-') + '</span>' +
            '<h3>' + esc(L.brand || '(브랜드 미정)') + '</h3>' +
            (branch ? '<span class="branch-badge" title="관리자 전용 비공개 지점명 — 손님 화면에는 보이지 않습니다">[' + esc(branch) + ']</span>' : '') +
          '</div>' +
          '<div class="store-card-state">' + statusBadge(L) +
            (L.private_only ? ' <span class="status-badge sample">비공개전용</span>' : '') + '</div>' +
        '</div>' +
        '<p class="store-public"><span>고객 노출</span>' + esc(L.area || '-') + '</p>' +
        '<p class="store-note">' + esc([L.category, L.store_spec, L.area_note].filter(Boolean).join(' · ')) + '</p>' +
        '<dl class="store-figures">' +
          '<div><span>초기 인수</span><b>' + esc(cost) + '</b></div>' +
          '<div><span>월 매출</span><b>' + esc(sales) + '</b></div>' +
          '<div><span>예상 수익</span><b>' + esc(profit) + '</b></div>' +
          '<div><span>담당 컨설턴트</span><b class="store-owner">' + esc(consultantLabel(owner.name)) + '</b></div>' +
        '</dl>' +
        (by ? '<p class="store-by">' + esc(by) + '</p>' : '') +
        (costLine ? '<p class="store-source" title="관리자 전용 참고값 — 손님 화면에는 보이지 않습니다">' + costLine + '</p>' : '') +
        '<div class="store-card-foot">' +
          '<select class="store-status" data-status aria-label="' + esc((L.brand || '') + ' 노출 상태') + '"' + (mine ? '' : ' disabled') + '>' +
            '<option value="live"' + (closed ? '' : ' selected') + '>노출 중</option>' +
            '<option value="closed"' + (closed ? ' selected' : '') + '>거래완료 · 비노출</option>' +
          '</select>' +
          '<div class="row-actions">' +
            (state.wl.loaded && state.wl.customers.length
              ? '<button type="button" class="card wl-mini" data-wl-match="' + esc(L.id) + '" aria-label="' + esc((L.brand || '') + ' 대기 손님 매칭') + '">손님 ' + (state.wl.counts[L.id] || 0) + '</button>'
              : '') +
            '<button type="button" class="card" data-card="' + esc(L.id) + '" aria-label="' + esc((L.brand || '') + ' 물건카드 보기·첨부') + '">물건카드</button>' +
            (mine
              ? '<button type="button" class="gold" data-edit="' + esc(L.id) + '">수정</button>' +
                '<button type="button" class="danger" data-del="' + esc(L.id) + '">삭제</button>'
              : '<span class="status-badge closed" title="담당자(' + esc(owner.name) + ')만 수정·삭제할 수 있습니다">🔒 담당자만</span>') +
          '</div>' +
        '</div>' +
      '</article>';
  }

  /* 공개 JSON 에 없는 보증금·실평수·층수·지출을 비공개 API 에서 받아
     아직 비어 있는 칸만 채웁니다. 기기에 저장해 둔 값은 덮어쓰지 않습니다. */
  function hydrateListingDetails() {
    var cfg = cardConfig();
    if (!cfg.secret || state._detailsHydrated) return Promise.resolve(false);
    return fetch(DETAIL_ENDPOINT_DEFAULT, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'getListingDetails', all: 1, key: cfg.secret })
    }).then(function (res) { return res.text(); }).then(function (t) {
      var j = safeParse(t);
      if (!j || !j.ok || !j.details) return false;
      var filled = 0;
      (state.listings || []).forEach(function (L) {
        var d = j.details[String(L.code || '').toUpperCase()];
        if (!d) return;
        if (!L.store_spec && d.store_spec) L.store_spec = d.store_spec;
        if (!L.store_floor && d.store_floor) L.store_floor = d.store_floor;
        if ((L.store_pyeong === undefined || L.store_pyeong === null || L.store_pyeong === '') && d.store_pyeong != null) {
          L.store_pyeong = d.store_pyeong;
        }
        var items = (L.initial_cost && L.initial_cost.items) || [];
        var hasDeposit = items.some(function (it) {
          var lb = String((it && it.label) || '');
          return lb.indexOf('보증금') >= 0 || lb.indexOf('예치금') >= 0;
        });
        if (!hasDeposit && d.initial_cost_full && (d.initial_cost_full.items || []).length) {
          L.initial_cost = {
            total_manwon: d.initial_cost_full.total_manwon,
            label: d.initial_cost_full.label,
            items: d.initial_cost_full.items
          };
        }
        if ((!L.expenses || !L.expenses.length) && d.expenses && d.expenses.length) {
          L.expenses = d.expenses;
        }
        filled += 1;
      });
      state._detailsHydrated = true;
      if (filled) renderStores();
      return true;
    }).catch(function () { return false; });
  }

  function renderStores() {
    var wrap = $('#storeCards');
    if (!wrap) return;
    renderStoreFilters();
    var list = filteredListings();
    var label = $('#storeCountLabel');
    var mineView = !isMaster() && state.storeFilters.mine !== false;
    if (label) {
      label.textContent = mineView
        ? '(내 매물 ' + list.length + '곳 / 전체 ' + state.listings.length + '곳)'
        : '(' + list.length + '곳 / 전체 ' + state.listings.length + '곳)';
    }
    var empty = $('#storeEmpty');
    if (empty) {
      empty.hidden = list.length > 0;
      if (!empty.hidden) {
        empty.innerHTML = mineView
          ? '<strong>내 담당 매물이 아직 없습니다</strong>' +
            '<p>위의 <b>전체 매물</b> 칩을 누르면 다른 담당자의 매장도 참고할 수 있습니다(수정·삭제는 담당자만). ' +
            '<b>+ 새 매장 등록</b>으로 첫 매장을 올려 보세요.</p>'
          : '<strong>조건에 맞는 매장이 없습니다</strong><p>검색어나 필터를 비우면 전체 매장이 다시 보입니다.</p>';
      }
    }
    /* 2026-12-31 — 전량 렌더 대신 초기 일부(모바일 20·PC 50건)만 그리고 '더보기'로 늘립니다.
       1,328건 전량 렌더 시 모바일 DOM 노드 42,340개 → 초기 20건이면 ~3,000개. */
    var page = listPageSize();
    var limit = state.storeLimit > 0 ? state.storeLimit : page;
    var shown = list.length > limit ? list.slice(0, limit) : list;
    wrap.innerHTML = shown.map(storeCardHTML).join('') +
      (list.length > shown.length
        ? '<div class="admin-more"><button type="button" class="btn btn-quiet" id="storeMoreBtn">더보기 (' + shown.length + ' / ' + list.length + '곳)</button></div>'
        : '');
    bindStoreCardActions(wrap);
    var moreBtn = $('#storeMoreBtn', wrap);
    if (moreBtn) moreBtn.addEventListener('click', function () {
      state.storeLimit = (state.storeLimit > 0 ? state.storeLimit : page) + page;
      renderStores();
    });
  }

  function bindStoreCardActions(wrap) {
    $all('[data-wl-match]', wrap).forEach(function (b) {
      b.addEventListener('click', function () { wlOpenForListing(b.getAttribute('data-wl-match')); });
    });
    $all('[data-card]', wrap).forEach(function (b) {
      b.addEventListener('click', function () {
        var L = findListing(b.getAttribute('data-card'));
        if (L) openCardModal(L);
      });
    });
    $all('[data-edit]', wrap).forEach(function (b) {
      b.addEventListener('click', function () {
        var L = findListing(b.getAttribute('data-edit'));
        if (!L) return;
        if (!canEditListing(L)) { toast('담당자만 수정할 수 있습니다. (담당: ' + consultantLabel(consultantOf(L).name) + ')'); return; }
        openForm(L);
      });
    });
    $all('[data-del]', wrap).forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-del');
        var L = findListing(id);
        if (!L) return;
        if (!canEditListing(L)) { toast('담당자만 삭제할 수 있습니다. (담당: ' + consultantLabel(consultantOf(L).name) + ')'); return; }
        if (!window.confirm('"' + L.area + ' ' + L.brand + '" 매장을 목록에서 삭제할까요?\n삭제 후에는 되돌릴 수 없습니다.')) return;
        state.listings = state.listings.filter(function (x) { return x.id !== id; });
        persist();
        renderStats();
        renderStores();
        /* 손님 사이트·모든 팀원 화면에서도 같이 빠지도록 서버에 알립니다. */
        pushDelete(L);
        toast('매장을 삭제했습니다.');
      });
    });
    $all('[data-status]', wrap).forEach(function (sel) {
      sel.addEventListener('change', function () {
        var card = sel.closest('.store-card');
        var id = card ? card.getAttribute('data-id') : '';
        var L = findListing(id);
        if (!L) return;
        if (!canEditListing(L)) {
          toast('담당자만 노출 상태를 바꿀 수 있습니다.');
          renderStores();
          return;
        }
        if (sel.value === 'closed') {
          L.status_prev = L.status;
          L.status = 'closed';
          L.visible = false;
          toast('거래완료로 돌렸습니다. 사이트 목록에서 감춰집니다.');
        } else {
          L.status = L.status_prev || 'live';
          L.visible = true;
          delete L.status_prev;
          toast('거래완료를 해제했습니다. 사이트에 다시 노출됩니다.');
        }
        persist();
        renderStats();
        renderStores();
        /* 사이트·다른 팀원 화면에도 같은 상태로 바뀌게 서버에 저장합니다. */
        pushListings([L], '거래완료·노출 상태');
      });
    });
  }

  function initStoreFilters() {
    var search = $('#storeSearch');
    var searchTimer = null;
    if (search) search.addEventListener('input', function () {
      /* 2026-12-31 — 입력할 때마다 전체 재렌더하지 않고 200ms 디바운스 후 한 번만 그립니다. */
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () {
        state.storeFilters.q = String(search.value || '').trim();
        state.storeLimit = 0;
        renderStores();
      }, SEARCH_DEBOUNCE_MS);
    });
    [['#storeFilterRegion', 'region'], ['#storeFilterCategory', 'category'],
      ['#storeFilterStatus', 'status'], ['#storeFilterConsultant', 'consultant']]
      .forEach(function (pair) {
        var el = $(pair[0]);
        if (!el) return;
        el.addEventListener('change', function () {
          state.storeFilters[pair[1]] = el.value;
          state.storeLimit = 0;
          renderStores();
        });
      });
    var reset = $('#storeFilterReset');
    if (reset) reset.addEventListener('click', function () {
      state.storeFilters = { q: '', region: '', category: '', status: '', consultant: '', mine: null };
      state.storeLimit = 0;
      if (search) search.value = '';
      renderStores();
    });
  }

  /* 텔레그램에서 연 admin.html?id=AP-005 — 해당 카드로 스크롤하고 잠시 강조합니다. */
  function parseDeepCode() {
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
    return raw ? (normalizeCode(raw) || '') : '';
  }

  function focusStoreByCode(code) {
    if (!code) return;
    selectTab(0);
    var wrap = $('#storeCards');
    if (!wrap) return;
    var card = $('.store-card[data-code="' + code + '"]', wrap);
    if (!card) {
      /* 필터에 가려져 있으면 필터를 풀고 다시 찾습니다. */
      state.storeFilters = { q: '', region: '', category: '', status: '', consultant: '' };
      state.storeLimit = 0;
      var searchEl = $('#storeSearch');
      if (searchEl) searchEl.value = '';
      renderStores();
      card = $('.store-card[data-code="' + code + '"]', wrap);
    }
    if (!card) {
      /* 2026-12-31 — 초기 목록(모바일 20·PC 50건) 뒤에 있는 매장이면 그 위치까지 펼쳐서 찾습니다. */
      var allNow = filteredListings();
      for (var fi = 0; fi < allNow.length; fi++) {
        if (codeOf(allNow[fi]) === code) {
          var fpage = listPageSize();
          state.storeLimit = Math.ceil((fi + 1) / fpage) * fpage;
          renderStores();
          card = $('.store-card[data-code="' + code + '"]', wrap);
          break;
        }
      }
    }
    if (!card) {
      toast(code + ' 매장을 이 브라우저에서 찾지 못했습니다. 매장 DB에서 번호로 검색해 주세요.');
      var search = $('#storeSearch');
      if (search) { search.value = code; state.storeFilters.q = code; state.storeLimit = 0; renderStores(); }
      return;
    }
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    card.classList.add('is-focus');
    setTimeout(function () { card.classList.remove('is-focus'); }, 8000);
    toast('알림에서 연 ' + code + ' 매장입니다.');
  }

  /* ---------------- 손님 DB ---------------- */
  /* 지운 접수 번호 목록 — 이 기기의 단일 접수(apPartnerLead)·다른 탭의 옛 목록에서
     같은 접수가 다시 올라오지 않게 막습니다. */
  function leadDeletedIds() {
    var ids = safeParse(readStore(LEAD_DELETED_KEY));
    return (ids instanceof Array) ? ids.map(String) : [];
  }

  /* 손님 문의의 담당자 — 서버가 매긴 owner_id, 없으면 공통 문의(현율님)로 봅니다. */
  function ownerOfLead(L) {
    return String((L && (L.owner_id || L.consultant_id)) || DEFAULT_CONSULTANT_ID).toLowerCase();
  }

  /* 담당자 이름만 — 담당자 칩에 표시 */
  function ownerName(rec) {
    var id = ownerOfLead(rec);
    var list = readAccounts();
    for (var i = 0; i < list.length; i++) { if (String(list[i].id).toLowerCase() === id) return list[i].name; }
    return String((rec && rec.owner_name) || (id === DEFAULT_CONSULTANT_ID ? '김현율' : id));
  }

  /* 담당자 칩(전체 / 이름 …) 그리기 — 최종관리자만 */
  function renderOwnerChips(box, records, current, onPick) {
    if (!box) return;
    if (!isMaster()) { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    var counts = {};
    (records || []).forEach(function (r) {
      var id = ownerOfLead(r);
      counts[id] = (counts[id] || 0) + 1;
    });
    var ids = Object.keys(counts).sort();
    if (current && ids.indexOf(current) === -1) current = '';
    var items = [{ id: '', label: '전체', n: (records || []).length }].concat(ids.map(function (id) {
      var rec = (records || []).filter(function (r) { return ownerOfLead(r) === id; })[0];
      return { id: id, label: ownerName(rec), n: counts[id] };
    }));
    box.innerHTML = items.map(function (it) {
      return '<button class="chip" type="button" data-owner-chip="' + esc(it.id) + '" aria-pressed="' + (current === it.id ? 'true' : 'false') + '">' +
        esc(it.label) + ' <b>' + it.n + '</b></button>';
    }).join('');
    $all('[data-owner-chip]', box).forEach(function (b) {
      if (b.dataset.bound) return;
      b.dataset.bound = '1';
      b.addEventListener('click', function () { onPick(b.getAttribute('data-owner-chip')); });
    });
  }

  /* 담당자 표시 — '김현율 (hyunyul89)' */
  function ownerBadge(L) {
    var id = ownerOfLead(L);
    var acc = null;
    var list = readAccounts();
    for (var i = 0; i < list.length; i++) { if (String(list[i].id).toLowerCase() === id) { acc = list[i]; break; } }
    var name = String((L && L.owner_name) || (acc && acc.name) || (id === DEFAULT_CONSULTANT_ID ? '김현율' : id));
    return name + ' (' + id + ')';
  }

  /* 비공개 Drive 접수 → 손님 DB 표 행 모양으로 */
  function leadViewFromDrive(d) {
    return {
      lead_id: String(d.lead_id || ''),
      submitted_at: String(d.submitted_at || ''),
      source: String(d.source || 'site'),
      criteria: {
        category: (d.category_list || []).slice(0, 4),
        brand_text: d.brand_text || '',
        area: (d.region_list && d.region_list.length ? d.region_list : (d.region ? [d.region] : [])),
        budget: d.budget || ''
      },
      contact: { phone: String(d.phone || '') },
      store_codes: d.store_codes || [],
      stores: d.stores || [],
      owner_id: String(d.owner_id || ''),
      owner_name: String(d.owner_name || ''),
      status: String(d.status || 'new'),
      _drive: true
    };
  }

  function loadLeads() {
    var all = [];
    var fromDrive = !!(state.wl && state.wl.loaded && state.wl.leads instanceof Array);
    if (fromDrive) {
      all = state.wl.leads.map(leadViewFromDrive);
    } else {
      var local = safeParse(readStore(LEAD_ALL_KEY));
      if (!(local instanceof Array)) local = [];
      var one = safeParse(readStore(LEAD_ONE_KEY));
      if (one && one.contact && one.contact.phone) {
        var dup = local.some(function (x) { return x && x.lead_id === one.lead_id; });
        if (!dup) local = [one].concat(local);
      }
      all = local;
    }
    var gone = leadDeletedIds();
    all = all.filter(function (x) { return x && x.contact && x.contact.phone; });
    if (gone.length) all = all.filter(function (x) { return gone.indexOf(String(x.lead_id)) === -1; });
    /* 최종관리자가 아니면 내 담당 문의만 (서버가 이미 걸러 주지만, 이 기기에 남은 옛 목록도 같은 규칙으로) */
    if (!isMaster()) {
      var meId = String((currentAccount() || {}).id || '').toLowerCase();
      all = all.filter(function (L) { return ownerOfLead(L) === meId; });
    }
    all.sort(function (a, b) { return String(b.submitted_at || '').localeCompare(String(a.submitted_at || '')); });
    var map = safeParse(readStore(LEAD_STATUS_KEY));
    state.leadStatus = (map && typeof map === 'object') ? map : {};
    state.leads = all;
  }

  function saveLeadStatus() {
    writeStore(LEAD_STATUS_KEY, JSON.stringify(state.leadStatus));
  }

  function leadStatusOf(L) { return state.leadStatus[L.lead_id] || 'new'; }

  /* stores 항목은 문자열('지역 브랜드')과 객체({area, brand}) 둘 다 올 수 있습니다. */
  function storeNameOf(s) {
    if (!s) return '';
    if (typeof s === 'string') {
      /* 텔레그램 알림용으로 붙은 링크 '(https://…/?id=AP-005)' 는 CSV·화면에서 띄어 냅니다. */
      return s.replace(/\s*\(https?:\/\/[^)]*\)\s*$/, '').trim();
    }
    return ((s.area || '') + ' ' + (s.brand || '')).trim();
  }

  function renderLeads() {
    loadLeads();
    var body = $('#leadRows');
    var empty = $('#leadEmpty');
    var wrap = $('#leadTableWrap');
    if (!body) return;

    var counts = { all: state.leads.length, new: 0, done: 0 };
    state.leads.forEach(function (L) {
      var s = leadStatusOf(L);
      counts[s === 'done' ? 'done' : 'new'] += 1;
    });
    $all('#leadFilters .chip').forEach(function (chip) {
      var key = chip.getAttribute('data-filter');
      chip.setAttribute('aria-pressed', state.leadFilter === key ? 'true' : 'false');
      var b = chip.querySelector('b');
      if (b) b.textContent = String(counts[key] || 0);
    });

    /* 담당자별 원클릭 칩 — 최종관리자가 전체 문의를 담당자별로 나눠 볼 때 사용합니다. */
    renderOwnerChips($('#leadOwnerChips'), state.leads, state.leadOwner || '', function (id) {
      state.leadOwner = id || '';
      renderLeads();
    });

    var list = state.leads.filter(function (L) {
      if (state.leadFilter !== 'all' && leadStatusOf(L) !== state.leadFilter) return false;
      if (state.leadOwner && ownerOfLead(L) !== state.leadOwner) return false;
      return true;
    });

    if (!state.leads.length) {
      wrap.hidden = true;
      empty.hidden = false;
      renderStats();
      return;
    }
    wrap.hidden = false;
    empty.hidden = list.length !== 0 ? true : false;
    if (!list.length) empty.hidden = false;

    body.innerHTML = list.map(function (L) {
      var c = L.criteria || {};
      var brandText = [(c.category || []).join(', '), c.brand_text].filter(Boolean).join(' · ') || '-';
      var sourceLabel = L.source === 'detail' ? '상세 보기'
        : L.source === 'store_detail' ? '상세 상담'
        : L.source === 'matching' ? 'AI 매칭'
        : L.source === 'compare' ? '비교 상담'
        : L.source === 'brand' ? '브랜드관 내역서'
        : L.source === 'alert' ? '급매 알림' : '사이트';
      var storeLine = L.store ? (L.store.area + ' · ' + L.store.brand)
        : (L.stores && L.stores.length ? L.stores.map(storeNameOf).join(' / ') : '');
      var st = leadStatusOf(L);
      return '' +
        '<tr data-lead="' + esc(L.lead_id) + '">' +
          '<td data-label="접수"><div class="cell-main"><b>' + esc(kst(L.submitted_at, true)) + '</b>' +
            '<span class="lead-detail-sub" title="' + esc(L.lead_id) + '">' + esc(displayReceiptNo(L.lead_id)) + '</span></div></td>' +
          '<td data-label="담당"><span class="lead-owner-badge" title="누구에게 들어온 문의인지">담당 ' + esc(ownerBadge(L)) + '</span></td>' +
          '<td data-label="업종·브랜드"><div class="cell-main"><b>' + esc(brandText) + '</b>' +
            (storeLine ? '<span>' + esc(storeLine) + '</span>' : '') + '</div></td>' +
          '<td data-label="지역">' + esc((c.area || []).join(', ') || '-') + '</td>' +
          '<td data-label="예산">' + esc(c.budget || '-') + '</td>' +
          '<td data-label="연락처" class="phone">' + esc(L.contact.phone) + '</td>' +
          '<td data-label="유입">' + esc(sourceLabel) + '</td>' +
          '<td data-label="상태"><select data-status="' + esc(L.lead_id) + '" class="' + (st === 'done' ? 'done' : '') + '">' +
            '<option value="new"' + (st !== 'done' ? ' selected' : '') + '>신규</option>' +
            '<option value="done"' + (st === 'done' ? ' selected' : '') + '>상담완료</option>' +
          '</select></td>' +
          '<td data-label="삭제" class="cell-del"><button type="button" class="lead-del" data-lead-del="' + esc(L.lead_id) + '" title="' + esc(displayReceiptNo(L.lead_id)) + ' 접수 삭제">삭제</button></td>' +
        '</tr>';
    }).join('');

    $all('[data-status]', body).forEach(function (sel) {
      sel.addEventListener('change', function () {
        var id = sel.getAttribute('data-status');
        state.leadStatus[id] = sel.value;
        sel.classList.toggle('done', sel.value === 'done');
        saveLeadStatus();
        var target = null;
        state.leads.forEach(function (L) { if (L && L.lead_id === id) target = L; });
        if (target && target._drive) {
          /* 비공개 Drive 접수라 상담 상태도 서버에 함께 저장합니다. */
          adminApi('saveLeads', { leads: [{ lead_id: id, status: sel.value }] }).then(function (r) {
            if (r && r.ok) toast(sel.value === 'done' ? '상담완료로 저장했습니다.' : '신규로 저장했습니다.');
            else toast('이 화면에만 반영했습니다. 서버 저장은 다시 시도해 주세요.');
          });
        } else {
          toast(sel.value === 'done' ? '상담완료로 표시했습니다.' : '신규로 되돌렸습니다.');
        }
        renderStats();
        renderLeads();
      });
    });

    $all('[data-lead-del]', body).forEach(function (btn) {
      btn.addEventListener('click', function () { deleteLead(btn.getAttribute('data-lead-del')); });
    });

    renderStats();
  }

  /* 접수 1건 삭제 — 이 브라우저 목록에서 지우고, 비공개 Drive 원본이 있으면 함께 지웁니다.
     지운 번호는 LEAD_DELETED_KEY에 남겨 단일 접수(apPartnerLead)로 다시 올라오지 않게 합니다. */
  function deleteLead(id) {
    id = String(id || '');
    if (!id) return;
    var target = null;
    state.leads.forEach(function (L) { if (L && L.lead_id === id) target = L; });
    if (target && !isMaster() && ownerOfLead(target) !== String((currentAccount() || {}).id || '').toLowerCase()) {
      toast('본인 담당 문의만 삭제할 수 있습니다.');
      return;
    }
    var phone = (target && target.contact && target.contact.phone) || '';
    var head = displayReceiptNo(id) + (phone ? ' · ' + phone : '');
    if (!window.confirm('"' + head + '" 접수를 삭제할까요?\n삭제 후에는 되돌릴 수 없습니다.')) return;

    var all = safeParse(readStore(LEAD_ALL_KEY));
    all = (all instanceof Array) ? all.filter(function (x) { return !x || String(x.lead_id) !== id; }) : [];
    writeStore(LEAD_ALL_KEY, JSON.stringify(all));
    var gone = leadDeletedIds();
    if (gone.indexOf(id) === -1) {
      gone.push(id);
      writeStore(LEAD_DELETED_KEY, JSON.stringify(gone.slice(-500)));
    }
    delete state.leadStatus[id];
    saveLeadStatus();
    state.leads = state.leads.filter(function (L) { return !L || String(L.lead_id) !== id; });

    /* 대기 손님 탭의 접수 목록에 같은 번호가 있으면 함께 지웁니다. */
    if (state.wl && state.wl.leads instanceof Array) {
      var before = state.wl.leads.length;
      state.wl.leads = state.wl.leads.filter(function (x) { return !x || String(x.lead_id) !== id; });
      if (state.wl.leads.length !== before) {
        wlCache();
        wlRenderLeads();
      }
    }

    renderLeads();
    renderStats();

    /* 비공개 Drive 접수 원본도 지웁니다(연동 키·세션 토큰이 있을 때만 시도). */
    if (!cardConfig().secret && !sessionToken()) {
      toast('접수를 삭제했습니다.');
      return;
    }
    wlPost({ action: 'deleteLead', lead_id: id }).then(function (r) {
      if (r && r.ok) toast('접수를 삭제했습니다.');
      else toast('이 화면에서 지웠습니다. 비공개 Drive 원본은 [대기 손님] 탭의 접수 삭제로 지워 주세요.');
    });
  }

  function initLeadFilters() {
    $all('#leadFilters .chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        state.leadFilter = chip.getAttribute('data-filter') || 'all';
        renderLeads();
      });
    });

    var csv = $('#btnCsv');
    if (csv) csv.addEventListener('click', downloadCsv);
  }

  /* ---------------- 양도 의뢰 ----------------
     접수 원본은 사이트 → Apps Script → 비공개 Drive(ap-waitlist-sells.json)에 모입니다.
     이 화면은 getSell 로 Drive의 **모든** 접수를 받아 오고, Drive에 닿지 못할 때만
     이 브라우저에 남은 사본을 보여 줍니다. */
  function sellNum(v) {
    if (v === null || v === undefined || v === '') return null;
    var n = Number(String(v).replace(/[^0-9.\-]/g, ''));
    return isFinite(n) ? n : null;
  }

  function sellStr(v) { return String(v == null ? '' : v).trim(); }

  /* 사이트 원본(localStorage, camel)과 Drive 기록(snake_case)을 같은 모양으로 맞춥니다. */
  function sellNormalize(R) {
    if (!R || typeof R !== 'object') return null;
    var c = R.contact || {};
    var id = sellStr(R.sell_id || R.request_id || R.lead_id || '');
    var rec = {
      id: id,
      submitted_at: sellStr(R.submitted_at),
      source: sellStr(R.source || 'sell'),
      form_version: sellStr(R.form_version),
      owner: sellStr(R.owner_name || R.name),
      brand: sellStr(R.brand),
      area: sellStr(R.area || R.region),
      phone: sellStr(R.phone || c.phone),
      sales: sellNum(R.monthly_sales_manwon),
      deposit: sellNum(R.deposit_manwon),
      rent: sellNum(R.rent_manwon),
      maintenance: sellNum(R.maintenance_manwon),
      premium: sellNum(R.premium_manwon),
      profit: sellNum(R.profit_manwon),
      labor: sellNum(R.labor_manwon),
      material: sellNum(R.material_pct),
      utility: sellNum(R.utility_manwon),
      delivery: sellNum(R.delivery_manwon),
      etcCost: sellNum(R.etc_manwon),
      pyeong: sellNum(R.store_pyeong),
      floor: sellStr(R.store_floor),
      openYm: sellStr(R.open_ym),
      hours: sellStr(R.business_hours),
      lease: sellStr(R.lease_term),
      vat: sellStr(R.vat),
      parking: sellStr(R.parking),
      facility: sellStr(R.facility_state),
      recentSales: sellStr(R.monthly_sales_recent),
      reason: sellStr(R.sell_reason),
      when: sellStr(R.sell_when),
      note: sellStr(R.facility_note || R.memo),
      detail_text: sellStr(R.detail_text),
      status: sellStr(R.status || 'new') || 'new'
    };
    if (!rec.phone) return null;              // 연락처 없는 기록은 상담에 쓸 수 없어 건너뜁니다
    return rec;
  }

  function sellSort(list) {
    return list.sort(function (a, b) {
      return String(b.submitted_at || '').localeCompare(String(a.submitted_at || ''));
    });
  }

  /* 양도 의뢰 처리 상태 — Drive 기록의 status(done)와 이 기기에서 누른 '처리 완료'를 함께 봅니다.
     Drive는 기기마다 같은 파일을 보므로, 현장에서 바로 완료로 넘길 수 있게 이 기기에도 남깁니다. */
  var SELL_DONE_KEY = 'apSellDoneIds';

  function sellDoneIds() {
    var a = safeParse(readStore(SELL_DONE_KEY));
    return (a instanceof Array) ? a.map(String) : [];
  }

  function sellStatusOf(R) {
    if (!R || !R.id) return 'new';
    if (sellDoneIds().indexOf(String(R.id)) !== -1) return 'done';
    return R.status === 'done' ? 'done' : 'new';
  }

  function sellSetDone(id, done) {
    id = String(id || '');
    if (!id) return;
    var ids = sellDoneIds().filter(function (x) { return x !== id; });
    if (done) ids.push(id);
    writeStore(SELL_DONE_KEY, JSON.stringify(ids.slice(-400)));
    renderSell();
    renderAlertBand();
    /* 2026-12-31 — 서버(saveSellStatus) 배포 전까지는 이 기기에만 저장됩니다. 다름 기기와 공유 안 됨을 안내합니다. */
    toast(done
      ? '이 기기에서만 처리 완료로 옮겼습니다(다른 기기·PC에는 아직 미처리로 보입니다).'
      : '이 기기에서만 미처리로 되돌렸습니다.');
  }

  function sellView() {
    var v = state.sellView;
    return (v === 'done' || v === 'all') ? v : 'open';
  }

  function sellCountOf(view) {
    if (view === 'all') return state.sell.length;
    return state.sell.filter(function (R) {
      var done = sellStatusOf(R) === 'done';
      return view === 'done' ? done : !done;
    }).length;
  }

  /* 이 브라우저에 남은 사본(사이트 접수 원본 + 마지막 Drive 사본)부터 그리고, Drive로 갱신합니다. */
  function loadSell() {
    var cache = safeParse(readStore(SELL_CACHE_KEY));
    var raw = (cache && cache.sells instanceof Array) ? cache.sells : null;
    var fromCache = raw !== null;
    if (!fromCache) {
      var local = safeParse(readStore(SELL_KEY));
      raw = (local instanceof Array) ? local : [];
    }
    state.sell = sellSort((raw || []).map(sellNormalize).filter(function (x) { return x; }));
    state.sellSyncedAt = (cache && cache.at) || '';
    return fromCache;
  }

  function sellLoad(force) {
    var cached = loadSell();
    renderSell();
    renderStats();
    var note = $('#sellSyncNote');
    var busyText = '비공개 Drive에서 양도 의뢰를 받아오는 중…';
    if (note) {
      note.innerHTML = cached && state.sellSyncedAt
        ? '<b>표시 범위 안내</b> · 접수 원본은 비공개 Google Drive(<code>ap-waitlist-sells.json</code>)에 저장됩니다. <b>Drive에서 다시 받는 중…</b>'
        : '<b>표시 범위 안내</b> · ' + busyText;
    }
    return cardGet('getSell', '').then(function (r) {
      if (note) {
        if (r && r.ok) {
          var items = (r.sells instanceof Array) ? r.sells : [];
          state.sell = sellSort(items.map(sellNormalize).filter(function (x) { return x; }));
          state.sellSyncedAt = r.updated || new Date().toISOString();
          try {
            writeStore(SELL_CACHE_KEY, JSON.stringify({ at: state.sellSyncedAt, sells: items }));
            /* Drive가 정본이므로, 이 브라우저에 남아 있던 예전 접수 사본도 Drive 내용으로 맞춥니다. */
            writeStore(SELL_KEY, JSON.stringify(items));
          } catch (e) { /* 무시 */ }
          note.innerHTML = '<b>표시 범위 안내</b> · 접수 원본은 비공개 Google Drive(<code>ap-waitlist-sells.json</code>)에 저장됩니다. '
            + '지금 <b>' + state.sell.length + '건</b>을 Drive에서 받았습니다 (' + esc(kst(state.sellSyncedAt, true)) + '). 텔레그램 알림도 함께 도착합니다. '
            + '<b>처리 완료</b> 표시는 이 기기에만 저장됩니다.';
        } else {
          var why = (r && r.reason) || 'error';
          note.innerHTML = '<b>표시 범위 안내</b> · Drive에서 접수를 받지 못했습니다 (' + esc(wlReasonText(why)) + '). '
            + (state.sell.length
              ? '이 브라우저에 남은 <b>' + state.sell.length + '건</b>만 보입니다.'
              : '[알림 설정 → 물건카드 연동]의 주소·키를 확인해 주세요.');
        }
      }
      renderSell();
      renderStats();
      return r;
    });
  }

  function sellMoney(v) { return (v === null || v === undefined) ? '' : wonLabel(v); }

  function sellCardHTML(R) {
    var figs = [
      ['월 매출', sellMoney(R.sales)],
      ['점포 예치금', sellMoney(R.deposit)],
      ['월 임차료', sellMoney(R.rent)],
      ['관리비', sellMoney(R.maintenance)],
      ['희망 시설·영업권', sellMoney(R.premium)],
      ['월 순수익', sellMoney(R.profit)]
    ].filter(function (f) { return f[1]; });
    var rows = [
      ['이름', esc(R.owner)],
      ['실평수', R.pyeong === null ? '' : esc(R.pyeong + '평')],
      ['층수', esc(R.floor)],
      ['오픈 시기', esc(R.openYm)],
      ['영업시간', esc(R.hours)],
      ['계약 기간', esc(R.lease)],
      ['부가세', esc(R.vat)],
      ['주차', esc(R.parking)],
      ['시설 상태', esc(R.facility)],
      ['인건비', sellMoney(R.labor)],
      ['재료비', R.material === null ? '' : esc(R.material + '%')],
      ['공과금', sellMoney(R.utility)],
      ['배달비', sellMoney(R.delivery)],
      ['기타비용', sellMoney(R.etcCost)],
      ['최근 월별 매출', esc(R.recentSales)],
      ['양도 사유', esc(R.reason)],
      ['희망 양도 시기', esc(R.when)]
    ].filter(function (f) { return f[1]; });
    var telHref = R.phone ? 'tel:' + String(R.phone).replace(/[^0-9+]/g, '') : '';
    var done = sellStatusOf(R) === 'done';
    return '' +
      '<article class="sell-card' + (done ? ' is-done' : '') + '" data-sell-id="' + esc(R.id) + '">' +
        '<div class="sell-card-head">' +
          '<div class="sell-card-title"><b>' + esc(R.brand || '브랜드 미기재') + '</b>' +
            '<span>' + esc(R.area || '지역 미기재') + '</span></div>' +
          '<div class="sell-card-meta">' +
            '<span class="sell-no" title="' + esc(R.id) + '">' + esc(displayReceiptNo(R.id)) + '</span>' +
            '<span>' + esc(kst(R.submitted_at, true)) + '</span>' +
            '<span class="sell-tag' + (done ? ' is-done' : '') + '">' + (done ? '완료' : '미처리') + '</span>' +
            (done && R.status !== 'done'
              ? '<span class="sell-local-badge" title="이 브라우저에만 저장된 처리 완료입니다. 다른 기기·PC에서는 아직 미처리로 보입니다.">이 기기에만</span>'
              : '') +
            (R.source === 'sell' ? '<span class="sell-tag">사이트 접수</span>' : '<span class="sell-tag is-quiet">' + esc(R.source || '-') + '</span>') +
          '</div>' +
        '</div>' +
        '<div class="sell-contact">' +
          (telHref ? '<a href="' + esc(telHref) + '">' + esc(R.phone) + '</a>' : '<span>연락처 없음</span>') +
          (R.owner ? '<span>' + esc(R.owner) + '</span>' : '') +
        '</div>' +
        (figs.length ? '<div class="sell-figs">' + figs.map(function (f) {
          return '<span>' + esc(f[0]) + ' <b>' + esc(f[1]) + '</b></span>';
        }).join('') + '</div>' : '') +
        (rows.length ? '<dl class="sell-grid">' + rows.map(function (f) {
          return '<div><dt>' + esc(f[0]) + '</dt><dd>' + f[1] + '</dd></div>';
        }).join('') + '</dl>' : '') +
        (R.note ? '<p class="sell-note">' + esc(R.note).replace(/\n/g, '<br />') + '</p>' : '') +
        '<div class="sell-actions">' +
          '<button class="btn btn-quiet btn-sm" type="button" data-sell-toggle="' + esc(R.id) + '" data-sell-done="' + (done ? '0' : '1') + '">' +
            (done ? '↩︎ 미처리로' : '✅ 처리 완료') + '</button>' +
          (telHref ? '<a class="btn btn-quiet btn-sm" href="' + esc(telHref) + '">전화 걸기</a>' : '') +
          '<button class="btn btn-quiet btn-sm is-danger" type="button" data-sell-del="' + esc(R.id) + '">접수 삭제</button>' +
        '</div>' +
      '</article>';
  }

  function renderSell() {
    var box = $('#sellList');
    var empty = $('#sellEmpty');
    if (!box) return;
    var view = sellView();
    var counts = { open: sellCountOf('open'), done: sellCountOf('done'), all: state.sell.length };
    $all('[data-sell-view]').forEach(function (btn) {
      var v = btn.getAttribute('data-sell-view');
      var num = btn.querySelector('[data-sell-view-count]');
      if (num) num.textContent = String(counts[v] || 0);
      var on = v === view;
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var list = state.sell.filter(function (R) {
      if (view === 'all') return true;
      return view === 'done' ? sellStatusOf(R) === 'done' : sellStatusOf(R) !== 'done';
    });
    box.innerHTML = list.map(sellCardHTML).join('');
    if (empty) {
      empty.hidden = list.length !== 0;
      var strong = empty.querySelector('strong');
      var p = empty.querySelector('p');
      if (!list.length) {
        if (!state.sell.length) {
          if (strong) strong.textContent = '아직 양도 의뢰가 없습니다';
          if (p) p.innerHTML = '사이트 헤더나 상담 섹션의 <b>내 매장 양도 의뢰</b> 버튼으로 접수되면 이곳에 쌓입니다.<br />' +
            '<a href="index.html" target="_blank" rel="noopener">사이트에서 의뢰 화면 보기 ↗</a>';
        } else if (view === 'done') {
          if (strong) strong.textContent = '아직 완료 처리한 양도 의뢰가 없습니다';
          if (p) p.innerHTML = '미처리 카드에서 <b>✅ 처리 완료</b>를 누르면 이 탭으로 옮겨집니다.';
        } else if (view === 'all') {
          if (strong) strong.textContent = '조건에 맞는 양도 의뢰가 없습니다';
          if (p) p.textContent = '검색어를 바꿔 보세요.';
        } else {
          if (strong) strong.textContent = '미처리 양도 의뢰가 없습니다';
          if (p) p.innerHTML = '접수된 의뢰를 모두 처리했습니다. 완료한 의뢰는 <b>완료</b> 탭에서 볼 수 있습니다.';
        }
      }
    }
    $all('[data-sell-del]', box).forEach(function (btn) {
      btn.addEventListener('click', function () { sellDelete(btn.getAttribute('data-sell-del')); });
    });
    $all('[data-sell-toggle]', box).forEach(function (btn) {
      btn.addEventListener('click', function () {
        sellSetDone(btn.getAttribute('data-sell-toggle'), btn.getAttribute('data-sell-done') === '1');
      });
    });
  }

  function sellDelete(id) {
    if (!id) return;
    var R = null;
    state.sell.forEach(function (x) { if (x && x.id === id) R = x; });
    var label = R ? ((R.brand || '') + ' · ' + (R.area || '')) : id;
    if (!window.confirm('이 양도 의뢰를 삭제할까요?\n' + label + '\n비공개 Drive 접수 원본에서도 지워집니다.')) return;
    state.sell = state.sell.filter(function (x) { return x && x.id !== id; });
    renderSell();
    renderStats();
    try {
      var cache = safeParse(readStore(SELL_CACHE_KEY));
      if (cache && cache.sells instanceof Array) {
        cache.sells = cache.sells.filter(function (x) {
          var rid = sellStr(x && (x.sell_id || x.request_id || x.lead_id || x.id));
          return rid !== id;
        });
        writeStore(SELL_CACHE_KEY, JSON.stringify(cache));
      }
    } catch (e2) { /* 무시 */ }
    wlPost({ action: 'deleteSell', sell_id: id }).then(function (r) {
      if (r && r.ok) {
        var note = $('#sellSyncNote');
        if (note) {
          note.innerHTML = '<b>표시 범위 안내</b> · 접수 원본은 비공개 Google Drive(<code>ap-waitlist-sells.json</code>)에 저장됩니다. '
            + '지금 <b>' + state.sell.length + '건</b>입니다.';
        }
        toast('양도 의뢰를 삭제했습니다. 비공개 Drive에서도 지웠습니다.');
      } else {
        toast('이 화면에서 지웠습니다. Drive 삭제는 다시 시도해 주세요 (' + wlReasonText((r && r.reason) || 'error') + ').');
      }
    });
  }

  /* ---------------- 물건카드 (비공개 Google Drive) ----------------
     관리자 페이지는 이미지를 직접 보관하지 않고, Apps Script 웹훅(LEAD_ENDPOINT)에
     action=getCard / action=saveCard 로 요청해 현율 님 드라이브 폴더와 주고받습니다. */
  function cardConfig() {
    var cfg = safeParse(readStore(CARD_CONFIG_KEY));
    if (!cfg || typeof cfg !== 'object') cfg = {};
    return {
      endpoint: String(cfg.endpoint || CARD_ENDPOINT_DEFAULT).trim(),
      secret: String(cfg.secret == null ? CARD_SECRET_DEFAULT : cfg.secret).trim(),
      stored: !!(cfg.endpoint || cfg.secret),
      updated_at: cfg.updated_at || ''
    };
  }

  function saveCardConfig(endpoint, secret) {
    var data = { endpoint: String(endpoint || '').trim(), secret: String(secret || ''), updated_at: new Date().toISOString() };
    writeStore(CARD_CONFIG_KEY, JSON.stringify(data));
    return cardConfig();
  }

  function cardFetchUrl(action, extra) {
    var cfg = cardConfig();
    if (!cfg.endpoint) return '';
    var q = 'action=' + encodeURIComponent(action) + '&key=' + encodeURIComponent(cfg.secret) + '&_t=' + Date.now();
    if (extra) q += '&' + extra;
    return cfg.endpoint + (cfg.endpoint.indexOf('?') === -1 ? '?' : '&') + q;
  }

  /* 서버 응답을 읽지 못한 경우(CORS·네트워크)와 서버가 준 실패를 구분해서 돌려줍니다. */
  function cardReasonText(r) {
    var reason = (r && r.reason) || '';
    if (reason === 'unauthorized') return '연동 키가 Apps Script의 CARD_SECRET_KEY와 다릅니다. [알림 설정 → 물건카드 연동]에서 키를 맞춰 주세요.';
    if (reason === 'folder_unavailable') return 'Drive 폴더(AP파트너_물건카드_비공개)를 찾을 수 없습니다. 폴더 ID와 스크립트 액세스 권한을 확인해 주세요.';
    if (reason === 'not_found') return '등록된 물건카드 없음';
    if (reason === 'too_large') return '이미지가 너무 큽니다. 8MB 이하로 올려 주세요.';
    if (reason === 'bad_data_url') return '이미지 형식을 읽지 못했습니다. jpg·png 파일로 다시 시도해 주세요.';
    if (reason === 'bad_id') return '물건카드 번호(AP-000)를 확인해 주세요.';
    if (reason === 'no-endpoint') return '웹훅 주소가 비어 있습니다. [알림 설정 → 물건카드 연동]에서 주소를 저장해 주세요.';
    if (reason === 'no-secret') return '물건카드 연동 키가 저장되지 않았습니다. Apps Script의 CARD_SECRET_KEY와 같은 키를 [알림 설정 → 물건카드 연동]에 넣고 저장해 주세요.';
    if (reason === 'no_doget') return 'Apps Script에 물건카드 조회(doGet)가 아직 배포되지 않았습니다. docs/apps-script-property-cards.gs의 [2] 블록을 붙이고 새 버전으로 배포해 주세요.';
    if (reason === 'auth') return 'Apps Script 배포가 공개되지 않았습니다. [배포 관리]에서 액세스 권한을 모든 사용자로 바꿔 주세요.';
    if (reason === 'network') return '웹훅에 연결하지 못했습니다. Apps Script에 물건카드 코드(doGet)를 붙여 새 버전으로 배포했는지, 배포 액세스 권한이 "모든 사용자"인지 확인해 주세요. [알림 설정 → 응답 미리 보기 ↗]로 실제 응답을 볼 수 있습니다.';
    return '물건카드를 불러오지 못했습니다' + (reason ? ' (' + reason + ')' : '') + '.';
  }

  /* ---- 웹훅 읽기: JSONP 먼저, 안 되면 fetch ----
     Apps Script 웹 앱은 응답에 CORS 헤더가 붙지 않는 경우가 있어, 브라우저에서는
     <script> 태그로 부를 수 있는 JSONP(callback=) 경로를 먼저 시도합니다.
     (Code.gs의 doGet이 callback 이름을 받아 자바스크립트로 감싸줍니다.) */
  function cardQueryString(action, extra, callbackName) {
    var cfg = cardConfig();
    var tok = sessionToken();
    var q = 'action=' + encodeURIComponent(action) + '&key=' + encodeURIComponent(cfg.secret) + '&_t=' + Date.now();
    if (tok) q += '&token=' + encodeURIComponent(tok);
    if (extra) q += '&' + extra;
    if (callbackName) q += '&callback=' + encodeURIComponent(callbackName);
    return cfg.endpoint + (cfg.endpoint.indexOf('?') === -1 ? '?' : '&') + q;
  }

  function cardJsonpGet(action, extra) {
    var cfg = cardConfig();
    if (!cfg.endpoint) return Promise.resolve({ ok: false, reason: 'no-endpoint' });
    if (!cfg.secret && !sessionToken()) return Promise.resolve({ ok: false, reason: 'no-secret' });
    return new Promise(function (resolve) {
      var name = 'apCardCb_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      var done = false;
      var script = document.createElement('script');
      var timer = setTimeout(function () { finish({ ok: false, reason: 'network' }); }, 15000);
      function finish(data) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        try { delete window[name]; } catch (e) { window[name] = null; }
        if (script.parentNode) script.parentNode.removeChild(script);
        resolve(data && typeof data === 'object' ? data : { ok: false, reason: 'bad_response' });
      }
      window[name] = finish;
      script.onerror = function () { finish({ ok: false, reason: 'network' }); };
      script.onload = function () { finish({ ok: false, reason: 'network' }); };
      script.src = cardQueryString(action, extra, name);
      document.head.appendChild(script);
    });
  }

  function cardFetchGet(action, extra) {
    var cfg = cardConfig();
    if (!cfg.endpoint) return Promise.resolve({ ok: false, reason: 'no-endpoint' });
    if (!cfg.secret && !sessionToken()) return Promise.resolve({ ok: false, reason: 'no-secret' });
    return fetch(cardQueryString(action, extra, ''), { method: 'GET', cache: 'no-store' }).then(function (res) {
      return res.text().then(function (t) {
        var body = safeParse(t);
        if (body && typeof body === 'object') return body;
        /* 아직 doGet이 없는 스크립트는 HTML 안내문(HTTP 200)을 돌려줍니다. */
        if (/Script function not found/i.test(t)) return { ok: false, reason: 'no_doget' };
        if (/\bdoGet\b/i.test(t) && /(없|찾을 수 없|not found)/i.test(t)) return { ok: false, reason: 'no_doget' };
        if (/accounts\.google\.com|Google \uACC4\uC815\uC73C\uB85C \uB85C\uADF8\uC778/i.test(t)) return { ok: false, reason: 'auth' };
        return { ok: false, reason: res.ok ? 'bad_response' : ('HTTP ' + res.status) };
      });
    }).catch(function (err) {
      return { ok: false, reason: 'network', message: String((err && err.message) || err) };
    });
  }

  function cardGet(action, extra) {
    return cardJsonpGet(action, extra).then(function (r) {
      if (r && (r.ok || (r.reason && r.reason !== 'network' && r.reason !== 'bad_response'))) return r;
      return cardFetchGet(action, extra).then(function (r2) {
        if (r2 && (r2.ok || (r2.reason && r2.reason !== 'network' && r2.reason !== 'bad_response'))) return r2;
        return r;
      });
    });
  }

  function fetchCardData(code) {
    if (!cardConfig().endpoint || !code) return Promise.resolve({ ok: false, reason: 'no-endpoint' });
    return cardGet('getCard', 'id=' + encodeURIComponent(code));
  }

  /* 이미지 저장. 응답을 읽지 못했을 때는 이미 저장됐는지 getCard로 먼저 확인한 뒤에만 다시 보냅니다. */
  function saveCardRemote(code, dataUrl) {
    var cfg = cardConfig();
    if (!cfg.endpoint) return Promise.resolve({ ok: false, reason: 'no-endpoint' });
    var body = JSON.stringify({ action: 'saveCard', id: code, key: cfg.secret, dataUrl: dataUrl, saved_at: new Date().toISOString() });
    return fetch(cfg.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: body
    }).then(function (res) {
      return res.text().then(function (t) {
        var j = safeParse(t);
        if (j && j.ok) return { ok: true, body: j };
        if (j) return { ok: false, reason: j.reason || ('HTTP ' + res.status) };
        return { ok: false, reason: 'HTTP ' + res.status };
      });
    }).catch(function () {
      return fetchCardData(code).then(function (check) {
        if (check && check.ok && check.dataUrl === dataUrl) return { ok: true, body: check, verified: true };
        return fetch(cfg.endpoint, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: body
        }).then(function () {
          return { ok: true, uncertain: true };
        }).catch(function (err2) {
          return { ok: false, reason: 'network', message: String((err2 && err2.message) || err2) };
        });
      });
    });
  }

  /* 고른 사진을 긴 변 1600px · JPEG로 축소해 data URL로 만듭니다(원본이 작으면 그대로). */
  function imageFileToDataUrl(file, maxSide) {
    return new Promise(function (resolve, reject) {
      if (!file) { reject(new Error('파일이 없습니다.')); return; }
      if (!/^image\//i.test(String(file.type || ''))) { reject(new Error('이미지 파일이 아닙니다.')); return; }
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error('파일을 읽지 못했습니다.')); };
      reader.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error('이미지를 열지 못했습니다. jpg·png 파일로 다시 시도해 주세요.')); };
        img.onload = function () {
          var w = img.naturalWidth || img.width;
          var h = img.naturalHeight || img.height;
          var limit = maxSide || CARD_MAX_SIDE;
          var scale = Math.min(1, limit / Math.max(w, h));
          var tw = Math.max(1, Math.round(w * scale));
          var th = Math.max(1, Math.round(h * scale));
          var out = String(reader.result || '');
          try {
            var canvas = document.createElement('canvas');
            canvas.width = tw;
            canvas.height = th;
            var ctx = canvas.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, tw, th);
            ctx.drawImage(img, 0, 0, tw, th);
            out = canvas.toDataURL('image/jpeg', 0.85);
          } catch (e) { /* 캔버스를 못 쓰면 원본 data URL을 그대로 */ }
          resolve({ dataUrl: out, width: tw, height: th, name: file.name || '', bytes: Math.round(out.length * 0.75) });
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    });
  }

  function cardUpdatedLabel(iso) {
    if (!iso) return '';
    try { return kst(iso, true); } catch (e) { return ''; }
  }

  function renderCardModal() {
    var st = state.card;
    var loading = $('#cardLoading');
    var empty = $('#cardEmpty');
    var figure = $('#cardFigure');
    var meta = $('#cardMeta');
    var err = $('#cardError');
    var zoom = $('#cardZoom');
    var img = $('#cardImage');
    if (!loading) return;
    loading.hidden = st.status !== 'loading';
    empty.hidden = st.status !== 'none';
    figure.hidden = st.status !== 'ok';
    if (err) err.hidden = true;
    if (zoom) {
      zoom.hidden = st.status !== 'ok';
      zoom.textContent = st.zoom ? '화면에 맞춰 보기' : '확대해서 보기';
    }
    if (figure) figure.classList[st.zoom ? 'add' : 'remove']('is-zoom');
    if (img && st.status === 'ok' && img.getAttribute('src') !== st.dataUrl) img.src = st.dataUrl;
    if (meta) {
      if (st.status === 'ok') {
        var bits = [st.code];
        if (st.updated) bits.push(cardUpdatedLabel(st.updated) + ' 갱신');
        if (st.size) bits.push(Math.max(1, Math.round(st.size / 1024)) + 'KB');
        bits.push('비공개 Drive 원본');
        meta.textContent = bits.join(' · ');
        meta.hidden = false;
      } else {
        meta.hidden = true;
      }
    }
  }

  function showCardError(msg) {
    var err = $('#cardError');
    if (!err) return;
    err.textContent = msg;
    err.hidden = false;
  }

  function cardProgress(msg) {
    var el = $('#cardProgress');
    if (!el) return;
    if (!msg) { el.hidden = true; el.textContent = ''; return; }
    el.textContent = msg;
    el.hidden = false;
  }

  function openCardModal(L) {
    var modal = $('#cardModal');
    if (!modal || !L) return;
    var code = codeOf(L);
    state.card = { code: code, listingId: L.id, status: 'loading', dataUrl: '', updated: '', size: 0, zoom: false, busy: false };
    var title = $('#cardModalTitle');
    if (title) title.textContent = 'No. ' + (code || '-') + ' 물건카드';
    var who = $('#cardModalWho');
    if (who) {
      var branch = branchOf(L);
      who.textContent = [L.brand || '', L.area || '', branch ? '[' + branch + ']' : ''].filter(Boolean).join(' · ');
    }
    cardProgress('');
    modal.hidden = false;
    renderCardModal();
    refreshCard(code, true);
  }

  function closeCardModal() {
    var modal = $('#cardModal');
    if (modal) modal.hidden = true;
    state.card = { code: '', listingId: '', status: 'idle', dataUrl: '', updated: '', size: 0, zoom: false, busy: false };
    cardProgress('');
  }

  /* 캐시가 있으면 바로 보여 주면서, 뒤에서 최신으로 갱신합니다. */
  function refreshCard(code, useCache) {
    var cached = state.cards[code];
    if (useCache && cached && (Date.now() - cached.ts) < CARD_CACHE_MS) {
      applyCardResult(code, cached);
      return Promise.resolve(cached);
    }
    if (state.card.code === code) {
      state.card.status = 'loading';
      state.card.dataUrl = '';
      renderCardModal();
    }
    return fetchCardData(code).then(function (r) {
      var data = { ok: !!(r && r.ok), dataUrl: (r && r.dataUrl) || '', updated: (r && r.updated) || '', size: (r && r.size) || 0, reason: (r && r.reason) || '', ts: Date.now() };
      state.cards[code] = data;
      if (state.card.code === code) applyCardResult(code, data);
      return data;
    });
  }

  function applyCardResult(code, data) {
    if (!state.card || state.card.code !== code) return;
    if (data.ok && data.dataUrl) {
      state.card.status = 'ok';
      state.card.dataUrl = data.dataUrl;
      state.card.updated = data.updated || '';
      state.card.size = data.size || 0;
      cardProgress('');
    } else if (data.reason === 'not_found') {
      state.card.status = 'none';
      state.card.dataUrl = '';
      state.card.updated = '';
      cardProgress('');
    } else {
      state.card.status = 'none';
      state.card.dataUrl = '';
      showCardError(cardReasonText(data));
    }
    renderCardModal();
  }

  function handleCardFile(file) {
    var st = state.card;
    if (!st || !st.code || !file || st.busy) return;
    st.busy = true;
    cardProgress('이미지를 준비하는 중…');
    imageFileToDataUrl(file, CARD_MAX_SIDE).then(function (img) {
      cardProgress('비공개 Drive에 저장하는 중…');
      return saveCardRemote(st.code, img.dataUrl).then(function (res) { return { res: res, img: img }; });
    }).then(function (o) {
      st.busy = false;
      var res = o.res;
      if (!res.ok) {
        cardProgress('');
        showCardError(cardReasonText(res));
        return;
      }
      var body = (res.body && res.body.ok) ? res.body : {};
      var saved = { ok: true, dataUrl: o.img.dataUrl, updated: body.updated || new Date().toISOString(), size: body.size || o.img.bytes, ts: Date.now() };
      state.cards[st.code] = saved;
      applyCardResult(st.code, saved);
      cardProgress('저장했습니다 · ' + o.img.width + '×' + o.img.height + 'px' + (body.replaced && body.replaced.length ? ' · 이전 파일은 휴지통으로 이동' : ''));
      toast(st.code + ' 물건카드를 비공개 Drive에 저장했습니다.');
    }).catch(function (err) {
      st.busy = false;
      cardProgress('');
      showCardError('업로드하지 못했습니다 · ' + String((err && err.message) || err));
    });
  }

  function initCardModal() {
    var modal = $('#cardModal');
    if (!modal) return;
    $all('[data-close-card]', modal).forEach(function (b) { b.addEventListener('click', closeCardModal); });
    var pick = $('#cardPick');
    var input = $('#cardFile');
    if (pick && input) {
      pick.addEventListener('click', function () { input.value = ''; input.click(); });
      input.addEventListener('change', function () {
        var f = input.files && input.files[0];
        if (f) handleCardFile(f);
      });
    }
    var zoom = $('#cardZoom');
    if (zoom) zoom.addEventListener('click', function () {
      state.card.zoom = !state.card.zoom;
      renderCardModal();
      var figure = $('#cardFigure');
      if (figure && state.card.zoom) figure.scrollTop = 0;
    });
    var figure = $('#cardFigure');
    if (figure) figure.addEventListener('click', function (e) {
      if (e.target && e.target.id === 'cardImage') {
        state.card.zoom = !state.card.zoom;
        renderCardModal();
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !modal.hidden) closeCardModal();
    });
  }

  /* 새 매장·수정 폼에서 고른 물건카드 */
  function clearFormCard() {
    state.formCard = null;
    var name = $('#fCardName');
    if (name) name.textContent = '선택 안 함';
    var preview = $('#fCardPreview');
    if (preview) preview.hidden = true;
    var img = $('#fCardImage');
    if (img) img.removeAttribute('src');
    var input = $('#fCardFile');
    if (input) input.value = '';
  }

  function initFormCard() {
    var pick = $('#fCardPick');
    var input = $('#fCardFile');
    if (pick && input) {
      pick.addEventListener('click', function () { input.value = ''; input.click(); });
      input.addEventListener('change', function () {
        var f = input.files && input.files[0];
        if (!f) return;
        imageFileToDataUrl(f, CARD_MAX_SIDE).then(function (img) {
          state.formCard = img;
          var name = $('#fCardName');
          if (name) name.textContent = (img.name || '이미지') + ' · ' + img.width + '×' + img.height + 'px · 저장 시 업로드';
          var preview = $('#fCardPreview');
          var el = $('#fCardImage');
          if (el) el.src = img.dataUrl;
          if (preview) preview.hidden = false;
        }).catch(function (err) {
          clearFormCard();
          var e = $('#storeError');
          if (e) { e.textContent = String((err && err.message) || err); e.hidden = false; }
        });
      });
    }
    var clear = $('#fCardClear');
    if (clear) clear.addEventListener('click', clearFormCard);
  }

  /* ---------------- 물건카드 연동 설정 (알림 설정 탭) ---------------- */
  function loadCardSettings() {
    var cfg = cardConfig();
    var endpoint = $('#cardEndpoint');
    var secret = $('#cardSecret');
    if (endpoint) endpoint.value = cfg.endpoint;
    if (secret) secret.value = cfg.secret;
    var raw = $('#cardOpenRaw');
    if (raw) raw.href = cardFetchUrl('ping', '') || '#';
    var status = $('#cardStatus');
    if (status) {
      var hasSecret = !!cfg.secret;
      status.textContent = hasSecret ? '저장됨' : '미설정';
      status.className = 'status-badge ' + (hasSecret ? 'live' : 'sample');
    }
    /* 2026-12-31 — 로그인할 때마다 뜨던 오류 토스트 대신, 탭 안에 1회성 안내 띠로 보여 줍니다.
       (세션에서 닫거나 키를 저장하면 다시 뜨지 않습니다) */
    var banner = $('#cardKeyBanner');
    if (banner) {
      var dismissed = readSession(CARD_KEY_BANNER_KEY) === '1';
      banner.hidden = !(isMaster() && !cfg.secret && !dismissed);
      if (isMaster() && !cfg.secret && !dismissed) cardSecretPrompted = true;
    }
  }

  function initCardSettings() {
    loadCardSettings();
    var kbGo = $('#cardKeyBannerGo');
    if (kbGo) kbGo.addEventListener('click', function () {
      var idx = tabIndexOf('#tabNotify');
      if (idx >= 0) selectTab(idx);
      var panel = $('#panelNotify');
      if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    var kbClose = $('#cardKeyBannerClose');
    if (kbClose) kbClose.addEventListener('click', function () {
      writeSession(CARD_KEY_BANNER_KEY, '1');
      var b = $('#cardKeyBanner');
      if (b) b.hidden = true;
    });
    var form = $('#cardForm');
    if (form) form.addEventListener('submit', function (e) {
      e.preventDefault();
      var endpoint = val('#cardEndpoint');
      var secret = val('#cardSecret');
      var err = $('#cardFormError');
      var res = $('#cardFormResult');
      if (err) err.hidden = true;
      if (res) { res.hidden = true; res.textContent = ''; }
      if (!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_\-]+\/exec$/.test(endpoint)) {
        if (err) { err.textContent = 'Apps Script 웹 앱 주소(https://script.google.com/macros/s/.../exec)를 넣어 주세요.'; err.hidden = false; }
        return;
      }
      if (!secret) {
        if (err) { err.textContent = '물건카드 연동 키를 입력해 주세요. Apps Script의 CARD_SECRET_KEY와 같은 값이어야 합니다.'; err.hidden = false; }
        return;
      }
      saveCardConfig(endpoint, secret);
      state.cards = {};
      loadCardSettings();
      toast('물건카드 연동 설정을 저장했습니다.');
    });

    var test = $('#cardTest');
    if (test) test.addEventListener('click', function () {
      var res = $('#cardFormResult');
      var err = $('#cardFormError');
      if (err) err.hidden = true;
      if (res) { res.hidden = false; res.textContent = '연결을 확인하는 중…'; }
      if (!cardConfig().endpoint) {
        if (res) res.textContent = '웹훅 주소가 비어 있습니다.';
        return;
      }
      cardGet('ping', '').then(function (b) {
        b = b || {};
        if (b.ok) {
          if (res) res.textContent = '연결됨 · 물건카드 서비스가 응답했습니다' + (b.folderAccessible ? ' · 드라이브 폴더 접근 가능' : ' · 다만 드라이브 폴더에 접근하지 못했습니다(폴더 ID 확인 필요)');
          var status = $('#cardStatus');
          if (status) { status.textContent = b.folderAccessible ? '연결됨' : '폴더 확인 필요'; status.className = 'status-badge ' + (b.folderAccessible ? 'live' : 'closed'); }
        } else if (b.reason === 'unknown_action') {
          if (res) res.textContent = '웹훅은 응답하지만 물건카드 기능(doGet)이 아직 배포되지 않았습니다. Apps Script에 [2] 블록을 붙이고 새 버전으로 배포해 주세요.';
        } else if (b.reason === 'no_doget' || b.reason === 'auth') {
          if (res) res.textContent = cardReasonText(b) + ' (지금 응답: ' + b.reason + ')';
        } else if (b.reason === 'no-secret') {
          if (res) res.textContent = cardReasonText(b);
        } else if (b.reason === 'network') {
          if (res) res.textContent = '응답을 읽지 못했습니다. 위 [응답 미리 보기 ↗]를 누르면 브라우저 새 창에서 실제 응답을 볼 수 있습니다.';
        } else {
          if (res) res.textContent = '연결하지 못했습니다 (' + (b.reason || '알 수 없음') + '). 주소·배포 액세스 권한(모든 사용자)을 확인해 주세요.';
        }
      });
    });

    var reset = $('#cardReset');
    if (reset) reset.addEventListener('click', function () {
      removeStore(CARD_CONFIG_KEY);
      state.cards = {};
      loadCardSettings();
      toast('물건카드 연동 설정을 기본값으로 되돌렸습니다.');
    });
  }

  /* ---------------- 텔레그램 알림 설정 ---------------- */
  function loadTelegram() {
    var cfg = safeParse(readStore(TG_KEY));
    state.tg = (cfg && typeof cfg === 'object') ? cfg : null;
    var token = $('#tgToken');
    var chat = $('#tgChat');
    var events = $('#tgEvents');
    var status = $('#tgStatus');
    if (token) token.value = (state.tg && state.tg.bot_token) || '';
    if (chat) chat.value = (state.tg && state.tg.chat_id) || '';
    if (events && state.tg && state.tg.events) events.value = state.tg.events;
    var ready = !!(state.tg && state.tg.bot_token && state.tg.chat_id);
    if (status) {
      status.textContent = ready ? '연결 준비됨' : '미설정';
      status.className = 'status-badge ' + (ready ? 'live' : 'closed');
    }
    renderTgPreview();
  }

  function renderTgPreview() {
    var pre = $('#tgPreview');
    if (!pre) return;
    pre.textContent = '[에이피파트너] 새 손님 DB\n'
      + '· 접수: 2026-11-25 04:52\n'
      + '· 유입: AI 맞춤 매칭\n'
      + '· 업종·브랜드: 카페 · 메가커피\n'
      + '· 지역·예산: 서울 / 2억대\n'
      + '· 연락처: 010-1234-5678\n'
      + '\n'
      + '· 관심 점포: [AP-005] 우지커피 · 서울 서초구 주거상권\n'
      + '  (https://apchangup.com/?id=AP-005)\n'
      + '\n'
      + '[에이피파트너] 양도 의뢰\n'
      + '· 접수: 2026-11-25 05:10\n'
      + '· 매장: 메가커피 · 서울 종로구\n'
      + '· 월 매출: 3,200만 원\n'
      + '· 희망 권리금: 2억 원\n'
      + '· 연락처: 010-5555-6666';
  }

  function initTelegram() {
    var form = $('#tgForm');
    if (form) form.addEventListener('submit', function (e) {
      e.preventDefault();
      var token = val('#tgToken').trim();
      var chat = val('#tgChat').trim();
      var err = $('#tgError');
      var res = $('#tgResult');
      if (err) err.hidden = true;
      if (res) { res.hidden = true; res.textContent = ''; }
      if (!/^[0-9]{5,}:[A-Za-z0-9_-]{10,}$/.test(token)) {
        if (err) { err.textContent = 'Bot Token 형식이 맞지 않습니다. 예: 123456789:AAH...'; err.hidden = false; }
        return;
      }
      if (!chat) {
        if (err) { err.textContent = 'Chat ID를 입력해 주세요.'; err.hidden = false; }
        return;
      }
      state.tg = {
        bot_token: token,
        chat_id: chat,
        events: val('#tgEvents') || 'all',
        updated_at: new Date().toISOString()
      };
      writeStore(TG_KEY, JSON.stringify(state.tg));
      loadTelegram();
      toast('텔레그램 알림 설정을 저장했습니다.');
    });

    var test = $('#tgTest');
    if (test) test.addEventListener('click', function () {
      var token = val('#tgToken').trim();
      var chat = val('#tgChat').trim();
      var err = $('#tgError');
      var res = $('#tgResult');
      if (err) err.hidden = true;
      if (!token || !chat) {
        if (err) { err.textContent = 'Bot Token과 Chat ID를 먼저 입력해 주세요.'; err.hidden = false; }
        return;
      }
      if (!window.confirm('실제 텔레그램 방으로 테스트 알림이 전송됩니다. 보낼까요?')) return;
      if (res) { res.hidden = false; res.textContent = '테스트 메시지를 보내는 중…'; }
      fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chat,
          text: '[에이피파트너] 관리자 알림 테스트입니다.\n4항목 손님 DB·양도 의뢰가 접수되면 이 채팅으로 알림이 옵니다.'
        })
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, body: j }; });
      }).then(function (o) {
        if (o.ok && o.body && o.body.ok) {
          if (res) res.textContent = '테스트 메시지를 전송했습니다. 텔레그램 앱에서 확인해 주세요.';
          toast('텔레그램 테스트 전송 완료');
        } else {
          if (res) res.textContent = '전송 실패 · ' + ((o.body && o.body.description) || '토큰과 Chat ID를 확인해 주세요.');
        }
      }).catch(function () {
        if (res) res.textContent = '전송 실패 · 네트워크 또는 브라우저 정책으로 막혔습니다. 배포 후에는 서버에서 전송하도록 연결하세요.';
      });
    });

    var clear = $('#tgClear');
    if (clear) clear.addEventListener('click', function () {
      try { localStorage.removeItem(TG_KEY); } catch (e) { /* 무시 */ }
      state.tg = null;
      loadTelegram();
      toast('텔레그램 설정을 삭제했습니다.');
    });
  }

  function initSellActions() {
    var reload = $('#btnSellReload');
    if (reload) reload.addEventListener('click', function () {
      reload.disabled = true;
      sellLoad(true).then(function () { reload.disabled = false; });
    });
    /* 상단 알약 — 미처리(기본) / 완료 / 전체 */
    $all('[data-sell-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.sellView = btn.getAttribute('data-sell-view') || 'open';
        renderSell();
      });
    });
    var btn = $('#btnSellCsv');
    if (btn) btn.addEventListener('click', function () {
      loadSell();
      if (!state.sell.length) { toast('내려받을 양도 의뢰가 아직 없습니다.'); return; }
      var head = ['접수번호', '접수일시(KST)', '이름', '브랜드', '지역', '월 매출(만원)', '점포 예치금(만원)', '월 임차료(만원)', '관리비(만원)', '희망 시설·영업권(만원)', '월 순수익(만원)', '인건비(만원)', '재료비(%)', '공과금(만원)', '배달비(만원)', '기타비용(만원)', '실평수(평)', '층수', '오픈 시기', '영업시간', '계약 기간', '부가세', '주차', '시설 상태', '최근 월별 매출', '양도 사유', '희망 양도 시기', '시설·운영 특이사항', '연락처'];
      var rows = state.sell.map(function (R) {
        return [
          R.id, kst(R.submitted_at), R.owner, R.brand, R.area,
          R.sales, R.deposit, R.rent, R.maintenance, R.premium, R.profit, R.labor, R.material,
          R.utility, R.delivery, R.etcCost, R.pyeong, R.floor, R.openYm, R.hours, R.lease, R.vat,
          R.parking, R.facility, R.recentSales, R.reason, R.when, R.note, R.phone
        ].map(csvCell).join(',');
      });
      saveCsv('ap-sell-requests-' + todayStamp() + '.csv', head, rows);
      toast(state.sell.length + '건을 CSV로 내려받았습니다.');
    });
  }

  function csvCell(v) {
    var s = String(v == null ? '' : v);
    return '"' + s.replace(/"/g, '""') + '"';
  }

  function downloadCsv() {
    loadLeads();
    if (!state.leads.length) {
      toast('내려받을 손님 DB가 아직 없습니다.');
      return;
    }
    var head = ['접수번호', '접수일시(KST)', '유입', '점포', '업종·브랜드', '희망지역', '가용예산', '연락처', '동의', '상태', '페이지'];
    var rows = state.leads.map(function (L) {
      var c = L.criteria || {};
      return [
        L.lead_id,
        kst(L.submitted_at),
        L.source === 'detail' ? '상세 보기 잠금 해제'
          : L.source === 'matching' ? 'AI 맞춤 매칭'
          : L.source === 'compare' ? '비교 상담 신청'
          : L.source === 'brand' ? '브랜드관 내역서 요청'
          : L.source === 'alert' ? '급매 알림' : '사이트',
        L.store ? (L.store.area + ' ' + L.store.brand)
          : (L.stores && L.stores.length ? L.stores.map(storeNameOf).join(' / ') : ''),
        [(c.category || []).join(' / '), c.brand_text].filter(Boolean).join(' · '),
        (c.area || []).join(' / '),
        c.budget || '',
        L.contact && L.contact.phone ? L.contact.phone : '',
        L.contact && L.contact.consent ? 'Y' : 'N',
        leadStatusOf(L) === 'done' ? '상담완료' : '신규',
        L.page || ''
      ].map(csvCell).join(',');
    });
    saveCsv('ap-leads-' + todayStamp() + '.csv', head, rows);
    toast(state.leads.length + '건을 CSV로 내려받았습니다.');
  }

  function todayStamp() {
    var now = new Date();
    return String(now.getFullYear()) + pad2(now.getMonth() + 1) + pad2(now.getDate());
  }

  function saveCsv(filename, head, rows) {
    var csv = '\ufeff' + head.map(csvCell).join(',') + '\r\n' + rows.join('\r\n') + '\r\n';
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }

  /* 매장 DB 화면의 '지점명·원가 새로고침' — Drive 매핑 파일을 다시 받아 배지를 갱신합니다. */
  function initBranchSync() {
    var btn = $('#btnBranchSync');
    if (!btn) return;
    btn.addEventListener('click', function () {
      btn.disabled = true;
      syncBranchBadges();
      setTimeout(function () { btn.disabled = false; }, 1200);
      toast('비공개 지점명·원가를 다시 받아옵니다.');
    });
    /* 2026-12-09 추가: 공개 data/listings.json 최신본을 강제로 다시 받습니다. */
    var syncBtn = $('#btnCatalogSync');
    if (syncBtn) {
      syncBtn.addEventListener('click', function () {
        syncBtn.disabled = true;
        reloadCatalogFromServer().then(function () {
          setTimeout(function () { syncBtn.disabled = false; }, 400);
        });
      });
    }
  }

  /* ======================================================================
     대기 손님 조건 DB · 자동 매칭 (2026-11-28)
     - 손님 이름·연락처·메모와 조건은 공개 저장소에 두지 않고
       비공개 Google Drive(ap-waitlist-customers.json)에만 저장합니다.
       이 화면은 Apps Script getWaitlistAll / saveWaitlist 로만 읽고 씁니다.
     - 사이트 접수(4항목 게이트·AI 매칭·상세 상담·비교)는 doPost에서
       비공개 Drive(ap-waitlist-leads.json)에 자동 저장되고, 여기 '사이트 접수함'에 뜹니다.
     - 매칭은 손님 조건 ↔ 매물(지역·업종·브랜드·총 인수 비용·월 순수익)을
       같은 점수 함수로 계산해 양방향으로 씁니다.
     ====================================================================== */
  var WL_CACHE_KEY = 'apWaitlistCache';
  var WL_PENDING_KEY = 'apWaitlistPending';
  var WL_STATUSES = ['대기중', '상담중', '보류', '계약완료'];

  state.wl = {
    customers: [],
    leads: [],
    loaded: false,
    busy: false,
    filter: 'all',
    /* 담당자 필터 — '' 전체 | 계정 아이디 (최종관리자) */
    owner: '',
    selected: '',
    editing: '',
    fromLead: '',
    pickCode: '',
    counts: {},
    lastSync: '',
    pending: 0
  };

  function wlNum(v) {
    var n = Number(String(v == null ? '' : v).replace(/[^0-9.\-]/g, ''));
    return isNaN(n) ? 0 : n;
  }
  function wlCost(L) { return Number((L && L.initial_cost && L.initial_cost.total_manwon) || 0); }
  function wlProfit(L) {
    if (!L || !L.profit) return 0;
    if (L.profit.avg_manwon != null) return Number(L.profit.avg_manwon) || 0;
    var m = String(L.profit.label || '').replace(/[^0-9]/g, '');
    return m ? Number(m) : 0;
  }
  function wlList(v) {
    if (v instanceof Array) return v.map(function (x) { return String(x || '').trim(); }).filter(Boolean);
    return String(v || '').split(/[,/·]/).map(function (x) { return x.trim(); }).filter(Boolean);
  }
  function wlNorm(v) { return String(v == null ? '' : v).replace(/\s+/g, '').toLowerCase(); }

  function wlNote(msg, kind) {
    var el = $('#wlSyncNote');
    if (!el) return;
    el.hidden = false;
    el.textContent = msg;
    el.className = 'admin-notice wl-note' + (kind ? ' is-' + kind : '');
  }

  /* ---- 손님 조건 ↔ 매물 점수 ----
     하드 조건(지역·업종·예산·수익)이 어긋나면 null(제외), 맞으면 점수를 쌓습니다.
     선호 브랜드는 점수만 더하고 제외하지 않습니다. */
  function wlRegionMatch(want, L) {
    var toks = String(want || '').split(/[\s,·/]+/).filter(Boolean);
    if (!toks.length) return false;
    var hay = [L.region, L.district, L.area, L.area_note].join(' ');
    return toks.every(function (t) {
      if (hay.indexOf(t) !== -1) return true;
      var short = t.replace(/(특별시|광역시|시|도|구|군)$/, '');
      return short && short !== t && hay.indexOf(short) !== -1;
    });
  }
  function wlCatMatch(want, L) {
    var a = wlNorm(want), b = wlNorm(L.category);
    if (!a || !b) return false;
    return a === b || a.indexOf(b) !== -1 || b.indexOf(a) !== -1;
  }
  function wlBrandMatch(want, L) {
    var a = wlNorm(want), b = wlNorm(L.brand);
    if (!a || !b) return false;
    return a === b || a.indexOf(b) !== -1 || b.indexOf(a) !== -1;
  }

  function wlScore(c, L) {
    var cost = wlCost(L), profit = wlProfit(L);
    var regions = (c.regions || []).filter(Boolean);
    var cats = (c.categories || []).filter(Boolean);
    var brands = (c.brands || []).filter(Boolean);
    var reasons = [], warns = [], score = 0, max = 0;

    if (regions.length) {
      var hit = null;
      for (var i = 0; i < regions.length; i++) { if (wlRegionMatch(regions[i], L)) { hit = regions[i]; break; } }
      if (!hit) return null;
      max += 30; score += 30; reasons.push('지역 ' + hit);
    }
    if (cats.length) {
      var catHit = null;
      for (var j = 0; j < cats.length; j++) { if (wlCatMatch(cats[j], L)) { catHit = cats[j]; break; } }
      if (!catHit) return null;
      max += 25; score += 25; reasons.push('업종 ' + catHit);
    }
    if (brands.length) {
      max += 15;
      var brandHit = null;
      for (var k = 0; k < brands.length; k++) { if (wlBrandMatch(brands[k], L)) { brandHit = brands[k]; break; } }
      if (brandHit) { score += 15; reasons.push('선호 브랜드 ' + brandHit); }
      else warns.push('선호 브랜드 아님(' + brands.join(' · ') + ')');
    }
    var bmax = wlNum(c.budget_max_manwon);
    var bmin = wlNum(c.budget_min_manwon);
    if (bmax) {
      max += 20;
      if (cost <= bmax) { score += 20; reasons.push('예산 내 ' + wonLabel(cost)); }
      else if (cost <= Math.round(bmax * 1.05)) {
        score += 8;
        warns.push('예산 5% 초과 · ' + wonLabel(cost) + ' / 최대 ' + wonLabel(bmax));
      } else return null;
    }
    if (bmin) {
      max += 5;
      if (cost >= bmin) { score += 5; reasons.push('예산 ' + wonLabel(bmin) + ' 이상'); }
      else return null;
    }
    var pmin = wlNum(c.profit_min_manwon);
    if (pmin) {
      max += 20;
      if (profit >= pmin) { score += 20; reasons.push('월 순수익 ' + comma(profit) + '만 원'); }
      else if (profit >= pmin * 0.9) { score += 8; warns.push('희망 수익 10% 미달 · ' + comma(profit) + '만 원 / ' + comma(pmin) + '만 원'); }
      else return null;
    }
    if (!max) return { pct: 35, score: 0, max: 0, reasons: [], warns: ['조건 미입력 — 지역·업종·예산을 채우면 정확해집니다'] };
    return { pct: Math.round(score / max * 100), score: score, max: max, reasons: reasons, warns: warns };
  }

  function wlActive(c) { return ['대기중', '상담중', ''].indexOf(String(c.status || '').trim()) !== -1; }

  function wlMatchListings(c) {
    var out = [];
    state.listings.forEach(function (L) {
      if (!L || L.visible === false || L.status === 'closed') return;
      var m = wlScore(c, L);
      if (!m) return;
      out.push({ listing: L, match: m });
    });
    out.sort(function (a, b) {
      if (b.match.pct !== a.match.pct) return b.match.pct - a.match.pct;
      return wlProfit(b.listing) - wlProfit(a.listing);
    });
    return out;
  }

  function wlMatchCustomers(L) {
    var out = [];
    state.wl.customers.forEach(function (c) {
      if (!wlActive(c)) return;
      var m = wlScore(c, L);
      if (!m) return;
      out.push({ customer: c, match: m });
    });
    out.sort(function (a, b) {
      if (b.match.pct !== a.match.pct) return b.match.pct - a.match.pct;
      return String(a.customer.name || '').localeCompare(String(b.customer.name || ''), 'ko');
    });
    return out;
  }

  function wlMatchCount(L) {
    var n = 0;
    state.wl.customers.forEach(function (c) {
      if (!wlActive(c)) return;
      if (wlScore(c, L)) n++;
    });
    return n;
  }

  function wlRefreshStoreCounts() {
    var map = {};
    state.listings.forEach(function (L) { map[L.id] = wlMatchCount(L); });
    state.wl.counts = map;
  }

  /* ---- 저장소(비공개 Drive) ---- */
  function wlCache() {
    writeStore(WL_CACHE_KEY, JSON.stringify({
      at: new Date().toISOString(),
      customers: state.wl.customers,
      leads: state.wl.leads
    }));
  }

  function wlPost(obj) {
    var cfg = cardConfig();
    if (!cfg.endpoint) return Promise.resolve({ ok: false, reason: 'no-endpoint' });
    var payload = obj || {};
    payload.key = cfg.secret;
    var tok = sessionToken();
    if (tok) payload.token = tok;
    return fetch(cfg.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    }).then(function (res) {
      return res.text().then(function (t) {
        var j = safeParse(t);
        if (j && typeof j === 'object') return j;
        return { ok: false, reason: res.ok ? 'bad_response' : ('HTTP ' + res.status) };
      });
    }).catch(function (err) {
      return { ok: false, reason: 'network', message: String((err && err.message) || err) };
    });
  }

  function wlPendingList() {
    var q = safeParse(readStore(WL_PENDING_KEY));
    return (q instanceof Array) ? q : [];
  }
  function wlPendingAdd(op) {
    var q = wlPendingList();
    /* 같은 손님을 다시 저장하면 마지막 것만 남깁니다. */
    if (op.customer && op.customer.id) {
      q = q.filter(function (x) { return !(x.customer && x.customer.id === op.customer.id); });
    }
    if (op.delete_id) q = q.filter(function (x) { return x.delete_id !== op.delete_id; });
    q.push(op);
    writeStore(WL_PENDING_KEY, JSON.stringify(q));
    state.wl.pending = q.length;
  }
  function wlPendingClear() {
    removeStore(WL_PENDING_KEY);
    state.wl.pending = 0;
  }
  function wlFlush() {
    var q = wlPendingList();
    if (!q.length) return Promise.resolve({ ok: true, sent: 0 });
    var sent = 0;
    function step(i) {
      if (i >= q.length) return Promise.resolve({ ok: true, sent: sent });
      return wlPost(q[i]).then(function (r) {
        if (r && r.ok) { sent++; return step(i + 1); }
        return Promise.resolve({ ok: false, sent: sent, reason: (r && r.reason) || 'error' });
      });
    }
    return step(0).then(function (res) {
      if (res.ok) wlPendingClear();
      else {
        /* 보낸 것까지는 큐에서 빼 둡니다. */
        writeStore(WL_PENDING_KEY, JSON.stringify(q.slice(res.sent || 0)));
        state.wl.pending = q.length - (res.sent || 0);
      }
      return res;
    });
  }

  function wlLoad(force) {
    var cache = safeParse(readStore(WL_CACHE_KEY));
    if (cache && cache.customers instanceof Array) {
      state.wl.customers = cache.customers;
      state.wl.leads = cache.leads instanceof Array ? cache.leads : [];
      state.wl.loaded = true;
      state.wl.lastSync = cache.at || '';
      wlRefresh();
    }
    state.wl.busy = true;
    wlNote('비공개 Drive에서 대기 손님·접수를 받아오는 중…');
    return cardGet('getWaitlistAll', '').then(function (r) {
      state.wl.busy = false;
      if (r && r.ok) {
        state.wl.customers = (r.customers && r.customers.customers) || [];
        state.wl.leads = (r.leads && r.leads.leads) || [];
        state.wl.loaded = true;
        state.wl.lastSync = new Date().toISOString();
        wlCache();
        wlNote('비공개 Drive 동기화 완료 — 대기 손님 ' + state.wl.customers.length + '명 · 사이트 접수 ' + state.wl.leads.length + '건 (' + kst(state.wl.lastSync, true) + ')');
        wlRefresh();
        /* 손님 DB 탭도 서버(비공개 Drive)의 접수로 다시 그립니다. */
        renderLeads();
        wlFlush();
        return { ok: true };
      }
      var reason = (r && r.reason) || 'error';
      var why = wlReasonText(reason);
      var hint = (reason === 'no-secret' || reason === 'unauthorized') ? '' : ' [알림 설정 → 물건카드 연동]의 주소·키를 확인해 주세요.';
      wlNote(cache
        ? '이 기기에 저장된 목록을 보여 줍니다. Drive 동기화는 실패했습니다(' + why + ').'
        : 'Drive에서 대기 손님 목록을 받지 못했습니다(' + why + ').' + hint, 'warn');
      return { ok: false, reason: reason };
    });
  }

  /* 실패 이유를 사람이 읽을 문구로 */
  function wlReasonText(reason) {
    if (reason === 'no-secret') return '연동 키가 저장되지 않음 — 알림 설정 → 물건카드 연동에서 키를 넣고 저장';
    if (reason === 'unauthorized') return '연동 키가 서버 값과 다름 — 알림 설정 → 물건카드 연동에서 키를 다시 확인';
    if (reason === 'network') return '서버에 연결하지 못함';
    if (reason === 'no-endpoint') return '웹훅 주소가 비어 있음';
    return reason;
  }

  /* ---- 손님 저장·삭제 (화면 먼저 반영 → Drive 저장, 실패하면 대기열에 남김) ---- */
  function wlSaveCustomer(data) {
    var now = new Date().toISOString();
    var c = {
      id: data.id || '',
      name: String(data.name || '').trim(),
      phone: String(data.phone || '').trim(),
      regions: wlList(data.regions),
      categories: wlList(data.categories),
      brands: wlList(data.brands),
      budget_max_manwon: data.budget_max_manwon === '' || data.budget_max_manwon == null ? null : wlNum(data.budget_max_manwon),
      budget_min_manwon: data.budget_min_manwon == null ? null : wlNum(data.budget_min_manwon),
      profit_min_manwon: data.profit_min_manwon === '' || data.profit_min_manwon == null ? null : wlNum(data.profit_min_manwon),
      status: data.status || '대기중',
      memo: String(data.memo || '').trim(),
      lead_id: data.lead_id || '',
      source: data.source || 'manual',
      created_at: data.created_at || now,
      created_by: data.created_by || authorLabel(),
      owner_id: data.owner_id || ((currentAccount() && currentAccount().id) || DEFAULT_CONSULTANT_ID),
      owner_name: data.owner_name || ((currentAccount() && currentAccount().name) || '김현율'),
      updated_at: now
    };
    var idx = -1;
    for (var i = 0; i < state.wl.customers.length; i++) {
      if (state.wl.customers[i] && state.wl.customers[i].id === c.id) { idx = i; break; }
    }
    if (idx >= 0) state.wl.customers[idx] = c;
    else state.wl.customers.unshift(c);
    state.wl.selected = c.id;
    wlCache();
    wlRefresh();
    wlPendingAdd({ action: 'saveWaitlist', customer: c });
    return wlFlush().then(function (res) {
      if (!res.ok) {
        toast('이 기기에는 저장했습니다. Drive 저장은 나중에 다시 시도합니다.');
        wlNote('Drive 저장이 지연되고 있습니다(' + (res.reason || 'network') + '). [Drive에서 새로고침]을 누르면 다시 보냅니다.', 'warn');
        return { ok: false, local: true, customer: c };
      }
      toast(c.id ? '손님 조건을 수정했습니다.' : '대기 손님을 등록했습니다.');
      return { ok: true, customer: c };
    });
  }

  function wlDeleteCustomer(id) {
    var c = wlFind(id);
    if (!c) return;
    if (!window.confirm('"' + (c.name || c.phone || '손님') + '" 대기 손님을 삭제할까요?\n비공개 Drive에서도 지워집니다.')) return;
    state.wl.customers = state.wl.customers.filter(function (x) { return !x || x.id !== id; });
    if (state.wl.selected === id) state.wl.selected = '';
    wlCache();
    wlRefresh();
    wlPendingAdd({ action: 'saveWaitlist', delete_id: id });
    wlFlush().then(function (res) {
      if (!res.ok) toast('이 기기에서 지웠습니다. Drive 삭제는 나중에 다시 시도합니다.');
      else toast('대기 손님을 삭제했습니다.');
    });
  }

  function wlSetStatus(id, status) {
    var c = wlFind(id);
    if (!c) return;
    c.status = status;
    c.updated_at = new Date().toISOString();
    wlCache();
    wlRender();
    wlPendingAdd({ action: 'saveWaitlist', customer: c });
    wlFlush().then(function (res) {
      if (res.ok) toast('상태를 "' + status + '"(으)로 바꿨습니다.');
      else toast('이 기기에만 반영했습니다. Drive 저장은 다시 시도합니다.');
    });
  }

  function wlFind(id) {
    for (var i = 0; i < state.wl.customers.length; i++) {
      if (state.wl.customers[i] && state.wl.customers[i].id === id) return state.wl.customers[i];
    }
    return null;
  }
  function wlFindLead(id) {
    for (var i = 0; i < state.wl.leads.length; i++) {
      if (state.wl.leads[i] && state.wl.leads[i].lead_id === id) return state.wl.leads[i];
    }
    return null;
  }
  function wlFindListingByCode(code) {
    var t = String(code || '').toUpperCase().replace(/\s+/g, '');
    for (var i = 0; i < state.listings.length; i++) {
      if (String(codeOf(state.listings[i])).toUpperCase() === t) return state.listings[i];
    }
    return null;
  }

  /* ---- 손님 등록·수정 폼 ---- */
  function wlOpenForm(c, prefill) {
    var f = $('#wlForm');
    if (!f) return;
    var data = c || prefill || {};
    state.wl.editing = c ? c.id : '';
    state.wl.fromLead = data.lead_id || (prefill && prefill.lead_id) || '';
    $('#wlFormTitle').textContent = c ? '손님 조건 수정' : (state.wl.fromLead ? '사이트 접수 → 대기 손님 등록' : '새 대기 손님');
    $('#wlName').value = data.name || '';
    $('#wlPhone').value = data.phone || '';
    $('#wlRegions').value = (data.regions instanceof Array ? data.regions : wlList(data.regions)).join(', ');
    $('#wlCategories').value = (data.categories instanceof Array ? data.categories : wlList(data.categories)).join(', ');
    $('#wlBrands').value = (data.brands instanceof Array ? data.brands : wlList(data.brands)).join(', ');
    $('#wlBudget').value = data.budget_max_manwon ? String(data.budget_max_manwon) : '';
    $('#wlProfit').value = data.profit_min_manwon ? String(data.profit_min_manwon) : '';
    $('#wlStatus').value = WL_STATUSES.indexOf(data.status) !== -1 ? data.status : '대기중';
    $('#wlMemo').value = data.memo || '';
    var msg = $('#wlFormMsg');
    if (msg) { msg.textContent = ''; msg.hidden = true; }
    f.hidden = false;
    f.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function wlCloseForm() {
    var f = $('#wlForm');
    if (f) f.hidden = true;
    state.wl.editing = '';
    state.wl.fromLead = '';
  }

  function onChangeWlForm(e) {
    e.preventDefault();
    var name = val('#wlName');
    var phone = val('#wlPhone');
    var regions = val('#wlRegions');
    var msg = $('#wlFormMsg');
    if (!name) name = '이름 미정';
    if (!phone && !regions) {
      if (msg) { msg.textContent = '연락처나 희망 지역 중 하나는 넣어 주세요.'; msg.hidden = false; }
      return;
    }
    var existing = state.wl.editing ? wlFind(state.wl.editing) : null;
    var data = {
      id: state.wl.editing || '',
      name: name,
      phone: phone,
      regions: regions,
      categories: val('#wlCategories'),
      brands: val('#wlBrands'),
      budget_max_manwon: val('#wlBudget'),
      profit_min_manwon: val('#wlProfit'),
      status: val('#wlStatus'),
      memo: val('#wlMemo'),
      lead_id: state.wl.fromLead || (existing && existing.lead_id) || '',
      source: state.wl.fromLead ? 'site' : ((existing && existing.source) || 'manual'),
      created_at: existing ? existing.created_at : '',
      created_by: existing ? existing.created_by : ''
    };
    var leadId = state.wl.fromLead;
    /* 화면은 바로 닫고, 비공개 Drive 저장은 뒤에서 이어집니다(실패하면 대기열에 남겨 다시 보냅니다). */
    var saving = wlSaveCustomer(data);
    wlCloseForm();
    saving.then(function (res) {
      /* 사이트 접수에서 등록했으면 그 접수에 '등록됨' 표시를 남깁니다. */
      if (leadId && res && res.customer) wlMarkLeadConverted(leadId, res.customer.id);
    });
  }

  function wlMarkLeadConverted(leadId, customerId) {
    var L = wlFindLead(leadId);
    if (!L) return;
    L.converted_customer_id = customerId || 'linked';
    wlCache();
    wlRenderLeads();
    wlPost({ action: 'saveLeads', lead: { lead_id: leadId, converted_customer_id: L.converted_customer_id } });
  }

  function wlConvertLead(leadId) {
    var L = wlFindLead(leadId);
    if (!L) return;
    var budget = L.budget_max_manwon || '';
    var memo = [];
    if (L.budget) memo.push('사이트 희망 예산: ' + L.budget);
    if (L.message) memo.push(L.message);
    if (L.when) memo.push('희망 시기: ' + L.when);
    if (L.stores && L.stores.length) memo.push('관심 점포: ' + L.stores.join(' / '));
    wlOpenForm(null, {
      name: L.name || '사이트 접수',
      phone: L.phone || '',
      regions: (L.region_list || []).join(', ') || L.region || '',
      categories: (L.category_list || []).join(', '),
      brands: L.brand_text || '',
      budget_max_manwon: budget,
      profit_min_manwon: '',
      status: '대기중',
      memo: memo.join('\n'),
      lead_id: leadId
    });
    if (!$('#wlName').value || $('#wlName').value === '사이트 접수') $('#wlName').value = '';
    $('#wlName').focus();
  }

  /* ---- 렌더 ---- */
  function wlRefresh() {
    wlRefreshStoreCounts();
    wlRender();
    wlRenderLeads();
    wlRenderPickOptions();
    wlRenderListingResult();
    /* 매장 카드의 `손님 N` 버튼이 늦게 도착한 대기 손님 목록을 반영하도록, 매장 DB를 보고 있을 때만 다시 그립니다. */
    var storesTab = $('#tabStores');
    if (state.listings.length && storesTab && storesTab.getAttribute('aria-selected') === 'true') renderStores();
    var count = $('#tabWaitlistCount');
    if (count) count.textContent = String(state.wl.customers.length);
  }

  function wlStatusClass(s) {
    if (s === '계약완료') return 'done';
    if (s === '상담중') return 'busy';
    if (s === '보류') return 'hold';
    return 'wait';
  }

  function wlRender() {
    var wrap = $('#wlCards');
    if (!wrap) return;
    var counts = { all: state.wl.customers.length, '대기중': 0, '상담중': 0, '보류': 0, '계약완료': 0 };
    state.wl.customers.forEach(function (c) {
      var s = WL_STATUSES.indexOf(c.status) !== -1 ? c.status : '대기중';
      counts[s] = (counts[s] || 0) + 1;
    });
    $all('#wlFilters .chip').forEach(function (chip) {
      var key = chip.getAttribute('data-wl-filter');
      chip.setAttribute('aria-pressed', state.wl.filter === key ? 'true' : 'false');
      var b = chip.querySelector('b');
      if (b) b.textContent = String(counts[key] || 0);
    });
    /* 담당자별 원클릭 칩 — 최종관리자가 컨설턴트별 대기 손님을 나눠 볼 때 사용합니다. */
    renderOwnerChips($('#wlOwnerChips'), state.wl.customers, state.wl.owner || '', function (id) {
      state.wl.owner = id || '';
      wlRender();
    });
    var meWl = String((currentAccount() || {}).id || '').toLowerCase();
    var list = state.wl.customers.filter(function (c) {
      if (!isMaster() && ownerOfLead(c) !== meWl) return false;
      if (state.wl.owner && ownerOfLead(c) !== state.wl.owner) return false;
      if (state.wl.filter === 'all') return true;
      return (WL_STATUSES.indexOf(c.status) !== -1 ? c.status : '대기중') === state.wl.filter;
    });
    var empty = $('#wlEmpty');
    if (!state.wl.customers.length) {
      wrap.innerHTML = '';
      if (empty) empty.hidden = false;
    } else {
      if (empty) empty.hidden = list.length > 0;
      wrap.innerHTML = list.map(wlCardHTML).join('');
      $all('[data-wl-select]', wrap).forEach(function (el) {
        el.addEventListener('click', function () { wlSelect(el.getAttribute('data-wl-select')); });
      });
    }
    wlRenderDetail();
  }

  function wlCardHTML(c) {
    var st = WL_STATUSES.indexOf(c.status) !== -1 ? c.status : '대기중';
    var matches = wlMatchListings(c).length;
    var conds = [];
    if ((c.regions || []).length) conds.push(c.regions.join(' · '));
    if ((c.categories || []).length) conds.push(c.categories.join(' · '));
    if ((c.brands || []).length) conds.push(c.brands.join(' · '));
    var money = [];
    if (c.budget_max_manwon) money.push('예산 ' + wonLabel(c.budget_max_manwon) + ' 이하');
    if (c.profit_min_manwon) money.push('순익 ' + wonLabel(c.profit_min_manwon) + ' 이상');
    return '' +
      '<article class="wl-card' + (state.wl.selected === c.id ? ' is-on' : '') + '" data-wl-select="' + esc(c.id) + '" tabindex="0">' +
        '<div class="wl-card-head"><b>' + esc(c.name || '이름 미정') + '</b>' +
          '<span class="wl-status is-' + wlStatusClass(st) + '">' + esc(st) + '</span></div>' +
        '<div class="wl-card-owner"><span class="lead-owner-badge">담당 ' + esc(ownerBadge(c)) + '</span></div>' +
        '<div class="wl-card-phone">' + esc(c.phone || '연락처 미입력') + '</div>' +
        '<div class="wl-card-conds">' + esc(conds.join(' · ') || '조건 미입력') + '</div>' +
        (money.length ? '<div class="wl-card-money">' + esc(money.join(' · ')) + '</div>' : '') +
        '<div class="wl-card-foot"><span>맞는 매물 <b>' + matches + '</b>곳</span>' +
          (c.lead_id ? '<span class="wl-from">사이트 접수에서 등록</span>' : '') + '</div>' +
      '</article>';
  }

  function wlSelect(id) {
    state.wl.selected = (state.wl.selected === id) ? '' : id;
    wlRender();
  }

  function wlRenderDetail() {
    var box = $('#wlDetail');
    if (!box) return;
    var c = state.wl.selected ? wlFind(state.wl.selected) : null;
    if (!c) {
      box.innerHTML = '<div class="wl-detail-empty"><b>손님을 선택해 주세요</b><p>왼쪽에서 손님을 누르면 조건에 맞는 매물이 순위대로 나옵니다.</p></div>';
      return;
    }
    var matches = wlMatchListings(c);
    var st = WL_STATUSES.indexOf(c.status) !== -1 ? c.status : '대기중';
    var head = '' +
      '<div class="wl-detail-head">' +
        '<div><h3>' + esc(c.name || '이름 미정') + ' <span class="wl-status is-' + wlStatusClass(st) + '">' + esc(st) + '</span></h3>' +
          '<p>' + esc(c.phone || '연락처 미입력') + ' · 예산 ' + (c.budget_max_manwon ? wonLabel(c.budget_max_manwon) + ' 이하' : '미입력') +
          ' · 희망 순익 ' + (c.profit_min_manwon ? wonLabel(c.profit_min_manwon) + ' 이상' : '미입력') + '</p></div>' +
        '<div class="wl-detail-actions">' +
          '<select class="wl-status-select" data-wl-status="' + esc(c.id) + '" aria-label="상태 변경">' +
            WL_STATUSES.map(function (s) { return '<option value="' + esc(s) + '"' + (s === st ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') +
          '</select>' +
          '<button type="button" class="btn btn-quiet" data-wl-edit="' + esc(c.id) + '">수정</button>' +
          '<button type="button" class="btn btn-quiet is-danger" data-wl-del="' + esc(c.id) + '">삭제</button>' +
        '</div>' +
      '</div>' +
      ((c.regions || []).length || (c.categories || []).length || (c.brands || []).length
        ? '<div class="wl-detail-conds">' +
            [(c.regions || []).length ? '<span><i>지역</i>' + esc(c.regions.join(' · ')) + '</span>' : '',
             (c.categories || []).length ? '<span><i>업종</i>' + esc(c.categories.join(' · ')) + '</span>' : '',
             (c.brands || []).length ? '<span><i>브랜드</i>' + esc(c.brands.join(' · ')) + '</span>' : ''].join('') +
          '</div>' : '') +
      (c.memo ? '<p class="wl-detail-memo">' + esc(c.memo).replace(/\n/g, '<br />') + '</p>' : '');

    var listHTML;
    if (!matches.length) {
      listHTML = '<div class="wl-detail-empty"><b>조건에 맞는 매물이 지금은 없습니다</b><p>지역·업종·예산을 조금 넓히면 후보가 늘어납니다. 새 매물이 등록되면 이 손님이 자동으로 다시 매칭됩니다.</p></div>';
    } else {
      listHTML = '<ol class="wl-match-list">' + matches.slice(0, 15).map(function (m, i) {
        var L = m.listing;
        var code = codeOf(L);
        var branch = branchOf(L);
        return '' +
          '<li class="wl-match">' +
            '<div class="wl-match-rank">' + (i + 1) + '</div>' +
            '<div class="wl-match-body">' +
              '<div class="wl-match-top"><b>' + esc(L.brand || '-') + '</b>' +
                '<span class="wl-match-code">' + esc(code) + '</span>' +
                (branch ? '<span class="branch-badge">[' + esc(branch) + ']</span>' : '') +
                '<span class="wl-score">' + m.match.pct + '%</span></div>' +
              '<div class="wl-match-sub">' + esc([L.area, L.category, L.store_spec].filter(Boolean).join(' · ')) + '</div>' +
              '<div class="wl-match-figures">' +
                '<span>총 인수 <b>' + wonLabel(wlCost(L)) + '</b></span>' +
                '<span>월 매출 <b>' + wonLabel((L.monthly_sales && L.monthly_sales.avg_manwon) || 0) + '</b></span>' +
                '<span>월 순익 <b>' + wonLabel(wlProfit(L)) + '</b></span>' +
              '</div>' +
              '<div class="wl-why">' +
                m.match.reasons.map(function (r) { return '<span class="wl-ok">✓ ' + esc(r) + '</span>'; }).join('') +
                m.match.warns.map(function (r) { return '<span class="wl-warn">! ' + esc(r) + '</span>'; }).join('') +
              '</div>' +
            '</div>' +
          '</li>';
      }).join('') + '</ol>' +
      (matches.length > 15 ? '<p class="wl-more">상위 15곳만 표시했습니다. 전체 ' + matches.length + '곳이 조건에 맞습니다.</p>' : '');
    }
    box.innerHTML = head + '<div class="wl-detail-sub"><h4>조건에 맞는 매물 ' + matches.length + '곳</h4></div>' + listHTML;

    var sel = $('[data-wl-status]', box);
    if (sel) sel.addEventListener('change', function () { wlSetStatus(c.id, sel.value); });
    var edit = $('[data-wl-edit]', box);
    if (edit) edit.addEventListener('click', function () { wlOpenForm(c); });
    var del = $('[data-wl-del]', box);
    if (del) del.addEventListener('click', function () { wlDeleteCustomer(c.id); });
  }

  function wlSourceLabel(s) {
    return s === 'detail' ? '상세 보기'
      : s === 'store_detail' ? '상세 상담'
      : s === 'matching' ? 'AI 매칭'
      : s === 'compare' ? '비교 상담'
      : s === 'brand' ? '브랜드관 내역서'
      : s === 'alert' ? '급매 알림'
      : s === 'selftest' ? '자체 점검'
      : '사이트';
  }

  function wlRenderLeads() {
    var box = $('#wlLeads');
    if (!box) return;
    var list = state.wl.leads.slice().sort(function (a, b) {
      return String(b.submitted_at || '').localeCompare(String(a.submitted_at || ''));
    });
    if (!list.length) {
      box.innerHTML = '<div class="wl-detail-empty"><b>아직 사이트 접수가 없습니다</b><p>사이트의 4항목 게이트·AI 매칭·상세 상담으로 접수가 들어오면 텔레그램 알림과 함께 이곳에 자동으로 쌓입니다.</p></div>';
      return;
    }
    box.innerHTML = '<div class="wl-lead-list">' + list.map(function (L) {
      var done = !!L.converted_customer_id;
      return '' +
        '<article class="wl-lead' + (done ? ' is-done' : '') + '">' +
          '<div class="wl-lead-top"><b>' + esc(wlSourceLabel(L.source)) + '</b>' +
            '<span>' + esc(kst(L.submitted_at, true)) + '</span>' +
            (done ? '<span class="wl-from">대기 손님으로 등록됨</span>' : '<span class="wl-new">신규</span>') +
          '</div>' +
          '<div class="wl-lead-owner"><span class="lead-owner-badge">담당 ' + esc(ownerBadge(L)) + '</span></div>' +
          '<div class="wl-lead-mid">' +
            '<span>' + esc([(L.category_list || []).join(' · '), L.brand_text].filter(Boolean).join(' · ') || '업종 미기재') + '</span>' +
            '<span>' + esc((L.region_list || []).join(' · ') || L.region || '지역 미기재') + '</span>' +
            '<span>' + esc(L.budget || '예산 미기재') + '</span>' +
            '<span class="wl-lead-phone">' + esc(L.phone || '연락처 없음') + '</span>' +
          '</div>' +
          (L.stores && L.stores.length ? '<div class="wl-lead-stores">관심 점포: ' + esc(L.stores.join(' / ')) + '</div>' : '') +
          (L.message ? '<div class="wl-lead-msg">' + esc(L.message) + '</div>' : '') +
          '<div class="wl-lead-actions">' +
            (done ? '' : '<button type="button" class="btn btn-gold btn-sm" data-wl-convert="' + esc(L.lead_id) + '">대기 손님으로 등록</button>') +
            '<button type="button" class="btn btn-quiet btn-sm" data-wl-lead-del="' + esc(L.lead_id) + '">접수 삭제</button>' +
          '</div>' +
        '</article>';
    }).join('') + '</div>';

    $all('[data-wl-convert]', box).forEach(function (b) {
      b.addEventListener('click', function () { wlConvertLead(b.getAttribute('data-wl-convert')); });
    });
    $all('[data-wl-lead-del]', box).forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-wl-lead-del');
        if (!window.confirm('이 접수를 삭제할까요? 비공개 Drive 접수 원본에서도 지워집니다.')) return;
        state.wl.leads = state.wl.leads.filter(function (x) { return !x || x.lead_id !== id; });
        wlCache();
        wlRenderLeads();
        wlPost({ action: 'deleteLead', lead_id: id }).then(function (r) {
          toast(r && r.ok ? '접수를 삭제했습니다.' : '이 화면에서 지웠습니다. Drive 삭제는 다시 시도해 주세요.');
        });
      });
    });
  }

  function wlRenderPickOptions() {
    var sel = $('#wlPickListing');
    if (!sel) return;
    var current = sel.value || state.wl.pickCode;
    var opts = ['<option value="">매물을 고르세요 (번호·브랜드·지역으로 찾기)</option>'];
    state.listings.forEach(function (L) {
      if (!L || L.visible === false || L.status === 'closed') return;
      var code = codeOf(L);
      opts.push('<option value="' + esc(code) + '">' + esc(code + ' · ' + (L.brand || '') + ' · ' + (L.area || '')) + '</option>');
    });
    sel.innerHTML = opts.join('');
    if (current) sel.value = current;
  }

  function wlRenderListingResult() {
    var box = $('#wlListingResult');
    if (!box) return;
    var code = state.wl.pickCode;
    if (!code) {
      box.innerHTML = '';
      return;
    }
    var L = wlFindListingByCode(code);
    if (!L) {
      box.innerHTML = '<div class="wl-detail-empty"><b>' + esc(code) + ' 매물을 찾지 못했습니다</b><p>매장 DB에 있는 번호인지 확인해 주세요.</p></div>';
      return;
    }
    var list = wlMatchCustomers(L);
    var head = '' +
      '<div class="wl-listing-head">' +
        '<div><b>' + esc(L.brand || '-') + '</b> <span class="wl-match-code">' + esc(codeOf(L)) + '</span>' +
          '<p>' + esc([L.area, L.category, L.store_spec].filter(Boolean).join(' · ')) + '</p></div>' +
        '<div class="wl-listing-figs">총 인수 <b>' + wonLabel(wlCost(L)) + '</b> · 월 순익 <b>' + wonLabel(wlProfit(L)) + '</b></div>' +
      '</div>';
    if (!list.length) {
      box.innerHTML = head + '<div class="wl-detail-empty"><b>이 매물에 맞는 대기 손님이 없습니다</b><p>손님 조건(지역·업종·예산)을 확인하거나, 이 매물을 새 손님에게 소개해 보세요.</p></div>';
      return;
    }
    box.innerHTML = head + '<div class="wl-cust-match">' + list.map(function (m) {
      var c = m.customer;
      return '' +
        '<div class="wl-cust-row" data-wl-select="' + esc(c.id) + '">' +
          '<div class="wl-cust-main"><b>' + esc(c.name || '이름 미정') + '</b>' +
            '<span>' + esc([(c.regions || []).join('·'), (c.categories || []).join('·'), c.phone].filter(Boolean).join(' · ')) + '</span></div>' +
          '<div class="wl-cust-why">' +
            m.match.reasons.map(function (r) { return '<span class="wl-ok">✓ ' + esc(r) + '</span>'; }).join('') +
            m.match.warns.map(function (r) { return '<span class="wl-warn">! ' + esc(r) + '</span>'; }).join('') +
          '</div>' +
          '<div class="wl-score">' + m.match.pct + '%</div>' +
        '</div>';
    }).join('') + '</div>';
    $all('[data-wl-select]', box).forEach(function (el) {
      el.addEventListener('click', function () {
        state.wl.selected = el.getAttribute('data-wl-select');
        wlRender();
        var detail = $('#wlDetail');
        if (detail) detail.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });
  }

  function wlCsv() {
    if (!state.wl.customers.length) { toast('내려받을 대기 손님이 없습니다.'); return; }
    var head = ['이름', '연락처', '희망 지역', '희망 업종', '선호 브랜드', '최대 예산(만원)', '최소 월 순익(만원)', '상태', '맞는 매물 수', '메모', '등록일'];
    var rows = state.wl.customers.map(function (c) {
      return [
        c.name || '', c.phone || '', (c.regions || []).join(' / '), (c.categories || []).join(' / '),
        (c.brands || []).join(' / '), c.budget_max_manwon || '', c.profit_min_manwon || '',
        c.status || '', wlMatchListings(c).length, c.memo || '', kst(c.created_at)
      ].map(csvCell).join(',');
    });
    saveCsv('ap-waitlist-' + todayStamp() + '.csv', head, rows);
    toast(state.wl.customers.length + '명을 CSV로 내려받았습니다.');
  }

  /* 새 매물을 저장하면 그 자리에서 맞는 대기 손님을 알려 줍니다. */
  function wlAfterStoreSave(L) {
    if (!L || !state.wl.loaded) return;
    var n = wlMatchCount(L);
    var code = codeOf(L);
    if (n > 0) {
      toast('이 매물에 맞는 대기 손님 ' + n + '명이 있습니다. [대기 손님·매칭]에서 확인하세요.');
      state.wl.pickCode = code;
      var sel = $('#wlPickListing');
      if (sel) sel.value = code;
      wlRenderListingResult();
    } else if (state.wl.customers.length) {
      toast('저장했습니다. 지금 조건으로는 맞는 대기 손님이 없습니다.');
    }
  }

  /* 매장 카드의 '대기 손님 N' 버튼 → 대기 손님 탭의 매물→손님 결과로 이동 */
  function wlOpenForListing(id) {
    var L = findListing(id);
    if (!L) return;
    var code = codeOf(L);
    state.wl.pickCode = code;
    var wlIdx = tabIndexOf('#tabWaitlist');
    selectTab(wlIdx >= 0 ? wlIdx : 4);
    wlRenderPickOptions();
    var sel = $('#wlPickListing');
    if (sel) sel.value = code;
    wlRenderListingResult();
    var box = $('#wlListingResult');
    if (box) box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function initWaitlist() {

    var btnSync = $('#btnWlSync');
    if (btnSync) btnSync.addEventListener('click', function () {
      btnSync.disabled = true;
      wlLoad(true).then(function () { btnSync.disabled = false; });
    });
    var btnNew = $('#btnWlNew');
    if (btnNew) btnNew.addEventListener('click', function () { wlOpenForm(null); });
    var btnCsv = $('#btnWlCsv');
    if (btnCsv) btnCsv.addEventListener('click', wlCsv);
    var form = $('#wlForm');
    if (form) form.addEventListener('submit', onChangeWlForm);
    var cancel = $('#wlFormCancel');
    if (cancel) cancel.addEventListener('click', wlCloseForm);
    var close = $('#wlFormClose');
    if (close) close.addEventListener('click', wlCloseForm);
    $all('#wlFilters .chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        state.wl.filter = chip.getAttribute('data-wl-filter') || 'all';
        wlRender();
      });
    });
    var pick = $('#wlPickListing');
    if (pick) pick.addEventListener('change', function () {
      state.wl.pickCode = pick.value;
      wlRenderListingResult();
    });
    var btnMatch = $('#btnWlMatchListing');
    if (btnMatch) btnMatch.addEventListener('click', function () {
      var sel = $('#wlPickListing');
      if (!sel || !sel.value) { toast('먼저 매물을 골라 주세요.'); return; }
      state.wl.pickCode = sel.value;
      wlRenderListingResult();
    });
  }

  /* ---------------- boot ---------------- */
  /* ---------------- 📞 점주 연락처 DB (비공개 Drive · ap-owner-contacts.json) ----------------
     점주·담당자 전화번호는 공개 사이트(GitHub) 어느 파일에도 넣지 않고,
     물건카드와 같은 비공개 Drive 폴더의 ap-owner-contacts.json 에만 저장합니다.
     읽기(getOwnerContacts)·쓰기(saveOwnerContacts) 둘 다 Apps Script 의 CARD_SECRET_KEY
     (=관리자 [알림 설정 → 물건카드 연동] 키) 검증을 통과해야 합니다.
     이 화면은 연락처를 localStorage 에 남기지 않고, 탭을 열 때마다 Drive에서 받아
     메모리에만 둡니다. */
  var OWNER_SCHEMA = 'ap-owner-contacts/1';
  var OWNER_FILE_LABEL = 'ap-owner-contacts.json';

  function ownerGet() { return cardGet('getOwnerContacts', ''); }

  function ownerNote(text, kind) {
    var el = $('#ownerNote');
    if (!el) return;
    el.textContent = text || '';
    el.className = 'admin-notice' + (kind === 'err' ? ' oc-note-err' : '');
  }

  function ownerList() { return (state.owner && state.owner.contacts) || []; }

  function ownerDigits(v) { return String(v == null ? '' : v).replace(/[^0-9]/g, ''); }

  /* 050 안심번호는 11자리(050x-xxx-xxxx · 4-3-4)와 12자리(050x-xxxx-xxxx · 4-4-4)로
     표기가 갈립니다. 010과 같이 3-4-4로 자르면 050-0000-0000 처럼 잘못 보이므로,
     050으로 시작하는 번호는 자릿수에 맞춰 4-3-4 / 4-4-4 로 나눕니다. */
  function ownerPhoneFmt(v) {
    var d = ownerDigits(v);
    if (d.slice(0, 3) === '050') {
      if (d.length === 12) return d.slice(0, 4) + '-' + d.slice(4, 8) + '-' + d.slice(8);
      if (d.length === 11) return d.slice(0, 4) + '-' + d.slice(4, 7) + '-' + d.slice(7);
    }
    if (d.length === 11) return d.slice(0, 3) + '-' + d.slice(3, 7) + '-' + d.slice(7);
    if (d.length === 10 && d.slice(0, 2) === '02') return d.slice(0, 2) + '-' + d.slice(2, 6) + '-' + d.slice(6);
    if (d.length === 10) return d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6);
    if (d.length === 9 && d.slice(0, 2) === '02') return d.slice(0, 2) + '-' + d.slice(2, 5) + '-' + d.slice(5);
    return String(v == null ? '' : v).trim();
  }

  function ownerPhones(c) {
    return ((c && c.phones) || []).slice().sort(function (a, b) {
      return Number(a.seq || 0) - Number(b.seq || 0);
    });
  }

  function ownerPrimary(c) {
    var arr = ownerPhones(c);
    return arr.length ? arr[arr.length - 1].tel : '';
  }

  function ownerLoc(c) {
    return [c.region, c.dong].filter(Boolean).join(' ');
  }

  function ownerToday() {
    var s = todayStamp();
    return s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6, 8);
  }

  function ownerMatches(c, q) {
    if (!q) return true;
    var words = q.toLowerCase().split(/\s+/).filter(Boolean);
    var hay = [
      c.brand, c.store, c.region, c.district, c.sido, c.dong, c.address,
      c.ceo, c.manager, c.source, c.source_title, c.note,
      ownerPhones(c).map(function (p) { return p.tel + ' ' + ownerDigits(p.tel); }).join(' ')
    ].join(' ').toLowerCase();
    return words.every(function (w) { return hay.indexOf(w) !== -1; });
  }

  function ownerCountLabel() {
    return ownerList().length + '곳';
  }

  /* 시·도 — sido 값이 없으면 region 첫 낱말("서울 강동구" → "서울")을 씁니다. */
  function ownerSido(c) {
    var s = String((c && c.sido) || '').trim();
    if (s) return s;
    return String((c && c.region) || '').trim().split(/\s+/)[0] || '';
  }

  function ownerBrandName(c) {
    return String((c && c.brand) || '').trim();
  }

  /* 검색어와 별개로 지역·브랜드 필터만 비교합니다. */
  function ownerFilterMatch(c, region, brand) {
    if (region && ownerSido(c) !== region) return false;
    if (brand && ownerBrandName(c) !== brand) return false;
    return true;
  }

  function ownerNum(n) {
    return String(Number(n) || 0).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  /* 지역 순서 — 수집을 시작한 수도권·충청 순서. 이후 지역은 건수 많은 순. */
  var OWNER_REGION_ORDER = ['서울', '경기', '인천', '대전', '세종', '충북', '충남'];

  /* 지역·브랜드 원클릭 칩을 실제 점주 DB에서 뽑아 채웁니다.
     · 지역 칩 건수 = 검색어 + 고른 브랜드에 맞는 건수
     · 브랜드 칩 건수 = 검색어 + 고른 지역에 맞는 건수
     이렇게 하면 '서울'을 누르는 순간 브랜드마다 서울 건수가 바로 보입니다.
     브랜드는 PC에서 칩, 휴대폰(768px 이하)에서 드롭다운으로 보이며
     둘 모두 같은 state.ownerFilters.brand 값을 그리므로 언제나 서로 맞춰집니다. */
  function renderOwnerFilters(q) {
    var regionBox = $('#ownerRegionChips');
    var brandBox = $('#ownerBrandChips');
    var brandSel = $('#ownerBrandSelect');
    if (!regionBox || !brandBox) return;
    var f = state.ownerFilters || (state.ownerFilters = { region: '', brand: '' });
    var all = ownerList();
    var regions = [];
    var brands = [];
    var regionCount = {};
    var brandCount = {};
    var regionTotal = 0;
    var brandTotal = 0;
    all.forEach(function (c) {
      var r = ownerSido(c);
      var b = ownerBrandName(c);
      if (r && regions.indexOf(r) === -1) regions.push(r);
      if (b && brands.indexOf(b) === -1) brands.push(b);
      if (!ownerMatches(c, q)) return;
      if (!f.brand || b === f.brand) {
        regionTotal++;
        if (r) regionCount[r] = (regionCount[r] || 0) + 1;
      }
      if (!f.region || r === f.region) {
        brandTotal++;
        if (b) brandCount[b] = (brandCount[b] || 0) + 1;
      }
    });
    /* 데이터가 바뀌어 고른 값이 사라졌으면 전체로 되돌립니다. */
    if (f.region && regions.indexOf(f.region) === -1) f.region = '';
    if (f.brand && brands.indexOf(f.brand) === -1) f.brand = '';

    regions.sort(function (a, b) {
      var ia = OWNER_REGION_ORDER.indexOf(a);
      var ib = OWNER_REGION_ORDER.indexOf(b);
      if (ia === -1) ia = OWNER_REGION_ORDER.length;
      if (ib === -1) ib = OWNER_REGION_ORDER.length;
      if (ia !== ib) return ia - ib;
      return (regionCount[b] || 0) - (regionCount[a] || 0) || String(a).localeCompare(String(b), 'ko');
    });
    brands.sort(function (a, b) {
      return (brandCount[b] || 0) - (brandCount[a] || 0) || String(a).localeCompare(String(b), 'ko');
    });

    function chipHtml(value, label, n, on) {
      return '<button class="chip" type="button" data-owner-chip="' + esc(value) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
        esc(label) + ' <b>' + ownerNum(n) + '</b></button>';
    }
    regionBox.innerHTML = chipHtml('', '전체', regionTotal, !f.region) +
      regions.map(function (r) {
        return chipHtml(r, r, regionCount[r] || 0, f.region === r);
      }).join('');
    brandBox.innerHTML = chipHtml('', '전체', brandTotal, !f.brand) +
      brands.map(function (b) {
        return chipHtml(b, b, brandCount[b] || 0, f.brand === b);
      }).join('');
    /* 휴대폰 드롭다운 — 칩과 같은 교차 건수를 '전체 (2,106)' 모양으로 보여 줍니다. */
    if (brandSel) {
      brandSel.innerHTML = '<option value="">전체 (' + ownerNum(brandTotal) + ')</option>' +
        brands.map(function (b) {
          return '<option value="' + esc(b) + '">' + esc(b) + ' (' + ownerNum(brandCount[b] || 0) + ')</option>';
        }).join('');
      brandSel.value = f.brand || '';
      if (brandSel.value !== (f.brand || '')) brandSel.value = '';
    }
  }

  /* 카드 제목 — 브랜드 배지가 앞에 따로 서므로, storeName 앞에 붙은 브랜드명은 떼고
     지점명만 보여 줍니다(예: brand '컴포즈커피' + store '컴포즈커피 OO점'
     → '컴포즈커피' 배지 + 'OO점'). Drive 데이터는 그대로 두고 화면에서만 자릅니다.
     브랜드 표기가 데이터마다 조금씩 달라도(메가MGC커피·메가엠지씨커피·메가커피) 잡도록
     같은 브랜드의 다른 표기를 함께 둡니다. */
  var OWNER_BRAND_ALIASES = {
    '메가MGC커피': ['메가엠지씨커피', '메가엠지씨', '메가MGC', '메가커피', '메가'],
    '컴포즈커피': ['컴포즈'],
    '투썸플레이스': ['투썸'],
    '우지커피': ['우지'],
    '교촌치킨': ['교촌'],
    '맘스터치': ['맘스'],
    '배스킨라빈스': ['베스킨라빈스31', '배스킨라빈스31', '베스킨라빈스'],
    '이디야커피': ['이디야'],
    'BHC치킨': ['BHC'],
    'BBQ치킨': ['BBQ'],
    '할리스커피': ['할리스'],
    '매머드커피': ['매머드'],
    '서브웨이': ['써브웨이', 'SUBWAY']
  };

  /* store가 prefix로 시작하면 그 뒤(지점명)를 돌려주고, 아니면 빈 문자열.
     띄어쓰기 차이는 무시하고 비교합니다. */
  function ownerCutPrefix(store, prefix) {
    var s = String(store == null ? '' : store);
    var p = String(prefix == null ? '' : prefix);
    if (!p) return '';
    var i = 0;
    var j = 0;
    while (i < s.length && j < p.length) {
      if (/\s/.test(s.charAt(i))) { i++; continue; }
      if (/\s/.test(p.charAt(j))) { j++; continue; }
      if (s.charAt(i) !== p.charAt(j)) return '';
      i++;
      j++;
    }
    if (j < p.length) return '';
    return s.slice(i).replace(/^[\s·\-|:]+/, '').trim();
  }

  /* 카드에 보여 줄 지점명 — 브랜드 접두를 뗀 storeName. 뗄 게 없으면 원래 storeName. */
  function ownerBranchName(c) {
    var store = String((c && c.store) || '').trim();
    var brand = String((c && c.brand) || '').trim();
    if (!store) return '';
    if (brand) {
      var list = [brand].concat(OWNER_BRAND_ALIASES[brand] || []);
      list.sort(function (a, b) { return String(b).length - String(a).length; });
      var storeFlat = store.replace(/\s+/g, '');
      for (var i = 0; i < list.length; i++) {
        var rest = ownerCutPrefix(store, list[i]);
        if (rest) return rest;
        /* 매장명이 브랜드명뿐이면(지점명 없음) 그대로 보여 줍니다. */
        if (storeFlat === String(list[i] == null ? '' : list[i]).replace(/\s+/g, '')) return store;
      }
    }
    return store;
  }

  /* 이 행을 지금 로그인한 사람이 수정할 수 있는지 — 최종관리자, 또는 본인이 추가한 행(서버가 added_by 를 기록). */
  function ownerCanEdit(c) {
    if (isMaster()) return true;
    if (!c || !c.added_by) return false;
    var me = currentAccount();
    return !!me && String(c.added_by).toLowerCase() === String(me.id).toLowerCase();
  }

  function ownerCardHtml(c) {
    var phones = ownerPhones(c);
    var canEdit = ownerCanEdit(c);
    var primary = ownerPrimary(c);
    var hist = phones.map(function (p, i) {
      var label = (p.seq || (i + 1)) + '차';
      var tip = [p.date, p.source, p.note].filter(Boolean).join(' · ');
      return (i ? '<span class="oc-arrow">→</span>' : '') +
        '<a class="oc-no" href="tel:' + esc(ownerDigits(p.tel)) + '" title="' + esc(tip) + '">' +
        esc(label) + ' ' + esc(ownerPhoneFmt(p.tel)) + '</a>';
    }).join('');
    var people = [];
    if (c.ceo) people.push('대표 <b>' + esc(c.ceo) + '</b>');
    if (c.manager) people.push('담당 <b>' + esc(c.manager) + '</b>');
    var meta = [];
    if (c.posted_at) meta.push('최근 공고 ' + esc(c.posted_at));
    if (c.source) meta.push(esc(c.source));
    var srcLink = c.source_url
      ? '<a href="' + esc(c.source_url) + '" target="_blank" rel="noopener">공고 원문 ↗</a>'
      : '';
    return '<article class="oc-card" data-id="' + esc(c.id) + '">' +
      '<div class="oc-main">' +
        '<div class="oc-title">' +
          (c.brand ? '<span class="oc-brand">' + esc(c.brand) + '</span>' : '') +
          '<b title="' + esc(c.store || '') + '">' + esc(ownerBranchName(c) || '(매장명 없음)') + '</b>' +
          (ownerLoc(c) ? '<span class="oc-loc">' + esc(ownerLoc(c)) + '</span>' : '') +
        '</div>' +
        (c.address ? '<p class="oc-addr">' + esc(c.address) + '</p>' : '') +
        (people.length ? '<div class="oc-people"><span>' + people.join('</span><span>') + '</span></div>' : '') +
        (meta.length || srcLink ? '<div class="oc-meta"><span>' + meta.join('</span><span>') + '</span>' + srcLink + '</div>' : '') +
        (c.note ? '<p class="oc-note">' + esc(c.note) + '</p>' : '') +
      '</div>' +
      '<div class="oc-side">' +
        (primary
          ? '<a class="oc-call" href="tel:' + esc(ownerDigits(primary)) + '">📞 ' + esc(ownerPhoneFmt(primary)) + '</a>'
          : '<span class="oc-note">번호 없음</span>') +
        (hist ? '<div class="oc-history">' + hist + '</div>' : '') +
        (canEdit
          ? '<div class="oc-actions">' +
              '<button type="button" data-oc="edit" data-id="' + esc(c.id) + '">수정</button>' +
              '<button type="button" data-oc="phone" data-id="' + esc(c.id) + '">번호 추가</button>' +
              (isMaster() ? '<button type="button" class="danger" data-oc="del" data-id="' + esc(c.id) + '">삭제</button>' : '') +
            '</div>'
          : (isManagerUp()
              /* 본인이 추가한 행은 아니지만 관리자는 기존 매장에 새 번호만 뒤에 이어 붙일 수 있습니다(기존 정보·번호 수정·삭제 불가). */
              ? '<div class="oc-actions">' +
                  '<button type="button" data-oc="phone" data-id="' + esc(c.id) + '">번호 추가</button>' +
                '</div>'
              : '')) +
      '</div>' +
    '</article>';
  }

  function ownerRender() {
    var box = $('#ownerList');
    if (!box) return;
    var input = $('#ownerSearch');
    var q = (input && input.value ? String(input.value) : '').trim();
    var all = ownerList();
    var region = state.ownerFilters.region;
    var brand = state.ownerFilters.brand;
    var list = all.filter(function (c) {
      return ownerMatches(c, q) && ownerFilterMatch(c, region, brand);
    });
    renderOwnerFilters(q);
    var filtered = !!(q || region || brand);
    var countEl = $('#ownerCountLabel');
    if (countEl) countEl.textContent = (filtered
      ? '조회 ' + ownerNum(list.length) + ' / 전체 ' + ownerNum(all.length)
      : ownerNum(all.length)) + '곳';
    var tabEl = $('#tabOwnerCount');
    if (tabEl) tabEl.textContent = ownerNum(all.length);
    var empty = $('#ownerEmpty');
    if (empty) {
      empty.hidden = !!list.length;
      var strong = empty.querySelector('strong');
      if (strong) strong.textContent = filtered ? '조건에 맞는 연락처가 없습니다' : '아직 등록된 점주 연락처가 없습니다';
      var note = empty.querySelector('p');
      if (note) note.innerHTML = filtered
        ? '검색어나 지역·브랜드 필터를 비우면 전체 연락처가 다시 보입니다.'
        : '<b>+ 점주 연락처 추가</b>로 첫 연락처를 저장하면 비공개 Drive에 바로 기록됩니다.';
    }
    /* 2026-12-31 — 점주 연락처도 초기 일부만 렌더하고 '더보기'로 늘립니다(3,500+건 전량 렌더 방지). */
    var page = listPageSize();
    var limit = state.ownerLimit > 0 ? state.ownerLimit : page;
    var shown = list.length > limit ? list.slice(0, limit) : list;
    box.innerHTML = shown.map(ownerCardHtml).join('') +
      (list.length > shown.length
        ? '<div class="admin-more"><button type="button" class="btn btn-quiet" id="ownerMoreBtn">더보기 (' + ownerNum(shown.length) + ' / ' + ownerNum(list.length) + '곳)</button></div>'
        : '');
    var moreBtn = $('#ownerMoreBtn', box);
    if (moreBtn) moreBtn.addEventListener('click', function () {
      state.ownerLimit = (state.ownerLimit > 0 ? state.ownerLimit : page) + page;
      ownerRender();
    });
  }

  function ownerLoad(force) {
    if (!canOwnerDb()) {
      ownerNote('점주 연락처 DB는 최종관리자·관리자만 열람할 수 있습니다.', 'err');
      ownerRender();
      return Promise.resolve({ ok: false, reason: 'forbidden_role' });
    }
    var cfg = cardConfig();
    if (!cfg.endpoint || (!cfg.secret && !sessionToken())) {
      ownerNote('연동 설정이 없어 점주 연락처를 불러오지 못했습니다. [알림 설정 → 물건카드 연동]에 웹 앱 주소와 연동 키를 저장해 주세요.', 'err');
      ownerRender();
      return Promise.resolve({ ok: false, reason: 'no-secret' });
    }
    if (state.owner.busy && state.owner.pending) return state.owner.pending;
    state.owner.busy = true;
    ownerNote('비공개 Drive에서 점주 연락처를 확인하는 중…');
    var p = ownerGet().then(function (r) {
      state.owner.busy = false;
      if (r && r.ok) {
        var d = r.data || {};
        state.owner.contacts = Array.isArray(d.contacts) ? d.contacts : [];
        state.owner.source_note = d.source_note || '';
        state.owner.updated = r.updated || d.updated_at || '';
        state.owner.fileId = r.fileId || '';
        state.owner.loaded = true;
        ownerRender();
        ownerNote(ownerNum(ownerList().length) + '곳 · 비공개 Drive ' + OWNER_FILE_LABEL +
          (state.owner.updated ? ' (' + kst(state.owner.updated, true) + ' 기준)' : ' (파일 없음 — 저장하면 만들어집니다)'));
      } else {
        var why = (r && r.reason) || 'error';
        var msg = why === 'forbidden_role' ? '점주 연락처 DB는 최종관리자·관리자만 열람할 수 있습니다.'
          : why === 'session_expired' ? '로그인이 만료되었습니다. 다시 로그인해 주세요.'
          : why === 'unauthorized' ? '연동 키가 Apps Script와 다릅니다. [알림 설정 → 물건카드 연동]에서 키를 확인해 주세요.'
          : why === 'unknown_action' ? 'Apps Script에 점주 연락처 기능(새 버전)이 아직 배포되지 않았습니다.'
          : why === 'no-secret' ? '연동 키가 저장되지 않았습니다. [알림 설정 → 물건카드 연동]에 키를 넣어 주세요.'
          : why === 'network' ? '웹 앱에 연결하지 못했습니다. 잠시 뒤 [Drive에서 새로고침]을 눌러 주세요.'
          : '점주 연락처를 받지 못했습니다 (' + why + ').';
        ownerNote(msg, 'err');
        ownerRender();
      }
      return r;
    });
    state.owner.pending = p;
    return p;
  }

  function ownerSaveAll(payload) {
    var cfg = cardConfig();
    if (!cfg.endpoint) return Promise.resolve({ ok: false, reason: 'no-endpoint' });
    if (!cfg.secret && !sessionToken()) return Promise.resolve({ ok: false, reason: 'no-secret' });
    var body = { action: 'saveOwnerContacts', saved_at: new Date().toISOString(), data: payload };
    var af = authFields();
    for (var ak in af) if (Object.prototype.hasOwnProperty.call(af, ak)) body[ak] = af[ak];
    return fetch(cfg.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body)
    }).then(function (res) {
      return res.text().then(function (t) {
        var j = safeParse(t);
        if (j && typeof j === 'object') return j;
        return { ok: false, reason: 'HTTP ' + res.status };
      });
    }).catch(function (err) {
      return { ok: false, reason: 'network', message: String((err && err.message) || err) };
    });
  }

  function ownerPersist(doneMsg, before) {
    var form = $('#ownerForm');
    var btn = form ? $('button[type="submit"]', form) : null;
    var msg = $('#ownerFormMsg');
    if (btn) { btn.disabled = true; btn.textContent = '저장 중…'; }
    ownerNote('비공개 Drive에 저장하는 중…');
    return ownerSaveAll({
      schema: OWNER_SCHEMA,
      source_note: state.owner.source_note || '',
      contacts: state.owner.contacts
    }).then(function (r) {
      if (btn) { btn.disabled = false; btn.textContent = '저장'; }
      if (r && r.ok) {
        toast(doneMsg + ' 비공개 Drive에 저장했습니다.');
        ownerCloseForm();
        return ownerLoad(true);
      }
      if (before) { state.owner.contacts = before; ownerRender(); }
      var why = (r && r.reason) || 'error';
      var text = why === 'forbidden_delete' ? '관리자는 점주 연락처를 삭제할 수 없습니다. 다른 곳에서 바뀐 연락처가 있어 저장이 막혔습니다. [Drive에서 새로고침] 후 다시 추가해 주세요.'
        : why === 'forbidden_update' ? '기존 연락처 수정은 최종관리자만 할 수 있습니다. 다른 곳에서 바뀐 연락처가 있어 저장이 막혔을 수 있으니 [Drive에서 새로고침] 후 다시 시도해 주세요.'
        : why === 'duplicate_id' ? '같은 번호의 연락처가 이미 있습니다. [Drive에서 새로고침] 후 다시 추가해 주세요.'
        : why === 'forbidden_role' ? '점주 연락처 DB는 최종관리자·관리자만 저장할 수 있습니다.'
        : why === 'unauthorized' ? '연동 키가 Apps Script와 다릅니다. [알림 설정 → 물건카드 연동]에서 키를 확인해 주세요.'
        : why === 'network' ? '저장 응답을 받지 못했습니다. [Drive에서 새로고침]으로 실제 저장 여부를 먼저 확인해 주세요.'
        : why === 'no-secret' ? '연동 키가 없습니다. [알림 설정 → 물건카드 연동]에 키를 저장해 주세요.'
        : '저장하지 못했습니다 (' + why + ').';
      if (msg) { msg.textContent = text; msg.hidden = false; }
      ownerNote(text, 'err');
      return r;
    });
  }

  function ownerCloseForm() {
    var form = $('#ownerForm');
    if (form) form.hidden = true;
    state.ownerEditId = null;
    var msg = $('#ownerFormMsg');
    if (msg) { msg.hidden = true; msg.textContent = ''; }
  }

  function ownerOpenForm(id, focusPhone) {
    var form = $('#ownerForm');
    if (!form) return;
    var c = id ? ownerList().filter(function (x) { return x.id === id; })[0] : null;
    /* 최종관리자도, 본인이 추가한 행(added_by)도 아니면 '번호 추가'만 엽니다 — 기존 정보는 수정할 수 없고
       전화번호 칸만 보여 주며, 저장할 때 기존 행에 새 번호 항목만 뒤에 이어 붙입니다(서버도 append-only 만 허용). */
    var phoneOnly = !!(c && !ownerCanEdit(c));
    if (phoneOnly && !isManagerUp()) { toast('기존 연락처 수정은 최종관리자만 할 수 있습니다.'); return; }
    state.ownerEditId = c ? c.id : null;
    var title = $('#ownerFormTitle');
    if (title) title.textContent = c
      ? (phoneOnly ? '번호 추가 · ' : '점주 연락처 수정 · ') + (c.store || '')
      : '점주 연락처 추가';
    var labels = form.querySelectorAll('.oc-grid > label');
    for (var li = 0; li < labels.length; li++) {
      labels[li].hidden = phoneOnly ? !labels[li].querySelector('#ocPhone') : false;
    }
    var memo = form.querySelector('.oc-memo');
    if (memo) memo.hidden = phoneOnly;
    var region = c ? String(c.region || '') : '';
    var parts = region.split(/\s+/).filter(Boolean);
    $('#ocSido').value = c ? (c.sido || parts[0] || '') : '서울';
    $('#ocDistrict').value = c ? (c.district || parts.slice(1).join(' ') || '') : '';
    $('#ocBrand').value = c ? (c.brand || '') : '컴포즈커피';
    $('#ocStore').value = c ? (c.store || '') : '';
    $('#ocDong').value = c ? (c.dong || '') : '';
    $('#ocAddress').value = c ? (c.address || '') : '';
    $('#ocCeo').value = c ? (c.ceo || '') : '';
    $('#ocManager').value = c ? (c.manager || '') : '';
    $('#ocPosted').value = c ? (c.posted_at || '') : '';
    $('#ocSource').value = c ? (c.source || '') : '알바몬';
    $('#ocUrl').value = c ? (c.source_url || '') : '';
    $('#ocMemo').value = c ? (c.note || '') : '';
    var phone = $('#ocPhone');
    phone.value = '';
    var nextSeqLabel = ownerPhones(c).length;
    ownerPhones(c).forEach(function (p) { var n = parseInt(p && p.seq, 10); if (isFinite(n) && n > nextSeqLabel) nextSeqLabel = n; });
    phone.placeholder = c
      ? '새 번호를 넣으면 ' + (nextSeqLabel + 1) + '차로 쌓입니다'
      : '010-0000-0000';
    var msg = $('#ownerFormMsg');
    if (msg) { msg.hidden = true; msg.textContent = ''; }
    form.hidden = false;
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    var focusEl = focusPhone ? phone : $('#ocStore');
    if (focusEl) focusEl.focus({ preventScroll: true });
  }

  function ownerSubmit(e) {
    if (e) e.preventDefault();
    var msg = $('#ownerFormMsg');
    if (msg) { msg.hidden = true; msg.textContent = ''; }
    function fail(text) { if (msg) { msg.textContent = text; msg.hidden = false; } }

    var store = val('#ocStore');
    var phoneRaw = val('#ocPhone');
    var id = state.ownerEditId;
    var existing = id ? ownerList().filter(function (x) { return x.id === id; })[0] : null;
    var phoneOnly = !!(existing && !ownerCanEdit(existing));
    if (phoneOnly && !isManagerUp()) { fail('기존 연락처 수정은 최종관리자만 할 수 있습니다.'); return; }
    if (!store) { fail('매장명을 입력해 주세요.'); return; }
    if (phoneRaw && ownerDigits(phoneRaw).length < 8) { fail('전화번호를 확인해 주세요.'); return; }
    if (!existing && !phoneRaw) { fail('전화번호를 입력해 주세요. 첫 번호가 1차 이력이 됩니다.'); return; }

    /* 남의 기존 행에는 새 번호만 뒤에 이어 붙입니다 — 기존 정보·기존 번호는 그대로 두고 phones 끝에 새 항목 하나만 더해 보냅니다.
       서버가 기존 항목 앞부분이 원본과 같은지 확인한 뒤 새 항목에만 seq(기존 max+1)·added_by 를 붙여 저장합니다. */
    if (phoneOnly) {
      if (!phoneRaw) { fail('추가할 새 전화번호를 입력해 주세요.'); return; }
      var newDigits = ownerDigits(phoneRaw);
      var dupPhone = ownerPhones(existing).some(function (p) { return ownerDigits(p.tel) === newDigits; });
      if (dupPhone) { fail('이미 등록된 번호입니다. 새 번호를 입력해 주세요.'); return; }
      var beforeOnly = JSON.parse(JSON.stringify(state.owner.contacts));
      var rawPhones = (existing.phones instanceof Array) ? existing.phones.slice() : [];
      var maxSeq = rawPhones.length;
      rawPhones.forEach(function (p) { var n = parseInt(p && p.seq, 10); if (isFinite(n) && n > maxSeq) maxSeq = n; });
      var addPhone = { seq: maxSeq + 1, tel: ownerPhoneFmt(phoneRaw), date: ownerToday(), source: existing.source || '', note: '관리자 추가' };
      var rowOnly = {};
      Object.keys(existing).forEach(function (k) { rowOnly[k] = existing[k]; });
      rowOnly.phones = rawPhones.concat([addPhone]);
      var listOnly = state.owner.contacts.slice();
      for (var oi = 0; oi < listOnly.length; oi++) { if (listOnly[oi].id === existing.id) { listOnly[oi] = rowOnly; break; } }
      state.owner.contacts = listOnly;
      ownerRender();
      ownerPersist('번호를 추가했습니다.', beforeOnly);
      return;
    }

    var fields = {
      brand: val('#ocBrand'),
      store: store,
      sido: val('#ocSido'),
      district: val('#ocDistrict'),
      dong: val('#ocDong'),
      address: val('#ocAddress'),
      ceo: val('#ocCeo'),
      manager: val('#ocManager'),
      posted_at: val('#ocPosted'),
      source: val('#ocSource'),
      source_url: val('#ocUrl'),
      note: val('#ocMemo')
    };
    fields.region = [fields.sido, fields.district].filter(Boolean).join(' ') || (existing && existing.region) || '';

    var before = JSON.parse(JSON.stringify(state.owner.contacts));
    var nextPhone = null;
    if (phoneRaw) {
      var seq = existing ? (ownerPhones(existing).length + 1) : 1;
      nextPhone = { seq: seq, tel: ownerPhoneFmt(phoneRaw), date: ownerToday(), source: fields.source || '', note: existing ? '관리자 추가' : '최초 수집' };
    }

    if (existing) {
      var list = state.owner.contacts.slice();
      var idx = -1;
      for (var i = 0; i < list.length; i++) { if (list[i].id === existing.id) { idx = i; break; } }
      var merged = {};
      Object.keys(existing).forEach(function (k) { merged[k] = existing[k]; });
      Object.keys(fields).forEach(function (k) { merged[k] = fields[k]; });
      merged.updated_at = new Date().toISOString();
      if (nextPhone) merged.phones = ownerPhones(existing).concat([nextPhone]);
      if (idx >= 0) list[idx] = merged;
      state.owner.contacts = list;
      ownerRender();
      ownerPersist('수정했습니다.', before);
      return;
    }

    var maxN = 0;
    state.owner.contacts.forEach(function (c) {
      var m = /^OC-(\d+)$/.exec(String(c.id || ''));
      if (m) maxN = Math.max(maxN, Number(m[1]));
    });
    var nowIso = new Date().toISOString();
    var rec = {
      id: 'OC-' + ('000' + (maxN + 1)).slice(-4),
      brand: fields.brand,
      store: fields.store,
      sido: fields.sido,
      district: fields.district,
      region: fields.region,
      dong: fields.dong,
      address: fields.address,
      ceo: fields.ceo,
      manager: fields.manager,
      phones: nextPhone ? [nextPhone] : [],
      posted_at: fields.posted_at,
      source: fields.source,
      source_title: '',
      source_url: fields.source_url,
      note: fields.note,
      created_at: nowIso,
      updated_at: nowIso
    };
    state.owner.contacts = state.owner.contacts.concat([rec]);
    ownerRender();
    ownerPersist('추가했습니다.', before);
  }

  function ownerDelete(id) {
    if (!isMaster()) { toast('점주 DB 삭제는 최종관리자만 할 수 있습니다.'); return; }
    var c = ownerList().filter(function (x) { return x.id === id; })[0];
    if (!c) return;
    var ok = window.confirm('[' + (c.store || id) + '] 연락처를 삭제할까요?\n비공개 Drive 파일에서도 지워집니다(Drive 버전 기록에는 남습니다).');
    if (!ok) return;
    var before = state.owner.contacts;
    state.owner.contacts = before.filter(function (x) { return x.id !== id; });
    ownerRender();
    ownerPersist('삭제했습니다.', before);
  }

  function ownerDownloadCsv() {
    if (!isMaster()) { toast('점주 DB 전체 다운로드는 최종관리자만 할 수 있습니다.'); return; }
    var input = $('#ownerSearch');
    var q = (input && input.value ? String(input.value) : '').trim();
    var region = state.ownerFilters.region;
    var brand = state.ownerFilters.brand;
    var list = ownerList().filter(function (c) {
      return ownerMatches(c, q) && ownerFilterMatch(c, region, brand);
    });
    if (!list.length) {
      toast(ownerList().length ? '조건에 맞는 연락처가 없습니다. 검색어나 필터를 비우고 다시 시도해 주세요.' : '내려받을 점주 연락처가 없습니다.');
      return;
    }
    var head = ['번호', '브랜드', '매장명', '지역', '동', '주소', '대표자', '담당자', '대표 전화', '번호 이력', '최근 공고일', '출처', '공고 URL', '메모', '등록일', '수정일'];
    var rows = list.map(function (c) {
      var phones = ownerPhones(c);
      return [
        c.id || '',
        c.brand || '',
        c.store || '',
        c.region || '',
        c.dong || '',
        c.address || '',
        c.ceo || '',
        c.manager || '',
        ownerPrimary(c),
        phones.map(function (p, i) { return (p.seq || (i + 1)) + '차 ' + ownerPhoneFmt(p.tel) + (p.date ? ' (' + p.date + ')' : ''); }).join(' / '),
        c.posted_at || '',
        c.source || '',
        c.source_url || '',
        c.note || '',
        c.created_at || '',
        c.updated_at || ''
      ].map(csvCell).join(',');
    });
    saveCsv('ap-owner-contacts-' + todayStamp() + '.csv', head, rows);
    toast(list.length + '곳을 CSV로 내려받았습니다. 엑셀에서 바로 열립니다.');
  }

  function initOwner() {
    var sync = $('#btnOwnerSync');
    if (sync) sync.addEventListener('click', function () {
      sync.disabled = true;
      ownerLoad(true).then(function () { setTimeout(function () { sync.disabled = false; }, 300); });
    });
    var csv = $('#btnOwnerCsv');
    if (csv) csv.addEventListener('click', ownerDownloadCsv);
    var add = $('#btnOwnerNew');
    if (add) add.addEventListener('click', function () { ownerOpenForm(null, false); });
    var search = $('#ownerSearch');
    var ownerSearchTimer = null;
    if (search) search.addEventListener('input', function () {
      /* 2026-12-31 — 200ms 디바운스 + 초기 50건부터 다시 */
      clearTimeout(ownerSearchTimer);
      ownerSearchTimer = setTimeout(function () {
        state.ownerLimit = 0;
        ownerRender();
      }, SEARCH_DEBOUNCE_MS);
    });
    /* 원클릭 칩 — 같은 칩을 다시 누르거나 '전체'를 누르면 해제 */
    function bindOwnerChips(box, key) {
      if (!box) return;
      box.addEventListener('click', function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('[data-owner-chip]') : null;
        if (!btn || !box.contains(btn)) return;
        var val = btn.getAttribute('data-owner-chip') || '';
        if (!state.ownerFilters) state.ownerFilters = { region: '', brand: '' };
        state.ownerFilters[key] = state.ownerFilters[key] === val ? '' : val;
        state.ownerLimit = 0;
        ownerRender();
      });
    }
    bindOwnerChips($('#ownerRegionChips'), 'region');
    bindOwnerChips($('#ownerBrandChips'), 'brand');
    /* 휴대폰 브랜드 드롭다운 — 고르는 즉시 같은 상태에 반영되고, 칩도 다음 그리기에서 맞춰집니다. */
    var fBrand = $('#ownerBrandSelect');
    if (fBrand) fBrand.addEventListener('change', function () {
      if (!state.ownerFilters) state.ownerFilters = { region: '', brand: '' };
      state.ownerFilters.brand = fBrand.value || '';
      state.ownerLimit = 0;
      ownerRender();
    });
    var reset = $('#ownerSearchReset');
    if (reset) reset.addEventListener('click', function () {
      if (search) search.value = '';
      state.ownerFilters.region = '';
      state.ownerFilters.brand = '';
      state.ownerLimit = 0;
      ownerRender();
      if (search) search.focus();
    });
    renderOwnerFilters('');
    var form = $('#ownerForm');
    if (form) form.addEventListener('submit', ownerSubmit);
    var close = $('#ownerFormClose');
    if (close) close.addEventListener('click', ownerCloseForm);
    var cancel = $('#ownerFormCancel');
    if (cancel) cancel.addEventListener('click', ownerCloseForm);
    var list = $('#ownerList');
    if (list) list.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('[data-oc]') : null;
      if (!btn) return;
      var id = btn.getAttribute('data-id');
      var act = btn.getAttribute('data-oc');
      if (act === 'edit') ownerOpenForm(id, false);
      else if (act === 'phone') ownerOpenForm(id, true);
      else if (act === 'del') ownerDelete(id);
    });
  }

  /* ---------------- 🛡️ 관리자 접속 기록 (비공개 Drive · ap-admin-access-logs.json) ----------------
     관리자 로그인 시도/성공과 관리자 화면 진입 때 공인 IP·추정 지역을 조회해 Apps Script
     appendAdminAccessLog 로 비공개 Drive에 한 줄씩 남깁니다. IP·지역 조회는 3초 안에 끝나고,
     실패해도 로그인·화면 로딩은 그대로 진행됩니다. 기록은 관리자 로그인 + 연동 키를 모두
     통과한 최종관리자 화면에서만 읽을 수 있고, 최근 300건만 보관합니다. */
  var ACCESS_FILE_LABEL = 'ap-admin-access-logs.json';
  var ACCESS_SESSION_KEY = 'apAccessLoggedSession';
  var ACCESS_GEO_MS = 3000;
  var ACCESS_MAX_ROWS = 300;

  function accessDevice() {
    var ua = String((navigator && navigator.userAgent) || '');
    return /Android|iPhone|iPad|iPod|Mobile|Windows Phone/i.test(ua) ? 'mobile' : 'pc';
  }

  /* 공인 IP·추정 지역: ipwho.is → ipapi.co → api.ipify.org(IP만) 순서, 각 3초 제한 */
  function accessJson(url, ms) {
    return new Promise(function (resolve) {
      var done = false, timer = null, ctrl = null;
      function finish(v) { if (done) return; done = true; if (timer) clearTimeout(timer); resolve(v); }
      try { if (typeof AbortController !== 'undefined') ctrl = new AbortController(); } catch (e) { ctrl = null; }
      timer = setTimeout(function () {
        if (ctrl) { try { ctrl.abort(); } catch (e) { /* 무시 */ } }
        finish(null);
      }, ms);
      var opt = { cache: 'no-store' };
      if (ctrl) opt.signal = ctrl.signal;
      fetch(url, opt).then(function (res) {
        return res.ok ? res.json() : null;
      }).then(function (j) { finish(j || null); }).catch(function () { finish(null); });
    });
  }

  function accessGeo() {
    return accessJson('https://ipwho.is/?fields=ip,success,city,region,district,country,connection', ACCESS_GEO_MS).then(function (j) {
      if (j && j.success !== false && j.ip) {
        return {
          ip: j.ip,
          city: j.city || '',
          region: j.region || '',
          district: j.district || '',
          country: j.country || '',
          isp: (j.connection && (j.connection.isp || j.connection.org)) || ''
        };
      }
      return accessJson('https://ipapi.co/json/', ACCESS_GEO_MS).then(function (k) {
        if (k && k.ip && !k.error) {
          return { ip: k.ip, city: k.city || '', region: k.region || '', district: '', country: k.country_name || '', isp: k.org || '' };
        }
        return accessJson('https://api.ipify.org?format=json', ACCESS_GEO_MS).then(function (m) {
          return (m && m.ip) ? { ip: m.ip, city: '', region: '', district: '', country: '', isp: '' } : null;
        });
      });
    });
  }

  function accessPost(entry) {
    var cfg = cardConfig();
    if (!cfg.endpoint) return Promise.resolve({ ok: false, reason: 'no-endpoint' });
    if (!cfg.secret) return Promise.resolve({ ok: false, reason: 'no-secret' });
    var body = JSON.stringify({ action: 'appendAdminAccessLog', key: cfg.secret, entry: entry });
    function send() {
      return fetch(cfg.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: body
      }).then(function (res) {
        return res.text().then(function (t) {
          var j = safeParse(t);
          if (j && typeof j === 'object') return j;
          return { ok: false, reason: 'bad_response' };
        });
      }).catch(function () { return { ok: false, reason: 'network' }; });
    }
    return send().then(function (r) {
      if (r && r.ok) return r;
      if (r && r.reason === 'unauthorized') return r;
      /* 응답을 읽지 못했을 때만: 실제로 저장됐는지 먼저 확인하고, 없으면 한 번 더 보냅니다.
         같은 id 는 서버가 중복 저장하지 않으므로 두 번 저장되지 않습니다. */
      return cardGet('getAdminAccessLogs', '').then(function (g) {
        var list = (g && g.ok && g.data && g.data.entries) || [];
        for (var i = 0; i < list.length; i++) {
          if (list[i] && list[i].id === entry.id) return { ok: true, verified: true, count: list.length };
        }
        return send();
      });
    });
  }

  function accessLog(result, accountId, page) {
    var at = new Date().toISOString();
    accessGeo().then(function (geo) {
      if (!geo || !geo.ip) return;
      return accessPost({
        id: 'AL-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8),
        at: at,
        ip: geo.ip,
        city: geo.city,
        region: geo.region,
        district: geo.district,
        country: geo.country,
        isp: geo.isp,
        device: accessDevice(),
        account: accountId || '',
        result: result === 'fail' ? 'fail' : 'success',
        page: page || 'login',
        ua: String((navigator && navigator.userAgent) || '').slice(0, 160)
      });
    }).catch(function () { /* 기록 실패는 로그인·화면을 막지 않습니다 */ });
  }

  /* 이 브라우저 세션에서 한 번만 — 페이지를 새로 열 때마다 '진입' 기록이 쌓이지 않게 */
  function accessLogOnce(account, page) {
    if (readSession(ACCESS_SESSION_KEY)) return;
    writeSession(ACCESS_SESSION_KEY, new Date().toISOString());
    accessLog('success', account && account.id, page || 'enter');
  }

  function accessPlace(e) {
    var parts = [];
    [e.region, e.city, e.district].forEach(function (p) {
      var s = String(p || '').trim();
      if (s && parts.indexOf(s) === -1) parts.push(s);
    });
    var c = String(e.country || '').trim();
    if (c && !/^(South Korea|Korea|Republic of Korea|대한민국)$/i.test(c)) parts.push(c);
    return parts.join(' ') || '—';
  }

  function accessRows() { return (state.access && state.access.entries) || []; }

  function accessRender() {
    var box = $('#accessList');
    if (!box) return;
    var list = accessRows();
    var countEl = $('#tabAccessCount');
    if (countEl) countEl.textContent = String(list.length);
    var empty = $('#accessEmpty');
    if (empty) empty.hidden = !!list.length;
    box.innerHTML = list.map(function (e) {
      var ok = e.result !== 'fail';
      var dev = e.device === 'mobile' ? '📱 모바일' : '💻 PC';
      var pageLabel = e.page === 'enter' ? '화면 진입' : '로그인';
      return '<tr class="' + (ok ? '' : 'is-fail') + '">' +
        '<td data-label="시각"><b>' + esc(kst(e.at)) + '</b></td>' +
        '<td data-label="결과"><span class="access-badge ' + (ok ? 'ok' : 'fail') + '">' + (ok ? '성공' : '실패') + '</span></td>' +
        '<td data-label="계정">' + esc(e.account || '-') + '</td>' +
        '<td data-label="IP"><span class="access-ip">' + esc(e.ip || '-') + '</span></td>' +
        '<td data-label="추정 위치">' + esc(accessPlace(e)) + (e.isp ? '<em class="access-isp">' + esc(e.isp) + '</em>' : '') + '</td>' +
        '<td data-label="기기">' + dev + '<em class="access-page">' + esc(pageLabel) + '</em></td>' +
      '</tr>';
    }).join('');
  }

  function accessNote(text, kind) {
    var el = $('#accessNote');
    if (!el) return;
    el.textContent = text || '';
    el.className = 'admin-notice' + (kind === 'err' ? ' oc-note-err' : '');
  }

  function accessLoad() {
    var cfg = cardConfig();
    if (!cfg.endpoint || !cfg.secret) {
      accessNote('연동 설정이 없어 접속 기록을 불러오지 못했습니다. [알림 설정 → 물건카드 연동]에 웹 앱 주소와 연동 키를 저장해 주세요.', 'err');
      accessRender();
      return Promise.resolve({ ok: false, reason: 'no-secret' });
    }
    if (state.access.busy && state.access.pending) return state.access.pending;
    state.access.busy = true;
    accessNote('비공개 Drive에서 접속 기록을 확인하는 중…');
    var p = cardGet('getAdminAccessLogs', '').then(function (r) {
      state.access.busy = false;
      if (r && r.ok) {
        var d = r.data || {};
        state.access.entries = Array.isArray(d.entries) ? d.entries : [];
        state.access.updated = r.updated || d.updated_at || '';
        state.access.loaded = true;
        accessRender();
        accessNote(state.access.entries.length + '건 · 비공개 Drive ' + ACCESS_FILE_LABEL +
          (state.access.updated ? ' (' + kst(state.access.updated, true) + ' 기준)' : ' (아직 기록 없음)') +
          ' · 최근 ' + (r.max || ACCESS_MAX_ROWS) + '건까지 보관');
      } else {
        var why = (r && r.reason) || 'error';
        var msg = why === 'unauthorized' ? '연동 키가 Apps Script와 다릅니다. [알림 설정 → 물건카드 연동]에서 키를 확인해 주세요.'
          : why === 'no-secret' ? '연동 키가 저장되지 않았습니다. [알림 설정 → 물건카드 연동]에 키를 넣어 주세요.'
          : why === 'unknown_action' ? 'Apps Script에 접속 기록 기능(새 버전)이 아직 배포되지 않았습니다.'
          : why === 'network' ? '웹 앱에 연결하지 못했습니다. 잠시 뒤 [새로고침]을 눌러 주세요.'
          : '접속 기록을 받지 못했습니다 (' + why + ').';
        accessNote(msg, 'err');
        accessRender();
      }
      return r;
    });
    state.access.pending = p;
    return p;
  }

  function initAccess() {
    var refresh = $('#btnAccessRefresh');
    if (refresh) refresh.addEventListener('click', function () { accessLoad(); });
  }

  /* ---------------- 📝 블로그 복붙함 (비공개 Drive) ----------------
     원고(제목·본문 HTML·태그)와 사진은 공개 저장소에 올리지 않고
     관리자 비공개 Drive(ap-blog-drafts.json + 사진 파일)에만 둡니다.
     이 화면은 Apps Script getBlogDrafts / getBlogImage / saveBlogDraft 로만 읽고 쓰며,
     받은 내용은 브라우저 저장소에 남기지 않습니다. */
  var BLOG_FILE_LABEL = 'ap-blog-drafts.json';

  function blogNote(text, kind) {
    var el = $('#blogNote');
    if (!el) return;
    el.textContent = text || '';
    el.className = 'admin-notice' + (kind === 'err' ? ' oc-note-err' : '');
  }

  function blogById(id) {
    var list = state.blog.drafts || [];
    for (var i = 0; i < list.length; i++) if (list[i] && list[i].id === id) return list[i];
    return null;
  }

  function blogStatusOf(d) { return (d && d.status) === '예약완료' ? '예약완료' : '대기'; }

  /* ---------------- 검수 배지 (금지어 · 비공개 지점명) ----------------
     원고를 눈으로 다 읽기 전에 카드에서 바로 걸러 내도록, 제목·본문·태그를
     금지어 목록과 비공개 지점명(로그인 뒤 받은 apAdminBranches)으로 검사합니다. */
  /* 2026-12-31 — 저장 전 공개 문구 검사(scanPublicText)와 같은 기준으로 통일.
     · 공개 용어인 권리금·매매는 빼고, PUBLIC_BANNED_WORDS(보증금·월세·임대·예치금·중개·확정·보장·무조건·풀오토·오토운영·실매물 등)를 그대로 씁니다.
     · '본사 예치금'은 가맹본사에 내는 돈이라 허용(scanPublicText 와 동일).
     · 100% 는 부분 문자열이 아니라 정규식으로 봅니다. */
  var BLOG_FORBIDDEN_WORDS = PUBLIC_BANNED_WORDS.filter(function (w) { return w !== '100%'; });

  function blogDraftText(d) {
    return [d && d.title, d && d.body_text, d && d.body_html, d && d.tags]
      .map(function (x) { return String(x == null ? '' : x); }).join('\n');
  }

  function blogForbiddenHits(d) {
    var text = blogDraftText(d);
    var cleaned = text.replace(/본사\s*예치금/g, '');
    var hits = BLOG_FORBIDDEN_WORDS.filter(function (w) { return cleaned.indexOf(w) !== -1; });
    if (/(?:^|[^0-9])100\s*%/.test(cleaned)) hits.push('100%');
    return hits;
  }

  /* 지점명은 공백을 지우고 비교합니다('○○대점'과 '○○대 점'을 같은 이름으로).
     지점명이 아직 동기화되지 않은 브라우저에서는 빈 배열이 아니라 null 을 돌려
     '통과'로 잘못 표시하지 않습니다. */
  function blogBranchHits(d) {
    var map = readBranches();
    var codes = Object.keys(map || {});
    if (!codes.length) return null;
    var text = normBranch(blogDraftText(d));
    if (!text) return [];
    var hits = [];
    codes.forEach(function (code) {
      var branch = String(map[code] || '').trim();
      var key = normBranch(branch);
      if (key.length < 3) return;
      if (text.indexOf(key) !== -1 && hits.indexOf(branch) === -1) hits.push(branch);
    });
    return hits;
  }

  function blogCheckBadges(d) {
    var bad = blogForbiddenHits(d);
    var branches = blogBranchHits(d);
    var out = '<div class="bg-checks">';
    out += bad.length
      ? '<span class="bg-check warn" title="대체 표현: 보증금·예치금→초기 인수 비용 항목, 월세→점포 사용료, 100%→대부분, 확정·보장·무조건→일반적인 편, 풀오토→자동화, 중개→상담 안내">⚠️ 금지어 ' + bad.length + '건 · ' + esc(bad.join('·')) + '</span>'
      : '<span class="bg-check ok">✅ 금지어 0건</span>';
    if (branches === null) {
      out += '<span class="bg-check muted" title="관리자 로그인 직후 비공개 지점명을 받아옵니다.">💤 지점명 대조 전</span>';
    } else if (branches.length) {
      out += '<span class="bg-check warn" title="지점명을 지역·상권 수준으로 바꿔 주세요.">⚠️ 지점명 노출 ' + branches.length + '건 · ' + esc(branches.join('·')) + '</span>';
    } else {
      out += '<span class="bg-check ok">✅ 지점명 비공개 통과</span>';
    }
    return out + '</div>';
  }

  /* ---------------- 🎬 30초 영상 — 제목(40자)·정보(300자) ----------------
     네이버 블로그 에디터의 「동영상 → 내 PC에서 올리기」 창은 제목 40자·정보 300자를 요구합니다.
     원고에 video_title / video_desc 가 저장돼 있으면 그 값을, 없으면 글 제목(첫 쉼표 앞)과
     본문 도입부에서 자동으로 만들어 카드에서 바로 복사할 수 있게 합니다. */
  var BLOG_VIDEO_TITLE_MAX = 40;
  var BLOG_VIDEO_DESC_MAX = 300;
  var BLOG_VIDEO_DESC_TAIL = ' 30초 영상으로 핵심 조건을 정리했습니다. 자세한 내용과 상담은 010-2885-5553으로 연락 주세요.';

  function blogClipText(text, max) {
    text = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
    if (text.length <= max) return text;
    var cut = text.slice(0, max);
    var sp = cut.lastIndexOf(' ');
    if (sp > max * 0.6) cut = cut.slice(0, sp);
    cut = cut.replace(/[\s,·:;.\-]+$/, '');
    if (cut.length >= max) cut = cut.slice(0, max - 1);
    return cut + '…';
  }

  function blogVideoTitleOf(d) {
    var saved = String((d && d.video_title) || '').trim();
    if (saved) return blogClipText(saved, BLOG_VIDEO_TITLE_MAX);
    var head = String((d && d.title) || '').replace(/\s+/g, ' ').trim().split(',')[0].trim();
    if (!head) head = ((d && d.code) || '매물') + ' 양도양수';
    var tail = ' 30초 요약';
    var room = BLOG_VIDEO_TITLE_MAX - tail.length;
    if (head.length > room) head = blogClipText(head, room);
    var out = (head + tail).trim();
    return out.length > BLOG_VIDEO_TITLE_MAX ? out.slice(0, BLOG_VIDEO_TITLE_MAX) : out;
  }

  function blogVideoDescOf(d) {
    var saved = String((d && d.video_desc) || '').trim();
    if (saved) return blogClipText(saved, BLOG_VIDEO_DESC_MAX);
    var room = BLOG_VIDEO_DESC_MAX - BLOG_VIDEO_DESC_TAIL.length;
    /* 본문은 한 문장이 줄바꿈으로 끊겨 있어, 빈 줄 단위의 문단으로 먼저 합치고
       문장 단위로 앞에서부터 담습니다(문장 중간에서 끊기지 않게). */
    var paras = String((d && d.body_text) || '').split(/\n{2,}/).map(function (s) {
      return s.replace(/\n+/g, ' ').replace(/\s+/g, ' ').trim();
    });
    var flow = paras.filter(function (s) {
      if (!s || s.length < 8) return false;
      if (s.indexOf('📷') === 0 || s.indexOf('🎬') === 0) return false;   /* 사진·영상 자리 표시 */
      if (s.indexOf('|') !== -1) return false;                            /* 표 */
      if (s.indexOf('안녕하세요') !== -1 || s.indexOf('김현율 팀장') !== -1) return false;
      if (/^#/.test(s)) return false;                                     /* 태그 */
      return true;
    }).join(' ');
    var sentences = flow.match(/[^.!?]+[.!?]+/g) || (flow ? [flow] : []);
    var head = '';
    for (var i = 0; i < sentences.length && i < 4; i++) {
      var s = sentences[i].trim();
      if (!s) continue;
      if (head && (head.length + 1 + s.length) > room) break;
      head = head ? head + ' ' + s : s;
    }
    if (!head) head = blogClipText(String((d && d.title) || ''), room);
    else if (head.length > room) head = blogClipText(head, room);
    return (head + BLOG_VIDEO_DESC_TAIL).slice(0, BLOG_VIDEO_DESC_MAX);
  }

  /* 비공개 Drive(Apps Script 웹 앱)에서 파일 하나를 JSONP로 받아옵니다. */
  function blogJsonpOnce(action, name, timeoutMs) {
    var cfg = cardConfig();
    if (!cfg.endpoint) return Promise.resolve({ ok: false, reason: 'no-endpoint' });
    if (!cfg.secret) return Promise.resolve({ ok: false, reason: 'no-secret' });
    return new Promise(function (resolve) {
      var name2 = 'apBlogCb_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      var done = false;
      var script = document.createElement('script');
      var timer = setTimeout(function () { finish({ ok: false, reason: 'timeout' }); }, timeoutMs || 45000);
      function finish(data) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        try { delete window[name2]; } catch (e) { window[name2] = null; }
        if (script.parentNode) script.parentNode.removeChild(script);
        resolve(data && typeof data === 'object' ? data : { ok: false, reason: 'bad_response' });
      }
      window[name2] = finish;
      script.onerror = function () { finish({ ok: false, reason: 'network' }); };
      script.src = cardQueryString(action, 'name=' + encodeURIComponent(name), name2);
      document.head.appendChild(script);
    });
  }

  /* 연달아 요청하다 Apps Script가 잠깐 막거나(script.onerror) 응답이 늦어도
     곧바로 '불러오지 못했습니다'로 굳지 않게 잠시 쉬고 한두 번 더 시도합니다. */
  function blogJsonpGet(action, name, timeoutMs, tries) {
    var max = tries || 3;
    function attempt(n) {
      return blogJsonpOnce(action, name, timeoutMs).then(function (r) {
        var why = (r && r.reason) || '';
        if (n + 1 < max && (why === 'network' || why === 'timeout')) {
          return new Promise(function (res) { setTimeout(res, 1200 * (n + 1)); }).then(function () {
            return attempt(n + 1);
          });
        }
        return r;
      });
    }
    return attempt(0);
  }

  /* 영상 파일을 한 번만 받아 Blob으로 캐시 — 받은 뒤에는 다시 누를 때 즉시 저장됩니다.
     한 건이 90초까지 걸릴 수 있어 시간 초과 재시도는 한 번만 합니다. */
  function blogVideoGet(name) {
    return blogJsonpGet('getBlogVideo', name, 90000, 2);
  }

  function blogB64Blob(b64, mime) {
    var bin = atob(String(b64 || ''));
    var len = bin.length;
    var arr = new Uint8Array(len);
    for (var i = 0; i < len; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime || 'video/mp4' });
  }

  function blogVideoSave(name, btn) {
    if (!name) return;
    var idle = btn ? (btn.getAttribute('data-idle') || btn.textContent) : '';
    function restore() { if (btn && btn.isConnected) { btn.disabled = false; btn.textContent = idle; } }
    function fail(r) {
      restore();
      var why = (r && r.reason) || 'error';
      toast(why === 'not_found' ? '비공개 Drive에서 영상 파일(' + name + ')을 찾지 못했습니다.'
        : why === 'too_large' ? '영상 파일이 너무 커서 화면으로 받을 수 없습니다. Drive 폴더에서 직접 내려받아 주세요.'
        : why === 'timeout' ? '영상 응답이 늦습니다. 잠시 뒤 다시 눌러 주세요.'
        : why === 'unauthorized' ? '연동 키가 Apps Script와 다릅니다. [알림 설정 → 물건카드 연동]에서 키를 확인해 주세요.'
        : why === 'unknown_action' ? 'Apps Script에 영상 내려받기 기능(새 버전)이 아직 배포되지 않았습니다.'
        : '영상을 받지 못했습니다 (' + why + '). 잠시 뒤 다시 눌러 주세요.');
    }
    if (btn) { btn.disabled = true; btn.textContent = '영상 준비 중…'; }
    var cached = state.blog.vids[name];
    var p = cached
      ? Promise.resolve({ ok: true, blob: cached })
      : blogVideoGet(name).then(function (r) {
          if (!r || !r.ok || !r.b64) return r || { ok: false, reason: 'bad_response' };
          var blob;
          try { blob = blogB64Blob(r.b64, r.mime); } catch (e) { return { ok: false, reason: 'decode' }; }
          state.blog.vids[name] = blob;
          return { ok: true, blob: blob };
        });
    p.then(function (r) {
      if (!r || !r.ok) { fail(r); return; }
      var url = URL.createObjectURL(r.blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
      restore();
      toast('🎬 ' + name + ' 내려받았습니다. 네이버 에디터 동영상 → 내 PC에서 올리기로 올려 주세요.');
    });
  }

  function blogVideoBlockHtml(d) {
    var v = (d && d.video) || {};
    var name = String(v.name || '').trim();
    if (!name) return '';   /* 영상이 없는 예전 원고는 블록 자체를 그리지 않습니다. */
    var title = blogVideoTitleOf(d);
    var desc = blogVideoDescOf(d);
    var saved = !!(d && (d.video_title || d.video_desc));
    return '<div class="bg-video">' +
      '<div class="bg-video-head">' +
        '<b>🎬 30초 영상</b>' +
        '<span class="bg-video-file">' + esc(name) + '</span>' +
        '<button type="button" class="bg-videodl" data-blog-video="' + esc(name) + '" data-idle="🎬 30초 영상 다운로드">🎬 30초 영상 다운로드</button>' +
      '</div>' +
      '<div class="bg-video-copy">' +
        '<div class="bg-video-row">' +
          '<span class="bg-video-k">동영상 제목 <i>' + title.length + '/' + BLOG_VIDEO_TITLE_MAX + '</i></span>' +
          '<p class="bg-video-v">' + esc(title) + '</p>' +
          '<button type="button" class="bg-video-cp" data-blog-copy-video="title">제목 복사</button>' +
        '</div>' +
        '<div class="bg-video-row">' +
          '<span class="bg-video-k">동영상 정보 <i>' + desc.length + '/' + BLOG_VIDEO_DESC_MAX + '</i></span>' +
          '<p class="bg-video-v">' + esc(desc) + '</p>' +
          '<button type="button" class="bg-video-cp" data-blog-copy-video="desc">정보 복사</button>' +
        '</div>' +
      '</div>' +
      '<p class="bg-video-hint">네이버 에디터 <b>동영상 → 내 PC에서 올리기</b>로 영상을 올리고, 뜨는 창의 <b>제목·정보</b> 칸에 위 글을 붙여넣으세요.' + (saved ? ' <i>(원고에 저장된 값)</i>' : ' <i>(글 제목·본문에서 자동 생성)</i>') + '</p>' +
    '</div>';
  }

  /* 보기(탭) — 처음 열면 '복붙 대기'만 보여 주고, 예약을 마친 원고는
     '예약·발행 완료'로 옮겨 대기 목록이 곧바로 짧아지게 합니다. */
  function blogView() {
    var v = state.blog.view;
    return (v === 'done' || v === 'all') ? v : 'wait';
  }

  function blogCountOf(view) {
    var list = state.blog.drafts || [];
    if (view === 'wait') return list.filter(function (d) { return d && blogStatusOf(d) === '대기'; }).length;
    if (view === 'done') return list.filter(function (d) { return d && blogStatusOf(d) === '예약완료'; }).length;
    return list.filter(Boolean).length;
  }

  function blogFiltered() {
    var q = String(state.blog.q || '').trim().toLowerCase();
    var view = blogView();
    var out = (state.blog.drafts || []).filter(function (d) {
      if (!d) return false;
      if (state.blog.blogNo && String(d.blog_no) !== state.blog.blogNo) return false;
      if (view === 'wait' && blogStatusOf(d) !== '대기') return false;
      if (view === 'done' && blogStatusOf(d) !== '예약완료') return false;
      if (!q) return true;
      var hay = [d.code, d.title, d.blog_name, d.category, d.reserve_label].join(' ').toLowerCase();
      return hay.indexOf(q) !== -1;
    });
    out.sort(function (a, b) {
      /* 완료 목록은 최근에 체크한 원고가 위로, 나머지는 예약이 빠른 순서로. */
      if (view === 'done') {
        var u = String(a.reserved_at || '');
        var v = String(b.reserved_at || '');
        if (u !== v) return u < v ? 1 : -1;
      }
      var x = String(a.reserve_at || a.reserve_label || '');
      var y = String(b.reserve_at || b.reserve_label || '');
      if (x !== y) return x < y ? -1 : 1;
      return String(a.code || '').localeCompare(String(b.code || ''));
    });
    return out;
  }

  function blogThumbHtml(d, img) {
    var slot = img.slot || '';
    var name = img.name || '';
    var src = state.blog.imgs[name];
    var inner;
    if (src && src !== 'err') {
      inner = '<img class="bg-img" src="' + src + '" alt="' + esc(img.label || ('사진 ' + slot)) + '" loading="lazy" />';
    } else if (src === 'err') {
      inner = '<div class="bg-loading">불러오지 못했습니다<br /><a href="#" data-blog-img-retry="' + esc(name) + '">다시 시도</a></div>';
    } else {
      inner = '<div class="bg-loading">불러오는 중…</div>';
    }
    var cap = (src && src !== 'err')
      ? '<span class="bg-thumb-actions">' +
          '<button type="button" class="bg-imgcopy" data-blog-img-copy="' + esc(name) + '" data-label="사진 ' + esc(slot) + '" aria-label="사진 ' + esc(slot) + ' 클립보드로 복사">복사</button>' +
          '<a href="' + src + '" download="' + esc(name) + '">받기</a>' +
        '</span>'
      : '';
    return '<figure class="bg-thumb" data-blog-img="' + esc(name) + '">' + inner +
      '<figcaption><span class="bg-thumb-label">사진 ' + esc(slot) + ' · ' + esc(name) + '</span>' + cap + '</figcaption></figure>';
  }

  function blogBodyPreviewHtml(d) {
    if (!d || !d.body_html) return '<p style="color:#8a94a6;">본문이 없습니다.</p>';
    return blogPasteHtml(d.body_html, blogPasteOpts(d), d);
  }

  function blogCardHtml(d) {
    var done = blogStatusOf(d) === '예약완료';
    var imgs = (d.images || []).filter(function (x) { return x && x.name; });
    var opts = blogCopyOpts(d);
    var published = d.reserved_url
      ? '<div class="bg-published">✅ 예약 글 주소 · <a href="' + esc(d.reserved_url) + '" target="_blank" rel="noopener">' + esc(d.reserved_url) + '</a></div>'
      : '';
    var doneBar = done
      ? '<div class="bg-done-bar is-done">' +
          '<span class="bg-done-when">✅ 예약·발행 완료' + (d.reserved_at ? ' · ' + esc(kst(d.reserved_at, true)) + ' 체크' : '') + '</span>' +
          '<button type="button" class="bg-revert" data-blog-revert="1">↩️ 대기로 되돌리기</button>' +
        '</div>'
      : '<div class="bg-done-bar">' +
          '<span class="bg-done-hint">네이버에 <b>예약 발행</b>까지 마쳤으면 눌러 주세요. 이 카드는 <b>예약·발행 완료</b>로 넘어갑니다.</span>' +
          '<button type="button" class="bg-donebtn" data-blog-done="1">✅ 예약 완료 체크</button>' +
        '</div>';
    return '<article class="bg-card' + (done ? ' is-done' : '') + '" data-id="' + esc(d.id) + '">' +
      '<div class="bg-top">' +
        '<span class="bg-no">' + esc(d.blog_no) + '번 블로그 · ' + esc(d.blog_name || '') + '</span>' +
        '<span class="bg-code">' + esc(d.code || '') + '</span>' +
        '<span class="bg-cat">' + esc(d.category || '') + (d.category_no ? ' · ' + esc(d.category_no) : '') + '</span>' +
        '<span class="bg-when">🕗 ' + esc(d.reserve_label || (d.reserve_at || '').replace('T', ' ')) + ' 예약</span>' +
        '<span class="bg-status ' + (done ? 'done' : 'wait') + '">' + (done ? '예약완료' : '대기') + '</span>' +
      '</div>' +
      '<h3 class="bg-title">' + esc(d.title || '') + '</h3>' +
      blogCheckBadges(d) +
      '<p class="bg-sub">' + (d.tags ? '태그 ' + String(d.tags).split(/\s+/).filter(Boolean).length + '개 · ' : '') +
        (d.body_text ? '본문 ' + String(d.body_text).replace(/\s/g, '').length.toLocaleString() + '자 · ' : '') +
        '사진 ' + imgs.length + '장</p>' +
      '<div class="bg-copy">' +
        '<button type="button" data-blog-copy="title">제목 복사</button>' +
        '<button type="button" class="primary" data-blog-copy="body">본문 복사 (서식 포함)</button>' +
        '<button type="button" data-blog-copy="tags">태그 복사</button>' +
      '</div>' +
      '<div class="bg-opts">' +
        '<label class="bg-opt"><input type="checkbox" data-blog-opt="photo"' + (opts.photo ? ' checked' : '') + ' />' +
          '<span>이미지 자리 표시 포함 <i>(기본은 빈 줄)</i></span></label>' +
        '<label class="bg-opt"><input type="checkbox" data-blog-opt="color"' + (opts.color ? ' checked' : '') + ' />' +
          '<span>핵심 숫자 강조색 유지</span></label>' +
        '<span class="bg-opt-hint" data-blog-opt-hint>' + blogOptsHint(opts) + '</span>' +
      '</div>' +
      (imgs.length
        ? '<div class="bg-photos">' +
            '<div class="bg-photos-head"><b>사진 ' + imgs.length + '장</b><span class="bg-sub" style="margin:0">' + (opts.photo ? '본문의 📷 자리에 끼워 넣으세요' : '본문의 빈 줄 사진 자리에 끼워 넣으세요') + ' · 복사 → Ctrl+V</span>' +
              '<button type="button" class="bg-dlall">사진 ' + imgs.length + '장 ZIP으로 받기</button></div>' +
            '<div class="bg-thumbs">' + imgs.map(function (img) { return blogThumbHtml(d, img); }).join('') + '</div>' +
          '</div>'
        : '') +
      blogVideoBlockHtml(d) +
      '<details class="bg-body"><summary>본문 미리보기 (붙여넣을 모양)</summary>' +
        '<div class="bg-body-view">' + blogBodyPreviewHtml(d) + '</div>' +
      '</details>' +
      published +
      doneBar +
      '<details class="bg-publish-wrap"><summary>예약 URL 적어 두기 (선택)</summary>' +
      '<form class="bg-publish" data-id="' + esc(d.id) + '">' +
        '<input type="url" placeholder="예약 URL (예: https://blog.naver.com/…/223456789012)" aria-label="예약 URL" value="' + esc(d.reserved_url || '') + '" />' +
        '<button type="submit">' + (done ? '예약 URL 다시 저장' : '예약 URL 저장') + '</button>' +
        '<span class="bg-msg" hidden></span>' +
      '</form>' +
      '</details>' +
    '</article>';
  }

  function blogRender() {
    var listEl = $('#blogList');
    if (!listEl) return;
    var list = blogFiltered();
    var view = blogView();
    var badge = $('#tabBlogCount');
    if (badge) badge.textContent = String(blogCountOf('wait'));
    /* 상단 알약 — 복붙 대기 (N) / 예약·발행 완료 (M) / 전체 */
    var counts = { wait: blogCountOf('wait'), done: blogCountOf('done'), all: blogCountOf('all') };
    $all('[data-blog-view]').forEach(function (btn) {
      var v = btn.getAttribute('data-blog-view');
      var num = btn.querySelector('[data-blog-view-count]');
      if (num) num.textContent = String(counts[v] === undefined ? 0 : counts[v]);
      var on = v === view;
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var count = $('#blogCountLabel');
    var all = (state.blog.drafts || []).filter(Boolean).length;
    if (count) count.textContent = list.length + '건' + ((view === 'all' || list.length !== all) ? ' / 전체 ' + all + '건' : '');
    var empty = $('#blogEmpty');
    listEl.innerHTML = list.map(blogCardHtml).join('');
    if (empty) {
      empty.hidden = list.length > 0;
      var strong = empty.querySelector('strong');
      var p = empty.querySelector('p');
      if (!list.length) {
        if (!all) {
          if (strong) strong.textContent = '아직 복붙함에 올라온 원고가 없습니다';
          if (p) p.innerHTML = '새 원고를 비공개 Drive(<code>ap-blog-drafts.json</code>)에 넣고 <b>Drive에서 새로고침</b>을 누르면 여기에 나타납니다.';
        } else if (view === 'wait') {
          if (strong) strong.textContent = '복붙 대기 원고가 없습니다';
          if (p) p.innerHTML = '지금 올려야 할 원고는 모두 <b>예약·발행 완료</b>로 넘어갔습니다. 잘못 체크한 원고는 그 탭에서 <b>↩️ 대기로 되돌리기</b>로 돌릴 수 있습니다.';
        } else if (view === 'done') {
          if (strong) strong.textContent = '아직 예약·발행 완료로 체크한 원고가 없습니다';
          if (p) p.innerHTML = '복붙 대기 카드에서 <b>✅ 예약 완료 체크</b>를 누르면 여기로 옮겨집니다.';
        } else {
          if (strong) strong.textContent = '조건에 맞는 원고가 없습니다';
          if (p) p.innerHTML = '검색어·블로그 번호를 바꿔 보세요.';
        }
      }
    }
  }

  function blogLoad(force) {
    var cfg = cardConfig();
    if (!cfg.endpoint || !cfg.secret) {
      blogNote('연동 설정이 없어 원고를 불러오지 못했습니다. [알림 설정 → 물건카드 연동]에 웹 앱 주소와 연동 키를 저장해 주세요.', 'err');
      blogRender();
      return Promise.resolve({ ok: false, reason: 'no-secret' });
    }
    if (state.blog.busy && state.blog.pending) return state.blog.pending;
    state.blog.busy = true;
    blogNote('비공개 Drive에서 블로그 원고를 확인하는 중…');
    var p = cardGet('getBlogDrafts', '').then(function (r) {
      state.blog.busy = false;
      if (r && r.ok) {
        var d = r.data || {};
        /* 🕵️ 타사 매물 추론함 레코드(kind:infer_case)는 같은 파일에 있지만 복붙함 목록에는 넣지 않습니다. */
        state.blog.drafts = (Array.isArray(d.drafts) ? d.drafts : []).filter(function (x) { return !inferIsRecord(x) && !abmIsRecord(x) && !alpIsRecord(x); });
        state.blog.updated = r.updated || d.updated_at || '';
        state.blog.loaded = true;
        blogRender();
        blogNote((state.blog.drafts.length || 0) + '건 · 비공개 Drive ' + BLOG_FILE_LABEL +
          (state.blog.updated ? ' (' + kst(state.blog.updated, true) + ' 기준)' : ' (아직 원고 없음)'));
        blogLoadImages();
      } else {
        var why = (r && r.reason) || 'error';
        var msg = why === 'unauthorized' ? '연동 키가 Apps Script와 다릅니다. [알림 설정 → 물건카드 연동]에서 키를 확인해 주세요.'
          : why === 'no-secret' ? '연동 키가 저장되지 않았습니다. [알림 설정 → 물건카드 연동]에 키를 넣어 주세요.'
          : why === 'unknown_action' ? 'Apps Script에 블로그 복붙함 기능(새 버전)이 아직 배포되지 않았습니다.'
          : why === 'network' ? '웹 앱에 연결하지 못했습니다. 잠시 뒤 [Drive에서 새로고침]을 눌러 주세요.'
          : '블로그 원고를 받지 못했습니다 (' + why + ').';
        blogNote(msg, 'err');
        blogRender();
      }
      return r;
    });
    state.blog.pending = p;
    return p;
  }

  /* 사진도 JSONP로 한 장씩 받습니다(응답이 커서 Apps Script가 15초를 넘길 때도 있어
     타임아웃을 45초로 넉넉히 잡고, 일시 실패는 조용히 다시 시도합니다). */
  function blogImageGet(name) {
    return blogJsonpGet('getBlogImage', name, 45000, 3);
  }

  /* 지금 보고 있는 탭(복붙 대기 / 예약·발행 완료 / 전체)의 원고 사진만 받습니다.
     접힌 탭의 사진(예약완료 18건 ≈ 90장)까지 미리 받으면 대기 탭 사진이 몇 분씩
     '불러오는 중…'으로 남고, 연속 요청에 Apps Script가 막혀 실패했습니다. */
  function blogVisibleImageNames() {
    var out = [];
    blogFiltered().forEach(function (d) {
      (d.images || []).forEach(function (img) {
        var name = img && img.name;
        if (!name) return;
        if (state.blog.imgs[name] || state.blog.imgBusy[name]) return;
        if (out.indexOf(name) === -1) out.push(name);
      });
    });
    return out;
  }

  function blogImgBusyCount() {
    var n = 0, b = state.blog.imgBusy || {};
    for (var k in b) {
      if (Object.prototype.hasOwnProperty.call(b, k) && b[k]) n++;
    }
    return n;
  }

  /* 세 장까지 동시에 받습니다(한 장씩 줄 세우면 5장에 12초 넘게 걸렸습니다). */
  var BLOG_IMG_PARALLEL = 3;

  function blogImgFetch(name) {
    if (!name || state.blog.imgBusy[name]) return;
    state.blog.imgBusy[name] = true;
    blogImageGet(name).then(function (r) {
      state.blog.imgBusy[name] = false;
      state.blog.imgs[name] = (r && r.ok && r.b64)
        ? 'data:' + (r.mime || 'image/jpeg') + ';base64,' + r.b64
        : 'err';
      blogThumbRefresh(name);
      blogImgPump();
    });
  }

  function blogImgPump() {
    var q = state.blog.imgQueue || [];
    while (q.length && blogImgBusyCount() < BLOG_IMG_PARALLEL) {
      var name = q.shift();
      if (!name || state.blog.imgs[name] || state.blog.imgBusy[name]) continue;
      blogImgFetch(name);
    }
  }

  /* 탭·검색어가 바뀔 때마다 지금 보이는 원고 사진만 줄을 다시 세웁니다. */
  function blogLoadImages() {
    state.blog.imgQueue = blogVisibleImageNames();
    blogImgPump();
    return Promise.resolve();
  }

  function blogImgSlot(name) {
    var found = null;
    (state.blog.drafts || []).forEach(function (d) {
      if (found) return;
      (d.images || []).forEach(function (img) {
        if (!found && img && img.name === name) found = { d: d, img: img };
      });
    });
    return found;
  }

  /* 사진 한 장이 도착하면 카드 전체를 다시 그리지 않고 그 사진 칸만 바꿉니다.
     (전체를 다시 그리면 스크롤이 튀고 복사 버튼이 사라져 누른 클릭이 씹혔습니다.) */
  function blogThumbRefresh(name) {
    if (!name) return;
    var hit = blogImgSlot(name);
    var figs = $all('#blogList [data-blog-img]').filter(function (el) {
      return el.getAttribute('data-blog-img') === name;
    });
    if (!hit || !figs.length) return;
    var box = document.createElement('div');
    box.innerHTML = blogThumbHtml(hit.d, hit.img);
    var fresh = box.firstElementChild;
    if (!fresh) return;
    figs.forEach(function (el) {
      if (el.parentNode) el.parentNode.replaceChild(fresh.cloneNode(true), el);
    });
  }

  function blogCopyText(text, label) {
    text = String(text == null ? '' : text);
    if (!text || !text.trim()) { toast(label + ': 복사할 내용이 없습니다.'); return; }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      toast(ok ? label + ' 복사했습니다.' : label + ' 복사가 막혔습니다. 본문 미리보기에서 직접 선택해 복사해 주세요.');
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast(label + ' 복사했습니다.'); }, fallback);
    } else {
      fallback();
    }
  }

  /* ---------------- 복사 옵션 ----------------
     카드마다 원클릭 복사 버튼 아래에 체크박스 두 개가 있습니다.
       photo : 이미지 자리 표시 포함 (기본 해제) — 해제면 '📷 사진 N — 파일명' 대신 빈 줄 두 개,
               체크하면 안내 문구가 그대로 들어갑니다.
       color : 핵심 숫자 강조색 유지 (기본 체크) — 해제하면 굵게만 남기고 색은 버립니다.
     원고 원본(비공개 Drive)은 건드리지 않고, 복사·미리보기에서만 바꿉니다. */
  function blogCopyOpts(d) {
    var id = String((d && d.id) || '');
    var cur = state.blog.opts[id];
    if (!cur) {
      cur = { photo: false, color: true };
      state.blog.opts[id] = cur;
    }
    return cur;
  }

  function blogPasteOpts(d) {
    var o = blogCopyOpts(d || {});
    return {
      marks: o.photo === true,
      color: o.color !== false,
      images: (d && d.images) || []
    };
  }

  function blogOptsHint(opts) {
    var marks = opts && (opts.marks !== undefined ? opts.marks === true : opts.photo === true);
    return marks
      ? '본문의 <b>📷 사진 N</b> 자리에 안내 문구가 들어갑니다. 복사한 뒤 문구를 지우고 사진을 넣으세요.'
      : '사진 자리는 <b>빈 줄</b>로 복사됩니다. 복사한 뒤 그 줄에 <b>Ctrl+V</b>로 사진을 넣으면 글자를 지울 필요가 없습니다.';
  }

  /* ---------------- 붙여넣기용 시맨틱 HTML ----------------
     원고 HTML은 스마트에디터가 만든 인라인 스타일(margin·font-size·color)이
     문단마다 붙어 있어, 그대로 붙이면 네이버 글의 기본 글꼴·여백을 덮어씁니다.
     복사할 때는 문단(p)·굵게(strong)·구분선(hr)·링크(a)·인용구(blockquote)·표(table)만
     남기고 스타일은 버려 에디터의 글 설정을 그대로 따르게 합니다.
     표는 테두리만 최소 인라인 스타일로 새로 입혀 붙여넣은 뒤에도 칸이 보이게 합니다. */
  function blogSafeHref(href) {
    var h = String(href == null ? '' : href).trim();
    if (/^(https?:|tel:|mailto:)/i.test(h)) return h;
    if (h.charAt(0) === '/' && h.charAt(1) !== '/') return 'https://apchangup.com' + h;
    return '';
  }

  function blogStyleFlag(el, prop) {
    var st = (el && el.getAttribute && el.getAttribute('style')) || '';
    var m = st.match(new RegExp('(?:^|;)\\s*' + prop + '\\s*:\\s*([^;}]+)', 'i'));
    return m ? String(m[1]).trim().toLowerCase() : '';
  }

  function blogIsBold(el) {
    if (!el || !el.tagName) return false;
    if (el.tagName === 'STRONG' || el.tagName === 'B') return true;
    var v = blogStyleFlag(el, 'font-weight');
    if (!v) {
      var cls = String(el.getAttribute('class') || '');
      return /(?:^|\s)(?:bold|fw-?b)\b/i.test(cls);
    }
    if (v === 'bold' || v === 'bolder') return true;
    var n = parseInt(v, 10);
    return !isNaN(n) && n >= 600;
  }

  /* 굵은 글자에 붙은 강조색만 #rrggbb 로 뽑습니다(글자 크기·여백은 버립니다). */
  function blogStrongColor(el) {
    var v = blogStyleFlag(el, 'color');
    if (!v || v === 'inherit' || v === 'initial' || v === 'unset' || v === 'currentcolor') return '';
    if (/^#[0-9a-f]{6}$/i.test(v)) return v;
    if (/^#[0-9a-f]{3}$/i.test(v)) return '#' + v.charAt(1) + v.charAt(1) + v.charAt(2) + v.charAt(2) + v.charAt(3) + v.charAt(3);
    var m = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/.exec(v);
    if (!m) return '';
    var hex = function (n) {
      var s = Math.max(0, Math.min(255, parseInt(n, 10))).toString(16);
      return s.length === 1 ? '0' + s : s;
    };
    return '#' + hex(m[1]) + hex(m[2]) + hex(m[3]);
  }

  /* 표 — 붙여넣은 뒤 칸이 보이도록 테두리·여백만 최소한으로 새로 입힙니다. */
  var BLOG_TABLE_STYLE = 'border-collapse:collapse;width:100%;margin:6px 0 16px;font-size:14px;';
  var BLOG_CELL_STYLE = 'border:1px solid #d0d5dd;padding:7px 10px;text-align:left;vertical-align:top;';
  var BLOG_HEAD_STYLE = 'border:1px solid #d0d5dd;padding:7px 10px;text-align:left;vertical-align:top;font-weight:700;background:#f4f6fa;';

  /* 사진 자리 — 원고에 넣어 둔 전용 마커(data-photo-slot)와
     옛 원고의 '📷 사진 N — 파일명' 문단을 같은 자리로 인식합니다. */
  function blogPhotoSlot(el) {
    if (!el || !el.getAttribute) return '';
    var v = String(el.getAttribute('data-photo-slot') || '').replace(/[^0-9]/g, '');
    if (v) return v;
    if (el.children && el.children.length) return '';
    var m = /^\s*📷\s*사진\s*(\d+)/.exec(String(el.textContent || ''));
    return m ? m[1] : '';
  }

  function blogPhotoName(slot, el, images) {
    var name = String((el && el.getAttribute && el.getAttribute('data-photo-name')) || '').trim();
    if (!name) {
      for (var i = 0; i < (images || []).length; i++) {
        if (String(images[i] && images[i].slot) === String(slot)) { name = String(images[i].name || '').trim(); break; }
      }
    }
    if (!name) {
      var m = /—\s*(\S+)\s*$/.exec(String((el && el.textContent) || ''));
      if (m) name = m[1];
    }
    return name;
  }

  function blogCleanHtml(html, opts) {
    html = String(html == null ? '' : html);
    opts = opts || {};
    var keepColor = opts.color !== false;
    var marks = opts.marks === true;
    var images = opts.images || [];
    if (!html.trim() || typeof DOMParser === 'undefined') return html;
    var doc;
    try {
      doc = new DOMParser().parseFromString('<div id="bgCleanRoot">' + html + '</div>', 'text/html');
    } catch (e) { return html; }
    var root = doc.getElementById('bgCleanRoot');
    if (!root) return html;
    var photos = [];

    function textOf(node) {
      return String(node.nodeValue || '')
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/\u00a0/g, '&nbsp;');
    }

    function walk(node) {
      var out = '';
      var kids = node.childNodes || [];
      for (var i = 0; i < kids.length; i++) out += one(kids[i]);
      return out;
    }

    function strongOut(inner, el) {
      if (!inner.trim()) return '';
      var c = keepColor ? blogStrongColor(el) : '';
      return '<strong' + (c ? ' style="color:' + c + '"' : '') + '>' + inner + '</strong>';
    }

    function one(node) {
      if (node.nodeType === 3) return textOf(node);
      if (node.nodeType !== 1) return '';
      var tag = String(node.tagName || '').toUpperCase();
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'IFRAME') return '';
      var slot = blogPhotoSlot(node);
      if (slot) {
        photos.push({ slot: slot, name: blogPhotoName(slot, node, images) });
        return '\u0001PHOTO' + (photos.length - 1) + '\u0001';
      }
      if (tag === 'BR') return '<br>';
      if (tag === 'HR') return '<hr>';
      if (tag === 'IMG') {
        var src = String(node.getAttribute('src') || '');
        if (!/^https?:/i.test(src)) return '';
        return '<img src="' + esc(src) + '" alt="' + esc(node.getAttribute('alt') || '') + '">';
      }
      var inner = walk(node);
      if (tag === 'A') {
        var href = blogSafeHref(node.getAttribute('href'));
        var innerText = (node.textContent || '').trim();
        if (!href) return inner;
        return '<a href="' + esc(href) + '">' + (inner || esc(innerText || href)) + '</a>';
      }
      if (tag === 'STRONG' || tag === 'B') return strongOut(inner, node);
      if (tag === 'EM' || tag === 'I') return inner.trim() ? '<em>' + inner + '</em>' : '';
      if (tag === 'BLOCKQUOTE') {
        return inner.trim() ? '<blockquote>' + inner + '</blockquote>' : '';
      }
      if (tag === 'UL' || tag === 'OL' || tag === 'LI') {
        var t = tag.toLowerCase();
        return inner.trim() ? '<' + t + '>' + inner + '</' + t + '>' : '';
      }
      if (tag === 'TABLE') {
        var body = walk(node);
        return body.trim() ? '<table style="' + BLOG_TABLE_STYLE + '">' + body + '</table>' : '';
      }
      if (tag === 'THEAD' || tag === 'TBODY' || tag === 'TFOOT') {
        var ht2 = tag.toLowerCase();
        return '<' + ht2 + '>' + walk(node) + '</' + ht2 + '>';
      }
      if (tag === 'TR') return '<tr>' + walk(node) + '</tr>';
      if (tag === 'TH' || tag === 'TD') {
        var ct = tag.toLowerCase();
        var cellStyle = tag === 'TH' ? BLOG_HEAD_STYLE : BLOG_CELL_STYLE;
        return '<' + ct + ' style="' + cellStyle + '">' + (inner.trim() ? inner : '&nbsp;') + '</' + ct + '>';
      }
      if (tag === 'CAPTION' || tag === 'COLGROUP' || tag === 'COL') return '';
      if (tag === 'H1' || tag === 'H2' || tag === 'H3' || tag === 'H4') {
        var ht = tag === 'H1' ? 'h2' : tag.toLowerCase();
        return inner.trim() ? '<' + ht + '>' + inner + '</' + ht + '>' : '';
      }
      if (tag === 'P' || tag === 'DIV' || tag === 'SECTION' || tag === 'ARTICLE') {
        if (!inner.trim()) return '';
        return '<p>' + (blogIsBold(node) ? strongOut(inner, node) : inner) + '</p>';
      }
      /* span·font 같은 인라인 껍데기는 벗기고, 굵게만 strong 으로 살립니다. */
      if (blogIsBold(node) && inner.trim()) return strongOut(inner, node);
      return inner;
    }

    var out = walk(root);
    out = out
      .replace(/<p>(?:\s|&nbsp;|<br>)*<\/p>/g, '')
      .replace(/(?:<br>\s*){3,}/g, '<br><br>')
      .replace(/^(?:\s|<br>)+|(?:\s|<br>)+$/g, '')
      .trim();
    /* 사진 자리 — 체크 해제(기본)면 빈 줄 두 개, 체크하면 '📷 사진 N — 파일명'. */
    if (photos.length) {
      out = out.replace(/\u0001PHOTO(\d+)\u0001/g, function (all, i) {
        var ph = photos[Number(i)] || {};
        if (marks) {
          return '<p>📷 사진 ' + esc(ph.slot) + (ph.name ? ' — ' + esc(ph.name) : '') + '</p>';
        }
        return '<p><br></p><p><br></p>';
      });
    }
    return out;
  }

  /* 정리가 비어 버리는 비정상 원고는 원본을 그대로 써서 복사를 막지 않습니다. */
  function blogPasteHtml(html, opts, d) {
    html = String(html == null ? '' : html);
    var o = opts || blogPasteOpts(d || {});
    var clean = blogCleanHtml(html, o);
    return clean || html;
  }

  /* 일반 텍스트(HTML 복사가 막힐 때의 폴백, text/plain)도 같은 옵션을 따릅니다. */
  function blogPasteText(text, opts) {
    text = String(text == null ? '' : text);
    var o = opts || {};
    if (o.marks === true) return text;
    return text.replace(/^[ \t]*📷[ \t]*사진[ \t]*\d+[^\n]*$/gm, '');
  }

  /* ---------------- 사진 ZIP (무압축 Store) ----------------
     JPEG은 이미 압축돼 있어 다시 압축해도 줄지 않습니다. 외부 CDN·라이브러리
     없이 브라우저에서 원고의 사진 전부를 ZIP 한 파일로 묶어 다운로드 팝업 차단을 피합니다. */
  var blogCrcTable = null;

  function blogCrc32(bytes) {
    if (!blogCrcTable) {
      blogCrcTable = new Uint32Array(256);
      for (var n = 0; n < 256; n++) {
        var c = n;
        for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        blogCrcTable[n] = c >>> 0;
      }
    }
    var crc = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) crc = blogCrcTable[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function blogUtf8(str) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str);
    return new Uint8Array(utf8Bytes(str));
  }

  function blogDataUrlBytes(src) {
    var m = /^data:([^;,]*)(;base64)?,([\s\S]*)$/.exec(String(src || ''));
    if (!m) return null;
    var bin;
    try { bin = m[2] ? atob(m[3]) : decodeURIComponent(m[3]); } catch (e) { return null; }
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i) & 0xFF;
    return out;
  }

  function blogZipEntryName(name, used) {
    var base = String(name || 'image.jpg').replace(/[\\/:*?"<>|\x00-\x1F]/g, '_').replace(/^\.+/, '').trim() || 'image.jpg';
    var out = base;
    var n = 2;
    while (used[out.toLowerCase()]) {
      out = base.replace(/(\.[^.]+)?$/, function (ext) { return '-' + n + (ext || ''); });
      n++;
    }
    used[out.toLowerCase()] = true;
    return out;
  }

  function blogZipBlob(files) {
    var now = new Date();
    var year = Math.max(1980, now.getFullYear());
    var dosTime = ((now.getHours() & 31) << 11) | ((now.getMinutes() & 63) << 5) | ((now.getSeconds() >> 1) & 31);
    var dosDate = (((year - 1980) & 127) << 9) | (((now.getMonth() + 1) & 15) << 5) | (now.getDate() & 31);
    var chunks = [];
    var central = [];
    var offset = 0;

    function u16(v) { return [v & 0xFF, (v >>> 8) & 0xFF]; }
    function u32(v) { return [v & 0xFF, (v >>> 8) & 0xFF, (v >>> 16) & 0xFF, (v >>> 24) & 0xFF]; }
    function head(bytes) {
      var h = new Uint8Array(bytes.length);
      h.set(bytes, 0);
      return h;
    }

    files.forEach(function (f) {
      var nameBytes = blogUtf8(f.name);
      var data = f.bytes;
      var crc = blogCrc32(data);
      var local = u32(0x04034B50).concat(u16(20), u16(0x0800), u16(0), u16(dosTime), u16(dosDate),
        u32(crc), u32(data.length), u32(data.length), u16(nameBytes.length), u16(0));
      var localHead = head(local.concat(Array.prototype.slice.call(nameBytes)));
      chunks.push(localHead, data);
      central.push({ nameBytes: nameBytes, crc: crc, size: data.length, offset: offset });
      offset += localHead.length + data.length;
    });

    var cdStart = offset;
    var cdSize = 0;
    central.forEach(function (c) {
      var cd = u32(0x02014B50).concat(u16(20), u16(20), u16(0x0800), u16(0), u16(dosTime), u16(dosDate),
        u32(c.crc), u32(c.size), u32(c.size), u16(c.nameBytes.length), u16(0), u16(0), u16(0), u16(0),
        u32(0), u32(c.offset));
      var entry = head(cd.concat(Array.prototype.slice.call(c.nameBytes)));
      chunks.push(entry);
      cdSize += entry.length;
    });

    var eocd = u32(0x06054B50).concat(u16(0), u16(0), u16(central.length), u16(central.length),
      u32(cdSize), u32(cdStart), u16(0));
    chunks.push(head(eocd));
    return new Blob(chunks, { type: 'application/zip' });
  }

  function blogBytesLabel(n) {
    var size = Number(n) || 0;
    return size >= 1048576 ? (size / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(size / 1024)) + 'KB';
  }

  /* ZIP은 이미 받아 둔 사진으로 만듭니다. 혹시 아직인 사진이 있으면 그 사진만 받아 온 뒤 만듭니다(한 번만 기다립니다). */
  function blogZipEnsure(names, done) {
    var i = 0;
    function step() {
      if (i >= names.length) { done(); return; }
      var name = names[i];
      var cur = state.blog.imgs[name];
      if (cur && cur !== 'err') { i++; step(); return; }
      if (state.blog.imgBusy[name]) { setTimeout(step, 600); return; }
      state.blog.imgBusy[name] = true;
      blogImageGet(name).then(function (r) {
        state.blog.imgBusy[name] = false;
        state.blog.imgs[name] = (r && r.ok && r.b64)
          ? 'data:' + (r.mime || 'image/jpeg') + ';base64,' + r.b64
          : 'err';
        blogThumbRefresh(name);
        i++;
        step();
        blogImgPump();
      });
    }
    step();
  }

  function blogDownloadZip(d, waited) {
    var imgs = (d.images || []).filter(function (x) { return x && x.name; });
    if (!imgs.length) { toast('내려받을 사진이 없습니다.'); return; }
    var notYet = imgs.filter(function (img) {
      var cur = state.blog.imgs[img.name];
      return !cur || cur === 'err';
    });
    if (notYet.length) {
      if (waited) {
        toast('사진 ' + notYet.length + '장을 불러오지 못했습니다. 사진 칸의 [다시 시도]를 눌러 주세요.');
        return;
      }
      toast('사진 ' + notYet.length + '장을 먼저 받아 오는 중… 잠시만 기다려 주세요.');
      blogZipEnsure(notYet.map(function (x) { return x.name; }), function () { blogDownloadZip(d, true); });
      return;
    }
    var used = {};
    var files = [];
    var missing = [];
    imgs.forEach(function (img) {
      var bytes = blogDataUrlBytes(state.blog.imgs[img.name]);
      if (!bytes || !bytes.length) { missing.push(img.name); return; }
      files.push({ name: blogZipEntryName(img.name, used), bytes: bytes });
    });
    if (missing.length) {
      toast('사진 ' + missing.length + '장을 아직 불러오지 못했습니다. 잠시 뒤 다시 눌러 주세요.');
      return;
    }
    if (!files.length) { toast('내려받을 사진이 없습니다.'); return; }
    var zipName = (d.code || 'AP') + '-blog' + (d.blog_no || '') + '-images.zip';
    var blob = blogZipBlob(files);
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = zipName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) { /* 무시 */ } }, 15000);
    toast('사진 ' + files.length + '장을 ' + zipName + ' 한 파일로 내려받습니다 (' + blogBytesLabel(blob.size) + ').');
  }

  /* 본문 — 네이버 스마트에디터 ONE이 서식을 살리도록 text/html + text/plain 두 가지를 함께 담습니다. */
  function blogCopyRich(html, text, label) {
    if (!html) { blogCopyText(text, label); return; }
    function legacy(okCb, failCb) {
      var box = document.createElement('div');
      box.setAttribute('contenteditable', 'true');
      box.style.cssText = 'position:fixed;left:-9999px;top:0;width:640px;opacity:0;';
      box.innerHTML = html;
      document.body.appendChild(box);
      var range = document.createRange();
      range.selectNodeContents(box);
      var sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      sel.removeAllRanges();
      document.body.removeChild(box);
      if (ok) okCb(); else failCb();
    }
    var done = function () { toast('본문을 복사했습니다. 네이버 스마트에디터 본문에 붙여넣기(Ctrl+V) 하세요.'); };
    var fail = function () { blogCopyText(text, label); };
    if (navigator.clipboard && navigator.clipboard.write && window.ClipboardItem) {
      try {
        var item = new ClipboardItem({
          'text/html': new Blob([html], { type: 'text/html' }),
          'text/plain': new Blob([text], { type: 'text/plain' })
        });
        navigator.clipboard.write([item]).then(done, function () { legacy(done, fail); });
        return;
      } catch (e) { /* 아래 폴백 */ }
    }
    legacy(done, fail);
  }

  /* 사진 한 장을 PNG로 클립보드에 복사 — 네이버 스마트에디터 ONE 본문에서 Ctrl+V로 바로 붙습니다.
     ClipboardItem은 image/png만 안정적으로 받으므로, 이미 받아 둔 data URL을 캔버스에 그려
     canvas.toBlob(…, 'image/png')로 바꿉니다. JPEG 원본을 그대로 넣으면 에디터가 받지 못합니다. */
  var BLOG_COPY_MAX_PX = 2400;   /* 블로그 본문에 충분한 크기 — 원본이 더 크면 비율을 지켜 줄입니다. */

  function blogImagePngBlob(src) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        var w = img.naturalWidth || img.width || 0;
        var h = img.naturalHeight || img.height || 0;
        if (!w || !h) { reject(new Error('empty')); return; }
        var scale = Math.min(1, BLOG_COPY_MAX_PX / Math.max(w, h));
        var cw = Math.max(1, Math.round(w * scale));
        var ch = Math.max(1, Math.round(h * scale));
        var canvas = document.createElement('canvas');
        canvas.width = cw;
        canvas.height = ch;
        var ctx = canvas.getContext('2d');
        if (!ctx) { reject(new Error('no-ctx')); return; }
        /* PNG는 투명 구멍이 검게 보일 수 있어 흰 바탕을 먼저 깝니다. */
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, cw, ch);
        ctx.drawImage(img, 0, 0, cw, ch);
        if (!canvas.toBlob) { reject(new Error('no-blob')); return; }
        canvas.toBlob(function (blob) {
          blob ? resolve(blob) : reject(new Error('to-blob-null'));
        }, 'image/png');
      };
      img.onerror = function () { reject(new Error('load')); };
      img.src = src;
    });
  }

  /* ClipboardItem을 못 쓰는 브라우저(구형 크롬 등)를 위한 길 — 그림 자체를 선택해 복사합니다.
     크롬은 선택한 그림을 이미지로 클립보드에 넣습니다. */
  function blogCopyImageLegacy(imgEl) {
    if (!imgEl) return false;
    var box = document.createElement('div');
    box.setAttribute('contenteditable', 'true');
    box.style.cssText = 'position:fixed;left:-9999px;top:0;';
    var clone = imgEl.cloneNode(true);
    box.appendChild(clone);
    document.body.appendChild(box);
    var range = document.createRange();
    range.selectNode(clone);
    var sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    sel.removeAllRanges();
    document.body.removeChild(box);
    return ok;
  }

  function blogCopyImage(name, label, btn) {
    label = label || '사진';
    var src = state.blog.imgs[name];
    if (!src || src === 'err') { toast(label + '를 아직 불러오지 못했습니다. 잠시 뒤 다시 눌러 주세요.'); return; }
    var thumb = btn && btn.closest ? btn.closest('.bg-thumb') : null;
    var imgEl = thumb ? thumb.querySelector('img.bg-img') : null;

    function busy(on) {
      if (!btn) return;
      btn.disabled = !!on;
      btn.textContent = on ? '복사 중…' : '복사';
    }
    function done() { toast(label + ' 복사 완료 — 에디터에서 Ctrl+V로 붙여넣으세요.'); }
    function legacy() {
      if (blogCopyImageLegacy(imgEl)) {
        toast(label + ' 복사했습니다 — 에디터에서 Ctrl+V로 붙여넣으세요. 붙지 않으면 받기로 내려받아 주세요.');
        return;
      }
      toast('이 브라우저는 사진 복사를 막았습니다. 받기로 내려받아 에디터에 끼워 넣어 주세요.');
    }
    function denied() {
      toast('브라우저가 클립보드 쓰기를 막았습니다. 주소창 옆 자물쇠에서 클립보드 권한을 허용하거나 받기로 내려받아 주세요.');
    }

    if (!(navigator.clipboard && navigator.clipboard.write && window.ClipboardItem)) { legacy(); return; }

    busy(true);
    var pngPromise = blogImagePngBlob(src);
    var write;
    try {
      /* 사파리는 클릭 처리 안에서 ClipboardItem을 만들어야 해서 Blob 대신 Promise를 담아 넘깁니다. */
      write = navigator.clipboard.write([new ClipboardItem({ 'image/png': pngPromise })]);
    } catch (e) {
      /* Promise를 받지 않는 브라우저 — PNG가 만들어진 뒤에 넣습니다. */
      write = pngPromise.then(function (blob) {
        return navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      });
    }
    write.then(function () {
      busy(false);
      done();
    }, function (err) {
      busy(false);
      if (blogCopyImageLegacy(imgEl)) {
        toast(label + ' 복사했습니다 — 에디터에서 Ctrl+V로 붙여넣으세요. 붙지 않으면 받기로 내려받아 주세요.');
        return;
      }
      if (err && (err.name === 'NotAllowedError' || err.name === 'SecurityError')) denied();
      else toast('사진을 복사하지 못했습니다. 받기로 내려받아 에디터에 끼워 넣어 주세요.');
    });
  }

  function blogDownload(name) {
    var src = state.blog.imgs[name];
    if (!src || src === 'err') return false;
    var a = document.createElement('a');
    a.href = src;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return true;
  }

  function blogPost(payload) {
    var cfg = cardConfig();
    if (!cfg.endpoint) return Promise.resolve({ ok: false, reason: 'no-endpoint' });
    if (!cfg.secret) return Promise.resolve({ ok: false, reason: 'no-secret' });
    payload.key = cfg.secret;
    return fetch(cfg.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    }).then(function (res) {
      return res.text().then(function (t) {
        var j = safeParse(t);
        if (j && typeof j === 'object') return j;
        return { ok: false, reason: 'HTTP ' + res.status };
      });
    }).catch(function (err) {
      return { ok: false, reason: 'network', message: String((err && err.message) || err) };
    });
  }

  /* 원클릭 '예약 완료 체크' — URL을 넣지 않아도 상태만 예약완료로 바꿉니다.
     누르는 순간 카드를 대기 목록에서 빼고(화면 먼저), 비공개 Drive 저장이 실패하면
     원래 상태로 되돌립니다. */
  function blogKstIso() {
    var t = new Date(Date.now() + 9 * 3600 * 1000);
    return t.getUTCFullYear() + '-' + pad2(t.getUTCMonth() + 1) + '-' + pad2(t.getUTCDate()) + 'T' +
      pad2(t.getUTCHours()) + ':' + pad2(t.getUTCMinutes()) + ':' + pad2(t.getUTCSeconds()) + '+09:00';
  }

  function blogMarkDone(d, btn) {
    var id = d && d.id;
    if (!id) return Promise.resolve({ ok: false, reason: 'bad_draft' });
    var prev = { status: d.status, reserved_at: d.reserved_at };
    var stamp = blogKstIso();
    var i = (state.blog.drafts || []).indexOf(d);
    if (i >= 0) state.blog.drafts[i] = Object.assign({}, d, { status: '예약완료', reserved_at: stamp });
    blogRender();
    toast('예약 완료로 체크했습니다. [예약·발행 완료]로 옮겼습니다.');
    return blogPost({ action: 'saveBlogDraft', draft: { id: id, status: '예약완료', reserved_at: stamp } }).then(function (r) {
      if (r && r.ok) return r;
      if (i >= 0) state.blog.drafts[i] = Object.assign({}, state.blog.drafts[i], prev);
      blogRender();
      var why = (r && r.reason) || 'error';
      toast(why === 'unauthorized'
        ? '연동 키가 Apps Script와 다릅니다. [알림 설정 → 물건카드 연동]에서 키를 확인해 주세요.'
        : '비공개 Drive에 저장하지 못해 되돌렸습니다 (' + why + '). 잠시 뒤 다시 눌러 주세요.');
      return r;
    });
  }

  function blogSaveDraft(draft, msgEl, btn, label) {
    var baseLabel = label || '예약 URL 저장';
    if (btn) { btn.disabled = true; btn.textContent = '저장 중…'; }
    return blogPost({ action: 'saveBlogDraft', draft: draft }).then(function (r) {
      if (btn) { btn.disabled = false; btn.textContent = baseLabel; }
      var why = (r && r.reason) || 'error';
      var text = (r && r.ok)
        ? ((draft && draft.status === '대기')
            ? '비공개 Drive에 저장했습니다. 대기로 되돌렸습니다.'
            : (draft && draft.reserved_url ? '비공개 Drive에 저장했습니다. 예약 URL까지 함께 남겼습니다.' : '비공개 Drive에 저장했습니다. 상태가 예약완료로 바뀝니다.'))
        : why === 'unauthorized' ? '연동 키가 Apps Script와 다릅니다. [알림 설정 → 물건카드 연동]에서 키를 확인해 주세요.'
        : why === 'network' ? '저장 응답을 받지 못했습니다. [Drive에서 새로고침]으로 실제 저장 여부를 먼저 확인해 주세요.'
        : why === 'unknown_action' ? 'Apps Script에 블로그 복붙함 기능(새 버전)이 아직 배포되지 않았습니다.'
        : why === 'no-secret' ? '연동 키가 없습니다. [알림 설정 → 물건카드 연동]에 키를 저장해 주세요.'
        : '저장하지 못했습니다 (' + why + ').';
      if (msgEl) { msgEl.textContent = text; msgEl.className = 'bg-msg' + (r && r.ok ? '' : ' err'); msgEl.hidden = false; }
      if (r && r.ok) {
        toast(text);
        return blogLoad(true);
      }
      return r;
    });
  }

  function initBlog() {
    var sync = $('#btnBlogSync');
    if (sync) sync.addEventListener('click', function () { blogLoad(true); });
    var search = $('#blogSearch');
    if (search) search.addEventListener('input', function () { state.blog.q = search.value; blogRender(); blogLoadImages(); });
    var fb = $('#blogFilterBlog');
    if (fb) fb.addEventListener('change', function () { state.blog.blogNo = fb.value; blogRender(); blogLoadImages(); });
    /* 상단 알약 — 복붙 대기 / 예약·발행 완료 / 전체 */
    $all('[data-blog-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.blog.view = btn.getAttribute('data-blog-view') || 'wait';
        blogRender();
        blogLoadImages();
      });
    });

    var list = $('#blogList');
    if (!list) return;

    list.addEventListener('click', function (e) {
      var card = e.target.closest('.bg-card');
      if (!card) return;
      var d = blogById(card.getAttribute('data-id'));
      if (!d) return;

      var copyBtn = e.target.closest('[data-blog-copy]');
      if (copyBtn) {
        var kind = copyBtn.getAttribute('data-blog-copy');
        if (kind === 'title') blogCopyText(d.title || '', '제목을');
        else if (kind === 'tags') blogCopyText(d.tags || '', '태그를');
        else if (kind === 'body') {
          var o = blogPasteOpts(d);
          blogCopyRich(blogPasteHtml(d.body_html || '', o, d), blogPasteText(d.body_text || '', o), '본문');
        }
        return;
      }

      var imgCopy = e.target.closest('[data-blog-img-copy]');
      if (imgCopy) {
        blogCopyImage(imgCopy.getAttribute('data-blog-img-copy'),
          imgCopy.getAttribute('data-label') || '사진', imgCopy);
        return;
      }

      var vcopy = e.target.closest('[data-blog-copy-video]');
      if (vcopy) {
        var vkind = vcopy.getAttribute('data-blog-copy-video');
        if (vkind === 'desc') blogCopyText(blogVideoDescOf(d), '동영상 정보를');
        else blogCopyText(blogVideoTitleOf(d), '동영상 제목을');
        return;
      }

      var vbtn = e.target.closest('[data-blog-video]');
      if (vbtn) { blogVideoSave(vbtn.getAttribute('data-blog-video'), vbtn); return; }

      var retry = e.target.closest('[data-blog-img-retry]');
      if (retry) {
        e.preventDefault();
        var nm = retry.getAttribute('data-blog-img-retry');
        if (nm) {
          delete state.blog.imgs[nm];
          delete state.blog.imgBusy[nm];
          blogThumbRefresh(nm);   /* 이 칸만 '불러오는 중…'으로 */
          blogImgFetch(nm);
        }
        return;
      }

      var dl = e.target.closest('[download]');
      if (dl) { e.preventDefault(); blogDownload(dl.getAttribute('download')); return; }

      if (e.target.closest('.bg-dlall')) { blogDownloadZip(d); return; }

      if (e.target.closest('[data-blog-done]')) {
        var doneBtn = e.target.closest('[data-blog-done]');
        doneBtn.disabled = true;
        blogMarkDone(d, doneBtn).then(function (r) {
          if (r && r.ok) return;
          if (doneBtn.isConnected) { doneBtn.disabled = false; }
        });
        return;
      }

      if (e.target.closest('[data-blog-revert]')) {
        var rvBtn = e.target.closest('[data-blog-revert]');
        rvBtn.disabled = true;
        blogSaveDraft({ id: d.id, status: '대기', reserved_url: '', reserved_at: '' }, null, null).then(function (r) {
          if (r && r.ok) toast('대기로 되돌렸습니다.');
          else if (rvBtn.isConnected) rvBtn.disabled = false;
        });
      }
    });

    list.addEventListener('change', function (e) {
      var box = e.target.closest('[data-blog-opt]');
      if (!box) return;
      var card = box.closest('.bg-card');
      if (!card) return;
      var d = blogById(card.getAttribute('data-id'));
      if (!d) return;
      var o = blogCopyOpts(d);
      if (box.getAttribute('data-blog-opt') === 'photo') o.photo = box.checked;
      else o.color = box.checked;
      /* 복사 결과와 미리보기가 바로 맞도록 이 카드만 다시 그립니다. */
      var view = card.querySelector('.bg-body-view');
      if (view) view.innerHTML = blogBodyPreviewHtml(d);
      var hint = card.querySelector('[data-blog-opt-hint]');
      if (hint) hint.innerHTML = blogOptsHint(o);
      var head = card.querySelector('.bg-photos-head .bg-sub');
      if (head) head.textContent = (o.photo ? '본문의 📷 자리에 끼워 넣으세요' : '본문의 빈 줄 사진 자리에 끼워 넣으세요') + ' · 복사 → Ctrl+V';
    });

    list.addEventListener('submit', function (e) {
      var form = e.target.closest('.bg-publish');
      if (!form) return;
      e.preventDefault();
      var id = form.getAttribute('data-id');
      var d = blogById(id);
      if (!d) return;
      var input = form.querySelector('input[type="url"]');
      var msg = form.querySelector('.bg-msg');
      var btn = form.querySelector('button[type="submit"]');
      var url = String((input && input.value) || '').trim();
      if (!/^https?:\/\//i.test(url)) {
        if (msg) { msg.textContent = '예약 URL은 https:// 로 시작하는 주소를 넣어 주세요.'; msg.className = 'bg-msg err'; msg.hidden = false; }
        if (input) input.focus();
        return;
      }
      blogSaveDraft({ id: id, status: '예약완료', reserved_url: url, reserved_at: d.reserved_at || blogKstIso() }, msg, btn,
        blogStatusOf(d) === '예약완료' ? '예약 URL 다시 저장' : '예약 URL 저장');
    });
  }

  /* ---------------- 🕵️ 타사 매물 추론함 (최종관리자 전용 · 비공개 Drive) ----------------
     타사 블로그 글 1건마다 우리 점주 DB 후보를 1·2·3순위로 좁혀 두는 작업대입니다.
     자료는 물건카드와 같은 비공개 Drive 폴더에만 쌓이고(연동 키로만 읽고 씀),
     공개 사이트·팀원 계정에는 나가지 않습니다. 받은 내용은 브라우저 저장소에 남기지 않습니다. */
  var INFER_FILE_LABEL = '비공개 Drive';
  var INFER_STATUSES = ['미확인', '통화중', '매물확보', '아님·보류'];

  /* 추론 건 레코드인지 — 블로그 복붙함과 같은 파일을 쓰므로 kind 로 구분합니다. */
  function inferIsRecord(d) {
    return !!d && typeof d === 'object' && String(d.kind || '') === 'infer_case';
  }

  function inferCases() { return (state.infer && state.infer.cases) || []; }

  function inferById(id) {
    var list = inferCases();
    for (var i = 0; i < list.length; i++) {
      if (String(list[i] && list[i].id) === String(id)) return list[i];
    }
    return null;
  }

  function inferStatusOf(c) {
    var s = String((c && c.status) || '').trim();
    return INFER_STATUSES.indexOf(s) === -1 ? '미확인' : s;
  }

  function inferNote(text, kind) {
    var el = $('#inferNote');
    if (!el) return;
    el.textContent = text || '';
    el.className = 'admin-notice' + (kind === 'err' ? ' oc-note-err' : '');
  }

  function inferTelHref(v) { return 'tel:' + String(v || '').replace(/[^0-9+]/g, ''); }

  function inferWhen(iso) {
    if (!iso) return '';
    return kst(iso) ? kst(iso) : String(iso);
  }

  /* 번호 판정 — 하이픈·공백을 지운 숫자로 010 / 050 을 가릅니다. */
  function inferDigits(v) { return String(v == null ? '' : v).replace(/[^0-9]/g, ''); }
  function inferIs010(v) { return inferDigits(v).slice(0, 3) === '010'; }
  function inferIs050(v) { return inferDigits(v).slice(0, 3) === '050'; }

  /* 후보 정리 — 1·2·3순위 순서로, 매장명·번호·근거가 하나라도 있는 것만. */
  function inferSortedCands(c) {
    return ((c && c.candidates) || []).slice().sort(function (a, b) {
      return Number((a && a.rank) || 9) - Number((b && b.rank) || 9);
    }).filter(function (cd) { return cd && (cd.store || cd.phone || cd.phone_alt || cd.reason); });
  }

  /* 이 건에서 걸 수 있는 번호 전부(1순위부터, 매장 자체 번호는 맨 뒤). */
  function inferPhones(c) {
    var out = [];
    inferSortedCands(c).forEach(function (cd) {
      var rank = Number(cd.rank || 9);
      if (cd.phone) out.push({ rank: rank, phone: cd.phone, store: cd.store || '', label: rank + '순위 번호' });
      if (cd.phone_alt) out.push({ rank: rank, phone: cd.phone_alt, store: cd.store || '', label: rank + '순위 다른 번호' });
    });
    if (c && c.store_phone) out.push({ rank: 99, phone: c.store_phone, store: '매장 자체', label: '매장 번호' });
    return out;
  }

  /* 📞 010 확보 — 후보 번호나 매장 자체 번호 중 하나라도 010이면 true. */
  function inferHas010(c) {
    return inferPhones(c).some(function (p) { return inferIs010(p.phone); });
  }

  /* 010 번호 중 가장 앞선 하나(1순위에 번호가 없을 때 대신 걸 번호). */
  function inferFirst010(c) {
    var list = inferPhones(c);
    for (var i = 0; i < list.length; i++) if (inferIs010(list[i].phone)) return list[i];
    return null;
  }

  /* 1순위에 번호가 없을 때 대신 걸 번호 — 010을 먼저, 없으면 050·일반번호 순. */
  function inferFallbackNumber(c) {
    var first010 = inferFirst010(c);
    if (first010) return first010;
    var list = inferPhones(c);
    for (var i = 0; i < list.length; i++) {
      if (String(list[i].phone || '').replace(/[^0-9]/g, '')) return list[i];
    }
    return null;
  }

  /* 자동 우선순위 — 1) 미확인·통화중 + 010 확보 2) 미확인·통화중(일반·050·번호 없음) 3) 매물확보 4) 아님·보류 */
  function inferPriority(c) {
    var st = inferStatusOf(c);
    if (st === '미확인' || st === '통화중') return inferHas010(c) ? 1 : 2;
    return st === '매물확보' ? 3 : 4;
  }

  /* 같은 순위 안에서는 최신 등록순(글 날짜 → 등록 시각 → id). */
  function inferCompare(a, b) {
    var pa = inferPriority(a), pb = inferPriority(b);
    if (pa !== pb) return pa - pb;
    var da = String((a && a.posted_date) || ''), db = String((b && b.posted_date) || '');
    if (da !== db) return da < db ? 1 : -1;
    var ca = String((a && (a.created_at || a.updated_at)) || ''), cb = String((b && (b.created_at || b.updated_at)) || '');
    if (ca !== cb) return ca < cb ? 1 : -1;
    return String((a && a.id) || '').localeCompare(String((b && b.id) || ''));
  }

  /* 카드 한 줄 요약 — 월매출·권리금·평수·오픈, 없으면 글 속 특징. */
  function inferSummaryLine(c) {
    var k = (c && c.conditions) || {};
    var bits = [];
    if (k.monthly_sales) bits.push('월매출 ' + k.monthly_sales);
    if (k.premium) bits.push('권리금 ' + k.premium);
    if (k.size) bits.push('평수 ' + k.size);
    if (k.opened) bits.push('오픈 ' + k.opened);
    var feat = String(k.features || '').replace(/\s+/g, ' ').trim();
    var line = bits.join(' · ');
    if (feat) line = line ? line + ' · ' + feat : feat;
    if (line.length > 96) line = line.slice(0, 95).replace(/[\s\u00b7]+$/, '') + '…';
    return line;
  }

  /* 전화 한 줄 — 원탭 전화(tel:) + 복사. 050 안심번호는 색을 달리해 구분합니다. */
  function inferPhoneRow(v, key) {
    var tel = String(v || '').trim();
    if (!tel) return '';
    var digits = tel.replace(/[^0-9]/g, '');
    var isSf = digits.slice(0, 3) === '050';
    return '<div class="inf-phone-row">' +
      '<a class="inf-tel' + (isSf ? ' is-050' : '') + '" href="' + esc(inferTelHref(tel)) + '">📞 ' + esc(tel) + '</a>' +
      '<button type="button" class="inf-copy" data-infer-copy="' + esc(tel) + '" data-infer-copy-label="' + esc(key || '번호') + '">복사</button>' +
      '</div>';
  }

  function inferCondHtml(c) {
    var k = (c && c.conditions) || {};
    var bits = [];
    if (k.monthly_sales) bits.push('월매출 ' + k.monthly_sales);
    if (k.premium) bits.push('권리금 ' + k.premium);
    if (k.size) bits.push('평수 ' + k.size);
    if (k.opened) bits.push('오픈 ' + k.opened);
    var feat = String(k.features || '').trim();
    if (!bits.length && !feat) return '';
    return '<p class="inf-cond"><b>글 속 조건</b>' + esc(bits.join(' · ')) +
      (feat ? (bits.length ? '<br>' : '') + esc(feat) : '') + '</p>';
  }

  function inferCandHtml(cd) {
    var top = Number(cd.rank || 9) === 1;
    var head = '<div class="inf-cand-head">' +
      '<span class="inf-rank">' + esc(String(cd.rank || '')) + '순위</span>' +
      '<span class="inf-store">' + esc(cd.store || '(매장명 미상)') + '</span>' +
      (cd.code ? '<span class="inf-code">' + esc(cd.code) + '</span>' : '') +
      (cd.ceo ? '<span class="inf-ceo">대표 ' + esc(cd.ceo) + '</span>' : '') +
      '</div>';
    var reason = cd.reason ? '<p class="inf-reason">' + esc(cd.reason) + '</p>' : '';
    var caution = cd.caution ? '<p class="inf-caution">⚠ ' + esc(cd.caution) + '</p>' : '';
    var phones = '';
    if (cd.phone) {
      phones += inferPhoneRow(cd.phone, '번호');
    } else {
      phones += '<div class="inf-phone-row"><span class="inf-tel is-none">번호 없음</span></div>';
    }
    if (cd.phone_alt) {
      phones += '<p class="inf-phone-note">다른 번호 ' + esc(cd.phone_alt) +
        ' <button type="button" class="inf-copy is-mini" data-infer-copy="' + esc(cd.phone_alt) + '" data-infer-copy-label="다른 번호">복사</button></p>';
    }
    return '<li class="inf-cand' + (top ? ' is-top' : '') + '">' + head + reason + caution + phones + '</li>';
  }

  /* 요약 카드 — 접힌 상태에서도 브랜드·지역·상태, 1순위 매장, 핵심 조건, 전화 버튼, 상태 버튼이 다 보입니다.
     원문·후보 근거·메모는 [상세 보기]를 눌렀을 때만 펼칩니다. */
  function inferCardHtml(c) {
    var st = inferStatusOf(c);
    var cands = inferSortedCands(c);
    var top = null;
    for (var i = 0; i < cands.length; i++) {
      if (Number(cands[i].rank || 9) === 1) { top = cands[i]; break; }
    }
    if (!top && cands.length) top = cands[0];
    var id = String(c.id || '');
    var expanded = !!state.infer.expanded[id];

    var head = '<div class="inf-card-head">' +
      '<span class="inf-pill brand">' + esc(c.brand || '브랜드 미상') + '</span>' +
      (c.region ? '<span class="inf-pill">' + esc(c.region) + '</span>' : '') +
      '<span class="inf-status-badge" data-st="' + esc(st) + '">' + esc(st) + '</span>' +
      '</div>';

    var when = c.posted_date ? String(c.posted_date).replace(/^\d{4}-/, '') : (c.created_at ? inferWhen(c.created_at) : '');
    var topRank = top ? Number(top.rank || 9) : 0;
    var name = top
      ? (topRank === 1 ? '1순위 · ' : topRank + '순위 · ') + esc(top.store || '(매장명 미상)') +
        (top.code ? ' <span class="inf-code">' + esc(top.code) + '</span>' : '') +
        (top.ceo ? ' <span class="inf-ceo">대표 ' + esc(top.ceo) + '</span>' : '')
      : '1순위 후보 미정';
    var sum = '<p class="inf-sum"><span class="inf-sum-name">' + name + '</span>' +
      (when ? '<span class="inf-sum-date">' + esc(when) + '</span>' : '') + '</p>';

    var cond = inferSummaryLine(c);
    var condHtml = '<p class="inf-sum-cond' + (cond ? '' : ' is-none') + '">' +
      esc(cond || '글 속 조건 없음 — 상세 보기에서 원문을 확인하세요.') + '</p>';

    /* 1순위 후보 번호로 바로 전화 — 번호가 없으면 '번호 없음'.
       그때 다른 순위·매장 자체 번호에 걸 번 번호가 있으면 그 번호를 바로 걸 수 있게 둡니다(순위도 함께). */
    var p1 = top ? String(top.phone || top.phone_alt || '').trim() : '';
    var fb = p1 ? null : inferFallbackNumber(c);
    var callPhone = p1 || (fb ? String(fb.phone || '').trim() : '');
    var callSrc = p1 ? (topRank === 1 ? '1순위 번호' : topRank + '순위 번호')
      : (fb ? (fb.rank === 99 ? '매장 자체 번호' : fb.rank + '순위 번호') : '');
    var call, hint = '';
    if (callPhone) {
      var cls = inferIs010(callPhone) ? ' is-010' : (inferIs050(callPhone) ? ' is-050' : '');
      var tag = !p1 ? '<span class="inf-tel-note is-alt">' + esc(callSrc) + '</span>'
        : (inferIs050(callPhone) ? '<span class="inf-tel-note">050 안심번호</span>' : '');
      call = '<div class="inf-call">' +
        '<a class="inf-tel' + cls + '" href="' + esc(inferTelHref(callPhone)) + '" aria-label="' + esc(callSrc + ' ' + callPhone + '로 전화') + '">📞 ' + esc(callPhone) + '</a>' +
        '<button type="button" class="inf-copy" data-infer-copy="' + esc(callPhone) + '" data-infer-copy-label="' + esc(callSrc) + '">복사</button>' +
        tag +
        '</div>';
      if (!p1) hint = '<p class="inf-hint">' + (topRank === 1 ? '1순위 후보 번호 없음' : '앞 순위 번호 없음') +
        ' · <b>' + esc(callSrc) + '</b>로 바로 걸 수 있습니다.</p>';
    } else {
      call = '<div class="inf-call"><span class="inf-tel is-none">번호 없음</span></div>';
      hint = '<p class="inf-hint">번호가 없습니다 — 상세 후보와 점주 DB를 확인해 보세요.</p>';
    }

    var actions = '<div class="inf-actions" role="group" aria-label="진행 상태">' +
      INFER_STATUSES.map(function (s) {
        return '<button type="button" class="inf-st" data-infer-status="' + esc(s) + '" data-st="' + esc(s) + '" aria-pressed="' + (st === s ? 'true' : 'false') + '">' + esc(s) + '</button>';
      }).join('') + '</div>';

    /* 접힌 상태에서도 적어 둔 통화 메모는 한 줄로 보이게 두고, 누르면 상세가 열립니다. */
    var memoTxt = String(c.memo || '').replace(/\s+/g, ' ').trim();
    var peek = memoTxt
      ? '<p class="inf-memo-peek" data-infer-toggle role="button" tabindex="0" aria-expanded="' + (expanded ? 'true' : 'false') + '"' +
        (expanded ? ' hidden' : '') + '>📝 ' + esc(memoTxt.length > 70 ? memoTxt.slice(0, 69) + '…' : memoTxt) + '</p>'
      : '';

    var toggle = '<button type="button" class="inf-more" data-infer-toggle aria-expanded="' + (expanded ? 'true' : 'false') + '" aria-controls="infDetail_' + esc(id) + '">' +
      (expanded ? '상세 접기 ▴' : '상세 보기 ▾') + '</button>';

    return '<article class="inf-card" data-id="' + esc(id) + '" data-pri="' + inferPriority(c) + '">' +
      head + sum + condHtml + call + hint + actions + peek + toggle +
      '<div class="inf-detail" id="infDetail_' + esc(id) + '"' + (expanded ? '' : ' hidden') + '>' +
      inferDetailHtml(c, cands) + '</div>' +
      '</article>';
  }

  /* 상세 — 원문 제목·링크, source_note, 1·2·3순위 후보와 추론 근거, 매장 자체 번호, 통화 메모. */
  function inferDetailHtml(c, cands) {
    var srcBits = [];
    if (c.source_author) srcBits.push(esc(c.source_author));
    if (c.posted_date) srcBits.push(esc(String(c.posted_date)) + ' 등록');
    if (c.source_url) {
      srcBits.push('<a class="inf-src-link" href="' + esc(c.source_url) + '" target="_blank" rel="noopener noreferrer">원문 열기 ↗</a>');
    }
    var out = '<h3 class="inf-title">' + esc(c.source_title || '(제목 없음)') + '</h3>';
    if (srcBits.length) out += '<p class="inf-src">' + srcBits.join(' · ') + '</p>';
    if (c.keyword) out += '<p class="inf-src">🔎 ' + esc(c.keyword) + '</p>';
    if (c.source_note) out += '<p class="inf-src inf-src-note">' + esc(c.source_note) + '</p>';
    out += inferCondHtml(c);
    if (c.store_phone) {
      out += '<div class="inf-cond"><b>매장 자체 번호(글 속 매장)</b>' + inferPhoneRow(c.store_phone, '매장 번호') + '</div>';
    }
    out += cands.length
      ? '<ol class="inf-cands">' + cands.map(inferCandHtml).join('') + '</ol>'
      : '<p class="inf-reason">아직 후보를 넣지 않았습니다.</p>';
    var memoWhen = '';
    if (c.memo_saved_at && String(c.memo || '').trim()) memoWhen = '<span class="inf-memo-when">메모 저장 ' + esc(inferWhen(c.memo_saved_at)) + '</span>';
    else if (c.updated_at) memoWhen = '<span class="inf-memo-when">최근 수정 ' + esc(inferWhen(c.updated_at)) + '</span>';
    out += '<div class="inf-memo-row">' +
      '<textarea data-infer-memo rows="2" placeholder="통화 메모 — 누구와 언제, 무슨 답을 들었는지 한 줄">' + esc(c.memo || '') + '</textarea>' +
      '<button type="button" class="inf-memo-save" data-infer-memo-save>통화 메모 저장</button>' +
      memoWhen +
      '</div>';
    return out;
  }

  function inferCounts() {
    var out = { all: 0 };
    INFER_STATUSES.forEach(function (s) { out[s] = 0; });
    inferCases().forEach(function (c) {
      out.all += 1;
      out[inferStatusOf(c)] = (out[inferStatusOf(c)] || 0) + 1;
    });
    return out;
  }

  function inferRender() {
    var box = $('#inferList');
    if (!box) return;
    var counts = inferCounts();
    var view = state.infer.view || 'all';
    var phoneOnly = !!state.infer.phone010;

    $all('[data-infer-view]').forEach(function (btn) {
      var v = btn.getAttribute('data-infer-view');
      btn.classList.toggle('is-on', v === view);
      btn.setAttribute('aria-pressed', v === view ? 'true' : 'false');
      var n = btn.querySelector('[data-infer-count]');
      if (n) n.textContent = String(counts[v] || 0);
    });
    var label = $('#inferCountLabel');
    if (label) label.textContent = '(' + counts.all + ')';
    var tabCount = $('#tabInferCount');
    if (tabCount) tabCount.textContent = String(counts.all);

    var inView = inferCases().filter(function (c) {
      return view === 'all' || inferStatusOf(c) === view;
    });
    /* 📞 010 칩의 건수는 지금 고른 상태 안에서 셉니다. */
    var p010 = inView.filter(inferHas010).length;
    $all('[data-infer-phone]').forEach(function (btn) {
      btn.classList.toggle('is-on', phoneOnly);
      btn.setAttribute('aria-pressed', phoneOnly ? 'true' : 'false');
      var n = btn.querySelector('[data-infer-phone-count]');
      if (n) n.textContent = String(p010);
    });

    /* 자동 우선순위(010 확보 미확인·통화중 → 그 외 미확인·통화중 → 매물확보 → 아님·보류) 순으로 정렬 */
    var list = inView.filter(function (c) { return !phoneOnly || inferHas010(c); });
    list.sort(inferCompare);
    box.innerHTML = list.map(inferCardHtml).join('');

    var empty = $('#inferEmpty');
    if (empty) {
      empty.hidden = !!list.length;
      var strong = empty.querySelector('strong');
      var span = empty.querySelector('span');
      if (strong) strong.textContent = phoneOnly ? '📞 010 번호가 있는 건이 없습니다' : '아직 추론 건이 없습니다';
      if (span) {
        span.innerHTML = phoneOnly
          ? '지금 고른 상태에서 010 번호가 확보된 건이 없습니다. <b>📞 010 번호 있음</b>을 끄면 전체를 볼 수 있습니다.'
          : '타사 블로그 글을 보다 후보를 좁히면 <b>+ 추론 건 추가</b>로 이곳에 쌓아 두세요.';
      }
    }
  }

  function inferSortKey(c) {
    return String((c && (c.posted_date || c.created_at)) || '');
  }

  function inferLoad(force) {
    if (!isMaster()) return Promise.resolve({ ok: false, reason: 'forbidden_role' });
    var cfg = cardConfig();
    if (!cfg.endpoint || !cfg.secret) {
      inferNote('연동 키가 없어 추론함을 불러오지 못했습니다. [알림 설정 → 물건카드 연동]에 연동 키를 저장해 주세요.', 'err');
      inferRender();
      return Promise.resolve({ ok: false, reason: 'no-secret' });
    }
    if (state.infer.busy && state.infer.pending) return state.infer.pending;
    state.infer.busy = true;
    inferNote('비공개 Drive에서 추론 건을 확인하는 중…');
    var p = cardGet('getBlogDrafts', '').then(function (r) {
      state.infer.busy = false;
      if (r && r.ok) {
        var d = r.data || {};
        var all = Array.isArray(d.drafts) ? d.drafts : [];
        state.infer.cases = all.filter(inferIsRecord).sort(function (a, b) {
          return inferSortKey(b).localeCompare(inferSortKey(a));
        });
        state.infer.updated = r.updated || d.updated_at || '';
        state.infer.loaded = true;
        inferRender();
        var n010 = state.infer.cases.filter(inferHas010).length;
        inferNote(state.infer.cases.length + '건 · 📞 010 ' + n010 + '건 · ' + INFER_FILE_LABEL +
          (state.infer.updated ? ' (' + kst(state.infer.updated, true) + ' 기준)' : '') +
          ' · 최종관리자 전용(팀원 계정 0건)');
      } else {
        var why = (r && r.reason) || 'error';
        var msg = why === 'unauthorized' ? '연동 키가 Apps Script와 다릅니다. [알림 설정 → 물건카드 연동]에서 키를 확인해 주세요.'
          : why === 'no-secret' ? '연동 키가 저장되지 않았습니다. [알림 설정 → 물건카드 연동]에 키를 넣어 주세요.'
          : why === 'network' ? '웹 앱에 연결하지 못했습니다. 잠시 뒤 [Drive에서 새로고침]을 눌러 주세요.'
          : '추론 건을 받지 못했습니다 (' + why + ').';
        inferNote(msg, 'err');
        inferRender();
      }
      return r;
    });
    state.infer.pending = p;
    return p;
  }

  /* 저장 — 레코드 하나를 그대로 올립니다(서버가 같은 id 를 덮어씀). */
  function inferSave(rec, quiet) {
    var copy = safeParse(JSON.stringify(rec || {})) || {};
    copy.kind = 'infer_case';
    copy.schema = 'ap-infer-cases/1';
    copy.updated_at = new Date().toISOString();
    if (!copy.created_at) copy.created_at = copy.updated_at;
    if (!quiet) inferNote('비공개 Drive에 저장하는 중…');
    return blogPost({ action: 'saveBlogDraft', draft: copy }).then(function (r) {
      var why = (r && r.reason) || 'error';
      if (r && r.ok) {
        rec.updated_at = copy.updated_at;
        /* 저장 뒤 카드의 상태 배지·메모 시각이 화면에도 바로 맞도록 다시 그립니다. */
        inferRender();
        inferNote(inferCases().length + '건 · ' + INFER_FILE_LABEL + ' · 방금 저장했습니다.');
        toast('저장했습니다.');
      } else {
        var msg = why === 'unauthorized' ? '연동 키가 Apps Script와 다릅니다. 키를 확인해 주세요.'
          : why === 'network' ? '저장 응답을 받지 못했습니다. [Drive에서 새로고침]으로 실제 저장 여부를 먼저 확인해 주세요.'
          : '저장하지 못했습니다 (' + why + ').';
        inferNote(msg, 'err');
        toast(msg);
      }
      return r;
    });
  }

  function inferSetStatus(id, st) {
    var c = inferById(id);
    if (!c) return;
    c.status = st;
    inferRender();
    inferSave(c, true);
  }

  function inferSaveMemo(id, textarea) {
    var c = inferById(id);
    if (!c) return;
    c.memo = String((textarea && textarea.value) || '').slice(0, 1000);
    c.memo_saved_at = new Date().toISOString();
    return inferSave(c, true);
  }

  /* ---------------- + 추론 건 추가 (수동 입력) ---------------- */
  function inferFormField(label, id, attrs, wide) {
    return '<label class="inf-field' + (wide ? ' wide' : '') + '"><span>' + esc(label) + '</span>' +
      '<input type="text" id="' + id + '"' + (attrs ? ' ' + attrs : '') + '></label>';
  }

  function inferBuildForm() {
    var box = $('#inferFormFields');
    if (!box || box.getAttribute('data-built') === '1') return;
    var today = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
    var html = '<div class="inf-grid">' +
      '<label class="inf-field"><span>등록일</span><input type="date" id="infDate" value="' + today + '"></label>' +
      inferFormField('브랜드', 'infBrand', 'placeholder="메가커피"') +
      inferFormField('지역', 'infRegion', 'placeholder="서울 종로구"') +
      inferFormField('검색 키워드', 'infKeyword', 'placeholder="종로구 메가커피 양도양수"') +
      '<label class="inf-field wide"><span>타사 글 제목</span><input type="text" id="infTitle"></label>' +
      inferFormField('작성자', 'infAuthor', 'placeholder="성공창업파트너 김승유"') +
      '<label class="inf-field"><span>원본 URL</span><input type="url" id="infUrl" placeholder="https://m.blog.naver.com/..."></label>' +
      inferFormField('월매출', 'infSales', 'placeholder="5,060만 원"') +
      inferFormField('권리금', 'infPremium', 'placeholder="5억 1,000만 원"') +
      inferFormField('평수', 'infSize', 'placeholder="21평"') +
      inferFormField('오픈', 'infOpened', 'placeholder="2022-03"') +
      '<label class="inf-field wide"><span>글 속 특징</span><textarea id="infFeatures" rows="2" placeholder="코너 입지 · 배달 5% · 직원 구성 등"></textarea></label>' +
      '</div>';
    var r;
    for (r = 1; r <= 3; r++) {
      html += '<fieldset class="inf-cand-edit" data-inf-cand="' + r + '">' +
        '<legend>' + r + '순위 후보' + (r > 1 ? ' — 없으면 비워 두세요' : '') + '</legend>' +
        '<div class="inf-grid">' +
        '<label class="inf-field wide"><span>매장명</span><input type="text" class="inf-c-store" placeholder="메가MGC커피 ○○점"></label>' +
        '<label class="inf-field"><span>OC 코드</span><input type="text" class="inf-c-code" placeholder="OC-1620"></label>' +
        '<label class="inf-field"><span>대표자</span><input type="text" class="inf-c-ceo"></label>' +
        '<label class="inf-field"><span>전화</span><input type="tel" class="inf-c-phone" placeholder="010-0000-0000"></label>' +
        '<label class="inf-field"><span>다른 번호</span><input type="tel" class="inf-c-alt"></label>' +
        '<label class="inf-field wide"><span>추론 이유·근거</span><textarea class="inf-c-reason" rows="2"></textarea></label>' +
        '<label class="inf-field wide"><span>주의(한계)</span><textarea class="inf-c-caution" rows="2"></textarea></label>' +
        '<div class="inf-field wide"><button type="button" class="inf-copy" data-infer-fill="' + r + '">점주 DB에서 찾아 채우기</button></div>' +
        '</div></fieldset>';
    }
    box.innerHTML = html;
    box.setAttribute('data-built', '1');
  }

  function inferFormMsg(text, isErr) {
    var el = $('#infFormMsg');
    if (!el) return;
    el.textContent = text || '';
    el.className = 'inf-form-msg' + (isErr ? ' err' : '');
    el.hidden = !text;
  }

  function inferFormOpen(open) {
    var form = $('#inferForm');
    if (!form) return;
    state.infer.formOpen = !!open;
    form.hidden = !open;
    if (open) {
      inferBuildForm();
      inferFormMsg('');
      form.scrollIntoView({ behavior: 'smooth', block: 'start' });
      var first = $('#infTitle');
      if (first) setTimeout(function () { try { first.focus(); } catch (e) { } }, 260);
    }
  }

  /* 점주 DB(OC- 코드/매장명)에서 대표자·전화를 채웁니다. */
  function inferFillFromDb(rank) {
    var box = $('#inferFormFields [data-inf-cand="' + rank + '"]');
    if (!box) return;
    var code = String((box.querySelector('.inf-c-code') || {}).value || '').trim();
    var store = String((box.querySelector('.inf-c-store') || {}).value || '').trim();
    var codeKey = code.replace(/[^0-9]/g, '');
    if (!code && !store) { inferFormMsg('OC 코드나 매장명을 먼저 적어 주세요.', true); return; }
    var apply = function () {
      var hit = null;
      (ownerList() || []).forEach(function (c) {
        if (hit) return;
        var cid = String((c && c.id) || '').replace(/[^0-9]/g, '');
        var nm = String((c && c.store) || '');
        if (codeKey && cid === codeKey) hit = c;
        else if (store && nm.indexOf(store) !== -1) hit = c;
      });
      if (!hit) { inferFormMsg('점주 DB에서 찾지 못했습니다. 매장명을 조금 더 적어 보세요.', true); return; }
      var ceo = box.querySelector('.inf-c-ceo');
      var phone = box.querySelector('.inf-c-phone');
      var alt = box.querySelector('.inf-c-alt');
      var nm = box.querySelector('.inf-c-store');
      var cd = box.querySelector('.inf-c-code');
      var phones = (hit.phones || []).slice().sort(function (a, b) { return Number(a.seq || 0) - Number(b.seq || 0); });
      if (ceo && !ceo.value) ceo.value = hit.ceo || hit.manager || '';
      if (phone) phone.value = phones.length ? (phones[phones.length - 1].tel || '') : '';
      if (alt) alt.value = phones.length > 1 ? (phones[0].tel || '') : '';
      if (nm && !nm.value) nm.value = hit.store || '';
      if (cd && !cd.value) cd.value = hit.id || '';
      inferFormMsg('점주 DB에서 채웠습니다: ' + (hit.store || '') + ' / ' + (hit.ceo || '대표 미상'));
    };
    if (!ownerList().length && canOwnerDb()) {
      inferFormMsg('점주 DB를 불러오는 중…');
      ownerLoad(false).then(apply, apply);
    } else {
      apply();
    }
  }

  function inferFormSave(e) {
    if (e) e.preventDefault();
    var get = function (id) { var el = $('#' + id); return String((el && el.value) || '').trim(); };
    var title = get('infTitle');
    var brand = get('infBrand');
    var cands = [];
    $all('#inferFormFields [data-inf-cand]').forEach(function (box) {
      var q = function (sel) { var el = box.querySelector(sel); return String((el && el.value) || '').trim(); };
      var cd = {
        rank: Number(box.getAttribute('data-inf-cand')) || 1,
        store: q('.inf-c-store'),
        code: q('.inf-c-code'),
        ceo: q('.inf-c-ceo'),
        phone: q('.inf-c-phone'),
        phone_alt: q('.inf-c-alt'),
        reason: q('.inf-c-reason'),
        caution: q('.inf-c-caution')
      };
      if (cd.store || cd.phone || cd.reason) cands.push(cd);
    });
    if (!title && !brand && !cands.length) {
      inferFormMsg('타사 글 제목이나 후보를 하나 이상 적어 주세요.', true);
      return;
    }
    var now = new Date().toISOString();
    var rec = {
      id: 'INFER-' + new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(2, 10).replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 6),
      kind: 'infer_case',
      schema: 'ap-infer-cases/1',
      created_at: now,
      updated_at: now,
      posted_date: get('infDate') || now.slice(0, 10),
      keyword: get('infKeyword'),
      region: get('infRegion'),
      brand: brand,
      source_title: title,
      source_author: get('infAuthor'),
      source_url: get('infUrl'),
      source_note: '',
      conditions: {
        monthly_sales: get('infSales'),
        premium: get('infPremium'),
        size: get('infSize'),
        opened: get('infOpened'),
        features: get('infFeatures')
      },
      store_phone: '',
      candidates: cands,
      status: '미확인',
      memo: ''
    };
    var btn = $('#infFormSave');
    if (btn) { btn.disabled = true; btn.textContent = '저장 중…'; }
    inferSave(rec, true).then(function (r) {
      if (btn) { btn.disabled = false; btn.textContent = '저장'; }
      if (r && r.ok) {
        state.infer.cases.unshift(rec);
        state.infer.view = 'all';
        inferFormOpen(false);
        var f = $('#inferForm');
        if (f) f.reset();
        inferRender();
      }
    });
  }

  function initInfer() {
    var sync = $('#btnInferSync');
    if (sync) sync.addEventListener('click', function () { inferLoad(true); });
    var add = $('#btnInferNew');
    if (add) add.addEventListener('click', function () {
      if (state.infer.formOpen) { inferFormOpen(false); return; }
      inferFormOpen(true);
    });
    var cancel = $('#btnInferCancel');
    if (cancel) cancel.addEventListener('click', function () { inferFormOpen(false); });
    var form = $('#inferForm');
    if (form) form.addEventListener('submit', inferFormSave);

    $all('[data-infer-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.infer.view = btn.getAttribute('data-infer-view') || 'all';
        inferRender();
      });
    });

    /* 📞 010 번호 있음 — 상태 필터와 함께 걸러 봅니다(토글). */
    $all('[data-infer-phone]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.infer.phone010 = !state.infer.phone010;
        inferRender();
      });
    });

    var list = $('#inferList');
    if (!list) return;
    list.addEventListener('click', function (e) {
      var card = e.target.closest('.inf-card');
      if (!card) return;
      var id = card.getAttribute('data-id');
      var copyBtn = e.target.closest('[data-infer-copy]');
      if (copyBtn) {
        blogCopyText(copyBtn.getAttribute('data-infer-copy'), copyBtn.getAttribute('data-infer-copy-label') || '번호');
        return;
      }
      /* 상세 접기/펼치기 — 다시 그리지 않고 그 자리에서 열고 닫아 스크롤·입력 중인 메모를 지킵니다. */
      var tog = e.target.closest('[data-infer-toggle]');
      if (tog) {
        var open = !state.infer.expanded[id];
        if (open) state.infer.expanded[id] = true; else delete state.infer.expanded[id];
        var det = card.querySelector('.inf-detail');
        if (det) det.hidden = !open;
        $all('[data-infer-toggle]', card).forEach(function (b) {
          b.setAttribute('aria-expanded', open ? 'true' : 'false');
          if (b.classList.contains('inf-more')) b.textContent = open ? '상세 접기 ▴' : '상세 보기 ▾';
        });
        var peekEl = card.querySelector('.inf-memo-peek');
        if (peekEl) peekEl.hidden = open;
        return;
      }
      var st = e.target.closest('[data-infer-status]');
      if (st) { inferSetStatus(id, st.getAttribute('data-infer-status')); return; }
      var memoBtn = e.target.closest('[data-infer-memo-save]');
      if (memoBtn) { inferSaveMemo(id, card.querySelector('[data-infer-memo]')); return; }
    });

    /* 접힌 카드의 메모 한 줄은 버튼처럼 키보드로도 열 수 있게 합니다. */
    list.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var tog = e.target.closest && e.target.closest('[data-infer-toggle]');
      if (!tog) return;
      e.preventDefault();
      tog.click();
    });

    var fbox = $('#inferFormFields');
    if (fbox) {
      fbox.addEventListener('click', function (e) {
        var fill = e.target.closest('[data-infer-fill]');
        if (fill) inferFillFromDb(fill.getAttribute('data-infer-fill'));
      });
    }
  }

  /* ---------------- 📞 AB 매물 × 점주 연락처 매칭 (최종관리자 전용 · 비공개 Drive) ----------------
     changupdv.com 담당자 AB물건(dt = 접수일)을 우리 점주 연락처 DB와 대조한 분류표입니다.
     블로그 복붙함·추론함과 같은 비공개 파일(ap-blog-drafts.json) 안에 kind:'ab_match_bundle' 레코드 하나로 저장합니다.
     공개 사이트·팀원 계정에는 나가지 않습니다. */
  function abmIsRecord(d) {
    return !!d && typeof d === 'object' && String(d.kind || '') === 'ab_match_bundle';
  }
  function abmRows() { return (state.abMatch && state.abMatch.rows) || []; }
  function abmWeak() { return (state.abMatch && state.abMatch.weak) || []; }
  function abmNum(v) {
    var n = Number(v || 0);
    return n ? n.toLocaleString('ko-KR') : '—';
  }
  function abmTelHref(v) { return 'tel:' + String(v || '').replace(/[^0-9+]/g, ''); }
  function abmNote(text, kind) {
    var el = $('#abmNote');
    if (!el) return;
    el.textContent = text || '';
    el.className = 'admin-notice' + (kind === 'err' ? ' oc-note-err' : '');
  }
  function abmMatches(r, q) {
    if (!q) return true;
    var hay = [r.name, r.brand, r.addr, r.oc_store, r.oc_region, r.oc_dong, r.oc_address, r.ceo, r.manager,
      r.best_tel, r.seq].concat((r.phones || []).map(function (p) { return p.tel; })).join(' ').toLowerCase();
    return q.toLowerCase().split(/\s+/).every(function (t) { return !t || hay.indexOf(t) !== -1; });
  }
  function abmFiltered() {
    var st = state.abMatch || {};
    var view = st.view || 'A';
    var q = String((($('#abmSearch') && $('#abmSearch').value) || '')).trim();
    var pool;
    if (view === 'W') pool = abmWeak();
    else if (view === 'all') pool = abmRows().concat(abmWeak());
    else pool = abmRows().filter(function (r) { return r.group === view; });
    if (st.phone010) pool = pool.filter(function (r) { return r.best_tel_kind === '010' || r.has010; });
    return pool.filter(function (r) { return abmMatches(r, q); });
  }
  function abmCardHtml(r) {
    var g = r.group;
    var cls = g === 'A' ? 'is-a' : g === 'B' ? 'is-b' : 'is-w';
    var grp = g === 'A' ? '그룹 A · 3개월 경과' : g === 'B' ? '그룹 B · 3개월 미만' : '유사후보 · 확인 필요';
    var dd = g === 'A' ? ('경과 ' + Number(r.days || 0).toLocaleString('ko-KR') + '일')
      : g === 'B' ? ('D-' + r.dday + ' · ' + (r.due_date || '') + ' 도래')
      : (r.days >= 90 ? ('경과 ' + r.days + '일') : ('D-' + r.dday));
    var conf = r.match_kind === 'exact' ? '<span class="abm-conf is-exact">확정</span>'
      : r.match_kind === 'weak' ? '<span class="abm-conf is-w">확인 필요</span>'
      : '<span class="abm-conf is-est">추정</span>';
    var tel = String(r.best_tel || '').trim();
    var telHtml = tel
      ? '<a class="inf-tel' + (r.best_tel_kind === '010' ? ' is-010' : r.best_tel_kind === '050' ? ' is-050' : '') + '" href="' + esc(abmTelHref(tel)) + '">📞 ' + esc(tel) + '</a>' +
        '<button type="button" class="inf-copy" data-abm-copy="' + esc(tel) + '">복사</button>'
      : '<span class="inf-tel is-none">번호 없음</span>';
    var who = [];
    if (r.ceo) who.push('대표 ' + esc(r.ceo));
    if (r.manager) who.push('담당 ' + esc(r.manager));
    var hist = (r.phones || []).length > 1
      ? ' · 번호이력 ' + (r.phones || []).map(function (p, i) { return (p.seq || i + 1) + '차 ' + esc(p.tel || ''); }).join(' / ')
      : '';
    return '<article class="abm-card ' + cls + '" data-seq="' + esc(r.seq) + '">' +
      '<div class="abm-card-head">' +
        '<span class="abm-grp ' + cls + '">' + esc(grp) + '</span>' +
        '<span class="abm-seq">#' + esc(r.seq) + '</span>' +
        '<span class="abm-brand">' + esc(r.brand) + '</span>' +
        '<b class="abm-name">' + esc(r.name) + '</b>' + conf +
        '<span class="abm-dday">' + esc(dd) + '</span>' +
      '</div>' +
      '<p class="abm-addr">' + esc(r.addr || '') + ' · 접수 ' + esc(r.reg_date || '') + '</p>' +
      '<p class="abm-cond"><b>조건</b> 보 ' + abmNum(r.deposit) + ' · 권리 ' + abmNum(r.premium) + ' · 월세 ' + abmNum(r.rent) +
        ' · 매출 ' + abmNum(r.sales) + ' · 순수익 ' + abmNum(r.profit) + ' <small>(만 원)</small></p>' +
      '<div class="abm-contact">' + telHtml +
        '<span class="abm-who">' + (who.length ? who.join(' · ') : '') + hist + '</span>' +
        '<span class="abm-ocname">점주DB ' + esc(r.oc_id) + ' · ' + esc(r.oc_store) + (r.oc_address ? ' · ' + esc(r.oc_address) : '') + '</span>' +
      '</div>' +
      (r.reason ? '<p class="abm-why">⚠ ' + esc(r.reason) + '</p>' : '') +
    '</article>';
  }
  function abmRender() {
    var rowsA = abmRows().filter(function (r) { return r.group === 'A'; });
    var rowsB = abmRows().filter(function (r) { return r.group === 'B'; });
    var weak = abmWeak();
    var s = state.abMatch.summary || {};
    var box = $('#abmList');
    if (!box) return;
    var list = abmFiltered();
    var cntLabel = $('#abmCountLabel');
    if (cntLabel) cntLabel.textContent = '(' + abmRows().length + '건' + (weak.length ? ' + 유사 ' + weak.length : '') + ')';
    var tabCount = $('#tabAbMatchCount');
    if (tabCount) tabCount.textContent = String(abmRows().length);
    var counts = { A: rowsA.length, B: rowsB.length, W: weak.length, all: abmRows().length + weak.length };
    $all('[data-abm-view]').forEach(function (b) {
      var v = b.getAttribute('data-abm-view');
      var on = (state.abMatch.view || 'A') === v;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      var c = b.querySelector('[data-abm-count]');
      if (c) c.textContent = String(counts[v] != null ? counts[v] : 0);
    });
    var n010 = abmRows().filter(function (r) { return r.best_tel_kind === '010'; }).length;
    var pc = document.querySelector('[data-abm-phone-count]');
    if (pc) pc.textContent = String(n010);
    $all('[data-abm-phone]').forEach(function (b) {
      var on = !!state.abMatch.phone010;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var sum = $('#abmSummary');
    if (sum) {
      var a010 = rowsA.filter(function (r) { return r.best_tel_kind === '010'; }).length;
      var b010 = rowsB.filter(function (r) { return r.best_tel_kind === '010'; }).length;
      sum.innerHTML =
        '<div class="abm-sum-box"><span>AB물건 전체</span><b>' + (s.total_ab != null ? Number(s.total_ab).toLocaleString('ko-KR') : '—') + '</b><em>3개월 경과 ' + (s.ab_group_a != null ? Number(s.ab_group_a).toLocaleString('ko-KR') : '—') + ' · 미만 ' + (s.ab_group_b != null ? Number(s.ab_group_b).toLocaleString('ko-KR') : '—') + '</em></div>' +
        '<div class="abm-sum-box is-a"><span>그룹 A · 3개월 경과 · 번호 확보</span><b>' + rowsA.length + '건</b><em>010 ' + a010 + '건 · 050 ' + (rowsA.length - a010) + '건 · 지금 전화 가능</em></div>' +
        '<div class="abm-sum-box is-b"><span>그룹 B · 3개월 미만 · 번호 확보</span><b>' + rowsB.length + '건</b><em>010 ' + b010 + '건 · 도래일 D-day 대기</em></div>' +
        '<div class="abm-sum-box"><span>번호 없는 AB물건</span><b>' + (s.unmatched_ab != null ? Number(s.unmatched_ab).toLocaleString('ko-KR') : '—') + '</b><em>우리 점주 DB 미매칭 · 유사후보 ' + weak.length + '건</em></div>';
    }
    var rc = $('#abmResultCount');
    if (rc) rc.textContent = list.length + '건';
    var empty = $('#abmEmpty');
    if (empty) empty.hidden = !!list.length;
    box.innerHTML = list.map(abmCardHtml).join('');
  }
  function abMatchLoad(force) {
    if (!isMaster()) return Promise.resolve({ ok: false, reason: 'forbidden_role' });
    var cfg = cardConfig();
    if (!cfg.endpoint || !cfg.secret) {
      abmNote('연동 키가 없어 AB 매칭 자료를 불러오지 못했습니다. [알림 설정 → 물건카드 연동]에 연동 키를 저장해 주세요.', 'err');
      abmRender();
      return Promise.resolve({ ok: false, reason: 'no-secret' });
    }
    if (state.abMatch.busy && state.abMatch.pending) return state.abMatch.pending;
    state.abMatch.busy = true;
    abmNote('비공개 Drive에서 AB 매칭 자료를 확인하는 중…');
    var p = cardGet('getBlogDrafts', '').then(function (r) {
      state.abMatch.busy = false;
      if (r && r.ok) {
        var d = r.data || {};
        var all = Array.isArray(d.drafts) ? d.drafts : [];
        var bundle = null;
        for (var i = 0; i < all.length; i++) if (abmIsRecord(all[i])) bundle = all[i];
        state.abMatch.rows = (bundle && Array.isArray(bundle.rows)) ? bundle.rows : [];
        state.abMatch.weak = (bundle && Array.isArray(bundle.weak)) ? bundle.weak : [];
        state.abMatch.summary = (bundle && bundle.summary) || null;
        state.abMatch.generated = (bundle && bundle.generated_at) || '';
        state.abMatch.updated = (bundle && bundle.updated_at) || r.updated || '';
        state.abMatch.loaded = true;
        abmRender();
        abmNote(state.abMatch.rows.length + '건 매칭 · 그룹 A ' + state.abMatch.rows.filter(function (x) { return x.group === 'A'; }).length +
          '건 · 그룹 B ' + state.abMatch.rows.filter(function (x) { return x.group === 'B'; }).length +
          '건 · ' + (state.abMatch.generated ? state.abMatch.generated.slice(0, 10) + ' 기준' : '') +
          (state.abMatch.updated ? ' (저장 ' + kst(state.abMatch.updated, true) + ')' : '') + ' · 최종관리자 전용');
      } else {
        var why = (r && r.reason) || 'error';
        abmNote(why === 'network' ? '웹 앱에 연결하지 못했습니다. 잠시 뒤 [Drive에서 새로고침]을 눌러 주세요.' : 'AB 매칭 자료를 받지 못했습니다 (' + why + ').', 'err');
        abmRender();
      }
      return r;
    });
    state.abMatch.pending = p;
    return p;
  }
  function initAbMatch() {
    var sync = $('#btnAbmSync');
    if (sync) sync.addEventListener('click', function () { abMatchLoad(true); });
    $all('[data-abm-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.abMatch.view = btn.getAttribute('data-abm-view') || 'A';
        abmRender();
      });
    });
    $all('[data-abm-phone]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.abMatch.phone010 = !state.abMatch.phone010;
        abmRender();
      });
    });
    var s = $('#abmSearch');
    if (s) s.addEventListener('input', abmRender);
    var rst = $('#abmSearchReset');
    if (rst) rst.addEventListener('click', function () {
      if (s) s.value = '';
      state.abMatch.phone010 = false;
      abmRender();
    });
    var list = $('#abmList');
    if (list) list.addEventListener('click', function (e) {
      var cp = e.target.closest('[data-abm-copy]');
      if (cp) { blogCopyText(cp.getAttribute('data-abm-copy'), '번호'); return; }
    });
  }

  /* ---------------- 💎 타사 알짜 매물 (최종관리자 전용 · 비공개 Drive) ----------------
     마이프차(2026-12-17 분석)·점포라인·아싸점포거래소(2026-12-18 분석)의 알짜 매물을 합친 목록입니다.
     · deals  — ① 신규 확보 후보 (마이프차 신규 알짜 60 + 점포라인 58 + 아싸 1)
     · lower  — ② 기존 매물 인하 타깃 (우리 AP-XXX 현재 권리금 vs 타사 권리금, 마이프차 37 + 점포라인 33)
     AB 매칭과 같은 비공개 파일(ap-blog-drafts.json) 안에 kind:'alpha_deals_bundle' 레코드 하나로 저장합니다.
     공개 사이트·팀원 계정에는 나가지 않습니다. */
  function alpIsRecord(d) {
    return !!d && typeof d === 'object' && String(d.kind || '') === 'alpha_deals_bundle';
  }
  function alpDeals() { return (state.alpha && state.alpha.deals) || []; }
  function alpLower() { return (state.alpha && state.alpha.lower) || []; }
  function alpMoney(v) {
    var n = Number(v || 0);
    if (!n) return '—';
    var eok = Math.floor(n / 10000);
    var man = Math.round(n % 10000);
    if (eok && man) return eok.toLocaleString('ko-KR') + '억 ' + man.toLocaleString('ko-KR') + '만';
    if (eok) return eok.toLocaleString('ko-KR') + '억';
    return n.toLocaleString('ko-KR') + '만';
  }
  function alpMult(v) {
    var n = Number(v || 0);
    return n ? String(Math.round(n * 100) / 100) + '배' : '—';
  }
  function alpTelHref(v) { return 'tel:' + String(v || '').replace(/[^0-9+]/g, ''); }
  function alpIs010(v) { return /^010/.test(String(v || '').replace(/[^0-9]/g, '')); }
  function alpHas010(r) { return alpIs010(r.tel) || alpIs010(r.our_tel) || alpIs010(r.their_tel); }
  function alpNote(text, kind) {
    var el = $('#alpNote');
    if (!el) return;
    el.textContent = text || '';
    el.className = 'admin-notice' + (kind === 'err' ? ' oc-note-err' : '');
  }
  function alpMatches(r, q) {
    if (!q) return true;
    var hay = [r.brand, r.region, r.address, r.store, r.ceo, r.our_code, r.our_branch,
      r.their_address, r.their_store, r.tel, r.our_tel, r.their_tel, r.extra_raw, r.extra_tel,
      r.source, r.source_tag, r.memo, r.grade].join(' ').toLowerCase();
    return q.toLowerCase().split(/\s+/).every(function (t) { return !t || hay.indexOf(t) !== -1; });
  }
  function alpFiltered() {
    var st = state.alpha || {};
    var view = st.view || 'new';
    var q = String((($('#alpSearch') && $('#alpSearch').value) || '')).trim();
    var pool = view === 'lower' ? alpLower() : alpDeals();
    if (st.phone010) pool = pool.filter(alpHas010);
    return pool.filter(function (r) { return alpMatches(r, q); });
  }
  function alpGradeHtml(r) {
    var rank = Number(r.grade_rank || 1);
    var cls = 'is-g' + (rank >= 5 ? 5 : rank === 4 ? 4 : rank === 3 ? 3 : rank === 2 ? 2 : 1);
    return '<span class="alp-grade ' + cls + '">' + esc(r.grade || '미매칭') + '</span>';
  }
  function alpTelBlock(label, tel) {
    if (!tel) return '';
    var is010 = alpIs010(tel);
    return '<div class="alp-call">' +
      (label ? '<span class="alp-call-label">' + esc(label) + '</span>' : '') +
      '<a class="inf-tel ' + (is010 ? 'is-010' : 'is-050') + '" href="' + esc(alpTelHref(tel)) + '">📞 ' + esc(tel) + '</a>' +
      '<button type="button" class="inf-copy" data-alp-copy="' + esc(tel) + '">복사</button></div>';
  }
  function alpNewCardHtml(r) {
    var tel = String(r.tel || '').trim();
    var call = tel ? alpTelBlock(r.tel_label || '', tel)
      : '<div class="alp-call"><span class="inf-tel is-none">점주 010 없음</span></div>';
    var extra = '';
    if (r.extra_tel) {
      extra = '<div class="alp-call"><span class="alp-extra">' + esc(r.extra_label || '사이트 담당') +
        ' <a href="' + esc(alpTelHref(r.extra_tel)) + '">📞 ' + esc(r.extra_raw || r.extra_tel) + '</a></span></div>';
    }
    var meta = [];
    meta.push(esc(r.source) + (r.source_tag ? ' ' + esc(r.source_tag) : '') + (r.date ? ' · ' + esc(r.date) : ''));
    if (r.ceo) meta.push('대표 ' + esc(r.ceo));
    if (r.deposit || r.rent) meta.push('보증 ' + alpMoney(r.deposit) + (r.rent ? ' · 월세 ' + alpMoney(r.rent) : ''));
    if (r.payback) meta.push('회수 ' + Number(r.payback) + '개월');
    if (r.target_premium) meta.push('목표 권리금 ' + alpMoney(r.target_premium));
    if (r.sales_trust) meta.push('매출 ' + esc(r.sales_trust));
    if (r.our_same_gu) meta.push('우리 같은 구 ' + Number(r.our_same_gu) + '곳' + (r.our_lowest ? ' · 최저 ' + alpMoney(r.our_lowest) : ''));
    if (r.history) meta.push('가격 이력 ' + esc(r.history));
    var links = '';
    if (r.link) links += '<a href="' + esc(r.link) + '" target="_blank" rel="noopener">원문 보기 ↗</a>';
    if (r.job_link) links += (links ? ' · ' : '') + '<a href="' + esc(r.job_link) + '" target="_blank" rel="noopener">매장 공고 ↗</a>';
    var warns = (r.warns || []).map(function (w) { return '<p class="alp-warn">⚠ ' + esc(w) + '</p>'; }).join('');
    return '<article class="alp-card is-new" data-key="' + esc(r.key) + '">' +
      '<div class="alp-top">' +
        '<span class="alp-brand">' + esc(r.brand) + '</span>' +
        alpGradeHtml(r) +
        '<span class="alp-source">' + esc(r.source) + '</span>' +
      '</div>' +
      (r.store ? '<div class="alp-name">' + esc(r.store) + '</div>' : '') +
      '<p class="alp-region">' + esc(r.region || '') + (r.address ? ' <span class="alp-addr">' + esc(r.address) + '</span>' : '') + '</p>' +
      '<div class="alp-figures">' +
        '<div class="alp-fig is-main"><span>권리금</span><b>' + alpMoney(r.premium) + '</b></div>' +
        '<div class="alp-fig"><span>월매출</span><b>' + alpMoney(r.sales) + '</b></div>' +
        '<div class="alp-fig"><span>월수익</span><b>' + alpMoney(r.profit) + '</b></div>' +
        '<div class="alp-fig"><span>권리금÷매출</span><b>' + alpMult(r.multiple) + '</b></div>' +
      '</div>' +
      call + extra +
      '<p class="alp-meta">' + meta.join(' · ') + (links ? ' · ' + links : '') + '</p>' +
      warns +
    '</article>';
  }
  function alpLowerCardHtml(r) {
    var ruleCls = r.rule === '충족' ? 'is-ok' : 'is-no';
    var ruleTxt = r.rule === '충족' ? '기준 충족' : (r.rule || '미달');
    var ours = '<div class="alp-vs-col"><span>우리 ' + esc(r.our_code || '') + (r.our_branch ? ' ' + esc(r.our_branch) : '') + '</span><b>' + alpMoney(r.our_premium) + '</b><em>월매출 ' + alpMoney(r.our_sales) + ' · 배수 ' + alpMult(r.our_multiple) + '</em></div>';
    var theirs = '<div class="alp-vs-col is-theirs"><span>' + esc(r.source) + ' 타사</span><b>' + alpMoney(r.their_premium) + '</b><em>월매출 ' + alpMoney(r.their_sales) + ' · 배수 ' + alpMult(r.their_multiple) + '</em></div>';
    var cuts;
    if (r.diff != null && r.diff > 0) cuts = '타사가 <b>' + alpMoney(r.diff) + '</b> 더 쌈';
    else if (r.diff != null && r.diff < 0) cuts = '우리가 <b>' + alpMoney(Math.abs(r.diff)) + '</b> 더 쌈';
    else cuts = '권리금 <b>같음</b>';
    var cut = '<div class="alp-cut">' + cuts + ' · 인하율 <b>' + (r.cut_rate != null ? Number(r.cut_rate) + '%' : '—') + '</b></div>';
    var calls;
    if (r.our_tel && r.their_tel && r.our_tel === r.their_tel) {
      calls = alpTelBlock('점주 010 (우리·타사 같은 번호)', r.our_tel);
    } else {
      calls = '';
      if (r.our_tel) calls += alpTelBlock('우리 매물 점주 ' + (alpIs010(r.our_tel) ? '010' : '대표번호'), r.our_tel);
      if (r.their_tel) calls += alpTelBlock('타사 비교점 ' + (alpIs010(r.their_tel) ? '010' : '번호'), r.their_tel);
      if (!calls) calls = '<div class="alp-call"><span class="inf-tel is-none">번호 없음</span></div>';
    }
    var meta = [esc(r.source) + (r.source_tag ? ' ' + esc(r.source_tag) : '') + (r.date ? ' · ' + esc(r.date) : '')];
    if (r.rule_note && r.source === '점포라인') meta.push(esc(r.rule_note));
    if (r.their_store) meta.push('추정 매장 ' + esc(r.their_store));
    if (r.their_address) meta.push('타사 ' + esc(r.their_address));
    if (r.our_premium_orig && r.our_premium_orig !== r.our_premium) meta.push('우리 원본 ' + alpMoney(r.our_premium_orig));
    if (r.sales_cmp) meta.push(esc(r.sales_cmp));
    if (r.multiple_cmp) meta.push(esc(r.multiple_cmp));
    if (r.memo) meta.push(esc(r.memo));
    var links = r.link ? '<a href="' + esc(r.link) + '" target="_blank" rel="noopener">원문 보기 ↗</a>' : '';
    return '<article class="alp-card is-low" data-key="' + esc(r.key) + '">' +
      '<div class="alp-top">' +
        '<span class="alp-brand">' + esc(r.brand) + '</span>' +
        '<span class="alp-rule ' + ruleCls + '">' + esc(ruleTxt) + '</span>' +
        alpGradeHtml(r) +
        '<span class="alp-source">' + esc(r.source) + '</span>' +
      '</div>' +
      '<div class="alp-name">' + esc(r.our_code || '') + (r.our_branch ? ' · ' + esc(r.our_branch) : '') + '</div>' +
      '<p class="alp-region">' + esc(r.region || '') + '</p>' +
      '<div class="alp-vs">' + ours + theirs + '</div>' +
      cut +
      calls +
      '<p class="alp-meta">' + meta.join(' · ') + (links ? ' · ' + links : '') + '</p>' +
    '</article>';
  }
  function alpRender() {
    var deals = alpDeals();
    var low = alpLower();
    var s = state.alpha.summary || {};
    var box = $('#alpList');
    if (!box) return;
    var list = alpFiltered();
    var cntLabel = $('#alpCountLabel');
    if (cntLabel) cntLabel.textContent = '(' + (deals.length + low.length) + '건)';
    var tabCount = $('#tabAlphaCount');
    if (tabCount) tabCount.textContent = String(deals.length + low.length);
    var counts = { 'new': deals.length, lower: low.length };
    $all('[data-alp-view]').forEach(function (b) {
      var v = b.getAttribute('data-alp-view');
      var on = (state.alpha.view || 'new') === v;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      var c = b.querySelector('[data-alp-count]');
      if (c) c.textContent = String(counts[v] != null ? counts[v] : 0);
    });
    var n010 = deals.filter(alpHas010).length + low.filter(alpHas010).length;
    var pc = document.querySelector('[data-alp-phone-count]');
    if (pc) pc.textContent = String(n010);
    $all('[data-alp-phone]').forEach(function (b) {
      var on = !!state.alpha.phone010;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var sum = $('#alpSummary');
    if (sum) {
      var d010 = deals.filter(alpHas010).length;
      var l010 = low.filter(alpHas010).length;
      var lok = low.filter(function (r) { return r.rule === '충족'; }).length;
      var bys = s.deals_by_source || {};
      sum.innerHTML =
        '<div class="alp-sum-box is-new"><span>① 신규 확보 후보</span><b>' + deals.length + '건</b><em>점주 010 ' + d010 + '건 · 마이프차 ' + (bys['마이프차'] || 0) + ' · 점포라인 ' + (bys['점포라인'] || 0) + ' · 아싸 ' + (bys['아싸'] || 0) + '</em></div>' +
        '<div class="alp-sum-box is-low"><span>② 기존 매물 인하 타깃</span><b>' + low.length + '건</b><em>기준 충족 ' + lok + '건 · 점주 010 ' + l010 + '건</em></div>' +
        '<div class="alp-sum-box"><span>📞 010 보유</span><b>' + n010 + '건</b><em>도로명·번지 일치가 맨 위</em></div>' +
        '<div class="alp-sum-box"><span>기준일</span><b>' + (state.alpha.generated ? esc(state.alpha.generated.slice(0, 10)) : '—') + '</b><em>비공개 Drive · 최종관리자 전용</em></div>';
    }
    var rc = $('#alpResultCount');
    if (rc) rc.textContent = list.length + '건';
    var empty = $('#alpEmpty');
    if (empty) empty.hidden = !!list.length;
    var isLow = (state.alpha.view || 'new') === 'lower';
    box.innerHTML = list.map(function (r) { return isLow ? alpLowerCardHtml(r) : alpNewCardHtml(r); }).join('');
  }
  function alphaLoad(force) {
    if (!isMaster()) return Promise.resolve({ ok: false, reason: 'forbidden_role' });
    var cfg = cardConfig();
    if (!cfg.endpoint || !cfg.secret) {
      alpNote('연동 키가 없어 타사 알짜 매물을 불러오지 못했습니다. [알림 설정 → 물건카드 연동]에 연동 키를 저장해 주세요.', 'err');
      alpRender();
      return Promise.resolve({ ok: false, reason: 'no-secret' });
    }
    if (state.alpha.busy && state.alpha.pending) return state.alpha.pending;
    state.alpha.busy = true;
    alpNote('비공개 Drive에서 타사 알짜 매물을 확인하는 중…');
    var p = cardGet('getBlogDrafts', '').then(function (r) {
      state.alpha.busy = false;
      if (r && r.ok) {
        var d = r.data || {};
        var all = Array.isArray(d.drafts) ? d.drafts : [];
        var bundle = null;
        for (var i = 0; i < all.length; i++) if (alpIsRecord(all[i])) bundle = all[i];
        state.alpha.deals = (bundle && Array.isArray(bundle.deals)) ? bundle.deals : [];
        state.alpha.lower = (bundle && Array.isArray(bundle.lower)) ? bundle.lower : [];
        state.alpha.summary = (bundle && bundle.summary) || null;
        state.alpha.generated = (bundle && bundle.generated_at) || '';
        state.alpha.updated = (bundle && bundle.updated_at) || r.updated || '';
        state.alpha.loaded = true;
        alpRender();
        alpNote(state.alpha.deals.length + '건 신규 후보 · ' + state.alpha.lower.length + '건 인하 타깃 · ' +
          (state.alpha.generated ? state.alpha.generated.slice(0, 10) + ' 기준' : '') +
          (state.alpha.updated ? ' (저장 ' + kst(state.alpha.updated, true) + ')' : '') + ' · 최종관리자 전용');
      } else {
        var why = (r && r.reason) || 'error';
        alpNote(why === 'network' ? '웹 앱에 연결하지 못했습니다. 잠시 뒤 [Drive에서 새로고침]을 눌러 주세요.' : '타사 알짜 매물을 받지 못했습니다 (' + why + ').', 'err');
        alpRender();
      }
      return r;
    });
    state.alpha.pending = p;
    return p;
  }
  function initAlpha() {
    var sync = $('#btnAlpSync');
    if (sync) sync.addEventListener('click', function () { alphaLoad(true); });
    $all('[data-alp-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.alpha.view = btn.getAttribute('data-alp-view') || 'new';
        alpRender();
      });
    });
    $all('[data-alp-phone]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.alpha.phone010 = !state.alpha.phone010;
        alpRender();
      });
    });
    var s = $('#alpSearch');
    if (s) s.addEventListener('input', alpRender);
    var rst = $('#alpSearchReset');
    if (rst) rst.addEventListener('click', function () {
      if (s) s.value = '';
      state.alpha.phone010 = false;
      alpRender();
    });
    var list = $('#alpList');
    if (list) list.addEventListener('click', function (e) {
      var cp = e.target.closest('[data-alp-copy]');
      if (cp) { blogCopyText(cp.getAttribute('data-alp-copy'), '번호'); return; }
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    /* /admin 을 연 기기(브라우저)는 로그인 전이라도 즉시 방문 통계에서 제외합니다.
       (로그인 성공·자동 로그인으로 enterApp 에 들어갈 때도 다시 남깁니다) */
    markTrackExcluded();
    state.deepCode = parseDeepCode();
    initLogin();
    initTabs();
    initForm();
    initBulk();
    initBranchSync();
    initVisitorStats();
    initStoreFilters();
    initLeadFilters();
    initWaitlist();
    initSellActions();
    initTelegram();
    initCardModal();
    initFormCard();
    initCardSettings();
    initOwner();
    initBlog();
    initAccess();
    initInfer();
    initAbMatch();
    initAlpha();
    initPwModal();
    initAccountsPanel();
    renderAccounts();
    if (isAuthed()) enterApp();
    else restoreRemember().then(function (restored) {
      if (restored) {
        enterApp();
        toast('저장된 로그인으로 관리자 화면을 열었습니다.');
      } else {
        showLogin();
      }
    });
  });
})();
