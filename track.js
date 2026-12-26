/* ==========================================================================
   AP PARTNERS · 에이피파트너 — 방문자 계측 (GA4 + 자체 방문자 카운터)
   - index.html 과 생성 페이지(brands/·stores/…)가 <head> 에서 불러옵니다.
   - 관리자(admin.html)는 이 파일을 쓰지 않으므로 방문 통계에 잡히지 않습니다.
   - 봇·크롤러는 GA4 와 자체 카운터 어디에도 기록하지 않습니다.
   - 자체 카운터는 Google Apps Script(trackVisit) 로 1회만, 가볍게(sendBeacon) 보냅니다.
   - 유입 경로(source)는 그 세션에서 처음 연 페이지에서 한 번만 판별해 함께 보냅니다.
     ① URL 의 utm_source  ② 없으면 document.referrer 호스트  ③ 둘 다 없으면 direct
     판별한 값은 sessionStorage['apSourceVal'] 에 두어 같은 세션의 전화·카톡·내역서
     클릭에도 같은 src 가 실리게 합니다(2026-12-26).
   - 전환 클릭(전화 tel_click · 문자 sms_click · 카톡 kakao_copy · 내역서 열기 request_open ·
     내역서 접수 request_submit)은 GA4 뒤에 자체 카운터에도 trackVisit(evt) 로 보내
     /admin 방문자 통계에서 기간별 전화 클릭 수·클릭 페이지를 볼 수 있게 합니다. (2026-12-26)
   - 관리자 기기(admin.html 에서 관리자로 로그인한 브라우저)는 통계에서 빠집니다.
     admin.js 가 같은 localStorage 와 쿠키에 'apExcludeTrack' = '1' 을 남기면,
     이 파일이 맨 먼저 그 값을 확인해 GA4·자체 카운터 모두 켜지 않고 빠져나갑니다.
     2026-12-20 — IP 가 바뀌어도(5G ↔ 와이파이) 브라우저 기준으로 제외되도록 쿠키도 함께
     확인·동기화하고, /admin 에 들어가지 않은 폰 브라우저용으로 ?notrack=1 원클릭 제외를 지원합니다.
   - 카톡·인스타·스레드·네이버 앱처럼 인앱 브라우저는 localStorage 가 비어 있어 그 표시가
     없습니다. 그래서 이 기기의 공인 IP 를 한 번 조회해 함께 보내고, Apps Script 가
     비공개 Drive 의 관리자 접속 기록(ap-admin-access-logs.json)에 있는 IP 와 같으면
     그 방문을 아예 세지 않습니다(비교는 서버에서만 — 이 공개 파일에는 IP 가 없습니다).
     IP 조회가 1.2초 안에 끝나지 않거나 실패하면 IP 없이 보내 일반 방문으로 셉니다.
     조회한 IP 는 이 탭(sessionStorage)에만 두고 사이트 통계 파일에는 저장하지 않습니다.
   ========================================================================== */
