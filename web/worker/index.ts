/**
 * Cloudflare Worker for Thirukkural for kids of all ages.
 *
 * - Serves dynamic `/sitemap.xml` covering all 1,330 Kurals and 133 chapters for Google/Bing SEO.
 * - Intercepts `/`, `/kural/:id`, `/:lang/kural/:id`, and `/chapter/:ch` to inject rich
 *   Open Graph, Twitter Card, hreflang alternates, and Schema.org JSON-LD (`WebSite`, `Article`,
 *   `LearningResource`, `BreadcrumbList`) via streaming `HTMLRewriter`.
 */

interface OgEntry {
  t: string;
  l1: string;
  l2: string;
  c: string;
  img: string | null;
}

interface Env {
  ASSETS: Fetcher;
  ASSETS_R2: R2Bucket;
}

let cachedOgIndex: Record<string, OgEntry> | null = null;

async function getOgIndex(env: Env, origin: string): Promise<Record<string, OgEntry>> {
  if (cachedOgIndex) return cachedOgIndex;
  try {
    const res = await env.ASSETS.fetch(new URL('/data/og-index.json', origin));
    if (res.ok) {
      cachedOgIndex = (await res.json()) as Record<string, OgEntry>;
      return cachedOgIndex;
    }
  } catch {
    // fall back to empty index
  }
  return {};
}

function parseKuralFromPath(pathname: string): { kuralNum: number | null; lang: string; isHome: boolean } {
  const parts = pathname.split('/').filter(Boolean);
  if (parts.length === 0) {
    return { kuralNum: 1, lang: 'en-US', isHome: true };
  }
  if (parts[0] === 'kural' && parts[1]) {
    const n = Number(parts[1]);
    if (Number.isInteger(n) && n >= 1 && n <= 1330) return { kuralNum: n, lang: 'en-US', isHome: false };
  }
  if (parts.length >= 3 && parts[1] === 'kural') {
    const n = Number(parts[2]);
    if (Number.isInteger(n) && n >= 1 && n <= 1330) return { kuralNum: n, lang: parts[0], isHome: false };
  }
  if (parts[0] === 'chapter' && parts[1]) {
    const ch = Number(parts[1]);
    if (Number.isInteger(ch) && ch >= 1 && ch <= 133) {
      return { kuralNum: (ch - 1) * 10 + 1, lang: 'en-US', isHome: false };
    }
  }
  return { kuralNum: null, lang: 'en-US', isHome: false };
}

