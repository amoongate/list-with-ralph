/* track.js  (build: page-views-v1)
   Counts one page view per page load into Supabase public.page_views,
   with where the visit came from (Instagram, Google, a utm tag...).
   No cookies, no names or emails: a random visitor id kept in this browser,
   the page path and title, the referring site's name only, and utm tags.
   Skips Ralph's own visits when he is signed in to /admin in this browser,
   bots, and preview/local copies of the site. */
(function () {
  try {
    var SB_URL = "https://emguqhnftdvhbufcddtz.supabase.co";
    var SB_KEY = "sb_publishable_emkrL8EVhWO0CAH4R0Wiug_BZtPGv9T";
    var host = location.hostname;
    if (!/(^|\.)listwithralph\.com$/i.test(host)) return;
    var ua = navigator.userAgent || "";
    if (navigator.webdriver || /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit/i.test(ua)) return;

    function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
    function ss(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } }
    function rid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }
    function cut(s, n) { s = (s == null ? "" : String(s)).trim(); return s ? s.slice(0, n) : null; }

    // Ralph signed in to the admin in this browser: don't count his own browsing
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i) || "";
        if (/^sb-.*-auth-token$/.test(k)) return;
      }
    } catch (e) {}

    var vid = ls("lwr_vid"); if (!vid) { vid = rid(); ls("lwr_vid", vid); }

    // The source is decided on the first page of a visit and kept for the rest
    // of that visit, so later clicks still count as (say) Instagram.
    var src = null, entry = false;
    try { src = JSON.parse(ss("lwr_src") || "null"); } catch (e) { src = null; }
    if (!src) {
      entry = true;
      var q = new URLSearchParams(location.search);
      var ref = null;
      try { if (document.referrer) { var r = new URL(document.referrer); if (r.hostname !== host) ref = r.hostname.replace(/^www\./, ""); } } catch (e) {}
      var app = /Instagram/i.test(ua) ? "instagram" : (/FBAN|FBAV|FB_IAB/i.test(ua) ? "facebook" : (/TikTok|musical_ly/i.test(ua) ? "tiktok" : null));
      src = {
        sid: rid(),
        ref: cut(ref, 200),
        us: cut(q.get("utm_source"), 100),
        um: cut(q.get("utm_medium"), 100),
        uc: cut(q.get("utm_campaign"), 150),
        app: app
      };
      ss("lwr_src", JSON.stringify(src));
    }

    var path = location.pathname.replace(/\/index(\.html)?$/, "/").replace(/\.html$/, "");
    if (path.length > 1) path = path.replace(/\/+$/, "");
    var device = /iPad|Tablet/i.test(ua) ? "tablet" : (/Mobi|iPhone|Android/i.test(ua) ? "phone" : "desktop");

    function send() {
      var row = {
        path: cut(path || "/", 300),
        title: cut(document.title, 200),
        visitor_id: vid,
        session_id: src.sid,
        entry: entry,
        referrer_host: src.ref,
        utm_source: src.us,
        utm_medium: src.um,
        utm_campaign: src.uc,
        in_app: src.app,
        device: device
      };
      fetch(SB_URL + "/rest/v1/page_views", {
        method: "POST",
        keepalive: true,
        headers: { "apikey": SB_KEY, "Content-Type": "application/json", "Prefer": "return=minimal" },
        body: JSON.stringify(row)
      }).catch(function () {});
    }
    // send right away (script is deferred), so quick visits from the phone still count
    send();
  } catch (e) {}
})();
