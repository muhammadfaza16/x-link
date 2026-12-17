import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const RAW_URLS = [
  "https://x.com/Pat_Stedman/status/2130980981381161345",
  "https://x.com/SarahCo1844/status/2130932386070425615",
  "https://x.com/talesamurai44/status/2130799213936079098",
  "https://x.com/SarahCo1844/status/2130131852560302479",
  "https://x.com/soniajihuyaar/status/2129926242547962138",
  "https://x.com/SarahCo1844/status/2129737641755304347",
  "https://x.com/HistoryTales_X/status/2129421824308244673",
  "https://x.com/sxhealth101/status/2129297254968430810",
  "https://x.com/ianwontmiss_/status/2129113167762698507",
  "https://x.com/barrett_tt/status/2128933336307708050",
  "https://x.com/Darkbluewp/status/2128795000288755866",
  "https://x.com/sunnkssdseraph/status/2128807181487321146",
  "https://x.com/codedbruhh/status/2128061106472239199",
  "https://x.com/linghangETH/status/2128080857726607860",
  "https://x.com/Mcfly2140/status/2128245322015011048",
  "https://x.com/shedrinkswater/status/2128039434612621469",
  "https://x.com/playfulbantor/status/2127734549098402207",
  "https://x.com/Mcfly2140/status/2127170740906578395",
  "https://x.com/thereallgame/status/2127122759851671605",
  "https://x.com/KILLTOPARTY/status/2126679473864999320",
  "https://x.com/shedrinkswater/status/2126710020687757785",
  "https://x.com/Wordofwise_/status/2125708103437992389",
  "https://x.com/JoelWBerry/status/2131771370828623981",
  "https://x.com/sxhealth101/status/2131781132484296942",
  "https://x.com/sxhealth101/status/2131844817952927778",
  "https://x.com/ProsperThePhilo/status/2131319910156452085",
  "https://x.com/DavidzhuLife/status/2131316054869893294",
  "https://x.com/marriedmn/status/2131418739354566818",
  "https://x.com/k2evil/status/2131140927498424575",
  "https://x.com/Luoan_Sun/status/2130905727619551293",
  "https://x.com/CDTEliot/status/2130828896220373299",
  "https://x.com/BuzzMalx/status/2130631700380266700",
  "https://x.com/VibeMarketer_/status/2130307956373872722",
  "https://x.com/ryangrowthh/status/2128880064855204219",
  "https://x.com/thedankoe/status/2010751592346030461",
  "https://x.com/Tim_Denning/status/2128067965908345276",
  "https://x.com/Tim_Denning/status/2129151888004374882",
  "https://x.com/mscIzzz/status/2127138717294883261",
  "https://x.com/thedankoe/status/2125643815122002300",
  "https://x.com/navalarchive/status/2129274713507606745",
  "https://x.com/daraladje/status/2128936278398009513",
  "https://x.com/ZHUI0011/status/2131932117819113653",
  "https://x.com/_khusheyyy/status/2131812360629412105",
  "https://x.com/girisimcihisler/status/2131720734372200788",
  "https://x.com/adele_bloch/status/2131541493391470971",
  "https://x.com/incentivising/status/2129299036876202327",
  "https://x.com/MaxTorchbearer/status/2129367231419359239",
  "https://x.com/alexeixbt/status/2126090453678493739",
  "https://x.com/Tim_Denning/status/2130242284256133195",
  "https://x.com/MentalityOfMenX/status/2131443679021961673",
  "https://x.com/thedarshakrana/status/2128478875944624205",
  "https://x.com/incentivising/status/2130071373208752295",
  "https://x.com/shipranotes/status/2126755210010009951",
  "https://x.com/laki_0x/status/2131270740842529025",
  "https://x.com/TommiPedruzzi/status/2129564946023555164",
  "https://x.com/VibeMarketer_/status/2128855634582073563",
  "https://x.com/jawestenberg/status/2128612234675024177",
  "https://x.com/ItsMeBenChan/status/2128060101282132003",
  "https://x.com/Gaus450/status/2127803702505545855",
  "https://x.com/VibeMarketer_/status/2127767442130944446",
  "https://x.com/EXM7777/status/2127433452299673994",
  "https://x.com/HussainIbarra/status/2127428280307646572",
  "https://x.com/IanVanagas/status/2126969009102799343",
  "https://x.com/AIGuide_/status/2127222079712100678",
  "https://x.com/itsalexvacca/status/2127148686765703508",
  "https://x.com/AIGuide_/status/2126779183393120356",
  "https://x.com/ryangrowthh/status/2126379527676797437",
  "https://x.com/pundiranusha/status/2126224251875422365",
  "https://x.com/irabukht/status/2126389593712767106",
  "https://x.com/TheGeoMethod/status/2126028212925014063",
  "https://x.com/itsalexvacca/status/2125696384003371454",
  "https://x.com/ReadsWithOliver/status/2131026971316359523",
  "https://x.com/dcmvlt/status/2131476091609182256",
  "https://x.com/adrianowhoscale/status/2131419416491335871",
  "https://x.com/fiyalkin/status/2131290374643601557",
  "https://x.com/VibeMarketer_/status/2131097910951792700",
  "https://x.com/shipranotes/status/2129191559656874165",
  "https://x.com/WingsToTheSun/status/2129887738421776674",
  "https://x.com/quotesdaily100/status/2128200589758881882",
  "https://x.com/humanlore_/status/2129178722133533059",
  "https://x.com/ModernStoicsHQ/status/2127462896867393856",
  "https://x.com/Q9925912/status/2127604035922563511",
  "https://x.com/thatguylateef/status/2127665279995912604",
  "https://x.com/ShishiraReddy05/status/2125925661441478844",
  "https://x.com/thedarshakrana/status/2128841011384537298",
  "https://x.com/WorkSightHQ/status/2127744521714737259",
  "https://x.com/WorkSightHQ/status/2127322954983960875",
  "https://x.com/LoganTGott/status/2131426266070856146",
  "https://x.com/stanleybystan/status/2129939018041487545",
  "https://x.com/samuelbushii/status/2128508141612519484",
  "https://x.com/TheMentalist_0/status/2128473742166593813",
  "https://x.com/tuanle/status/2127094045239566601",
  "https://x.com/humanlore_/status/2126873795516403985",
  "https://x.com/thegreeeeat/status/2125673733285371909",
];

const UNIQUE_URLS = [...new Set(RAW_URLS.map(u => u.trim()))];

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

const ordered = await runPool(UNIQUE_URLS, 8, fetchOne);
const okCount = ordered.filter(r => r.status === 'ok').length;
const artCount = ordered.filter(r => r.is_article).length;
const failed = ordered.filter(r => r.status !== 'ok');

console.log(`Done! OK: ${okCount}/${ordered.length} | Articles: ${artCount} | Failed: ${failed.length}`);
for (const fl of failed) {
  console.log(`  FAILED: ${fl.url} -> ${fl.error}`);
}

const outPath = path.join(__dirname, 'raw_tweets.json');
fs.writeFileSync(outPath, JSON.stringify(ordered, null, 2), 'utf-8');
console.log(`Saved to ${outPath}`);
