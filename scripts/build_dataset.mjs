import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PILLARS } from './pillars_data.mjs';
import { ANNOTATIONS_PART_1 } from './annotations_part1.mjs';
import { ANNOTATIONS_PART_2 } from './annotations_part2.mjs';
import { TRANSLATIONS } from './translations.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const rawPath = path.join(__dirname, 'raw_tweets.json');
const rawTweets = JSON.parse(fs.readFileSync(rawPath, 'utf8'));

const ALL_ANNOTATIONS = { ...ANNOTATIONS_PART_1, ...ANNOTATIONS_PART_2 };

function estimateReadMinutes(raw) {
  const fullText = raw.is_article ? (raw.article?.full_text || '') : (raw.text || '');
  const words = fullText.trim().split(/\s+/).filter(Boolean).length;
  const charEstimate = Math.ceil(fullText.length / 600); // handles CJK text cleanly
  const mediaMins = (raw.media?.length || 0) >= 6 ? Math.ceil(raw.media.length / 4) : (raw.media?.length ? 1 : 0);
  const textMins = Math.max(Math.ceil(words / 220), charEstimate);
  return Math.max(1, textMins + (raw.is_article ? 0 : mediaMins));
}

function classifyFormat(raw) {
  if (raw.is_article) return 'Article';
  if ((raw.media?.length || 0) >= 2) return 'Visual Thread';
  if ((raw.media?.length || 0) === 1 && (raw.text || '').length < 220) return 'Visual Card';
  if ((raw.text || '').length >= 650) return 'Long Post';
  return 'Quick Insight';
}

const missing = [];
const items = rawTweets.map((raw, index) => {
  const ann = ALL_ANNOTATIONS[raw.id];
  if (!ann) {
    missing.push(raw.id);
    return null;
  }
  const format = classifyFormat(raw);
  const readMinutes = estimateReadMinutes(raw);
  const createdDate = raw.created_at ? new Date(raw.created_at) : null;
  const dateLabel = createdDate && !isNaN(createdDate.getTime())
    ? createdDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : '';

  return {
    id: raw.id,
    order: index + 1,
    url: raw.url,
    pillar: ann.pillar,
    subtheme: ann.subtheme,
    title: ann.title,
    thesis: ann.thesis,
    takeaways: ann.takeaways,
    action: ann.action,
    tags: ann.tags || [],
    lang: ann.lang || 'EN',
    format,
    readMinutes,
    author: {
      name: raw.author_name,
      handle: raw.author_handle,
      avatar: raw.author_avatar || '',
    },
    dateLabel,
    metrics: {
      likes: raw.likes || 0,
      bookmarks: raw.bookmarks || 0,
      views: raw.views || 0,
    },
    isArticle: Boolean(raw.is_article),
    articleTitle: raw.article?.title || '',
    articleCover: raw.article?.cover_image || '',
    bodyText: TRANSLATIONS[raw.id] || (raw.is_article ? (raw.article?.full_text || raw.text || '') : (raw.text || '')),
    originalBodyText: TRANSLATIONS[raw.id] ? (raw.is_article ? (raw.article?.full_text || raw.text || '') : (raw.text || '')) : '',
    media: raw.media || [],
    quote: raw.quote || null,
  };
}).filter(Boolean);

if (missing.length > 0) {
  console.error('MISSING ANNOTATIONS FOR IDS:', missing);
  process.exit(1);
}

// Validate every item's pillar and subtheme exist
const pillarMap = new Map(PILLARS.map(p => [p.id, p]));
for (const item of items) {
  const p = pillarMap.get(item.pillar);
  if (!p) {
    console.error(`Invalid pillar '${item.pillar}' on item ${item.id}`);
    process.exit(1);
  }
  if (!p.subthemes.includes(item.subtheme)) {
    console.error(`Invalid subtheme '${item.subtheme}' for pillar '${item.pillar}' on item ${item.id}`);
    process.exit(1);
  }
}

// Compute counts per pillar
const counts = {};
for (const item of items) {
  counts[item.pillar] = (counts[item.pillar] || 0) + 1;
}

const dataset = {
  meta: {
    title: "The Signal Archive",
    subtitle: "94 curated X essays, visual playbooks, and sharp insights—re-indexed from scratch for deep absorption.",
    generatedAt: new Date().toISOString(),
    totalItems: items.length,
    totalArticles: items.filter(i => i.isArticle).length,
    totalVisuals: items.filter(i => i.format === 'Visual Thread' || i.format === 'Visual Card').length,
    totalReadMinutes: items.reduce((acc, i) => acc + i.readMinutes, 0),
  },
  pillars: PILLARS,
  items,
};

const dataDir = path.join(rootDir, 'data');
fs.mkdirSync(dataDir, { recursive: true });
fs.writeFileSync(path.join(dataDir, 'curation.json'), JSON.stringify(dataset, null, 2), 'utf8');
fs.writeFileSync(
  path.join(dataDir, 'curation-data.js'),
  `// Auto-generated from data/curation.json for seamless local & server loading\nwindow.CURATION_DATA = ${JSON.stringify(dataset)};\n`,
  'utf8'
);

console.log('Successfully built dataset!');
console.log('Total items:', items.length);
console.log('By pillar:', counts);
console.log('Formats:', items.reduce((acc, i) => { acc[i.format] = (acc[i.format] || 0) + 1; return acc; }, {}));
