/**
 * Cloudflare Worker for Thirukkural for kids of all ages.
 *
 * Serves the Vite SPA static assets via `env.ASSETS` and intercepts clean per-Kural URLs:
 *   - /kural/:id
 *   - /:lang/kural/:id
 *   - /chapter/:ch
 *
 * Streams `/index.html` through `HTMLRewriter` to inject per-Kural Open Graph & Twitter Card
 * metadata (title, Tamil couplet, takeaway, and Nano Banana illustration) so WhatsApp,
 * iMessage, X, and Slack unfurl rich per-Kural previews at the edge.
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

function parseKuralFromPath(pathname: string): { kuralNum: number | null; lang: string } {
  const parts = pathname.split('/').filter(Boolean);
  if (parts[0] === 'kural' && parts[1]) {
    const n = Number(parts[1]);
    if (Number.isInteger(n) && n >= 1 && n <= 1330) return { kuralNum: n, lang: 'en-US' };
  }
  if (parts.length >= 3 && parts[1] === 'kural') {
    const n = Number(parts[2]);
    if (Number.isInteger(n) && n >= 1 && n <= 1330) return { kuralNum: n, lang: parts[0] };
  }
  if (parts[0] === 'chapter' && parts[1]) {
    const ch = Number(parts[1]);
    if (Number.isInteger(ch) && ch >= 1 && ch <= 133) {
      return { kuralNum: (ch - 1) * 10 + 1, lang: 'en-US' };
    }
  }
  return { kuralNum: null, lang: 'en-US' };
}

function escapeAttr(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const { kuralNum, lang } = parseKuralFromPath(url.pathname);

    // Non-Kural routes fall straight through to static assets / SPA fallback
    if (!kuralNum) {
      return env.ASSETS.fetch(request);
    }

    const indexRes = await env.ASSETS.fetch(new URL('/index.html', url.origin));
    if (!indexRes.ok) return indexRes;

    const ogIndex = await getOgIndex(env, url.origin);
    const entry = ogIndex[String(kuralNum)];
    if (!entry) return indexRes;

    const pageTitle = `Kural ${kuralNum}: ${entry.t} · Thirukkural for kids of all ages`;
    const description = `${entry.l1} / ${entry.l2}: ${entry.c}`;
    const canonicalUrl =
      lang === 'en-US'
        ? `${url.origin}/kural/${kuralNum}`
        : `${url.origin}/${encodeURIComponent(lang)}/kural/${kuralNum}`;
    const imageUrl = entry.img
      ? `${url.origin}${entry.img}`
      : `${url.origin}/icon.svg`;

    const ogTags = [
      `<link rel="canonical" href="${escapeAttr(canonicalUrl)}" />`,
      `<meta name="description" content="${escapeAttr(description)}" />`,
      `<meta property="og:type" content="article" />`,
      `<meta property="og:site_name" content="Thirukkural for kids of all ages" />`,
      `<meta property="og:title" content="${escapeAttr(pageTitle)}" />`,
      `<meta property="og:description" content="${escapeAttr(description)}" />`,
      `<meta property="og:url" content="${escapeAttr(canonicalUrl)}" />`,
      `<meta property="og:image" content="${escapeAttr(imageUrl)}" />`,
      `<meta name="twitter:card" content="${entry.img ? 'summary_large_image' : 'summary'}" />`,
      `<meta name="twitter:title" content="${escapeAttr(pageTitle)}" />`,
      `<meta name="twitter:description" content="${escapeAttr(description)}" />`,
      `<meta name="twitter:image" content="${escapeAttr(imageUrl)}" />`,
    ].join('\n    ');

    const rewritten = new HTMLRewriter()
      .on('title', {
        element(el) {
          el.setInnerContent(pageTitle);
        },
      })
      .on('head', {
        element(el) {
          el.append(`\n    ${ogTags}\n  `, { html: true });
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
