import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PILLARS } from './pillars_data.mjs';
import { ANNOTATIONS_PART_1 } from './annotations_part1.mjs';
import { ANNOTATIONS_PART_2 } from './annotations_part2.mjs';
import { TRANSLATIONS } from './translations.mjs';
import { ANNOTATIONS_PART_3 } from './annotations_part3.mjs';
import { TRANSLATIONS_2, QUOTE_TRANSLATIONS, LANG_OVERRIDES } from './translations_batch2.mjs';
import { BATCH1_CARD_UPDATES } from './batch1_card_notes.mjs';
import { PLACEMENT_MAP, PRIORITY_ORDER } from './reorganize_overrides.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const rawPath = path.join(__dirname, 'raw_tweets.json');
const rawTweets = JSON.parse(fs.readFileSync(rawPath, 'utf8'));

// Visual carousels: notes transcribed from the slides, placed into the taxonomy here
const VISUAL_NOTES = JSON.parse(fs.readFileSync(path.join(__dirname, 'visual_notes_batch2.json'), 'utf8'));
const VISUAL_PLACEMENT = {
  "2133274999683436719": ["growth-marketing", "Distribution & Audience Growth"],
  "2133014245248057541": ["learning-expression", "Accelerated Learning & Knowledge Systems"],
  "2132830542512943392": ["thinking-decisions", "Mental Models & First Principles"],
  "2132898484181418093": ["thinking-decisions", "Decision Rules & Prioritization"],
  "2132920452318364082": ["growth-marketing", "Offers, Sales & Customer Obsession"],
  "2132370951522107643": ["self-mastery", "Human Judgment & Curated Perspectives"],
  "2132113324573696160": ["thinking-decisions", "Decision Rules & Prioritization"],
  "2132106560063090806": ["thinking-decisions", "Mental Models & First Principles"],
  "2127673553977770177": ["self-mastery", "Identity & Radical Life Reset", "ZH"],
  "2131532018509078865": ["thinking-decisions", "Mental Models & First Principles"],
  "2125641382178234707": ["thinking-decisions", "Mental Models & First Principles"],
  "2117277625416581434": ["thinking-decisions", "Decision Rules & Prioritization"],
  "2125303050575479022": ["thinking-decisions", "Decision Rules & Prioritization"],
  "2125352761877274894": ["thinking-decisions", "Mental Models & First Principles"],
  "2125321543135944822": ["self-mastery", "Personal Standards, Focus & Serenity"],
  "2125312649969938818": ["growth-marketing", "Virality & Buyer Psychology"],
  "2124866195556094363": ["growth-marketing", "Offers, Sales & Customer Obsession"],
};
const VISUAL_ANNOTATIONS = Object.fromEntries(Object.entries(VISUAL_NOTES).map(([id, v]) => {
  const place = VISUAL_PLACEMENT[id];
  if (!place) throw new Error(`No placement for visual post ${id}`);
  return [id, { ...v, pillar: place[0], subtheme: place[1], lang: place[2] }];
}));

const ALL_TRANSLATIONS = { ...TRANSLATIONS, ...TRANSLATIONS_2 };
const ALL_ANNOTATIONS = { ...ANNOTATIONS_PART_1, ...ANNOTATIONS_PART_2, ...ANNOTATIONS_PART_3, ...VISUAL_ANNOTATIONS };

