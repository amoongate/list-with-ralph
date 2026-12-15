// api/post.js  (build: blog-post-api-v3-take-photo)
// Serves /blog/<slug> fully rendered on the server, so search engines read the
// whole article and texted or shared links show the post's photo and title.
// Uses the same blog-render.js the browser uses, so both always match.
// If anything fails, it serves the plain template and the browser renders it.

const SB_URL = "https://emguqhnftdvhbufcddtz.supabase.co";
const SB_KEY = "sb_publishable_emkrL8EVhWO0CAH4R0Wiug_BZtPGv9T";
const LISTING_COLS = "slug,address,city,state,community,status,status_label,price,sold_price,beds,baths,sqft,hero_image,gallery";

let RENDER = null;

function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

async function sb(path) {
  const r = await fetch(`${SB_URL}/rest/v1/${path}`, { headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` } });
  if (!r.ok) throw new Error("supabase " + r.status);
  return r.json();
}

async function loadRenderer(origin) {
  if (RENDER) return RENDER;
  const code = await (await fetch(`${origin}/blog-render.js`)).text();
  const mod = { exports: {} };
  // trusted: blog-render.js is served from this same deployment
  new Function("module", "exports", code)(mod, mod.exports);
  RENDER = mod.exports;
  return RENDER;
}

export default async function handler(req, res) {
  const slug = String(req.query.slug || "");
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  const origin = `https://${host}`;

  let html;
  try {
    html = await (await fetch(`${origin}/blog-post`)).text();
  } catch (e) {
    res.status(500).send("Template unavailable");
    return;
  }

  let status = 200;
  try {
    const R = await loadRenderer(origin);
    const rows = await sb(`posts?select=*&slug=eq.${encodeURIComponent(slug)}&published=is.true&limit=1`);
    const p = Array.isArray(rows) && rows[0];
    if (!p) {
      status = 404;
      html = html.replace(/<main id="postRoot">[\s\S]*?<\/main>/,
        '<main id="postRoot" data-rendered="1"><div class="post-msg"><p class="eyebrow">Blog</p><h1>We couldn\'t find that post.</h1><p><a class="btn gold" href="/blog">See all posts &rarr;</a></p></div></main>');
    } else {
      const ctx = {};
      if (p.type === "story" && p.listing_slug) {
        const l = await sb(`listings?select=${LISTING_COLS}&slug=eq.${encodeURIComponent(p.listing_slug)}&published=is.true&limit=1`);
        ctx.listing = (Array.isArray(l) && l[0]) || null;
      }
      if (p.type === "guide" && p.neighborhood) {
        const n = encodeURIComponent("*" + p.neighborhood + "*");
        ctx.homes = await sb(`listings?select=${LISTING_COLS}&published=is.true&community=ilike.${n}&order=sort_order.asc`);
        ctx.stories = await sb(`posts?select=slug,type,title,excerpt,neighborhood,city,cover_image,listing_slug&published=is.true&type=eq.story&neighborhood=eq.${encodeURIComponent(p.neighborhood)}`);
      }
      if (p.ralph_take) {
        try {
          const tp = await sb(`site_settings?select=value&key=eq.ralph_take_photo&limit=1`);
          ctx.takePhoto = (Array.isArray(tp) && tp[0] && tp[0].value) || "";
        } catch (e) { /* default photo */ }
      }
      const out = R.renderPost(p, ctx);
      const url = `${origin}/blog/${encodeURIComponent(p.slug)}`;
      const title = `${out.title} | Ralph Richardson`;
      const tags = [
        `<link rel="canonical" href="${esc(url)}">`,
        `<meta property="og:type" content="article">`,
        `<meta property="og:site_name" content="List With Ralph">`,
        `<meta property="og:title" content="${esc(out.title)}">`,
        out.desc ? `<meta property="og:description" content="${esc(out.desc)}">` : "",
        out.img ? `<meta property="og:image" content="${esc(out.img)}">` : "",
        `<meta property="og:url" content="${esc(url)}">`,
        `<meta name="twitter:card" content="summary_large_image">`,
        `<meta name="twitter:title" content="${esc(out.title)}">`,
        out.img ? `<meta name="twitter:image" content="${esc(out.img)}">` : ""
      ].filter(Boolean).join("\n");
      html = html.replace('<meta name="robots" content="noindex" id="tplNoindex">', "");
      html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`);
      if (out.desc) html = html.replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(out.desc)}">`);
      html = html.replace("</head>", tags + "\n</head>");
      html = html.replace(/<main id="postRoot">[\s\S]*?<\/main>/, () => `<main id="postRoot" data-rendered="1">${out.html}</main>`);
    }
  } catch (e) {
    /* serve the plain template; the browser renders the post itself */
  }

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
  res.status(status).send(html);
}