(function () {
  'use strict';

  var noop = function () { };

  var GA_ID = 'G-Q4YKFMB8J3';

  /* ---------- 방문 제외 플래그 (관리자 로그인 · ?notrack=1 원클릭) ----------
     대표님·팀원 기기는 IP 가 바뀌어도(5G ↔ 와이파이) 통계에서 빠져야 하므로
     브라우저에 붙는 localStorage 와 쿠키 두 곳에 남기고, 둘 중 하나만 있어도 제외합니다.
     · admin.html 로그인 성공 시 admin.js 가 두 곳에 '1' 을 남깁니다.
     · https://apchangup.com/?notrack=1 을 한 번 열어도 이 기기가 제외됩니다(?notrack=0 이면 해제). */
  var EXCLUDE_KEY = 'apExcludeTrack';
  var EXCLUDE_COOKIE_MAX_AGE = 31536000;

  function readCookie(name) {
    try {
      var parts = document.cookie ? document.cookie.split(';') : [];
      for (var i = 0; i < parts.length; i++) {
        var kv = parts[i].replace(/^\s+/, '').split('=');
        if (kv[0] === name) {
          try { return decodeURIComponent(kv.slice(1).join('=') || ''); } catch (e0) { return kv.slice(1).join('='); }
        }
      }
    } catch (e) { /* 무시 */ }
    return '';
  }

  function writeExcludeCookie(on) {
    try {
      document.cookie = EXCLUDE_KEY + '=' + (on ? '1' : '') + '; path=/; max-age=' + (on ? EXCLUDE_COOKIE_MAX_AGE : 0) + '; SameSite=Lax';
    } catch (e) { /* 무시 */ }
  }

  function isExcluded() {
    var ls = false, ck = false;
    try { ls = localStorage.getItem(EXCLUDE_KEY) === '1'; } catch (e) { ls = false; }
    ck = readCookie(EXCLUDE_KEY) === '1';
    /* 한쪽만 남아 있으면 다른 쪽에도 다시 심어 둡니다(삼성 인터넷·인앱 브라우저 대비). */
    if (!ls && ck) { try { localStorage.setItem(EXCLUDE_KEY, '1'); } catch (e2) { /* 무시 */ } }
    if (ls && !ck) writeExcludeCookie(true);
    return ls || ck;
  }

  /* ?notrack=1(한 번 열면 제외) · ?notrack=0(해제). 처리 뒤 주소에서 파라미터를 지워
     이 주소를 복사해 남에게 보내도 상대가 제외되지 않게 합니다. */
  function readNotrackParam() {
    var m = null;
    try { m = String(location.search || '').match(/[?&]notrack=([^&#]*)/i); } catch (e) { m = null; }
    if (!m) return null;
    try { return decodeURIComponent(m[1]).toLowerCase(); } catch (e2) { return m[1].toLowerCase(); }
  }
  function stripNotrackParam() {
    try {
      var u = new URL(location.href);
      if (!u.searchParams.has('notrack')) return;
      u.searchParams.delete('notrack');
      var q = u.searchParams.toString();
      if (history && history.replaceState) history.replaceState(history.state, '', u.pathname + (q ? '?' + q : '') + u.hash);
    } catch (e) { /* 무시 */ }
  }

  /* 인라인 스타일 안내 배너 — 정적 페이지에도 .toast 스타일 없이 동작하도록 자체 스타일 */
  function showNotrackNote(kind) {
    function paint() {
      try {
        if (!document.body || document.getElementById('notrackNote')) return;
        var el = document.createElement('div');
        el.id = 'notrackNote';
        el.setAttribute('role', 'status');
        el.style.cssText = 'position:fixed;left:50%;bottom:82px;transform:translateX(-50%);z-index:2147483000;' +
          'max-width:calc(100% - 28px);padding:11px 16px;border-radius:10px;' +
          'background:#0F1F38;color:#fff;font-family:inherit;font-size:13px;font-weight:600;line-height:1.5;' +
          'text-align:center;box-shadow:0 12px 30px -12px rgba(8,16,30,.55);word-break:keep-all;';
        el.textContent = kind === 'off'
          ? '방문 통계 집계를 다시 켰습니다.'
          : '✅ 이 기기는 방문 통계에서 제외됩니다 · 이후 apchangup.com 방문은 집계되지 않습니다.';
        document.body.appendChild(el);
        setTimeout(function () { try { el.parentNode && el.parentNode.removeChild(el); } catch (e2) { } }, 4600);
      } catch (e) { /* 무시 */ }
    }
    if (document.body) paint();
    else document.addEventListener('DOMContentLoaded', paint, { once: true });
  }

  var excluded = isExcluded();
  var notrack = readNotrackParam();
  if (notrack !== null) {
    var enableExclude = !(notrack === '0' || notrack === 'off' || notrack === 'false');
    if (enableExclude) {
      try { localStorage.setItem(EXCLUDE_KEY, '1'); } catch (e3) { /* 무시 */ }
      writeExcludeCookie(true);
      excluded = true;
    } else {
      try { localStorage.removeItem(EXCLUDE_KEY); } catch (e4) { /* 무시 */ }
      writeExcludeCookie(false);
      excluded = false;
    }
    stripNotrackParam();
    showNotrackNote(enableExclude ? 'on' : 'off');
  }

  /* ---------- 관리자 기기 제외 (GA4·자체 카운터 로드 전에 먼저 확인) ---------- */
  if (excluded) {
    try { window['ga-disable-' + GA_ID] = true; } catch (e5) { /* 무시 */ }
    window.apTrack = { visit: noop, listing: noop, event: noop };
    return;
  }
  var STATS_ENDPOINT = 'https://script.google.com/macros/s/AKfycby46wERwxPPkkGeOXVO0zyerX4DWgua0tqBRbtgN3eh-aDJGLJ7ggNewUUY8sTl7EGHUA/exec';
  var VID_KEY = 'apVisitorId';
  var IP_CACHE_KEY = 'apClientIp';
  var IP_LOOKUP_MS = 1200;
  var BOT_RE = /bot|crawl|spider|slurp|headless|phantom|python|curl\/|wget|lighthouse|pagespeed|pingdom|uptime|monitor|facebookexternalhit|preview|scrapy|httpclient/i;

  var ua = navigator.userAgent || '';
  if (!ua || BOT_RE.test(ua)) {
    window.apTrack = { visit: noop, listing: noop, event: noop };
    return;
  }

  /* ---------- GA4 (gtag.js) ---------- */
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    window.gtag = function () { window.dataLayer.push(arguments); };
  }
  window.gtag('js', new Date());
  window.gtag('config', GA_ID, { anonymize_ip: true, send_page_view: true });
  if (!document.querySelector('script[data-ap-ga]')) {
    var g = document.createElement('script');
    g.async = true;
    g.setAttribute('data-ap-ga', '1');
    g.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    (document.head || document.documentElement).appendChild(g);
  }

  /* ---------- 자체 방문자 카운터 ---------- */
  function visitorId() {
    var v = '';
    try { v = localStorage.getItem(VID_KEY) || ''; } catch (e) { v = ''; }
    if (!v) {
      v = 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      try { localStorage.setItem(VID_KEY, v); } catch (e2) { }
    }
    return v;
  }

  function send(payload) {
    var body = JSON.stringify(payload);
    try {
      if (navigator.sendBeacon) {
        var blob = new Blob([body], { type: 'text/plain;charset=utf-8' });
        if (navigator.sendBeacon(STATS_ENDPOINT, blob)) return;
      }
    } catch (e) { }
    try {
      fetch(STATS_ENDPOINT, {
        method: 'POST',
        body: body,
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        keepalive: true,
        cache: 'no-store'
      });
    } catch (e2) { }
  }

  /* ---------- 관리자 IP 확인용 공인 IP (인앱 브라우저 대비) ----------
     한 세션에 한 번만 조회하고, 결과(실패 포함)를 sessionStorage 에 둡니다.
     이 값은 trackVisit 요청에 'ip' 로 실려 서버에서 관리자 접속 기록과 비교된 뒤 버려집니다. */
  function cachedIp() {
    try {
      var v = sessionStorage.getItem(IP_CACHE_KEY);
      return v === null ? null : String(v);
    } catch (e) { return null; }
  }

  function storeIp(ip) {
    try { sessionStorage.setItem(IP_CACHE_KEY, ip || ''); } catch (e) { }
  }

  function ipJson(url, ms) {
    return new Promise(function (resolve) {
      var done = false, timer = null, ctrl = null;
      function finish(v) { if (done) return; done = true; if (timer) clearTimeout(timer); resolve(v); }
      try { if (typeof AbortController !== 'undefined') ctrl = new AbortController(); } catch (e) { ctrl = null; }
      timer = setTimeout(function () {
        if (ctrl) { try { ctrl.abort(); } catch (e) { /* 무시 */ } }
        finish('');
      }, ms);
      var opt = { cache: 'no-store' };
      if (ctrl) opt.signal = ctrl.signal;
      fetch(url, opt)
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) { finish((j && j.ip) ? String(j.ip) : ''); })
        .catch(function () { finish(''); });
    });
  }

  /* IPv6 로 접속한 기기는 IPv6 주소로 알려 주는 api64 를 먼저 봅니다(관리자 기록과 같은 형식). */
  function lookupIp() {
    return ipJson('https://api64.ipify.org?format=json', IP_LOOKUP_MS).then(function (ip) {
      if (ip) return ip;
      return ipJson('https://api.ipify.org?format=json', IP_LOOKUP_MS);
    });
  }

  var ipPromise = null;
  function ipReady() {
    var c = cachedIp();
    if (c !== null) return Promise.resolve(c);
    if (!ipPromise) {
      ipPromise = lookupIp().then(function (ip) {
        storeIp(ip || '');
        return ip || '';
      }).catch(function () {
        storeIp('');
        return '';
      });
    }
    return ipPromise;
  }

  /* IP 확인(최대 1.2초) 뒤에 보냅니다. 실패해도 그대로 보내 일반 방문으로 집계됩니다. */
  function sendWithIp(payload) {
    ipReady().then(function (ip) {
      if (ip) payload.ip = ip;
    }).catch(function () { /* IP 없이 보냄 */ })
      .then(function () { send(payload); });
  }

  function sessionOnce(key) {
    try {
      if (sessionStorage.getItem(key)) return false;
      sessionStorage.setItem(key, '1');
      return true;
    } catch (e) {
      return true;
    }
  }

  /* ---------- 유입 경로 판별 (utm_source → referrer 호스트 → direct) ---------- */
  function normSrc(v) {
    var s = String(v || '').trim().toLowerCase();
    return s.replace(/[^a-z0-9_-]/g, '').slice(0, 24);
  }

  function srcFromHost(host) {
    host = String(host || '').toLowerCase();
    if (!host) return '';
    /* 우리 사이트 안에서의 이동은 유입으로 세지 않습니다 */
    if (/(^|\.)apchangup\.com$/.test(host) || /(^|\.)hyunyul89-design\.github\.io$/.test(host)) return 'direct';
    if (/(^|\.)clip\.naver\.com$/.test(host)) return 'naver_clip';
    if (/(^|\.)blog\.naver\.com$/.test(host)) return 'naver_blog';
    if (/(^|\.)search\.naver\.com$/.test(host) || /(^|\.)naver\.com$/.test(host)) return 'naver_search';
    if (/(^|\.)chatgpt\.com$/.test(host) || /(^|\.)chat\.openai\.com$/.test(host)) return 'chatgptcom';
    if (host.indexOf('google.') !== -1) return 'google_search';
    if (/(^|\.)bing\.com$/.test(host)) return 'bing_search';
    if (/(^|\.)threads\.(com|net)$/.test(host)) return 'threads';
    if (/(^|\.)instagram\.com$/.test(host)) return 'insta';
    if (/(^|\.)youtube\.com$/.test(host) || host === 'youtu.be') return 'youtube';
    if (host.indexOf('kakao') !== -1 || /(^|\.)daum\.net$/.test(host)) return 'kakao_daum';
    return 'etc';
  }

  function detectSource() {
    var utm = '';
    try {
      var m = String(location.search || '').match(/[?&]utm_source=([^&#]*)/i);
      if (m) {
        try { utm = decodeURIComponent(m[1].replace(/\+/g, ' ')); } catch (e0) { utm = m[1]; }
      }
    } catch (e1) { utm = ''; }
    utm = normSrc(utm);
    /* 인스타그램에서 쓰는 utm_source 표기를 'insta' 한 가지로 모읍니다 —
       'ig'·'instagram' 으로 들어와도 관리자 유입 경로에는 인스타그램 한 줄로 잡히게. */
    if (utm === 'ig' || utm === 'instagram') utm = 'insta';
    if (utm) return utm;

    var ref = '';
    try { ref = document.referrer || ''; } catch (e2) { ref = ''; }
    if (!ref) return 'direct';
    var host = '';
    try {
      var a = document.createElement('a');
      a.href = ref;
      host = a.hostname || '';
    } catch (e3) { host = ''; }
    return srcFromHost(host) || 'direct';
  }

  var vid = visitorId();

  /* 세션 첫 페이지에서 판별해 둔 유입 경로(2026-12-26) — 클릭 이벤트에도 같은 src 를 싣습니다. */
  function sessionSource() {
    var v = '';
    try { v = sessionStorage.getItem('apSourceVal') || ''; } catch (e) { v = ''; }
    if (v) return v;
    return detectSource();
  }

  /* 자체 카운터로 보내는 전환 클릭 — GA4 와 별개로 /admin 방문자 통계의 클릭 칸에 쌓입니다. */
  function sendClick(evt, place, code) {
    sendWithIp({
      action: 'trackVisit',
      vid: vid,
      evt: evt,
      path: location.pathname,
      place: place || 'page',
      code: code || '',
      src: sessionSource(),
      ref: (document.referrer || '').slice(0, 200)
    });
  }

  /* ---------- 전환 이벤트 (GA4 + 자체 카운터) ----------
     tel_click · sms_click 은 이 파일이 문서 전체 클릭을 한 번만 듣고 기록하고,
     request_open · request_submit · kakao_copy 는 app.js·브랜드관 스크립트가 apTrack.event 로 보냅니다. */
  function gaEvent(name, params) {
    if (!name) return;
    try { window.gtag('event', String(name), params || {}); } catch (e) { /* 무시 */ }
  }

  /* 자체 카운터로도 받는 이벤트 — 이 목록만 evt 로 보냅니다(나머지 GA4 전용 이벤트는 그대로 GA4 만). */
  var CLICK_EVENTS = { request_open: 1, request_submit: 1, kakao_copy: 1 };
  /* 홈(app.js copyKakao)은 홈 버튼 클릭 때 apTrack.event('kakao_copy') 로 먼저 보냅니다.
     아래 [data-copy-kakao] 전역 클릭 리스너가 같은 클릭을 또 세지 않도록 방금 기록한 시각을 둡니다. */
  var lastKakaoEvtAt = 0;
  /* 이번 클릭에서 잡은 [data-copy-kakao] 버튼 위치 — 홈 app.js copyKakao 가 apTrack.event 로 보낼 때도
     같은 place·code 를 싣기 위해 클릭 리스너가 남깁니다(120ms 안의 같은 클릭만 사용). */
  var lastKakaoClick = null;

  function clickPlace(a) {
    if (!a || !a.closest) return 'page';
    if (a.closest('.mcta')) return 'bottom_bar';
    if (a.closest('.detail-bar')) return 'bottom_bar';
    if (a.closest('.sx-bcta-actions')) return 'brand_hero';
    if (a.closest('.sx-breq-actions')) return 'brand_request';
    if (a.closest('.sx-card-actions')) return 'side_card';
    if (a.closest('.sx-trust')) return 'trust_row';
    if (a.closest('.modal-consult')) return 'modal_consult';
    if (a.closest('.consult-float')) return 'float';
    if (a.closest('.modal-foot')) return 'modal_footer';
    if (a.closest('.modal-panel')) return 'modal';
    if (a.closest('.mobile-bar')) return 'bottom_bar';
    if (a.closest('.site-header') || a.closest('.main-nav')) return 'header';
    if (a.closest('.apply-card')) return 'apply';
    if (a.closest('.lock-card') || a.closest('.expense-empty')) return 'detail_body';
    if (a.closest('.footer-links')) return 'footer';
    return 'page';
  }

  function listingCodeOf(a) {
    var el = a && a.closest ? a.closest('[data-listing-code]') : null;
    if (el) return String(el.getAttribute('data-listing-code') || '');
    try {
      /* 정적 점포 페이지 /stores/ap-145.html → AP-145 (2026-12-26) */
      var pm = String(location.pathname || '').match(/^\/stores\/(ap-\d{3,4})\.html$/i);
      if (pm) return String(pm[1]).toUpperCase();
      var m = String(location.search || '').match(/[?&](?:id|code)=([A-Za-z0-9%-]+)/);
      if (m) return decodeURIComponent(m[1]).toUpperCase();
    } catch (e) { /* 무시 */ }
    return '';
  }

  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    var href = String(a.getAttribute('href') || '');
    var isTel = /^tel:/i.test(href);
    var isSms = /^sms:/i.test(href);
    if (!isTel && !isSms) return;
    var place = clickPlace(a);
    var code = listingCodeOf(a);
    gaEvent(isTel ? 'tel_click' : 'sms_click', {
      link_place: place,
      listing_code: code,
      page_path: location.pathname
    });
    sendClick(isTel ? 'tel_click' : 'sms_click', place, code);
  }, true);

  /* 카톡 상담(카톡 ID 복사) 클릭 — 홈(index.html)은 app.js copyKakao 가 apTrack.event 로 보내므로
     그 직후에는 이 리스너가 건너뜁니다(이중집계 방지). 브랜드관·점포·가이드·지역관의
     [data-copy-kakao] 는 인라인 스크립트가 복사만 하므로 여기서 자체 카운터에 기록합니다. */
  document.addEventListener('click', function (e) {
    var k = e.target && e.target.closest ? e.target.closest('[data-copy-kakao]') : null;
    if (!k) return;
    var place = clickPlace(k);
    var code = listingCodeOf(k);
    lastKakaoClick = { place: place, code: code, at: Date.now() };
    setTimeout(function () {
      if (Date.now() - lastKakaoEvtAt < 120) return;   /* app.js 가 이미 kakao_copy 로 보냄 */
      sendClick('kakao_copy', place, code);
    }, 0);
  }, true);

  var apTrack = {
    /* 페이지 접속 1회 — 같은 탭에서 새로고침해도 한 번만 기록합니다. */
    visit: function () {
      if (!sessionOnce('apVisited:' + location.pathname)) return;
      var payload = {
        action: 'trackVisit',
        vid: vid,
        ua: ua.slice(0, 300),
        path: location.pathname,
        ref: (document.referrer || '').slice(0, 200)
      };
      /* 유입 경로는 한 세션에서 처음 열린 페이지 기준으로 한 번만 —
         사이트 안을 돌아다닌 페이지까지 유입으로 세지 않도록 합니다.
         판별한 값은 apSourceVal 에 두어 같은 세션의 클릭 이벤트에도 같은 src 를 싣습니다. */
      if (sessionOnce('apSource')) {
        var srcVal = detectSource();
        payload.src = srcVal;
        try { sessionStorage.setItem('apSourceVal', srcVal); } catch (eS) { /* 무시 */ }
      }
      sendWithIp(payload);
    },
    /* 점포 상세(모달) 열기 — app.js 가 부릅니다. */
    listing: function (code) {
      code = String(code || '').toUpperCase();
      if (!/^AP-[0-9]{3,4}$/.test(code)) return;
      if (!sessionOnce('apSeen:' + code)) return;
      sendWithIp({ action: 'trackVisit', vid: vid, ua: ua.slice(0, 300), code: code, path: location.pathname });
    },
    /* 전환 이벤트(GA4 + 자체 카운터) — app.js·브랜드관 스크립트가 request_open · request_submit · kakao_copy 로 부릅니다. */
    event: function (name, params) {
      params = params || {};
      gaEvent(name, params);
      if (!CLICK_EVENTS[name]) return;
      /* 내역서 접수(request_submit)는 성공(result:'ok')일 때만 셉니다 — 검증 실패·전송 실패는 제외. */
      if (name === 'request_submit' && params.result && params.result !== 'ok') return;
      if (name === 'kakao_copy') lastKakaoEvtAt = Date.now();
      if (name === 'kakao_copy' && lastKakaoClick && Date.now() - lastKakaoClick.at < 120) {
        sendClick(name, lastKakaoClick.place, lastKakaoClick.code || String(params.listing_code || ''));
        return;
      }
      sendClick(name, String(params.place || params.source || params.form || 'page').slice(0, 24), String(params.listing_code || ''));
    }
  };
  window.apTrack = apTrack;

  /* 첫 방문 기록을 기다리지 않도록 IP 조회를 미리 시작해 둡니다(결과는 세션에 캐시). */
  ipReady();

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', apTrack.visit, { once: true });
  } else {
    setTimeout(apTrack.visit, 0);
  }
})();
