/* blog-render.js  (build: blog-render-v10-download-box)
   One renderer for the blog, used in two places:
   - in the browser by blog.html and blog-post.html
   - on the server by api/post.js, so search engines get the full article
   Posts are written in a small markdown subset:
     ## Heading        (*word* makes it gold italic)
     - bullet line
     *italic*  **bold**  [link text](https://...)
     [before-after]   places the before/after photo pairs (sold stories)
     [quote]          places the client quote (sold stories)
     [gallery]        places the photo gallery (neighborhood guides; otherwise it goes at the end of the article)
     [box Small label]  starts a call-to-action box, [/box] ends it. Inside: ### title, paragraphs,
                      and a line that is only a link becomes a button (first gold, the rest outlined;
                      tel: links allowed for buttons)
                      [download /toolkit/file.pdf | Button label] inside a box adds a short form
                      (name, email, phone). The lead is saved, then the file opens.
*/
(function (root) {
  "use strict";

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function money(n) {
    if (n === null || n === undefined || n === "") return "";
    var v = Number(n);
    return isNaN(v) ? "" : "$" + v.toLocaleString("en-US");
  }
  function inline(t) {
    var s = esc(t);
    s = s.replace(/\[([^\]]+)\]\(((?:https?:\/\/|\/)[^)\s]+)\)/g, function (m, txt, url) {
      return '<a href="' + url + '">' + txt + "</a>";
    });
    s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/\*([^*]+)\*/g, "<em>$1</em>");
    return s;
  }
  function plain(t) {
    return String(t == null ? "" : t).replace(/\*\*?([^*]+)\*\*?/g, "$1").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
  }
  // A call-to-action box inside an article. Lines that are only a link become buttons.
  // Download form inside a box: the lead source comes from the file name (home_staging_guide.pdf -> home_staging_guide)
  function downloadForm(file, label) {
    var name = (file.split("/").pop() || "").replace(/\.[a-z0-9]+$/i, "");
    var source = name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "download";
    var id = "dl_" + source;
    return '<form class="dlform" data-file="' + esc(file) + '" data-source="' + esc(source) + '" novalidate>' +
      '<div class="dlgrid">' +
      '<div class="dlf"><label for="' + id + '_n">Name</label><input id="' + id + '_n" name="name" type="text" autocomplete="name" required></div>' +
      '<div class="dlf"><label for="' + id + '_e">Email</label><input id="' + id + '_e" name="email" type="email" autocomplete="email" required></div>' +
      '<div class="dlf"><label for="' + id + '_p">Phone</label><input id="' + id + '_p" name="phone" type="tel" autocomplete="tel" required></div>' +
      "</div>" +
      '<div class="dlhp" aria-hidden="true"><label for="' + id + '_h">Do not fill this in</label><input id="' + id + '_h" name="hp" type="text" tabindex="-1" autocomplete="off"></div>' +
      '<div class="dlact"><button class="btn gold" type="submit">' + esc(label || "Download the guide") + '</button><span class="dlerr" role="alert"></span></div>' +
      '<div class="dldone" hidden>Thank you! Your download is ready. <a class="btn gold" href="' + esc(file) + '" target="_blank" rel="noopener">Open it now</a></div>' +
      "</form>";
  }
  function calloutBox(label, lines) {
    var btns = [], rest = [], forms = [];
    lines.forEach(function (raw) {
      var d = raw.trim().match(/^\[download\s+(\/[^\s|\]]+\.pdf)\s*(?:\|\s*([^\]]*))?\]$/i);
      if (d) { forms.push(downloadForm(d[1], (d[2] || "").trim())); return; }
      var m = raw.trim().match(/^\[([^\]]+)\]\(((?:https?:\/\/|\/|tel:)[^)\s]+)\)$/);
      if (m) btns.push('<a class="btn ' + (btns.length ? "ghost" : "gold") + '" href="' + esc(m[2]) + '">' + esc(plain(m[1])) + "</a>");
      else rest.push(raw);
    });
    return '<aside class="cbox">' + (label ? '<p class="eyebrow">' + esc(label) + "</p>" : "") +
      blocks(rest.join("\n")) + forms.join("") + (btns.length ? '<div class="cbtns">' + btns.join("") + "</div>" : "") + "</aside>";
  }
  function blocks(text, slots) {
    slots = slots || {};
    var used = {};
    var lines = String(text || "").replace(/\r/g, "").split("\n");
    var out = [], para = [], list = [];
    var box = null;
    function flushPara() { if (para.length) { out.push("<p>" + inline(para.join(" ")) + "</p>"); para = []; } }
    function flushList() { if (list.length) { out.push('<ul class="bullets">' + list.map(function (li) { return "<li>" + inline(li) + "</li>"; }).join("") + "</ul>"); list = []; } }
    lines.forEach(function (raw) {
      var l = raw.trim();
      // call-to-action box: collect its lines, render when it closes
      if (box) {
        if (/^\[\/box\]$/i.test(l)) { out.push(calloutBox(box.label, box.lines)); box = null; }
        else box.lines.push(raw);
        return;
      }
      var bo = l.match(/^\[box(?:\s+([^\]]*))?\]$/i);
      if (bo) { flushPara(); flushList(); box = { label: (bo[1] || "").trim(), lines: [] }; return; }
      if (!l) { flushPara(); flushList(); return; }
      var slot = l.match(/^\[(before-after|quote|gallery)\]$/i);
      if (slot) {
        flushPara(); flushList();
        var k = slot[1].toLowerCase();
        if (slots[k]) { out.push(slots[k]); used[k] = true; }
        return;
      }
      var h = l.match(/^(#{2,3})\s+(.*)$/);
      if (h) { flushPara(); flushList(); out.push("<h" + h[1].length + ">" + inline(h[2]) + "</h" + h[1].length + ">"); return; }
      var b = l.match(/^[-*]\s+(.*)$/);
      if (b && !/^\*[^*]+\*/.test(l)) { flushPara(); list.push(b[1]); return; }
      flushList(); para.push(l);
    });
    flushPara(); flushList();
    if (box) out.push(calloutBox(box.label, box.lines));
    Object.keys(slots).forEach(function (k) { if (slots[k] && !used[k]) out.push(slots[k]); });
    return out.join("\n");
  }

  var STATUS = { soon: "Coming Soon", active: "For Sale", pending: "Pending", sold: "Sold" };
  function listingImg(l) {
    return (l && (l.hero_image || (l.gallery && l.gallery[0] && l.gallery[0].url))) || "";
  }
  function postImg(p, listing) {
    return p.cover_image || listingImg(listing) || "";
  }
  // Cover focus point, saved as "X% Y%". Anything else is ignored.
  function focusPos(f) {
    var m = /^(\d{1,3}(?:\.\d{1,2})?)% (\d{1,3}(?:\.\d{1,2})?)%$/.exec(String(f || ""));
    if (!m || +m[1] > 100 || +m[2] > 100) return "";
    return m[1] + "% " + m[2] + "%";
  }
  function photo(url, cls, label, focus) {
    var pos = focusPos(focus);
    return url
      ? '<div class="' + cls + '"><img src="' + esc(url) + '" alt="' + esc(label || "") + '"' +
        (pos ? ' style="object-position:' + pos + '"' : "") + ' loading="lazy" onerror="this.style.opacity=0"></div>'
      : '<div class="' + cls + ' noimg"></div>';
  }
  function baPairs(p) {
    var list = Array.isArray(p.before_after) ? p.before_after : [];
    var out = list.map(function (x) {
      x = x || {};
      return { before: String(x.before || ""), after: String(x.after || ""), label: String(x.label || "").trim() };
    }).filter(function (x) { return x.before || x.after; });
    if (!out.length && (p.before_image || p.after_image)) out.push({ before: p.before_image || "", after: p.after_image || "", label: "" });
    return out;
  }
  // Neighborhood guide photo gallery: [{url, caption}]. Only https photos are shown.
  function galleryItems(p) {
    var list = Array.isArray(p.gallery) ? p.gallery : [];
    return list.map(function (x) {
      x = x || {};
      return { url: String(x.url || ""), caption: String(x.caption || "").trim() };
    }).filter(function (x) { return /^https:\/\//.test(x.url); });
  }
  function galleryHtml(p) {
    var items = galleryItems(p);
    if (!items.length) return "";
    var hood = p.neighborhood || "";
    var n = items.length;
    return '<div class="gallery"><div class="ghead"><p class="eyebrow">Photo gallery</p>' +
      "<h3>" + (hood ? "A look around <em>" + esc(hood) + "</em>" : "A look <em>around</em>") + "</h3></div>" +
      '<div class="ggrid n' + (n > 4 ? "m" : n) + '">' +
      items.map(function (x, i) {
        var alt = x.caption || ((hood ? hood + " " : "") + "photo " + (i + 1));
        return '<figure class="gitem"><a class="gimg" href="' + esc(x.url) + '" data-gi="' + i + '" data-cap="' + esc(x.caption) + '" aria-label="Open photo ' + (i + 1) + ' of ' + n + '">' +
          '<img src="' + esc(x.url) + '" alt="' + esc(alt) + '" loading="lazy" onerror="this.style.opacity=0"></a>' +
          (x.caption ? "<figcaption>" + esc(x.caption) + "</figcaption>" : "") + "</figure>";
      }).join("") + "</div></div>";
  }
  var TYPES = {
    story: { tag: '<span class="tag sold">Sold Story</span>', crumb: "Sold Stories", more: "Read the story" },
    guide: { tag: '<span class="tag nbhd">Neighborhood Guide</span>', crumb: "Neighborhood Guides", more: "Read the guide" },
    seller: { tag: '<span class="tag tips">Seller Tips</span>', crumb: "Seller Tips", more: "Read the article" }
  };
  function typeInfo(p) { return TYPES[p.type] || TYPES.guide; }
  function typeTag(p) { return typeInfo(p).tag; }
  function dateTxt(d) {
    if (!d) return "";
    try { return new Date(d).toLocaleDateString("en-US", { month: "short", year: "numeric" }); } catch (e) { return ""; }
  }
  function metaLine(p) {
    return [p.neighborhood, p.city].filter(Boolean).join(" · ");
  }

  /* ---------- cards ---------- */
  function card(p, img) {
    return '<a class="card" href="/blog/' + encodeURIComponent(p.slug) + '">' +
      photo(img || p.cover_image, "cimg", plain(p.title), img ? "" : p.cover_focus) +
      '<div class="cb"><span>' + typeTag(p) + "</span>" +
      "<h3>" + inline(p.title) + "</h3>" +
      (p.excerpt ? "<p>" + esc(p.excerpt) + "</p>" : "<p></p>") +
      '<div class="meta">' + esc(metaLine(p)) + "</div></div></a>";
  }
  function featured(p, img) {
    return '<a class="feat" href="/blog/' + encodeURIComponent(p.slug) + '">' +
      photo(img || p.cover_image, "fimg", plain(p.title), img ? "" : p.cover_focus) +
      '<div class="fb"><span>' + typeTag(p) + "</span>" +
      "<h2>" + inline(p.title) + "</h2>" +
      (p.excerpt ? '<p class="fx">' + esc(p.excerpt) + "</p>" : "") +
      '<div class="meta">' + esc([metaLine(p), dateTxt(p.published_at)].filter(Boolean).join(" · ")) + "</div>" +
      '<span class="more">' + typeInfo(p).more + " &rarr;</span></div></a>";
  }
  function listingCard(l) {
    var price = l.status === "sold" ? (money(l.sold_price) || "Sold") : money(l.price);
    var specs = [l.beds ? l.beds + " bd" : "", l.baths ? l.baths + " ba" : "", l.sqft ? Number(l.sqft).toLocaleString("en-US") + " sq ft" : ""].filter(Boolean).join(" · ");
    return '<a class="card lcard" href="/listings/' + encodeURIComponent(l.slug) + '">' +
      '<div class="cimg-wrap">' + photo(listingImg(l), "cimg", l.address) +
      '<span class="lbadge ' + (l.status === "sold" ? "sold" : "") + '">' + esc(l.status_label || STATUS[l.status] || "") + "</span></div>" +
      '<div class="cb"><h3>' + esc(l.address) + "</h3>" +
      (price ? '<div class="price">' + esc(price) + "</div>" : "") +
      '<div class="meta">' + esc(specs) + "</div></div></a>";
  }

  /* ---------- full post ---------- */
  // Ralph's take box, with his photo to the left of the quote
  var TAKE_PHOTO = "/images/ralph-take.webp";
  function takeBox(t, photo) {
    if (!t) return "";
    var src = /^(https:\/\/|\/)/.test(photo || "") ? photo : TAKE_PHOTO;
    return '<div class="take"><img class="tav" src="' + esc(src) + '" width="88" height="88" alt="Ralph Richardson" loading="lazy">' +
      '<div class="tbody"><p class="eyebrow">Ralph\'s take</p><p class="tq">“' + esc(t) + "”</p></div></div>";
  }

  function renderPost(p, ctx) {
    ctx = ctx || {};
    var L = ctx.listing || null;
    var isStory = p.type === "story";
    var isSeller = p.type === "seller";
    var tInfo = typeInfo(p);
    var img = postImg(p, L);
    var hood = p.neighborhood || "";
    var h = [];

    // hero
    var sub = p.subtitle || "";
    if (isStory && L && !sub) {
      sub = [[L.community || hood, L.city || p.city].filter(Boolean).join(", "),
        L.beds ? L.beds + " beds" : "", L.baths ? L.baths + " baths" : "",
        L.sqft ? Number(L.sqft).toLocaleString("en-US") + " sq ft" : ""].filter(Boolean).join(" · ");
    }
    h.push('<section class="phero">' + photo(img, "pimg", plain(p.title), p.cover_image ? p.cover_focus : "") +
      '<div class="pwrap"><div class="crumb"><a href="/blog">Blog</a> &nbsp;/&nbsp; <a href="/blog?type=' + (TYPES[p.type] ? p.type : "guide") + '">' + tInfo.crumb + "</a></div>" +
      typeTag(p) + "<h1>" + inline(p.title) + "</h1>" +
      (sub ? '<div class="psub">' + esc(sub) + "</div>" : "") + "</div></section>");

    if (isStory) {
      var res = [];
      if (money(p.sold_price)) res.push([money(p.sold_price), "Sold price"]);
      if (p.days_on_market || p.days_on_market === 0) res.push([String(p.days_on_market), "Days on market"]);
      if (p.offers || p.offers === 0) res.push([String(p.offers), "Offers received"]);
      if (p.pct_of_list) res.push([Number(p.pct_of_list) + "%", "Of list price"]);
      if (res.length) {
        h.push('<section class="results"><div class="pwrap rgrid n' + res.length + '">' +
          res.map(function (r) { return '<div class="res"><div class="n">' + esc(r[0]) + '</div><div class="l">' + r[1] + "</div></div>"; }).join("") +
          "</div></section>");
      }
      // Before and after photos: any number of pairs (before_after), or the older single pair
      var ba = baPairs(p).map(function (pr) {
        var cap = pr.label ? '<div class="ba-cap">' + esc(pr.label) + "</div>" : "";
        var alt = pr.label ? " (" + pr.label + ")" : "";
        return '<div class="ba-set">' + cap + '<div class="ba">' + photo(pr.before, "baimg", "Before" + alt) + photo(pr.after, "baimg", "After" + alt) +
          '</div><div class="ba-lab"><span>Before</span><span>After</span></div></div>';
      }).join("");
      // Client testimonial, in a titled box
      var q = p.quote
        ? '<figure class="quote"><span class="qmark" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M10 6.5C6.3 7.9 4 10.9 4 14.8 4 17.4 5.6 19 7.6 19c1.9 0 3.3-1.4 3.3-3.2 0-1.8-1.3-3.1-3-3.1-.3 0-.6 0-.8.1.4-1.9 1.9-3.6 4-4.6L10 6.5zm9 0c-3.7 1.4-6 4.4-6 8.3 0 2.6 1.6 4.2 3.6 4.2 1.9 0 3.3-1.4 3.3-3.2 0-1.8-1.3-3.1-3-3.1-.3 0-.6 0-.8.1.4-1.9 1.9-3.6 4-4.6L19 6.5z"/></svg></span>' +
          '<div class="qhead"><p class="eyebrow">Client testimonial</p><div class="qtitle">What my sellers <em>said</em></div></div>' +
          '<blockquote><p>“' + esc(p.quote) + '”</p></blockquote>' +
          (p.quote_name ? '<figcaption class="who">' + esc(p.quote_name) + "</figcaption>" : "") + "</figure>"
        : "";
      var aside = "";
      if (L) {
        var facts = [
          ["Neighborhood", L.community || hood], ["City", L.city || p.city],
          ["Beds / Baths", (L.beds || "") + (L.baths ? " / " + L.baths : "")],
          ["Square feet", L.sqft ? Number(L.sqft).toLocaleString("en-US") : ""]
        ].filter(function (f) { return f[1]; });
        aside = '<aside class="side">' + photo(listingImg(L), "simg", L.address) +
          '<div class="sb"><p class="eyebrow">The home</p><h4>' + esc(L.address) + "</h4>" +
          facts.map(function (f) { return '<div class="fact"><span>' + f[0] + "</span><span>" + esc(f[1]) + "</span></div>"; }).join("") +
          '<a class="btn gold" href="/listings/' + encodeURIComponent(L.slug) + '">View the listing &rarr;</a></div></aside>';
      }
      h.push('<section class="story' + (aside ? "" : " solo") + '"><div class="prose">' +
        blocks(p.body, { "before-after": ba, quote: q }) + "</div>" + aside + "</section>");
      h.push('<section class="pcta"><p class="eyebrow">Thinking of selling?</p><h2>Let\'s write <em>your</em> story.</h2>' +
        "<p>Start with a free consultation or find out what your home is worth today.</p>" +
        '<div class="btns"><a class="btn gold" href="/contact">Free Consultation &rarr;</a><a class="btn ghost on-dark" href="/home-valuation">Home Valuation &rarr;</a></div></section>');
    } else if (isSeller) {
      h.push('<section class="hood"><div class="prose">' + blocks(p.body) +
        (p.sources_note ? '<p class="src">' + esc(p.sources_note) + "</p>" : "") +
        takeBox(p.ralph_take, ctx.takePhoto) +
        "</div></section>");
      h.push('<section class="pcta"><p class="eyebrow">Getting ready to sell?</p><h2>Let\'s make a <em>plan</em> for your home.</h2>' +
        "<p>Start with a free walkthrough. Ralph will show you which repairs and updates are worth making, and which you can skip.</p>" +
        '<div class="btns"><a class="btn gold" href="/contact">Free Consultation &rarr;</a><a class="btn ghost on-dark" href="/repair-before-you-sell">Repair Before You Sell &rarr;</a></div></section>');
    } else {
      var qf = [["City", p.city], ["Homes", p.fact_homes], [p.fact_median_label || "Median sale", p.fact_median], ["HOA, typical", p.fact_hoa]]
        .filter(function (f) { return f[1]; });
      if (qf.length) {
        h.push('<section class="quick"><div class="pwrap qgrid n' + qf.length + '">' +
          qf.map(function (f) { return '<div class="q"><div class="l">' + esc(f[0]) + '</div><div class="v">' + esc(f[1]) + "</div></div>"; }).join("") +
          "</div></section>");
      }
      h.push('<section class="hood"><div class="prose">' + blocks(p.body, { gallery: galleryHtml(p) }) +
        (p.sources_note ? '<p class="src">' + esc(p.sources_note) + "</p>" : "") +
        takeBox(p.ralph_take, ctx.takePhoto) +
        "</div></section>");
      var homes = ctx.homes || [], stories = ctx.stories || [];
      if (homes.length || stories.length) {
        h.push('<section class="homes"><div class="pwrap"><div class="head"><h2>Ralph\'s homes in <em>' + esc(hood) + "</em></h2></div>" +
          '<div class="hgrid">' + homes.map(listingCard).join("") +
          stories.map(function (s) { return card(s, s._img); }).join("") + "</div></div></section>");
      }
      h.push('<section class="pcta"><p class="eyebrow">Own a home in ' + esc(hood || "the area") + "?</p>" +
        "<h2>What's your <em>" + esc(hood || "home") + "</em>" + (hood ? " home" : "") + " worth?</h2>" +
        "<p>Get a valuation based on real recent sales nearby, reviewed personally by Ralph.</p>" +
        '<div class="btns"><a class="btn gold" href="/home-valuation">Home Valuation &rarr;</a><a class="btn ghost on-dark" href="/contact">Free Consultation &rarr;</a></div></section>');
    }

    var title = plain(p.title).replace(/\.\s*$/, "");
    var desc = p.excerpt || p.subtitle || "";
    return { html: h.join("\n"), title: title, desc: desc, img: img };
  }

  var api = { esc: esc, money: money, inline: inline, plain: plain, blocks: blocks, card: card, featured: featured, listingCard: listingCard, renderPost: renderPost, listingImg: listingImg };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.BlogRender = api;
})(typeof window !== "undefined" ? window : this);
