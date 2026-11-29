/* ==========================================================================
   AP PARTNERS · 에이피파트너 — 방문자 계측 (GA4 + 자체 방문자 카운터)
   - index.html 과 생성 페이지(brands/·stores/…)가 <head> 에서 불러옵니다.
   - 관리자(admin.html)는 이 파일을 쓰지 않으므로 방문 통계에 잡히지 않습니다.
   - 봇·크롤러는 GA4 와 자체 카운터 어디에도 기록하지 않습니다.
   - 자체 카운터는 Google Apps Script(trackVisit) 로 1회만, 가볍게(sendBeacon) 보냅니다.
   ========================================================================== */
(function () {
  'use strict';

  var GA_ID = 'G-Q4YKFMB8J3';
  var STATS_ENDPOINT = 'https://script.google.com/macros/s/AKfycby46wERwxPPkkGeOXVO0zyerX4DWgua0tqBRbtgN3eh-aDJGLJ7ggNewUUY8sTl7EGHUA/exec';
  var VID_KEY = 'apVisitorId';
  var BOT_RE = /bot|crawl|spider|slurp|headless|phantom|python|curl\/|wget|lighthouse|pagespeed|pingdom|uptime|monitor|facebookexternalhit|preview|scrapy|httpclient/i;

  var noop = function () { };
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

  var vid = visitorId();

  var apTrack = {
    /* 페이지 접속 1회 — 같은 탭에서 새로고침해도 한 번만 기록합니다. */
    visit: function () {
      if (!sessionOnce('apVisited:' + location.pathname)) return;
      send({
        action: 'trackVisit',
        vid: vid,
        ua: ua.slice(0, 300),
        path: location.pathname,
        ref: (document.referrer || '').slice(0, 200)
      });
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