function escapeAttr(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildSitemapXml(origin: string): string {
  const today = '2026-12-18';
  const urls: string[] = [
    `<url><loc>${origin}/</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>1.0</priority></url>`,
  ];
  for (let ch = 1; ch <= 133; ch++) {
    urls.push(
      `<url><loc>${origin}/chapter/${ch}</loc><lastmod>${today}</lastmod><changefreq>monthly</changefreq><priority>0.8</priority></url>`
    );
  }
  for (let k = 1; k <= 1330; k++) {
    const prio = k === 1 || k === 11 || k === 24 || k === 30 ? '0.9' : '0.7';
    urls.push(
      `<url><loc>${origin}/kural/${k}</loc><lastmod>${today}</lastmod><changefreq>monthly</changefreq><priority>${prio}</priority></url>`
    );
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`;
}

const CANONICAL_HOST = 'thirukkuralforkids.com';
const CANONICAL_ORIGIN = `https://${CANONICAL_HOST}`;
const REDIRECT_HOSTS = new Set([
  'www.thirukkuralforkids.com',
  'kuralkids.com',
  'www.kuralkids.com',
]);

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // 301 redirect alias & www hostnames to canonical https://thirukkuralforkids.com (consolidates SEO equity)
    if (REDIRECT_HOSTS.has(url.hostname.toLowerCase())) {
      const target = `${CANONICAL_ORIGIN}${url.pathname}${url.search}`;
      return Response.redirect(target, 301);
    }

    if (url.pathname === '/sitemap.xml') {
      return new Response(buildSitemapXml(CANONICAL_ORIGIN), {
        status: 200,
        headers: {
          'Content-Type': 'application/xml; charset=utf-8',
          'Cache-Control': 'public, max-age=3600, s-maxage=86400',
        },
      });
    }

    // Serve illustrations, audio, and future data assets directly from Cloudflare R2
    if (url.pathname.startsWith('/r2/')) {
      const key = decodeURIComponent(url.pathname.slice(4));
      if (!key) return new Response('Not found', { status: 404 });
      const obj = await env.ASSETS_R2.get(key);
      if (!obj) return new Response('Asset not found', { status: 404 });
      const headers = new Headers();
      obj.writeHttpMetadata(headers);
      headers.set('etag', obj.httpEtag);
      headers.set('Cache-Control', 'public, max-age=31536000, immutable');
      headers.set('Accept-Ranges', 'bytes');
      if (!headers.has('Content-Type')) {
        if (key.endsWith('.webp')) headers.set('Content-Type', 'image/webp');
        else if (key.endsWith('.jpg') || key.endsWith('.jpeg')) headers.set('Content-Type', 'image/jpeg');
        else if (key.endsWith('.png')) headers.set('Content-Type', 'image/png');
        else if (key.endsWith('.mp3')) headers.set('Content-Type', 'audio/mpeg');
      }
      return new Response(obj.body, { headers });
    }

    const { kuralNum, lang, isHome } = parseKuralFromPath(url.pathname);
    if (!kuralNum) {
      return env.ASSETS.fetch(request);
    }

    const indexRes = await env.ASSETS.fetch(new URL('/index.html', url.origin));
    if (!indexRes.ok) return indexRes;

    const ogIndex = await getOgIndex(env, url.origin);
    const entry = ogIndex[String(kuralNum)];
    if (!entry) return indexRes;

    const chapterNum = Math.floor((kuralNum - 1) / 10) + 1;
    const pageTitle = isHome
      ? 'Thirukkural for kids of all ages · 1,330 Tamil Kurals in 48 Languages'
      : `Thirukkural ${kuralNum} (திருக்குறள் ${kuralNum}): ${entry.t} · Thirukkural for kids of all ages`;
    const description = isHome
      ? 'Explore all 1,330 Thirukkural couplets by Thiruvalluvar as kid-friendly stories with Tamil pronunciation, meanings, and audio in 48 languages.'
      : `${entry.l1} / ${entry.l2}: ${entry.c}`;
    const canonicalUrl = isHome
      ? `${CANONICAL_ORIGIN}/`
      : lang === 'en-US'
        ? `${CANONICAL_ORIGIN}/kural/${kuralNum}`
        : `${CANONICAL_ORIGIN}/${encodeURIComponent(lang)}/kural/${kuralNum}`;
    const imageUrl = entry.img ? `${CANONICAL_ORIGIN}${entry.img}` : `${CANONICAL_ORIGIN}/icon.svg`;

    const jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebSite',
          name: 'Thirukkural for kids of all ages',
          alternateName: 'திருக்குறள்',
          url: `${CANONICAL_ORIGIN}/`,
          inLanguage: lang,
        },
        {
          '@type': 'Article',
          headline: pageTitle,
          description,
          image: imageUrl,
          inLanguage: lang,
          author: {
            '@type': 'Person',
            name: 'Thiruvalluvar',
            alternateName: 'திருவள்ளுவர்',
          },
          about: ['Thirukkural', 'திருக்குறள்', 'Tamil literature', `Kural ${kuralNum}`, `Chapter ${chapterNum}`],
          mainEntityOfPage: canonicalUrl,
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Thirukkural', item: `${CANONICAL_ORIGIN}/` },
            { '@type': 'ListItem', position: 2, name: `Chapter ${chapterNum}`, item: `${CANONICAL_ORIGIN}/chapter/${chapterNum}` },
            { '@type': 'ListItem', position: 3, name: `Kural ${kuralNum}`, item: `${CANONICAL_ORIGIN}/kural/${kuralNum}` },
          ],
        },
      ],
    };

    const hreflangs = [
      `<link rel="alternate" hreflang="x-default" href="${escapeAttr(`${CANONICAL_ORIGIN}/kural/${kuralNum}`)}" />`,
      `<link rel="alternate" hreflang="en" href="${escapeAttr(`${CANONICAL_ORIGIN}/kural/${kuralNum}`)}" />`,
      `<link rel="alternate" hreflang="ta" href="${escapeAttr(`${CANONICAL_ORIGIN}/ta-IN/kural/${kuralNum}`)}" />`,
      `<link rel="alternate" hreflang="hi" href="${escapeAttr(`${CANONICAL_ORIGIN}/hi-IN/kural/${kuralNum}`)}" />`,
      `<link rel="alternate" hreflang="ar" href="${escapeAttr(`${CANONICAL_ORIGIN}/ar-XA/kural/${kuralNum}`)}" />`,
      `<link rel="alternate" hreflang="es" href="${escapeAttr(`${CANONICAL_ORIGIN}/es-US/kural/${kuralNum}`)}" />`,
    ].join('\n    ');

    const headInjection = [
      `<link rel="canonical" href="${escapeAttr(canonicalUrl)}" />`,
      hreflangs,
      `<meta name="description" content="${escapeAttr(description)}" />`,
      `<meta name="keywords" content="${escapeAttr(`Thirukkural, திருக்குறள், Thiruvalluvar, Kural ${kuralNum}, Tamil wisdom, kids stories, 48 languages`)}" />`,
      `<meta property="og:type" content="${isHome ? 'website' : 'article'}" />`,
      `<meta property="og:site_name" content="Thirukkural for kids of all ages" />`,
      `<meta property="og:locale" content="${escapeAttr(lang.replace('-', '_'))}" />`,
      `<meta property="og:title" content="${escapeAttr(pageTitle)}" />`,
      `<meta property="og:description" content="${escapeAttr(description)}" />`,
      `<meta property="og:url" content="${escapeAttr(canonicalUrl)}" />`,
      `<meta property="og:image" content="${escapeAttr(imageUrl)}" />`,
      `<meta name="twitter:card" content="${entry.img ? 'summary_large_image' : 'summary'}" />`,
      `<meta name="twitter:title" content="${escapeAttr(pageTitle)}" />`,
      `<meta name="twitter:description" content="${escapeAttr(description)}" />`,
      `<meta name="twitter:image" content="${escapeAttr(imageUrl)}" />`,
      `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>`,
    ].join('\n    ');

    const rewritten = new HTMLRewriter()
      .on('title', {
        element(el) {
          el.setInnerContent(pageTitle);
        },
      })
      .on('head', {
        element(el) {
          el.append(`\n    ${headInjection}\n  `, { html: true });
        },
      })
      .transform(indexRes);

    const headers = new Headers(rewritten.headers);
    headers.set('Cache-Control', 'public, max-age=300, s-maxage=3600');
    return new Response(rewritten.body, {
      status: 200,
      headers,
    });
  },
};
