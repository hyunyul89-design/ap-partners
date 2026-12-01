/* ==========================================================================
   AP PARTNERS · 에이피파트너 — 방문자 계측 (GA4 + 자체 방문자 카운터)
   - index.html 과 생성 페이지(brands/·stores/…)가 <head> 에서 불러옵니다.
   - 관리자(admin.html)는 이 파일을 쓰지 않으므로 방문 통계에 잡히지 않습니다.
   - 봇·크롤러는 GA4 와 자체 카운터 어디에도 기록하지 않습니다.
   - 자체 카운터는 Google Apps Script(trackVisit) 로 1회만, 가볍게(sendBeacon) 보냅니다.
   - 유입 경로(source)는 그 세션에서 처음 연 페이지에서 한 번만 판별해 함께 보냅니다.
     ① URL 의 utm_source  ② 없으면 document.referrer 호스트  ③ 둘 다 없으면 direct
   - 관리자 기기(admin.html 에서 관리자로 로그인한 브라우저)는 통계에서 빠집니다.
     admin.js 가 같은 localStorage 에 'apExcludeTrack' = '1' 을 남기면,
     이 파일이 맨 먼저 그 값을 확인해 GA4·자체 카운터 모두 켜지 않고 빠져나갑니다.
   ========================================================================== */
(function () {
  'use strict';

  var noop = function () { };

  /* ---------- 관리자 기기 제외 (GA4·자체 카운터 로드 전에 먼저 확인) ---------- */
  var excluded = false;
  try { excluded = localStorage.getItem('apExcludeTrack') === '1'; } catch (e0) { excluded = false; }
  if (excluded) {
    window.apTrack = { visit: noop, listing: noop };
    return;
  }

  var GA_ID = 'G-Q4YKFMB8J3';
  var STATS_ENDPOINT = 'https://script.google.com/macros/s/AKfycby46wERwxPPkkGeOXVO0zyerX4DWgua0tqBRbtgN3eh-aDJGLJ7ggNewUUY8sTl7EGHUA/exec';
  var VID_KEY = 'apVisitorId';
  var BOT_RE = /bot|crawl|spider|slurp|headless|phantom|python|curl\/|wget|lighthouse|pagespeed|pingdom|uptime|monitor|facebookexternalhit|preview|scrapy|httpclient/i;

  var ua = navigator.userAgent || '';
  if (!ua || BOT_RE.test(ua)) {
    window.apTrack = { visit: noop, listing: noop };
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
    if (/(^|\.)blog\.naver\.com$/.test(host)) return 'naver_blog';
    if (/(^|\.)search\.naver\.com$/.test(host) || /(^|\.)naver\.com$/.test(host)) return 'naver_search';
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
         사이트 안을 돌아다닌 페이지까지 유입으로 세지 않도록 합니다. */
      if (sessionOnce('apSource')) payload.src = detectSource();
      send(payload);
    },
    /* 점포 상세(모달) 열기 — app.js 가 부릅니다. */
    listing: function (code) {
      code = String(code || '').toUpperCase();
      if (!/^AP-[0-9]{3,4}$/.test(code)) return;
      if (!sessionOnce('apSeen:' + code)) return;
      send({ action: 'trackVisit', vid: vid, ua: ua.slice(0, 300), code: code, path: location.pathname });
    }
  };
  window.apTrack = apTrack;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', apTrack.visit, { once: true });
  } else {
    setTimeout(apTrack.visit, 0);
  }
})();
