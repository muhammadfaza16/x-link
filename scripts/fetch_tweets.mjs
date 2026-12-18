import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const linksDir = path.join(__dirname, 'links');
const outPath = path.join(__dirname, 'raw_tweets.json');

// Read every batch file in scripts/links (sorted), keep first occurrence of each tweet ID
const batchFiles = fs.readdirSync(linksDir).filter(f => f.endsWith('.txt')).sort();
const seenIds = new Set();
const ALL_URLS = [];
for (const file of batchFiles) {
  const lines = fs.readFileSync(path.join(linksDir, file), 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/);
  for (const line of lines) {
    const m = line.trim().match(/https?:\/\/(?:x|twitter)\.com\/[^/\s]+\/status\/(\d+)/);
    if (!m || seenIds.has(m[1])) continue;
    seenIds.add(m[1]);
    ALL_URLS.push(m[0].replace('twitter.com', 'x.com'));
  }
}

// Incremental: keep already-fetched OK entries, only fetch new or previously failed ones
const existing = fs.existsSync(outPath) ? JSON.parse(fs.readFileSync(outPath, 'utf8')) : [];
const existingById = new Map(existing.filter(r => r.status === 'ok').map(r => [r.id, r]));
const idOf = (u) => u.match(/status\/(\d+)/)[1];
const UNIQUE_URLS = ALL_URLS.filter(u => !existingById.has(idOf(u)));
console.log(`Batches: ${batchFiles.length} | Unique links: ${ALL_URLS.length} | Already fetched: ${ALL_URLS.length - UNIQUE_URLS.length} | To fetch: ${UNIQUE_URLS.length}`);
function extractArticle(article) {
  if (!article) return null;
  const title = article.title || '';
  const preview = article.preview_text || '';
  const blocks = [];
  if (article.content && Array.isArray(article.content.blocks)) {
    for (const b of article.content.blocks) {
      const txt = (b.text || '').trim();
      if (!txt) continue;
      const btype = b.type || 'unstyled';
      if (btype.startsWith('header')) blocks.push(`## ${txt}`);
      else if (btype === 'unordered-list-item') blocks.push(`- ${txt}`);
      else if (btype === 'ordered-list-item') blocks.push(`1. ${txt}`);
      else if (btype === 'blockquote') blocks.push(`> ${txt}`);
      else blocks.push(txt);
    }
  }
  const cover = article.cover_media?.media_info?.original_img_url || null;
  return {
    title,
    preview,
    full_text: blocks.length ? blocks.join('\n\n') : preview,
    cover_image: cover,
  };
}

async function fetchJson(url, timeoutMs = 20000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
        'Accept': 'application/json',
      },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchOne(url) {
  const m = url.match(/x\.com\/([^/]+)\/status\/(\d+)/);
  if (!m) return { url, status: 'error', error: 'Invalid URL' };
  const [, handle, id] = m;

  let fxErr = '';
  try {
    const data = await fetchJson(`https://api.fxtwitter.com/${handle}/status/${id}`);
    if (data?.code === 200 && data?.tweet) {
      const t = data.tweet;
      const article = extractArticle(t.article);
      const media = [];
      for (const p of t.media?.photos || []) {
        if (p.url) media.push({ type: 'photo', url: p.url, alt: p.altText || '' });
      }
      for (const v of t.media?.videos || []) {
        if (v.thumbnail_url) media.push({ type: 'video', url: v.thumbnail_url, video_url: v.url || '' });
      }
      const quote = t.quote ? {
        author_name: t.quote.author?.name || '',
        author_handle: t.quote.author?.screen_name || '',
        text: t.quote.text || '',
        url: t.quote.url || '',
      } : null;

      return {
        id,
        url,
        status: 'ok',
        source: 'fxtwitter',
        author_name: t.author?.name || handle,
        author_handle: t.author?.screen_name || handle,
        author_avatar: t.author?.avatar_url || '',
        created_at: t.created_at || '',
        text: t.text || '',
        is_article: Boolean(article),
        article,
        media,
        quote,
        likes: t.likes || 0,
        retweets: t.retweets || 0,
        views: t.views || 0,
        bookmarks: t.bookmarks || 0,
      };
    }
    fxErr = `code=${data?.code}`;
  } catch (e) {
    fxErr = String(e.message || e);
  }

  let vxErr = '';
  try {
    const v = await fetchJson(`https://api.vxtwitter.com/${handle}/status/${id}`);
    if (v?.text || v?.article) {
      const media = (v.media_extended || []).map(mi => ({
        type: mi.type || 'photo',
        url: mi.url || '',
      }));
      return {
        id,
        url,
        status: 'ok',
        source: 'vxtwitter',
        author_name: v.user_name || handle,
        author_handle: v.user_screen_name || handle,
        author_avatar: v.user_profile_image_url || '',
        created_at: v.date || '',
        text: v.text || '',
        is_article: Boolean(v.article),
        article: v.article || null,
        media,
        quote: null,
        likes: v.likes || 0,
        retweets: v.retweets || 0,
        views: 0,
        bookmarks: 0,
      };
    }
    vxErr = 'empty';
  } catch (e) {
    vxErr = String(e.message || e);
  }

  return {
    id,
    url,
    status: 'failed',
    author_name: handle,
    author_handle: handle,
    error: `fx=${fxErr}; vx=${vxErr}`,
  };
}

async function runPool(items, concurrency, fn) {
  const results = new Array(items.length);
  let nextIdx = 0;
  let done = 0;
  async function worker() {
    while (nextIdx < items.length) {
      const i = nextIdx++;
      results[i] = await fn(items[i]);
      done++;
      if (done % 15 === 0 || done === items.length) {
        console.log(`Progress: ${done}/${items.length}`);
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  return results;
}

const fetched = await runPool(UNIQUE_URLS, 8, fetchOne);
const fetchedById = new Map(fetched.map(r => [r.id, r]));
const ordered = ALL_URLS.map(u => existingById.get(idOf(u)) || fetchedById.get(idOf(u)));
const failed = fetched.filter(r => r.status !== 'ok');

console.log(`Done! Newly fetched OK: ${fetched.length - failed.length}/${fetched.length} | New articles: ${fetched.filter(r => r.is_article).length} | Total stored: ${ordered.length}`);
for (const fl of failed) {
  console.log(`  FAILED: ${fl.url} -> ${fl.error}`);
}

fs.writeFileSync(outPath, JSON.stringify(ordered, null, 2), 'utf-8');
console.log(`Saved to ${outPath}`);
