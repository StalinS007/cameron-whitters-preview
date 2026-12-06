/* Cameron Whitters: visitor analytics (Microsoft Clarity + Google Analytics 4). Load as a normal
   script in <head>, straight after consent.js, on every page.

   - Clarity: visits, traffic sources, heatmaps, scroll depth and session recordings.
   - GA4: visits and trends over time, campaign attribution, funnel reporting. Enhanced measurement
     (scrolls, outbound clicks) is on in the GA4 property itself.
   - Custom events, sent to both: headline_<version>, apply_click (tag cta = which Apply button),
     view_<section id>, hero_photo_click (tag client), hero_photo_arrow, hero_photo_swipe, vsl_play,
     vsl_25/50/75/end, application_opened, form_q1..6, application_submitted. Pages call
     window.CWTrack(name, tags). Every GA4 event also carries headline = the version the visitor saw.
   - The application form lives inside Typeform's own frame, which neither tool can see, so
     application answers are never recorded.
   - Only runs on the hosts listed below. Preview visits are marked (Clarity tag env=preview,
     GA4 traffic_type=internal) so they can be filtered out of the real numbers. */
(function () {
  "use strict";
  var CLARITY_ID = "z4r6uf976u";    // Microsoft Clarity project ID (public: it appears in the page source)
  var GA_ID = "G-RGPC4YKJ2T";       // Google Analytics 4 measurement ID (public, likewise)
  var HOSTS = ["www.cameronwhitters.com", "cameronwhitters.com", "stalins007.github.io"];
  var onHost = HOSTS.indexOf(location.hostname) !== -1;
  var preview = location.hostname === "stalins007.github.io";
  var clarityOn = !!CLARITY_ID && onHost;
  var gaOn = !!GA_ID && onHost;
  /* 6 Dec 2026: keep the address the visitor arrived on, with its ad tags. cw-site-bootstrap.mjs
     strips the tags from the address bar straight after load, and GA4 and Clarity used to read the
     address after that, so almost every ad visit was recorded as a plain instagram.com /
     facebook.com referral. This script runs first (normal script in <head>), so it still sees them. */
  var LANDING = location.href;
  var TAG_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "utm_id",
                  "meta_campaign_id", "meta_adset_id", "meta_ad_id"];
  var TAGS = {};
  try {
    var q = new URLSearchParams(location.search);
    TAG_KEYS.forEach(function (k) { var v = q.get(k); if (v && /^[\w .,:+|\-&–—\/'()]{1,160}$/.test(v)) TAGS[k] = v; });
  } catch (e) {}

  /* 6 Dec 2026: the headline version the visitor saw (car05 / identity / million / default) rides on every
     GA4 event from then on, including on the form page, so Apply clicks, form opens and submissions can be
     split by headline. It is kept for the browser tab's session by the headline script (sessionStorage cw_hl). */
  var CTX = {};
  try { var hl0 = sessionStorage.getItem("cw_hl"); if (hl0 && /^[a-z0-9]{1,20}$/.test(hl0)) CTX.headline = hl0; } catch (e) {}

  window.CWTrack = function (name, tags) {
    tags = tags || {};
    if (tags.headline) CTX.headline = String(tags.headline);
    try {
      if (clarityOn && window.clarity) {
        for (var k in tags) window.clarity("set", k, String(tags[k]));
        window.clarity("event", name);
      }
      if (gaOn && window.gtag) {
        var p = {}, c;
        for (c in CTX) p[c] = CTX[c];
        for (c in tags) p[c] = tags[c];
        window.gtag("event", name, p);
      }
    } catch (e) {}
  };

  if (clarityOn) {
    /* Standard Microsoft Clarity snippet */
    (function (c, l, a, r, i, t, y) { c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
      t = l.createElement(r); t.async = 1; t.src = "https://www.clarity.ms/tag/" + i;
      y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y); })(window, document, "clarity", "script", CLARITY_ID);
    if (preview) window.clarity("set", "env", "preview");
    for (var t in TAGS) window.clarity("set", t, TAGS[t]);   // ad tags as Clarity filters (Clarity reads the address too late)
    if (CTX.headline) window.clarity("set", "headline", CTX.headline);   // form page: the headline seen on the website landing page
  }

  if (gaOn) {
    /* Standard Google tag (gtag.js) */
    /* 6 Dec 2026: gtag.js is added once the page has been read (DOMContentLoaded), which is after
       cw-site-bootstrap.mjs has cleaned the address bar. Added earlier, GA4 saw that clean-up as a move to
       a second page and counted two page views for every ad visit. The page view still carries the full
       arrival address (page_location: LANDING below); events called before then wait in dataLayer. */
    var addGtag = function () {
      var g = document.createElement("script"); g.async = true;
      g.src = "https://www.googletagmanager.com/gtag/js?id=" + GA_ID;
      document.head.appendChild(g);
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addGtag); else addGtag();
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    var cfg = { page_location: LANDING };   // the address with its ad tags, so GA4 credits the visit to the ad
    if (preview) cfg.traffic_type = "internal";
    window.gtag("config", GA_ID, cfg);
  }

  if (!clarityOn && !gaOn) return;
  /* 6 Dec 2026: how far down the page people get. Each section with an id sends view_<id> once per page
     load, once part of it is inside the middle band of the screen, between 20% and 65% of the way down
     (view_three_months, view_results, view_proof, ...). A band, not a line, so the last section still counts. */
  function watchSections() {
    if (!("IntersectionObserver" in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        window.CWTrack("view_" + en.target.id.replace(/[^a-z0-9]+/gi, "_").toLowerCase(), { section: en.target.id });
      });
    }, { rootMargin: "-20% 0px -35% 0px" });
    [].forEach.call(document.querySelectorAll("section[id]"), function (s) { io.observe(s); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", watchSections); else watchSections();
  // Every Apply button carries data-cta (nav, sticky, hero, proof, engagement, final).
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest ? e.target.closest("[data-cta]") : null;
    if (a) window.CWTrack("apply_click", { cta: a.getAttribute("data-cta") || "unknown" });
  }, true);
})();