// Put "## Heading" lines on their own blocks so the reader renders them as headings
function normalizeNotes(text) {
  if (!text) return '';
  return text
    .replace(/\r/g, '')
    .replace(/^(#{2,3} .+)$/gm, '\n$1\n')
    .replace(/^#{3} /gm, '## ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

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
const unplaced = [];
const rawItems = rawTweets.map((raw) => {
  const baseAnn = ALL_ANNOTATIONS[raw.id];
  if (!baseAnn) {
    missing.push(raw.id);
    return null;
  }
  const cardPatch = BATCH1_CARD_UPDATES[raw.id] || {};
  const ann = { ...baseAnn, ...cardPatch };
  const placed = PLACEMENT_MAP[raw.id];
  if (!placed) unplaced.push(`${raw.id} (${ann.title})`);
  const pillar = placed ? placed[0] : ann.pillar;
  const subtheme = placed ? placed[1] : ann.subtheme;

  const format = classifyFormat(raw);
  const readMinutes = estimateReadMinutes(raw);
  const createdDate = raw.created_at ? new Date(raw.created_at) : null;
  const dateLabel = createdDate && !isNaN(createdDate.getTime())
    ? createdDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : '';

  return {
    id: raw.id,
    url: raw.url,
    pillar,
    subtheme,
    title: ann.title,
    thesis: ann.thesis,
    takeaways: ann.takeaways,
    action: ann.action,
    tags: (ann.tags || []).filter(t => !/-original$/.test(t)),
    lang: LANG_OVERRIDES[raw.id] || ann.lang || 'EN',
    slideNotes: normalizeNotes(ann.slideNotes || ''),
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
    bodyText: ALL_TRANSLATIONS[raw.id] || (raw.is_article ? (raw.article?.full_text || raw.text || '') : (raw.text || '')),
    originalBodyText: ALL_TRANSLATIONS[raw.id] ? (raw.is_article ? (raw.article?.full_text || raw.text || '') : (raw.text || '')) : '',
    media: raw.media || [],
    quote: raw.quote
      ? (QUOTE_TRANSLATIONS[raw.id] ? { ...raw.quote, text: QUOTE_TRANSLATIONS[raw.id], originalText: raw.quote.text } : raw.quote)
      : null,
  };
}).filter(Boolean);

if (missing.length > 0) {
  console.error('MISSING ANNOTATIONS FOR IDS:', missing);
  process.exit(1);
}
if (unplaced.length > 0) {
  console.error('UNPLACED ITEMS IN PLACEMENT_MAP:', unplaced);
  process.exit(1);
}

// Sort into the intentional progression arc: Pillar order -> Sub-theme order -> Explicit study sequence
const pillarIdxMap = new Map(PILLARS.map((p, i) => [p.id, i]));
const pillarMap = new Map(PILLARS.map(p => [p.id, p]));
const priorityIdxMap = new Map(PRIORITY_ORDER.map((id, i) => [id, i]));

const items = rawItems.sort((a, b) => {
  const pa = pillarIdxMap.get(a.pillar) ?? 99;
  const pb = pillarIdxMap.get(b.pillar) ?? 99;
  if (pa !== pb) return pa - pb;
  const p = pillarMap.get(a.pillar);
  const sa = p.subthemes.indexOf(a.subtheme);
  const sb = p.subthemes.indexOf(b.subtheme);
  if (sa !== sb) return sa - sb;
  const oa = priorityIdxMap.get(a.id) ?? 9999;
  const ob = priorityIdxMap.get(b.id) ?? 9999;
  return oa - ob;
}).map((item, idx) => ({ ...item, order: idx + 1 }));

// Validate every item's pillar and subtheme exist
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
    subtitle: `${items.length} curated X essays, visual playbooks, and sharp insights, re-indexed for deep absorption`,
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

// Guard: no untranslated CJK / Korean / Turkish-specific text left in what the reader shows by default
const foreign = /[\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7af\u011f\u015f\u0131\u0130]/;
const leftovers = items.filter(i => foreign.test(i.bodyText) || foreign.test(i.quote?.text || '') || foreign.test(i.slideNotes || ''));
if (leftovers.length) console.warn('WARNING untranslated text in:', leftovers.map(i => i.id));
console.log('Total items:', items.length);
console.log('By pillar:', counts);
console.log('Formats:', items.reduce((acc, i) => { acc[i.format] = (acc[i.format] || 0) + 1; return acc; }, {}));
