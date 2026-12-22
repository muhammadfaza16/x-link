(() => {
  const DATA = window.CURATION_DATA;
  const HOME_TWEETS = Array.isArray(window.HOME_TWEETS) ? window.HOME_TWEETS : [];
  if (!DATA || !Array.isArray(DATA.items)) {
    document.body.innerHTML = '<p style="padding:32px;font-family:sans-serif">Could not load archive data</p>';
    return;
  }

  const STORAGE_KEY = 'signal_archive_state_v1';
  const THEME_KEY = 'signal_archive_theme_v1';

  const pillarMap = new Map(DATA.pillars.map(p => [p.id, p]));
  const itemMap = new Map(DATA.items.map(i => [i.id, i]));
  const LANG_NAMES = { ZH: 'Chinese', TR: 'Turkish', JA: 'Japanese', KO: 'Korean', ES: 'Spanish', PT: 'Portuguese' };

  function loadUserState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          understood: parsed.understood || {},
          favorites: parsed.favorites || {},
          notes: parsed.notes || {},
          lastReadId: parsed.lastReadId || null,
        };
      }
    } catch (_) {}
    return { understood: {}, favorites: {}, notes: {}, lastReadId: null };
  }

  const userState = loadUserState();
  function saveUserState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(userState)); } catch (_) {}
  }

  const ui = {
    view: window.location.hash === '#library' ? 'library' : 'home', // 'home' | 'library'
    homeType: 'all',
    homeSearch: '',
    pillar: 'all',
    subtheme: 'all',
    quickView: null,
    search: '',
    format: 'all',
    status: 'all',
    author: 'all',
    tag: 'all',
    sort: 'curated',
    filteredIds: [],
    readerMode: 'overview', // 'overview' | 'synthesis' | 'entry'
    activeEntryId: null,
    railCollapsed: false,
    focusMode: false,
    activeSlideIdx: 0,
    lightboxSlides: [],
    lightboxIdx: 0,
    reviewDeck: [],
    reviewIdx: 0,
    reviewRevealed: false,
  };

  const el = {
    // Home view
    homeView: document.getElementById('homeView'),
    homeBrandBtn: document.getElementById('homeBrandBtn'),
    navHomeBtn: document.getElementById('navHomeBtn'),
    navLibraryBtn: document.getElementById('navLibraryBtn'),
    homeLibraryCount: document.getElementById('homeLibraryCount'),
    homeEyebrow: document.getElementById('homeEyebrow'),
    homeSpecimenSvgWrap: document.getElementById('homeSpecimenSvgWrap'),
    homePlateReadout: document.getElementById('homePlateReadout'),
    homePlateLegend: document.getElementById('homePlateLegend'),
    homeTotalLabel: document.getElementById('homeTotalLabel'),
    homeTypeTabs: document.getElementById('homeTypeTabs'),
    homeSearchInput: document.getElementById('homeSearchInput'),
    homeSearchKbd: document.getElementById('homeSearchKbd'),
    homeGrid: document.getElementById('homeGrid'),
    homeFooterLibraryBtn: document.getElementById('homeFooterLibraryBtn'),
    railHomeBtn: document.getElementById('railHomeBtn'),
    countHome: document.getElementById('count-home'),

    workspace: document.getElementById('workspace'),
    rail: document.getElementById('rail'),
    sidebarBackdrop: document.getElementById('sidebarBackdrop'),
    brandHomeBtn: document.getElementById('brandHomeBtn'),
    collapseRailBtn: document.getElementById('collapseRailBtn'),
    reopenRailBtn: document.getElementById('reopenRailBtn'),
    mobileBackBtn: document.getElementById('mobileBackBtn'),
    pillarNav: document.getElementById('pillarNav'),
    countAll: document.getElementById('count-all'),
    countUnread: document.getElementById('count-unread'),
    countFavorite: document.getElementById('count-favorite'),
    countNoted: document.getElementById('count-noted'),
    countArticles: document.getElementById('count-articles'),
    globalProgressText: document.getElementById('globalProgressText'),
    globalProgressFill: document.getElementById('globalProgressFill'),
    themeToggleBtn: document.getElementById('themeToggleBtn'),
    moreMenuBtn: document.getElementById('moreMenuBtn'),
    moreMenu: document.getElementById('moreMenu'),
    exportNotesBtn: document.getElementById('exportNotesBtn'),
    importNotesBtn: document.getElementById('importNotesBtn'),
    importFileInput: document.getElementById('importFileInput'),
    resetProgressBtn: document.getElementById('resetProgressBtn'),

    // Stream
    streamTitle: document.getElementById('streamTitle'),
    streamCount: document.getElementById('streamCount'),
    searchInput: document.getElementById('searchInput'),
    searchKbd: document.getElementById('searchKbd'),
    filterToggleBtn: document.getElementById('filterToggleBtn'),
    activeFilterDot: document.getElementById('activeFilterDot'),
    filterPopover: document.getElementById('filterPopover'),
    clearFiltersBtn: document.getElementById('clearFiltersBtn'),
    formatSelect: document.getElementById('formatSelect'),
    statusSelect: document.getElementById('statusSelect'),
    authorSelect: document.getElementById('authorSelect'),
    tagSelect: document.getElementById('tagSelect'),
    sortSelect: document.getElementById('sortSelect'),
    subthemeStrip: document.getElementById('subthemeStrip'),
    activeChips: document.getElementById('activeChips'),
    streamList: document.getElementById('streamList'),

    // Reader
    focusToggleBtn: document.getElementById('focusToggleBtn'),
    readerContext: document.getElementById('readerContext'),
    readerBarActions: document.getElementById('readerBarActions'),
    readerScroll: document.getElementById('readerScroll'),
    readerProgressBar: document.getElementById('readerProgressBar'),
    readerCanvas: document.getElementById('readerCanvas'),

    // Lightbox
    lightboxOverlay: document.getElementById('lightboxOverlay'),
    lightboxImg: document.getElementById('lightboxImg'),
    lightboxCaption: document.getElementById('lightboxCaption'),
    lightboxCloseBtn: document.getElementById('lightboxCloseBtn'),
    lightboxPrevBtn: document.getElementById('lightboxPrevBtn'),
    lightboxNextBtn: document.getElementById('lightboxNextBtn'),

    // Review
    reviewModeBtn: document.getElementById('reviewModeBtn'),
    reviewOverlay: document.getElementById('reviewOverlay'),
    reviewDeckSelect: document.getElementById('reviewDeckSelect'),
    reviewCounter: document.getElementById('reviewCounter'),
    reviewShuffleBtn: document.getElementById('reviewShuffleBtn'),
    reviewCloseBtn: document.getElementById('reviewCloseBtn'),
    reviewCard: document.getElementById('reviewCard'),
    reviewControls: document.getElementById('reviewControls'),

    toast: document.getElementById('toast'),
  };

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function catNo(order) { return `§ ${String(order).padStart(2, '0')}`; }

  let toastTimer = null;
  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.toast.hidden = true; }, 2200);
  }

  function isUnderstood(id) { return Boolean(userState.understood[id]); }
  function isFavorite(id) { return Boolean(userState.favorites[id]); }
  function hasNote(id) { return Boolean((userState.notes[id] || '').trim()); }

  function formatCount(n) {
    if (!n) return '';
    if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
    if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
    return String(n);
  }

  function formatProse(text) {
    if (!text) return '';
    const blocks = text.split(/\n\n+/).map(b => b.trim()).filter(Boolean);
    const out = [];
    let listType = null;

    const closeList = () => {
      if (listType) { out.push(`</${listType}>`); listType = null; }
    };

    const inlineFormat = (safeStr) =>
      safeStr
        .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer" style="color:var(--accent);word-break:break-all">$1</a>')
        .replace(/\*\*([^*]+?)\*\*/g, '<strong>$1</strong>');

    for (let i = 0; i < blocks.length; i++) {
      const block = blocks[i];
      const nextBlock = blocks[i + 1] || '';
      const isOrderedItem = /^1\.\s+/.test(block) && !block.includes('\n') && (listType === 'ol' || (/^1\.\s+/.test(nextBlock) && !nextBlock.includes('\n')));

      if (block.startsWith('## ')) {
        closeList();
        out.push(`<h2>${esc(block.slice(3))}</h2>`);
      } else if (block.startsWith('> ')) {
        closeList();
        out.push(`<blockquote>${inlineFormat(esc(block.slice(2)).replace(/\n/g, '<br>'))}</blockquote>`);
      } else if (/^[-•]\s+/.test(block)) {
        if (listType !== 'ul') { closeList(); out.push('<ul>'); listType = 'ul'; }
        const lines = block.split(/\n+/).map(l => l.replace(/^[-•]\s+/, '').trim()).filter(Boolean);
        for (const l of lines) out.push(`<li>${inlineFormat(esc(l))}</li>`);
      } else if (isOrderedItem) {
        if (listType !== 'ol') { closeList(); out.push('<ol>'); listType = 'ol'; }
        out.push(`<li>${inlineFormat(esc(block.replace(/^1\.\s+/, '')))}</li>`);
      } else {
        closeList();
        out.push(`<p>${inlineFormat(esc(block).replace(/\n/g, '<br>'))}</p>`);
      }
    }
    closeList();
    return out.join('');
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    try { localStorage.setItem(THEME_KEY, theme); } catch (_) {}
  }

  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') applyTheme(saved);
    else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) applyTheme('dark');
    else applyTheme('light');
  }

  function populateFilterSelects() {
    const authorCounts = new Map();
    const tagCounts = new Map();
    const formatCounts = new Map();

    for (const item of DATA.items) {
      authorCounts.set(item.author.handle, (authorCounts.get(item.author.handle) || 0) + 1);
      formatCounts.set(item.format, (formatCounts.get(item.format) || 0) + 1);
      for (const t of item.tags) tagCounts.set(t, (tagCounts.get(t) || 0) + 1);
    }

    const sortedAuthors = [...authorCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    el.authorSelect.innerHTML = '<option value="all">All authors</option>' +
      sortedAuthors.map(([h, c]) => `<option value="${esc(h)}">@${esc(h)} (${c})</option>`).join('');

    const sortedTags = [...tagCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    el.tagSelect.innerHTML = '<option value="all">All tags</option>' +
      sortedTags.map(([t, c]) => `<option value="${esc(t)}">#${esc(t)} (${c})</option>`).join('');

    [...el.formatSelect.options].forEach(opt => {
      if (opt.value !== 'all' && formatCounts.has(opt.value)) {
        opt.textContent = `${opt.textContent.replace(/\s*\(\d+\)$/, '')} (${formatCounts.get(opt.value)})`;
      }
    });

    const reviewAll = document.getElementById('reviewAllOption');
    if (reviewAll) reviewAll.textContent = `All ${DATA.items.length} entries`;
  }

  function getFilteredItems() {
    const q = ui.search.trim().toLowerCase();
    let list = DATA.items.filter(item => {
      if (ui.pillar !== 'all' && item.pillar !== ui.pillar) return false;
      if (ui.subtheme !== 'all' && item.subtheme !== ui.subtheme) return false;

      if (ui.quickView === 'favorite' && !isFavorite(item.id)) return false;
      if (ui.quickView === 'unread' && isUnderstood(item.id)) return false;
      if (ui.quickView === 'noted' && !hasNote(item.id)) return false;
      if (ui.quickView === 'articles' && !item.isArticle) return false;

      if (ui.format !== 'all' && item.format !== ui.format) return false;
      if (ui.status === 'unread' && isUnderstood(item.id)) return false;
      if (ui.status === 'understood' && !isUnderstood(item.id)) return false;
      if (ui.status === 'favorite' && !isFavorite(item.id)) return false;
      if (ui.status === 'noted' && !hasNote(item.id)) return false;
      if (ui.author !== 'all' && item.author.handle !== ui.author) return false;
      if (ui.tag !== 'all' && !item.tags.includes(ui.tag)) return false;

      if (q) {
        const hay = [
          catNo(item.order),
          item.title,
          item.thesis,
          item.takeaways.join(' '),
          item.action,
          item.author.name,
          item.author.handle,
          item.subtheme,
          item.tags.join(' '),
          item.bodyText.slice(0, 1400),
          item.slideNotes || '',
          userState.notes[item.id] || '',
        ].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (ui.sort === 'articles-first') {
      list = [...list].sort((a, b) => b.readMinutes - a.readMinutes || (b.isArticle ? 1 : 0) - (a.isArticle ? 1 : 0));
    } else if (ui.sort === 'quickest') {
      list = [...list].sort((a, b) => a.readMinutes - b.readMinutes);
    } else if (ui.sort === 'popular') {
      list = [...list].sort((a, b) => (b.metrics.likes || 0) - (a.metrics.likes || 0));
    }

    return list;
  }

  function hasSecondaryFilters() {
    return ui.format !== 'all' || ui.status !== 'all' || ui.author !== 'all' || ui.tag !== 'all' || ui.sort !== 'curated';
  }

  // ---------- Editorial SVG Illustrations (Man-Made Archival Plates) ----------
  const EMPTY_GLYPH_SVG = `
    <svg class="empty-glyph" width="52" height="38" viewBox="0 0 52 38" fill="none" aria-hidden="true">
      <rect x="7" y="4" width="38" height="30" rx="2.5" stroke="currentColor" stroke-width="1" stroke-dasharray="3 2.5" opacity="0.6"/>
      <rect x="12" y="9" width="28" height="20" rx="1.5" stroke="currentColor" stroke-width="1"/>
      <line x1="17" y1="16" x2="35" y2="16" stroke="currentColor" stroke-width="1" opacity="0.5"/>
      <line x1="17" y1="22" x2="29" y2="22" stroke="currentColor" stroke-width="1" opacity="0.5"/>
      <circle cx="38" cy="11" r="3" fill="var(--accent)"/>
    </svg>
  `;

  function buildHomeSpecimenSvg(matchIds) {
    const cols = 14;
    const cell = 24;
    const padX = 12;
    const padY = 10;
    const rows = Math.ceil(HOME_TWEETS.length / cols);
    const w = padX * 2 + cols * cell;
    const h = padY * 2 + rows * cell;

    // Quiet architectural registration grid
    const gridLines = [];
    for (let c = 0; c <= cols; c += 7) {
      const x = padX + c * cell;
      gridLines.push(`<line x1="${x}" y1="${padY - 4}" x2="${x}" y2="${h - padY + 4}" stroke="var(--border)" stroke-width="0.75" stroke-dasharray="2 2"/>`);
    }
    gridLines.push(`<line x1="${padX - 4}" y1="${padY}" x2="${w - padX + 4}" y2="${padY}" stroke="var(--border)" stroke-width="0.75"/>`);
    gridLines.push(`<line x1="${padX - 4}" y1="${h - padY}" x2="${w - padX + 4}" y2="${h - padY}" stroke="var(--border)" stroke-width="0.75"/>`);

    const cells = HOME_TWEETS.map((item, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cx = padX + col * cell + cell / 2;
      const cy = padY + row * cell + cell / 2;
      const active = matchIds.has(item.id);
      const num = String(idx + 1).padStart(2, '0');

      let mark = '';
      if (item.type === 'article') {
        mark = `<rect x="${cx - 5.5}" y="${cy - 5.5}" width="11" height="11" rx="1.8" fill="var(--accent)"/>`;
      } else if (item.type === 'thread') {
        mark = `<rect x="${cx - 5.5}" y="${cy - 5.5}" width="11" height="11" rx="1.8" fill="none" stroke="var(--ink)" stroke-width="1.35"/><rect x="${cx - 2.3}" y="${cy - 2.3}" width="4.6" height="4.6" rx="0.6" fill="var(--ink)"/>`;
      } else {
        mark = `<circle cx="${cx}" cy="${cy}" r="4.2" fill="var(--ink)"/>`;
      }

      return `
        <g class="specimen-cell ${active ? '' : 'is-dim'}" data-specimen-idx="${idx}" data-specimen-url="${esc(item.url)}" tabindex="0" role="button" aria-label="${num} ${esc(item.title)} by @${esc(item.handle)}">
          <rect class="specimen-hit-ring" x="${cx - 9.5}" y="${cy - 9.5}" width="19" height="19" rx="3"/>
          <rect x="${cx - 11}" y="${cy - 11}" width="22" height="22" fill="transparent"/>
          ${mark}
        </g>
      `;
    }).join('');

    return `<svg class="specimen-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="98 curated posts plotted as 54 articles, 9 threads, and 35 tweets">${gridLines.join('')}${cells}</svg>`;
  }

  function renderHomeSpecimenPlate(matches) {
    if (!el.homeSpecimenSvgWrap) return;
    const matchIds = new Set(matches.map(m => m.item.id));
    el.homeSpecimenSvgWrap.innerHTML = buildHomeSpecimenSvg(matchIds);

    const counts = { article: 0, thread: 0, tweet: 0 };
    for (const t of HOME_TWEETS) counts[t.type] = (counts[t.type] || 0) + 1;

    el.homePlateLegend.innerHTML = `
      <button class="plate-legend-btn ${ui.homeType === 'article' ? 'active' : ''}" type="button" data-plate-filter="article"><span class="glyph-article"></span><span>${counts.article} Articles</span></button>
      <button class="plate-legend-btn ${ui.homeType === 'thread' ? 'active' : ''}" type="button" data-plate-filter="thread"><span class="glyph-thread"></span><span>${counts.thread} Threads</span></button>
      <button class="plate-legend-btn ${ui.homeType === 'tweet' ? 'active' : ''}" type="button" data-plate-filter="tweet"><span class="glyph-tweet"></span><span>${counts.tweet} Tweets</span></button>
    `;
  }

  function buildArchiveDialSvg() {
    const cx = 100, cy = 100, r = 72, rProg = 84;
    const total = DATA.items.length || 1;
    const gapDeg = 4;
    let angle = -90;

    const pt = (rad, deg) => {
      const a = (deg * Math.PI) / 180;
      return [+(cx + rad * Math.cos(a)).toFixed(2), +(cy + rad * Math.sin(a)).toFixed(2)];
    };

    const arcPath = (rad, startDeg, endDeg) => {
      const [x1, y1] = pt(rad, startDeg);
      const [x2, y2] = pt(rad, endDeg);
      const large = endDeg - startDeg > 180 ? 1 : 0;
      return `M ${x1} ${y1} A ${rad} ${rad} 0 ${large} 1 ${x2} ${y2}`;
    };

    const arcs = [];
    const ticks = [];
    for (const p of DATA.pillars) {
      const items = DATA.items.filter(i => i.pillar === p.id);
      const done = items.filter(i => isUnderstood(i.id)).length;
      const sweep = (items.length / total) * 360;
      const start = angle + gapDeg / 2;
      const end = angle + sweep - gapDeg / 2;

      const [tx1, ty1] = pt(r - 12, angle);
      const [tx2, ty2] = pt(r - 7, angle);
      ticks.push(`<line x1="${tx1}" y1="${ty1}" x2="${tx2}" y2="${ty2}" stroke="var(--border-strong)" stroke-width="0.9"/>`);

      arcs.push(`<path class="dial-arc" d="${arcPath(r, start, end)}" fill="none" stroke="${esc(p.accent)}" stroke-width="11" stroke-linecap="butt" data-jump-pillar="${esc(p.id)}" data-dial-name="${esc(p.shortName)}" data-dial-count="${items.length}" data-dial-done="${done}" tabindex="0" role="button" aria-label="${esc(p.shortName)}: ${items.length} entries, ${done} understood"/>`);

      if (done > 0) {
        const pEnd = start + (done / items.length) * (end - start);
        arcs.push(`<path d="${arcPath(rProg, start, pEnd)}" fill="none" stroke="${esc(p.accent)}" stroke-width="2.5" stroke-linecap="round"/>`);
      }

      angle += sweep;
    }

    return `
      <svg class="archive-dial-svg" viewBox="0 0 200 200" role="img" aria-label="Archive dial across ${DATA.pillars.length} disciplines totaling ${total} entries">
        <circle cx="100" cy="100" r="84" fill="none" stroke="var(--border)" stroke-width="1" stroke-dasharray="2 3"/>
        <circle cx="100" cy="100" r="56" fill="none" stroke="var(--border)" stroke-width="0.8"/>
        <line x1="94" y1="100" x2="106" y2="100" stroke="var(--border)" stroke-width="0.7" opacity="0.6"/>
        <line x1="100" y1="94" x2="100" y2="106" stroke="var(--border)" stroke-width="0.7" opacity="0.6"/>
        ${ticks.join('')}
        ${arcs.join('')}
        <text id="dialCenterNum" x="100" y="99" text-anchor="middle" fill="var(--ink)" style="font-family:var(--font-serif);font-size:32px;font-weight:300;letter-spacing:-0.02em">${total}</text>
        <text id="dialCenterLabel" x="100" y="116" text-anchor="middle" fill="var(--ink-muted)" style="font-family:var(--font-mono);font-size:8.5px;letter-spacing:0.12em">ENTRIES · 7 ARCS</text>
      </svg>
    `;
  }

  function buildChapterDiagram(pillarId) {
    const plates = {
      'self-mastery': {
        fig: 'FIG. 03',
        label: 'Identity loop',
        svg: `<svg viewBox="0 0 144 104" fill="none" aria-hidden="true">
          <circle cx="72" cy="52" r="28" stroke="var(--border-strong)" stroke-width="1" stroke-dasharray="3 2.5"/>
          <path d="M72 24 A28 28 0 0 1 100 52" stroke="var(--pillar-accent)" stroke-width="1.8" stroke-linecap="round"/>
          <path d="M100 52 A28 28 0 0 1 72 80" stroke="var(--ink)" stroke-width="1.2" stroke-linecap="round"/>
          <circle cx="72" cy="24" r="3.5" fill="var(--pillar-accent)"/>
          <circle cx="100" cy="52" r="3.2" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.3"/>
          <circle cx="72" cy="80" r="3.2" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.3"/>
          <circle cx="44" cy="52" r="3.2" fill="var(--surface)" stroke="var(--border-strong)" stroke-width="1.3"/>
          <text x="72" y="13" text-anchor="middle" fill="var(--ink-muted)" style="font-family:var(--font-mono);font-size:6.5px;letter-spacing:0.08em">VISION</text>
          <text x="110" y="54" fill="var(--ink-muted)" style="font-family:var(--font-mono);font-size:6.5px;letter-spacing:0.06em">ACT</text>
          <text x="72" y="95" text-anchor="middle" fill="var(--ink-muted)" style="font-family:var(--font-mono);font-size:6.5px;letter-spacing:0.08em">FEEDBACK</text>
          <text x="34" y="54" text-anchor="end" fill="var(--ink-muted)" style="font-family:var(--font-mono);font-size:6.5px;letter-spacing:0.06em">SELF</text>
        </svg>`,
      },
      'thinking-decisions': {
        fig: 'FIG. 04',
        label: 'Asymmetry 2×2',
        svg: `<svg viewBox="0 0 144 96" fill="none" aria-hidden="true">
          <rect x="26" y="14" width="92" height="68" stroke="var(--border-strong)" stroke-width="1"/>
          <line x1="72" y1="14" x2="72" y2="82" stroke="var(--border-strong)" stroke-width="1"/>
          <line x1="26" y1="48" x2="118" y2="48" stroke="var(--border-strong)" stroke-width="1"/>
          <rect x="72" y="14" width="46" height="34" fill="var(--pillar-accent)" fill-opacity="0.16"/>
          <circle cx="95" cy="31" r="4" fill="var(--pillar-accent)"/>
          <circle cx="49" cy="65" r="2.5" fill="var(--ink-muted)" opacity="0.5"/>
          <circle cx="49" cy="31" r="2.5" fill="var(--ink)" opacity="0.7"/>
          <circle cx="95" cy="65" r="2.5" fill="var(--ink)" opacity="0.4"/>
          <line x1="20" y1="82" x2="124" y2="82" stroke="var(--ink-muted)" stroke-width="0.75"/>
          <text x="118" y="91" text-anchor="end" fill="var(--ink-muted)" style="font-family:var(--font-mono);font-size:6.5px;letter-spacing:0.08em">UPSIDE →</text>
          <text x="20" y="21" text-anchor="end" fill="var(--ink-muted)" style="font-family:var(--font-mono);font-size:6.5px">↑</text>
        </svg>`,
      },
      'learning-expression': {
        fig: 'FIG. 05',
        label: 'Compression',
        svg: `<svg viewBox="0 0 144 96" fill="none" aria-hidden="true">
          <path d="M18 18 L66 42 M18 33 L66 45 M18 48 L66 48 M18 63 L66 51 M18 78 L66 54" stroke="var(--border-strong)" stroke-width="1"/>
          <circle cx="18" cy="18" r="2" fill="var(--ink-muted)"/>
          <circle cx="18" cy="33" r="2" fill="var(--ink-muted)"/>
          <circle cx="18" cy="48" r="2" fill="var(--ink-muted)"/>
          <circle cx="18" cy="63" r="2" fill="var(--ink-muted)"/>
          <circle cx="18" cy="78" r="2" fill="var(--ink-muted)"/>
          <rect x="66" y="34" width="24" height="28" rx="3" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.2"/>
          <line x1="72" y1="43" x2="84" y2="43" stroke="var(--ink)" stroke-width="1"/>
          <line x1="72" y1="48" x2="84" y2="48" stroke="var(--pillar-accent)" stroke-width="1.5"/>
          <line x1="72" y1="53" x2="80" y2="53" stroke="var(--ink-muted)" stroke-width="1"/>
          <line x1="90" y1="48" x2="124" y2="48" stroke="var(--pillar-accent)" stroke-width="2" stroke-linecap="round"/>
          <circle cx="126" cy="48" r="3.5" fill="var(--pillar-accent)"/>
        </svg>`,
      },
      'power-strategy': {
        fig: 'FIG. 06',
        label: 'Payoff grid',
        svg: `<svg viewBox="0 0 144 96" fill="none" aria-hidden="true">
          <g stroke="var(--border-strong)" stroke-width="0.9">
            <rect x="33" y="12" width="26" height="24"/>
            <rect x="59" y="12" width="26" height="24"/>
            <rect x="85" y="12" width="26" height="24"/>
            <rect x="33" y="36" width="26" height="24"/>
            <rect x="59" y="36" width="26" height="24" fill="var(--pillar-accent)" fill-opacity="0.16" stroke="var(--pillar-accent)"/>
            <rect x="85" y="36" width="26" height="24"/>
            <rect x="33" y="60" width="26" height="24"/>
            <rect x="59" y="60" width="26" height="24"/>
            <rect x="85" y="60" width="26" height="24"/>
          </g>
          <path d="M33 84 L111 12" stroke="var(--ink-muted)" stroke-width="0.9" stroke-dasharray="2.5 2.5"/>
          <circle cx="72" cy="48" r="4.5" fill="var(--pillar-accent)"/>
          <circle cx="46" cy="24" r="2" fill="var(--ink)"/>
          <circle cx="98" cy="72" r="2" fill="var(--ink)"/>
        </svg>`,
      },
      'relationships': {
        fig: 'FIG. 07',
        label: 'Polarity axis',
        svg: `<svg viewBox="0 0 144 96" fill="none" aria-hidden="true">
          <line x1="72" y1="10" x2="72" y2="86" stroke="var(--border-strong)" stroke-width="1" stroke-dasharray="3 2.5"/>
          <circle cx="45" cy="48" r="23" stroke="var(--ink)" stroke-width="1.15"/>
          <circle cx="45" cy="48" r="4" fill="var(--ink)"/>
          <circle cx="99" cy="48" r="23" stroke="var(--pillar-accent)" stroke-width="1.35"/>
          <circle cx="99" cy="48" r="4" fill="var(--pillar-accent)"/>
          <line x1="49" y1="48" x2="95" y2="48" stroke="var(--ink-muted)" stroke-width="0.9"/>
          <circle cx="72" cy="48" r="2.2" fill="var(--surface)" stroke="var(--ink)" stroke-width="1"/>
        </svg>`,
      },
      'wealth-leverage': {
        fig: 'FIG. 08',
        label: 'Leverage curve',
        svg: `<svg viewBox="0 0 144 96" fill="none" aria-hidden="true">
          <line x1="20" y1="78" x2="124" y2="78" stroke="var(--border-strong)" stroke-width="1"/>
          <line x1="20" y1="14" x2="20" y2="78" stroke="var(--border-strong)" stroke-width="1"/>
          <line x1="20" y1="78" x2="118" y2="54" stroke="var(--ink-muted)" stroke-width="1.1" stroke-dasharray="3 2.5"/>
          <path d="M20 78 C 58 76, 86 64, 118 16" stroke="var(--pillar-accent)" stroke-width="2" stroke-linecap="round"/>
          <circle cx="118" cy="16" r="3.5" fill="var(--pillar-accent)"/>
          <text x="116" y="49" text-anchor="end" fill="var(--ink-muted)" style="font-family:var(--font-mono);font-size:6px;letter-spacing:0.06em">TIME</text>
          <text x="108" y="20" text-anchor="end" fill="var(--pillar-accent)" style="font-family:var(--font-mono);font-size:6px;letter-spacing:0.06em">LEVERAGE</text>
        </svg>`,
      },
      'growth-marketing': {
        fig: 'FIG. 09',
        label: 'Signal flywheel',
        svg: `<svg viewBox="0 0 144 96" fill="none" aria-hidden="true">
          <rect x="20" y="64" width="18" height="14" rx="1.5" fill="var(--border-strong)"/>
          <rect x="44" y="52" width="18" height="26" rx="1.5" fill="var(--ink-muted)" opacity="0.65"/>
          <rect x="68" y="38" width="18" height="40" rx="1.5" fill="var(--ink)" opacity="0.82"/>
          <rect x="92" y="20" width="18" height="58" rx="1.5" fill="var(--pillar-accent)"/>
          <path d="M24 58 C 46 50, 74 36, 108 14" stroke="var(--ink)" stroke-width="1.1" stroke-dasharray="2.5 2"/>
          <circle cx="122" cy="24" r="8" stroke="var(--pillar-accent)" stroke-width="1.2"/>
          <circle cx="122" cy="24" r="2.5" fill="var(--pillar-accent)"/>
          <line x1="16" y1="78" x2="128" y2="78" stroke="var(--border-strong)" stroke-width="1"/>
        </svg>`,
      },
    };
    const p = plates[pillarId];
    if (!p) return '';
    return `<figure class="chapter-plate">${p.svg}<figcaption><span>${p.fig}</span><span>${p.label}</span></figcaption></figure>`;
  }

  // ---------- HOME VIEW: Category-Free Curated Wall ----------
  function getFilteredHomeTweets() {
    const q = ui.homeSearch.trim().toLowerCase();
    return HOME_TWEETS
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => {
        if (ui.homeType !== 'all' && item.type !== ui.homeType) return false;
        if (q) {
          const hay = `${item.title} ${item.text} ${item.author} @${item.handle} ${item.type}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }

  function renderHome() {
    const total = HOME_TWEETS.length;
    el.homeLibraryCount.textContent = DATA.items.length;
    el.countHome.textContent = total;
    el.homeEyebrow.textContent = `${total} curated posts · Unbounded by category`;

    const matches = getFilteredHomeTweets();
    el.homeTotalLabel.textContent = matches.length === total
      ? `${total} posts`
      : `${matches.length} of ${total} posts`;

    renderHomeSpecimenPlate(matches);

    el.homeTypeTabs.querySelectorAll('[data-home-type]').forEach(btn => {
      const active = btn.dataset.homeType === ui.homeType;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    if (matches.length === 0) {
      el.homeGrid.innerHTML = `
        <div class="home-empty">
          ${EMPTY_GLYPH_SVG}
          <p style="margin:0 0 12px">No posts match this search</p>
          <button class="btn-secondary btn-compact" id="homeResetBtn">Reset</button>
        </div>
      `;
      return;
    }

    el.homeGrid.innerHTML = matches.map(({ item, idx }) => {
      const typeLabel = item.type.toUpperCase();
      const isArticle = item.type === 'article';
      const num = String(idx + 1).padStart(2, '0');
      return `
        <article class="home-card">
          <a class="home-card-stretched" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(item.title)} by ${esc(item.author)} on X"></a>
          <div class="home-card-head">
            <span class="home-card-type ${isArticle ? 'is-article' : ''}">${typeLabel}</span>
            <div class="home-card-actions">
              <button class="home-card-btn" type="button" data-copy-url="${esc(item.url)}" title="Copy link" aria-label="Copy link to post">
                <svg width="13.5" height="13.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
              </button>
              <a class="home-card-btn" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer" title="Open on X" aria-label="Open on X">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg>
              </a>
            </div>
          </div>
          <h2 class="home-card-title">${esc(item.title)}</h2>
          <p class="home-card-text">${esc(item.text)}</p>
          <div class="home-card-foot">
            <div class="home-card-author"><strong>${esc(item.author)}</strong><span>@${esc(item.handle)}</span></div>
            <span class="home-card-index">${num}</span>
          </div>
        </article>
      `;
    }).join('');
  }

  function setAppView(view, updateHash = true) {
    ui.view = view === 'library' ? 'library' : 'home';
    const isHome = ui.view === 'home';
    el.homeView.hidden = !isHome;
    el.workspace.hidden = isHome;
    closePopovers();
    closeMobileRail();
    if (updateHash) {
      const targetHash = isHome ? '#home' : '#library';
      if (window.location.hash !== targetHash) {
        history.replaceState(null, '', targetHash);
      }
    }
    if (isHome) renderHome();
    else renderAll();
  }

  // ---------- PANE 1: Render Sidebar ----------
  function renderRail() {
    const total = DATA.items.length;
    const absorbed = DATA.items.filter(i => isUnderstood(i.id)).length;
    const favCount = DATA.items.filter(i => isFavorite(i.id)).length;
    const notedCount = DATA.items.filter(i => hasNote(i.id)).length;
    const unreadCount = total - absorbed;

    el.countAll.textContent = total;
    el.countUnread.textContent = unreadCount;
    el.countFavorite.textContent = favCount;
    el.countNoted.textContent = notedCount;
    el.countArticles.textContent = DATA.meta.totalArticles;

    el.globalProgressText.textContent = `${absorbed} / ${total} read`;
    el.globalProgressFill.style.transform = `scaleX(${total ? absorbed / total : 0})`;

    document.querySelectorAll('.rail .nav-row[data-scope="all"]').forEach(btn => {
      btn.classList.toggle('active', ui.pillar === 'all' && !ui.quickView);
    });
    document.querySelectorAll('.rail .nav-row[data-quick]').forEach(btn => {
      btn.classList.toggle('active', ui.quickView === btn.dataset.quick);
    });

    el.pillarNav.innerHTML = DATA.pillars.map(p => {
      const count = DATA.items.filter(i => i.pillar === p.id).length;
      const active = ui.pillar === p.id && !ui.quickView;
      return `
        <button class="nav-row ${active ? 'active' : ''}" data-pillar="${esc(p.id)}">
          <span class="nav-left">
            <span class="nav-icon"><span class="pillar-dot" style="background:${esc(p.accent)}"></span></span>
            <span class="nav-label">${esc(p.shortName)}</span>
          </span>
          <span class="nav-count">${count}</span>
        </button>
      `;
    }).join('');
  }

  function getRelatedItems(item, limit = 3) {
    const tagSet = new Set(item.tags || []);
    return DATA.items
      .filter(other => other.id !== item.id)
      .map(other => {
        let score = 0;
        if (other.subtheme === item.subtheme) score += 3;
        else if (other.pillar === item.pillar) score += 1;
        for (const t of other.tags || []) {
          if (tagSet.has(t)) score += 2;
        }
        return { other, score };
      })
      .filter(x => x.score >= 3)
      .sort((a, b) => b.score - a.score || Math.abs(a.other.order - item.order) - Math.abs(b.other.order - item.order))
      .slice(0, limit)
      .map(x => x.other);
  }

  function updateSubthemeOverflow() {
    const strip = el.subthemeStrip;
    if (!strip || strip.hidden) return;
    const hasRight = strip.scrollWidth - strip.clientWidth - strip.scrollLeft > 4;
    strip.classList.toggle('has-overflow-right', hasRight);
  }

  function closePopovers() {
    el.moreMenu.hidden = true;
    el.moreMenuBtn.setAttribute('aria-expanded', 'false');
    el.filterPopover.hidden = true;
    el.filterToggleBtn.setAttribute('aria-expanded', 'false');
    el.filterToggleBtn.classList.remove('active');
  }

  // ---------- PANE 2: Render Airy 2-Line Stream ----------
  function renderStream(items) {
    ui.filteredIds = items.map(i => i.id);

    if (ui.quickView) {
      const names = { unread: 'Unread', favorite: 'Favorites', noted: 'Notes', articles: 'Long articles' };
      el.streamTitle.textContent = names[ui.quickView] || 'Entries';
    } else if (ui.pillar !== 'all') {
      el.streamTitle.textContent = pillarMap.get(ui.pillar)?.shortName || 'Discipline';
    } else {
      el.streamTitle.textContent = 'All entries';
    }
    el.streamCount.textContent = items.length;
    el.activeFilterDot.hidden = !hasSecondaryFilters();

    if (ui.pillar !== 'all' && !ui.quickView) {
      const p = pillarMap.get(ui.pillar);
      el.subthemeStrip.hidden = false;
      const prevScroll = el.subthemeStrip.scrollLeft;
      el.subthemeStrip.innerHTML = `
        <button class="sub-tab ${ui.subtheme === 'all' ? 'active' : ''}" data-subtheme="all">All</button>
        ${p.subthemes.map(st => `<button class="sub-tab ${ui.subtheme === st ? 'active' : ''}" data-subtheme="${esc(st)}">${esc(st)}</button>`).join('')}
      `;
      el.subthemeStrip.scrollLeft = prevScroll;
      requestAnimationFrame(updateSubthemeOverflow);
    } else {
      el.subthemeStrip.hidden = true;
      el.subthemeStrip.classList.remove('has-overflow-right');
      el.subthemeStrip.innerHTML = '';
    }

    const chips = [];
    if (ui.format !== 'all') chips.push(ui.format);
    if (ui.status !== 'all') chips.push(ui.status);
    if (ui.author !== 'all') chips.push(`@${ui.author}`);
    if (ui.tag !== 'all') chips.push(`#${ui.tag}`);
    if (ui.sort !== 'curated') chips.push(ui.sort);
    if (chips.length) {
      el.activeChips.hidden = false;
      el.activeChips.innerHTML = chips.map(c => `<span class="active-chip">${esc(c)}</span>`).join('') +
        '<button class="btn-link-sm" id="inlineResetFilters">Clear</button>';
    } else {
      el.activeChips.hidden = true;
      el.activeChips.innerHTML = '';
    }

    let chapterPinHtml = '';
    if (ui.pillar !== 'all' && !ui.quickView) {
      const p = pillarMap.get(ui.pillar);
      const isSelected = ui.readerMode === 'synthesis';
      chapterPinHtml = `
        <button class="stream-chapter-row ${isSelected ? 'selected' : ''}" id="openSynthesisRow">
          <span class="stream-chapter-left">
            <span class="pillar-dot" style="background:${esc(p.accent)}"></span>
            <span class="stream-chapter-label">Chapter synthesis</span>
          </span>
          <span class="mono-meta">Overview</span>
        </button>
      `;
    }

    if (items.length === 0) {
      const scopedSearch = ui.search.trim() && (ui.pillar !== 'all' || ui.quickView);
      el.streamList.innerHTML = chapterPinHtml + `
        <div class="stream-empty">
          ${EMPTY_GLYPH_SVG}
          <p style="margin:0 0 12px">No entries match this filter</p>
          <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
            ${scopedSearch ? `<button class="btn-primary btn-compact" id="streamSearchAllBtn">Search all ${DATA.items.length}</button>` : ''}
            <button class="btn-secondary btn-compact" id="streamEmptyReset">Reset</button>
          </div>
        </div>
      `;
      return;
    }

    let lastGroup = '';
    const showGroupDividers = ui.sort === 'curated' && !ui.search.trim();
    el.streamList.innerHTML = chapterPinHtml + items.map(item => {
      const p = pillarMap.get(item.pillar);
      const selected = ui.readerMode === 'entry' && ui.activeEntryId === item.id;
      const understood = isUnderstood(item.id);
      const fav = isFavorite(item.id);
      const noted = hasNote(item.id);
      const slideCount = (item.media || []).filter(m => m.url).length;
      const fmtBadge = item.isArticle
        ? '<span class="format-article">Article</span>'
        : (item.format === 'Visual Thread' && slideCount > 1 ? `<span>${slideCount}p</span>` : '');

      let dividerHtml = '';
      if (showGroupDividers) {
        const groupKey = ui.pillar === 'all' ? p.shortName : item.subtheme;
        if (groupKey !== lastGroup && !(ui.pillar !== 'all' && ui.subtheme !== 'all')) {
          lastGroup = groupKey;
          const dotHtml = ui.pillar === 'all' ? `<span class="pillar-dot" style="background:${esc(p.accent)}"></span>` : '';
          dividerHtml = `<div class="stream-group-divider">${dotHtml}<span>${esc(groupKey)}</span></div>`;
        }
      }

      return `${dividerHtml}
        <button class="stream-item ${selected ? 'selected' : ''} ${understood ? 'is-understood' : ''}" data-entry-id="${esc(item.id)}" role="option" aria-selected="${selected}">
          <div class="stream-item-title">${esc(item.title)}</div>
          <div class="stream-item-meta">
            <span class="stream-item-meta-left">
              <span>${catNo(item.order)}</span>
              ${ui.pillar === 'all' ? `<span class="pillar-dot" style="background:${esc(p.accent)}"></span>` : ''}
              <span class="stream-item-author">@${esc(item.author.handle)}</span>
            </span>
            <span class="stream-item-meta-right">
              ${noted ? '<span class="state-mark-note" title="Has note"></span>' : ''}
              ${fav ? '<span class="state-mark-fav" title="Favorited">★</span>' : ''}
              ${understood ? '<span class="state-mark-ok" title="Understood">✓</span>' : ''}
              ${fmtBadge}
              <span>${item.readMinutes}m</span>
            </span>
          </div>
        </button>
      `;
    }).join('');
  }

  // ---------- PANE 3: Render Reading Room ----------
  function renderReaderPane() {
    el.readerScroll.scrollTop = 0;
    el.readerProgressBar.style.transform = 'scaleX(0)';
    el.focusToggleBtn.classList.toggle('active', ui.focusMode);

    if (ui.readerMode === 'entry' && ui.activeEntryId && itemMap.has(ui.activeEntryId)) {
      renderEntryView(itemMap.get(ui.activeEntryId));
    } else if (ui.readerMode === 'synthesis' && ui.pillar !== 'all') {
      renderSynthesisView(pillarMap.get(ui.pillar));
    } else {
      renderOverviewView();
    }
  }

  function renderOverviewView() {
    const total = DATA.items.length;
    const absorbed = DATA.items.filter(i => isUnderstood(i.id)).length;
    el.readerContext.textContent = `Archive overview · ${total} entries`;
    el.readerBarActions.innerHTML = '';

    const pickupItem = (userState.lastReadId && itemMap.get(userState.lastReadId))
      || DATA.items.find(i => !isUnderstood(i.id) && i.isArticle)
      || DATA.items[0];
    const pickupPillar = pillarMap.get(pickupItem.pillar);
    const pickupLabel = userState.lastReadId && itemMap.get(userState.lastReadId) ? 'Continue reading' : 'Recommended next read';

    const segmentsHtml = DATA.pillars.map(p => {
      const count = DATA.items.filter(i => i.pillar === p.id).length;
      const pct = ((count / total) * 100).toFixed(2);
      return `<button class="spectrum-seg" style="width:${pct}%;background:${esc(p.accent)}" data-jump-pillar="${esc(p.id)}" title="${esc(p.shortName)}: ${count} entries"></button>`;
    }).join('');

    const legendHtml = DATA.pillars.map(p => {
      const items = DATA.items.filter(i => i.pillar === p.id);
      const done = items.filter(i => isUnderstood(i.id)).length;
      return `
        <button class="legend-row" data-jump-pillar="${esc(p.id)}">
          <span class="legend-left">
            <span class="pillar-dot" style="background:${esc(p.accent)}"></span>
            <span class="legend-name">${esc(p.shortName)}</span>
          </span>
          <span class="mono-meta">${done}/${items.length}</span>
        </button>
      `;
    }).join('');

    el.readerCanvas.innerHTML = `
      <div class="frontispiece">
        <div class="frontispiece-hero">
          <div>
            <div class="frontispiece-eyebrow">${total} entries · ${DATA.meta.totalArticles} long articles · ${DATA.meta.totalVisuals} visual guides</div>
            <h1 class="frontispiece-title">A quiet commonplace book for ideas worth keeping</h1>
            <p class="frontispiece-sub">Every post has been stripped of feed noise, translated into English where needed, and organized into ${DATA.pillars.length} disciplines with takeaways, slide notes, and active recall</p>
          </div>
          <figure class="dial-plate" aria-label="Interactive discipline distribution dial">
            ${buildArchiveDialSvg()}
            <figcaption class="dial-caption">FIG. 02 · Archive dial</figcaption>
          </figure>
        </div>

        <section class="spectrum-block" aria-label="Archive composition by discipline">
          <div class="spectrum-head">
            <span class="spectrum-label">Composition across ${DATA.pillars.length} disciplines</span>
            <span class="mono-meta">${absorbed} of ${total} understood</span>
          </div>
          <div class="spectrum-bar">${segmentsHtml}</div>
          <div class="spectrum-legend">${legendHtml}</div>
        </section>

        <section class="pickup-card">
          <div class="pickup-head">
            <span class="mono-meta">${pickupLabel} · ${catNo(pickupItem.order)}</span>
            <span class="mono-meta">${esc(pickupPillar.shortName)} · ${pickupItem.readMinutes}m</span>
          </div>
          <h2 class="pickup-title">${esc(pickupItem.title)}</h2>
          <p class="pickup-thesis">${esc(pickupItem.thesis)}</p>
          <div class="pickup-actions">
            <button class="btn-primary btn-compact" data-open-entry="${esc(pickupItem.id)}">Open entry</button>
            <button class="btn-secondary btn-compact" id="overviewOpenFirstBtn">Start from § 01</button>
          </div>
        </section>

        <div class="shortcuts-bar">
          <span><kbd class="keycap">J</kbd> <kbd class="keycap">K</kbd> Step entries</span>
          <span><kbd class="keycap">U</kbd> Understood</span>
          <span><kbd class="keycap">F</kbd> Favorite</span>
          <span><kbd class="keycap">[</kbd> Sidebar</span>
          <span><kbd class="keycap">Z</kbd> Focus</span>
          <span><kbd class="keycap">R</kbd> Recall</span>
        </div>
      </div>
    `;
  }

  function renderSynthesisView(p) {
    const items = DATA.items.filter(i => i.pillar === p.id);
    const done = items.filter(i => isUnderstood(i.id)).length;
    el.readerContext.textContent = `${p.shortName} · Chapter synthesis`;
    el.readerBarActions.innerHTML = '';

    const firstId = ui.filteredIds[0] || items[0]?.id;

    el.readerCanvas.innerHTML = `
      <div class="chapter-view" style="--pillar-accent:${esc(p.accent)}">
        <div class="chapter-meta">
          <span class="pillar-dot" style="background:${esc(p.accent)}"></span>
          <span>Chapter synthesis · ${items.length} entries · ${done} understood</span>
        </div>
        <h1 class="chapter-title">${esc(p.name)}</h1>
        <div class="chapter-hero">
          <p class="chapter-lead">${esc(p.synthesis.headline.replace(/\.$/, ''))}</p>
          ${buildChapterDiagram(p.id)}
        </div>
        <p class="chapter-overview">${esc(p.synthesis.overview)}</p>

        <div class="chapter-section-label">Core principles across this discipline</div>
        <ul class="chapter-principles">
          ${p.synthesis.corePrinciples.map(cp => `<li>${esc(cp)}</li>`).join('')}
        </ul>

        ${p.synthesis.blindSpotNote ? `<div class="chapter-note">${esc(p.synthesis.blindSpotNote)}</div>` : ''}

        ${firstId ? `<button class="btn-primary" data-open-entry="${esc(firstId)}">Read first entry</button>` : ''}
      </div>
    `;
  }

  function renderEntryView(item) {
    const p = pillarMap.get(item.pillar);
    const ok = isUnderstood(item.id);
    const fav = isFavorite(item.id);
    const idx = ui.filteredIds.indexOf(item.id);
    const totalInList = ui.filteredIds.length;
    ui.activeSlideIdx = 0;

    el.readerContext.textContent = `${catNo(item.order)}${idx >= 0 ? ` · ${idx + 1} of ${totalInList}` : ''}`;

    el.readerBarActions.innerHTML = `
      <button class="btn-secondary btn-compact ${ok ? 'active-ok' : ''}" id="entryUnderstoodBtn" title="Mark understood (U)" aria-label="${ok ? 'Mark unread' : 'Mark understood'}">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
        <span class="reader-action-label">${ok ? 'Understood' : 'Mark understood'}</span>
      </button>
      <button class="btn-secondary btn-compact ${fav ? 'active-fav' : ''}" id="entryFavBtn" title="Favorite (F)" aria-label="${fav ? 'Remove favorite' : 'Add favorite'}">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="${fav ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
        <span class="reader-action-label">${fav ? 'Favorited' : 'Favorite'}</span>
      </button>
      <a class="btn-secondary btn-compact" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer" title="Open original on X" aria-label="Open original on X">
        <span class="reader-action-label">On X</span>
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg>
      </a>
    `;

    const slides = [];
    if (item.articleCover) slides.push({ url: item.articleCover, type: 'photo', caption: 'Article cover' });
    for (const m of item.media || []) {
      if (m.url && m.url !== item.articleCover) {
        slides.push({ url: m.url, type: m.type || 'photo', caption: m.alt || '' });
      }
    }

    const galleryHtml = slides.length ? `
      <section class="gallery-block" id="readerGallery">
        <div class="gallery-head">
          <span class="section-label" style="margin:0">Visual slides (${slides.length}) — click image to expand</span>
          <span class="mono-meta" id="slideCounter">1 / ${slides.length}</span>
        </div>
        <div class="gallery-stage">
          ${slides.length > 1 ? '<button class="gallery-nav prev" id="slidePrevBtn" aria-label="Previous slide"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg></button>' : ''}
          <img class="gallery-main-img" id="slideMainImg" src="${esc(slides[0].url)}" alt="${esc(slides[0].caption || item.title)}" referrerpolicy="no-referrer" />
          ${slides.length > 1 ? '<button class="gallery-nav next" id="slideNextBtn" aria-label="Next slide"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg></button>' : ''}
        </div>
        ${slides[0].type === 'video' ? `<p style="font-size:12.5px;color:var(--ink-muted);margin:8px 0 0">Video preview — <a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer" style="color:var(--accent)">watch full clip on X</a></p>` : ''}
        ${slides.length > 1 ? `
          <div class="gallery-thumbs" id="slideThumbs">
            ${slides.map((s, i) => `<img class="gallery-thumb ${i === 0 ? 'active' : ''}" data-slide-idx="${i}" src="${esc(s.url)}" alt="Slide ${i + 1}" loading="lazy" referrerpolicy="no-referrer" />`).join('')}
          </div>
        ` : ''}
      </section>
    ` : '';

    const slideNotesHtml = item.slideNotes ? `
      <section class="source-section">
        <div class="source-header">
          <span class="section-label" style="margin:0">Slide notes${item.lang !== 'EN' ? ', translated to English' : ''}</span>
        </div>
        <div class="source-prose notes-prose">${formatProse(item.slideNotes)}</div>
      </section>
    ` : '';

    const quoteHtml = item.quote ? `
      <div class="quote-embed">
        <div class="quote-embed-head">Quoted @${esc(item.quote.author_handle)}${item.quote.author_name ? ` (${esc(item.quote.author_name)})` : ''}</div>
        <div id="readerQuoteText">${esc(item.quote.text).replace(/\n/g, '<br>')}</div>
      </div>
    ` : '';

    const langFull = LANG_NAMES[item.lang] || item.lang;
    const sourceLabel = item.originalBodyText
      ? `Translated from ${langFull} to English`
      : (item.isArticle ? 'Full article' : 'Original post');
    const noteVal = userState.notes[item.id] || '';

    const prevItem = idx > 0 ? itemMap.get(ui.filteredIds[idx - 1]) : null;
    const nextItem = idx >= 0 && idx < totalInList - 1 ? itemMap.get(ui.filteredIds[idx + 1]) : null;
    const related = getRelatedItems(item, 3);
    const relatedHtml = related.length ? `
      <section class="related-box">
        <div class="section-label">Related entries</div>
        <div class="related-list">
          ${related.map(r => {
            const rp = pillarMap.get(r.pillar);
            return `
              <button class="related-row" data-open-entry="${esc(r.id)}">
                <span class="related-row-left">
                  <span class="pillar-dot" style="background:${esc(rp.accent)}"></span>
                  <span class="related-row-title">${esc(r.title)}</span>
                </span>
                <span class="related-row-meta">${catNo(r.order)} · ${r.readMinutes}m</span>
              </button>
            `;
          }).join('')}
        </div>
      </section>
    ` : '';

    el.readerCanvas.innerHTML = `
      <article>
        <div class="entry-kicker">
          <span class="mono-meta">${catNo(item.order)}</span>
          <span class="pillar-dot" style="background:${esc(p.accent)}"></span>
          <span>${esc(p.shortName)}</span>
          <span>/</span>
          <span>${esc(item.subtheme)}</span>
          <span>·</span>
          <span>${esc(item.format)}</span>
        </div>

        <h1 class="entry-title">${esc(item.title)}</h1>

        <div class="entry-byline">
          <div class="author-block">
            ${item.author.avatar ? `<img class="author-avatar" src="${esc(item.author.avatar)}" alt="" referrerpolicy="no-referrer" />` : ''}
            <div>
              <div class="author-name">${esc(item.author.name)}</div>
              <div class="author-sub">@${esc(item.author.handle)}${item.dateLabel ? ` · ${esc(item.dateLabel)}` : ''} · ${item.readMinutes} min read</div>
            </div>
          </div>
          ${item.metrics.likes ? `<div class="mono-meta">${formatCount(item.metrics.likes)} likes${item.metrics.bookmarks ? ` · ${formatCount(item.metrics.bookmarks)} bookmarks` : ''}</div>` : ''}
        </div>

        <section class="brief-box" style="--pillar-accent:${esc(p.accent)}">
          <div class="section-label">Core thesis</div>
          <p class="brief-thesis">${esc(item.thesis)}</p>

          <div class="section-label">Key takeaways</div>
          <ul class="brief-list">
            ${item.takeaways.map(t => `<li>${esc(t)}</li>`).join('')}
          </ul>

          <div class="apply-callout">
            <strong>Apply this</strong>
            ${esc(item.action)}
          </div>
        </section>

        ${galleryHtml}
        ${slideNotesHtml}

        <section class="source-section">
          <div class="source-header">
            <span class="section-label" style="margin:0">${esc(sourceLabel)}${item.articleTitle ? ` — ${esc(item.articleTitle)}` : ''}</span>
            ${item.originalBodyText ? `<button class="btn-link-sm" id="toggleOriginalLangBtn">View original (${esc(item.lang)})</button>` : ''}
          </div>
          <div class="source-prose" id="readerSourceProse">${formatProse(item.bodyText)}</div>
          ${quoteHtml}
        </section>

        <div class="reader-tags">
          ${item.tags.map(t => `<button class="tag-chip" data-filter-tag="${esc(t)}">#${esc(t)}</button>`).join('')}
        </div>

        <section class="note-box">
          <div class="note-header">
            <label class="section-label" for="readerNoteInput" style="margin:0">Personal notes</label>
            <span class="note-saved" id="noteSavedLabel"></span>
          </div>
          <textarea id="readerNoteInput" class="note-textarea" placeholder="Restate the sharpest idea in your own words to lock it in (saves locally)">${esc(noteVal)}</textarea>
        </section>

        ${relatedHtml}

        <nav class="entry-pager" aria-label="Entry navigation">
          ${prevItem ? `<button class="pager-btn prev" data-open-entry="${esc(prevItem.id)}"><span class="pager-dir">← Previous</span><span class="pager-title">${esc(prevItem.title)}</span></button>` : '<span></span>'}
          ${nextItem ? `<button class="pager-btn next" data-open-entry="${esc(nextItem.id)}"><span class="pager-dir">Next →</span><span class="pager-title">${esc(nextItem.title)}</span></button>` : '<span></span>'}
        </nav>
      </article>
    `;

    if (slides.length) {
      const mainImg = document.getElementById('slideMainImg');
      const counter = document.getElementById('slideCounter');
      const thumbsWrap = document.getElementById('slideThumbs');

      const setSlide = (newIdx) => {
        ui.activeSlideIdx = (newIdx + slides.length) % slides.length;
        mainImg.src = slides[ui.activeSlideIdx].url;
        counter.textContent = `${ui.activeSlideIdx + 1} / ${slides.length}`;
        thumbsWrap?.querySelectorAll('.gallery-thumb').forEach((th, i) => {
          th.classList.toggle('active', i === ui.activeSlideIdx);
        });
      };

      document.getElementById('slidePrevBtn')?.addEventListener('click', () => setSlide(ui.activeSlideIdx - 1));
      document.getElementById('slideNextBtn')?.addEventListener('click', () => setSlide(ui.activeSlideIdx + 1));
      thumbsWrap?.addEventListener('click', (e) => {
        const th = e.target.closest('[data-slide-idx]');
        if (th) setSlide(Number(th.dataset.slideIdx));
      });
      mainImg.addEventListener('click', () => openLightbox(slides, ui.activeSlideIdx));
    }

    const origToggleBtn = document.getElementById('toggleOriginalLangBtn');
    if (origToggleBtn && item.originalBodyText) {
      let showingOriginal = false;
      const proseEl = document.getElementById('readerSourceProse');
      const quoteEl = document.getElementById('readerQuoteText');
      origToggleBtn.addEventListener('click', () => {
        showingOriginal = !showingOriginal;
        proseEl.innerHTML = formatProse(showingOriginal ? item.originalBodyText : item.bodyText);
        if (quoteEl && item.quote?.originalText) {
          quoteEl.innerHTML = esc(showingOriginal ? item.quote.originalText : item.quote.text).replace(/\n/g, '<br>');
        }
        origToggleBtn.textContent = showingOriginal ? 'Back to English' : `View original (${item.lang})`;
      });
    }

    const noteInput = document.getElementById('readerNoteInput');
    const savedLabel = document.getElementById('noteSavedLabel');
    let noteTimer = null;
    noteInput.addEventListener('input', () => {
      savedLabel.textContent = 'Saving';
      clearTimeout(noteTimer);
      noteTimer = setTimeout(() => {
        if (noteInput.value.trim()) userState.notes[item.id] = noteInput.value;
        else delete userState.notes[item.id];
        saveUserState();
        savedLabel.textContent = 'Saved';
        renderRail();
        renderStream(getFilteredItems());
      }, 320);
    });

    document.getElementById('entryUnderstoodBtn')?.addEventListener('click', () => toggleUnderstood(item.id));
    document.getElementById('entryFavBtn')?.addEventListener('click', () => toggleFavorite(item.id));
  }

  // ---------- Navigation ----------
  function openEntry(id, scrollIntoStream = false) {
    if (!itemMap.has(id)) return;
    ui.readerMode = 'entry';
    ui.activeEntryId = id;
    userState.lastReadId = id;
    saveUserState();
    el.workspace.classList.add('mobile-reading');

    renderStream(getFilteredItems());
    renderReaderPane();

    if (scrollIntoStream) {
      const row = el.streamList.querySelector(`[data-entry-id="${CSS.escape(id)}"]`);
      row?.scrollIntoView({ block: 'nearest' });
    }
  }

  function stepEntry(delta) {
    const ids = ui.filteredIds;
    if (!ids.length) return;
    if (ui.readerMode !== 'entry' || !ui.activeEntryId) {
      openEntry(delta > 0 ? ids[0] : ids[ids.length - 1], true);
      return;
    }
    const idx = ids.indexOf(ui.activeEntryId);
    const nextIdx = idx < 0 ? 0 : Math.max(0, Math.min(ids.length - 1, idx + delta));
    if (ids[nextIdx] !== ui.activeEntryId) openEntry(ids[nextIdx], true);
  }

  function selectPillar(pillarId) {
    ui.pillar = pillarId;
    ui.subtheme = 'all';
    ui.quickView = null;
    ui.readerMode = pillarId === 'all' ? 'overview' : 'synthesis';
    ui.activeEntryId = null;
    el.subthemeStrip.scrollLeft = 0;
    el.streamList.scrollTop = 0;
    el.workspace.classList.remove('mobile-reading');
    closeMobileRail();
    renderAll();
  }

  function selectQuickView(view) {
    ui.quickView = view;
    ui.pillar = 'all';
    ui.subtheme = 'all';
    el.streamList.scrollTop = 0;
    el.workspace.classList.remove('mobile-reading');
    closeMobileRail();
    const items = getFilteredItems();
    if (items.length > 0) {
      ui.readerMode = 'entry';
      ui.activeEntryId = items[0].id;
    } else {
      ui.readerMode = 'overview';
      ui.activeEntryId = null;
    }
    renderAll();
  }

  function renderAll() {
    const items = getFilteredItems();
    renderRail();
    renderStream(items);
    renderReaderPane();
  }

  function toggleUnderstood(id) {
    if (userState.understood[id]) delete userState.understood[id];
    else userState.understood[id] = true;
    saveUserState();
    renderRail();
    renderStream(getFilteredItems());
    if (ui.readerMode === 'entry' && ui.activeEntryId === id) {
      const btn = document.getElementById('entryUnderstoodBtn');
      const ok = isUnderstood(id);
      if (btn) {
        btn.classList.toggle('active-ok', ok);
        btn.setAttribute('aria-label', ok ? 'Mark unread' : 'Mark understood');
        btn.querySelector('span').textContent = ok ? 'Understood' : 'Mark understood';
      }
    } else if (ui.readerMode !== 'entry') {
      renderReaderPane();
    }
  }

  function toggleFavorite(id) {
    if (userState.favorites[id]) delete userState.favorites[id];
    else userState.favorites[id] = true;
    saveUserState();
    renderRail();
    renderStream(getFilteredItems());
    if (ui.readerMode === 'entry' && ui.activeEntryId === id) {
      const btn = document.getElementById('entryFavBtn');
      const fav = isFavorite(id);
      if (btn) {
        btn.classList.toggle('active-fav', fav);
        btn.setAttribute('aria-label', fav ? 'Remove favorite' : 'Add favorite');
        btn.querySelector('span').textContent = fav ? 'Favorited' : 'Favorite';
        btn.querySelector('svg')?.setAttribute('fill', fav ? 'currentColor' : 'none');
      }
    }
  }

  const isDrawerViewport = () => window.innerWidth <= 1180;
  const isStackViewport = () => window.innerWidth <= 900;

  function toggleRailCollapse(force) {
    if (isDrawerViewport()) {
      const open = typeof force === 'boolean' ? force : !el.rail.classList.contains('open');
      el.rail.classList.toggle('open', open);
      el.sidebarBackdrop.hidden = !open;
      return;
    }
    ui.railCollapsed = typeof force === 'boolean' ? force : !ui.railCollapsed;
    el.workspace.classList.toggle('rail-collapsed', ui.railCollapsed);
  }

  function closeMobileRail() {
    el.rail.classList.remove('open');
    el.sidebarBackdrop.hidden = true;
  }

  function toggleFocusMode(force) {
    ui.focusMode = typeof force === 'boolean' ? force : !ui.focusMode;
    el.workspace.classList.toggle('is-focus', ui.focusMode);
    el.focusToggleBtn.classList.toggle('active', ui.focusMode);
  }

  function resetSecondaryFilters() {
    ui.format = 'all'; ui.status = 'all'; ui.author = 'all'; ui.tag = 'all'; ui.sort = 'curated';
    el.formatSelect.value = 'all'; el.statusSelect.value = 'all'; el.authorSelect.value = 'all'; el.tagSelect.value = 'all'; el.sortSelect.value = 'curated';
    el.streamList.scrollTop = 0;
    renderAll();
  }

  function resetEverything() {
    ui.pillar = 'all'; ui.subtheme = 'all'; ui.quickView = null; ui.search = '';
    el.searchInput.value = ''; el.searchKbd.hidden = false;
    el.subthemeStrip.scrollLeft = 0;
    el.streamList.scrollTop = 0;
    ui.readerMode = 'overview'; ui.activeEntryId = null;
    el.workspace.classList.remove('mobile-reading');
    resetSecondaryFilters();
  }

  // ---------- Lightbox ----------
  function openLightbox(slides, idx) {
    ui.lightboxSlides = slides; ui.lightboxIdx = idx;
    renderLightbox();
    el.lightboxOverlay.hidden = false;
  }

  function renderLightbox() {
    const s = ui.lightboxSlides[ui.lightboxIdx];
    if (!s) return;
    el.lightboxImg.src = s.url;
    el.lightboxCaption.textContent = `Slide ${ui.lightboxIdx + 1} of ${ui.lightboxSlides.length}${s.caption ? ` — ${s.caption}` : ''}`;
    el.lightboxPrevBtn.hidden = ui.lightboxSlides.length <= 1;
    el.lightboxNextBtn.hidden = ui.lightboxSlides.length <= 1;
  }

  function closeLightbox() { el.lightboxOverlay.hidden = true; }

  // ---------- Active Recall Studio ----------
  function buildReviewDeck(mode) {
    let source = [];
    if (mode === 'current') source = getFilteredItems();
    else if (mode === 'unread') source = DATA.items.filter(i => !isUnderstood(i.id));
    else if (mode === 'favorite') source = DATA.items.filter(i => isFavorite(i.id));
    else if (mode === 'articles') source = DATA.items.filter(i => i.isArticle);
    else source = [...DATA.items];

    ui.reviewDeck = source.map(i => i.id);
    ui.reviewIdx = 0; ui.reviewRevealed = false;
    renderReviewCard();
  }

  function shuffleReviewDeck() {
    for (let i = ui.reviewDeck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ui.reviewDeck[i], ui.reviewDeck[j]] = [ui.reviewDeck[j], ui.reviewDeck[i]];
    }
    ui.reviewIdx = 0; ui.reviewRevealed = false;
    renderReviewCard();
    showToast('Deck shuffled');
  }

  function renderReviewCard() {
    if (ui.reviewDeck.length === 0) {
      el.reviewCounter.textContent = '0 / 0';
      el.reviewCard.innerHTML = `<div class="review-prompt-box"><h2 class="review-card-title">This deck is empty</h2><p class="review-prompt-sub">Switch to All entries above or favorite a few items first</p></div>`;
      el.reviewControls.innerHTML = '';
      return;
    }

    const id = ui.reviewDeck[ui.reviewIdx];
    const item = itemMap.get(id);
    const p = pillarMap.get(item.pillar);
    const ok = isUnderstood(id);
    const note = (userState.notes[id] || '').trim();

    el.reviewCounter.textContent = `${ui.reviewIdx + 1} / ${ui.reviewDeck.length}`;

    if (!ui.reviewRevealed) {
      el.reviewCard.innerHTML = `
        <div class="review-prompt-box">
          <div class="entry-kicker" style="justify-content:center">
            <span class="mono-meta">${catNo(item.order)}</span>
            <span class="pillar-dot" style="background:${esc(p.accent)}"></span>
            <span>${esc(p.shortName)}</span>
            <span>·</span>
            <span>@${esc(item.author.handle)}</span>
          </div>
          <h2 class="review-card-title">${esc(item.title)}</h2>
          <p class="review-prompt-sub">Pause five seconds and recall the core mental model before revealing</p>
          <button class="btn-primary" id="revealCardBtn">Reveal takeaways</button>
        </div>
      `;
      document.getElementById('revealCardBtn').addEventListener('click', () => {
        ui.reviewRevealed = true;
        renderReviewCard();
      });
      el.reviewControls.innerHTML = `
        <button class="btn-secondary btn-compact" id="revPrevBtn">Previous</button>
        <button class="btn-secondary btn-compact" id="revNextBtn">Skip</button>
      `;
    } else {
      el.reviewCard.innerHTML = `
        <div class="review-answer" style="--pillar-accent:${esc(p.accent)}">
          <div class="entry-kicker" style="margin-bottom:0">
            <span class="mono-meta">${catNo(item.order)}</span>
            <span class="pillar-dot" style="background:${esc(p.accent)}"></span>
            <span>${esc(item.subtheme)}</span>
          </div>
          <h3 class="pickup-title">${esc(item.title)}</h3>
          <p class="brief-thesis" style="margin:0;font-size:17px;line-height:26px">${esc(item.thesis)}</p>
          <ul class="brief-list" style="margin:0">${item.takeaways.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
          <div class="apply-callout"><strong>Apply this</strong>${esc(item.action)}</div>
          ${note ? `<div class="chapter-note" style="margin:0"><strong>Your note:</strong> ${esc(note)}</div>` : ''}
        </div>
      `;
      el.reviewControls.innerHTML = `
        <button class="btn-secondary btn-compact" id="revOpenFullBtn">Read full entry</button>
        <button class="btn-secondary btn-compact ${ok ? 'active-ok' : ''}" id="revToggleOkBtn">${ok ? 'Understood' : 'Mark understood'}</button>
        <button class="btn-primary btn-compact" id="revNextBtn">Next card</button>
      `;
      document.getElementById('revOpenFullBtn').addEventListener('click', () => { closeReview(); openEntry(id, true); });
      document.getElementById('revToggleOkBtn').addEventListener('click', () => { toggleUnderstood(id); renderReviewCard(); });
    }

    document.getElementById('revPrevBtn')?.addEventListener('click', () => stepReview(-1));
    document.getElementById('revNextBtn')?.addEventListener('click', () => stepReview(1));
  }

  function stepReview(delta) {
    if (!ui.reviewDeck.length) return;
    ui.reviewIdx = (ui.reviewIdx + delta + ui.reviewDeck.length) % ui.reviewDeck.length;
    ui.reviewRevealed = false;
    renderReviewCard();
  }

  function openReview() {
    el.reviewDeckSelect.value = 'current';
    buildReviewDeck('current');
    el.reviewOverlay.hidden = false;
  }

  function closeReview() { el.reviewOverlay.hidden = true; }

  // ---------- Events ----------
  el.homeBrandBtn.addEventListener('click', (e) => {
    e.preventDefault();
    ui.homeType = 'all';
    ui.homeSearch = '';
    el.homeSearchInput.value = '';
    el.homeSearchKbd.hidden = false;
    renderHome();
    el.homeView.scrollTo({ top: 0, behavior: 'smooth' });
  });
  el.navHomeBtn.addEventListener('click', (e) => { e.preventDefault(); setAppView('home'); });
  el.navLibraryBtn.addEventListener('click', (e) => { e.preventDefault(); setAppView('library'); });
  el.homeFooterLibraryBtn.addEventListener('click', (e) => { e.preventDefault(); setAppView('library'); });
  el.railHomeBtn.addEventListener('click', () => setAppView('home'));

  window.addEventListener('hashchange', () => {
    const next = window.location.hash === '#library' ? 'library' : 'home';
    if (next !== ui.view) setAppView(next, false);
  });

  el.homeTypeTabs.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-home-type]');
    if (!tab) return;
    ui.homeType = tab.dataset.homeType;
    renderHome();
  });

  // Interactive Specimen Plate (FIG. 01)
  el.homePlateLegend?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-plate-filter]');
    if (!btn) return;
    const t = btn.dataset.plateFilter;
    ui.homeType = ui.homeType === t ? 'all' : t;
    renderHome();
  });

  const updatePlateReadout = (target) => {
    const cell = target.closest?.('[data-specimen-idx]');
    if (!cell || !el.homePlateReadout) return;
    const idx = Number(cell.dataset.specimenIdx);
    const item = HOME_TWEETS[idx];
    if (!item) return;
    el.homePlateReadout.innerHTML = `<strong>${String(idx + 1).padStart(2, '0')} · @${esc(item.handle)}</strong> — ${esc(item.title)}`;
  };
  el.homeSpecimenSvgWrap?.addEventListener('pointerover', (e) => updatePlateReadout(e.target));
  el.homeSpecimenSvgWrap?.addEventListener('focusin', (e) => updatePlateReadout(e.target));
  el.homeSpecimenSvgWrap?.addEventListener('pointerleave', () => {
    if (el.homePlateReadout) el.homePlateReadout.textContent = 'Hover a cell to preview · Click legend to filter';
  });
  el.homeSpecimenSvgWrap?.addEventListener('click', (e) => {
    const cell = e.target.closest('[data-specimen-url]');
    if (cell) window.open(cell.dataset.specimenUrl, '_blank', 'noopener,noreferrer');
  });
  el.homeSpecimenSvgWrap?.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const cell = e.target.closest('[data-specimen-url]');
    if (cell) {
      e.preventDefault();
      window.open(cell.dataset.specimenUrl, '_blank', 'noopener,noreferrer');
    }
  });

  el.homeSearchInput.addEventListener('input', () => {
    ui.homeSearch = el.homeSearchInput.value;
    el.homeSearchKbd.hidden = Boolean(ui.homeSearch);
    renderHome();
  });

  el.homeGrid.addEventListener('click', async (e) => {
    if (e.target.closest('#homeResetBtn')) {
      ui.homeType = 'all';
      ui.homeSearch = '';
      el.homeSearchInput.value = '';
      el.homeSearchKbd.hidden = false;
      renderHome();
      return;
    }
    const copyBtn = e.target.closest('[data-copy-url]');
    if (!copyBtn) return;
    e.preventDefault();
    e.stopPropagation();
    const url = copyBtn.dataset.copyUrl;
    try {
      await navigator.clipboard.writeText(url);
    } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (__) {}
      document.body.removeChild(ta);
    }
    copyBtn.classList.add('is-copied');
    showToast('Link copied');
    setTimeout(() => copyBtn.classList.remove('is-copied'), 1400);
  });

  el.brandHomeBtn.addEventListener('click', (e) => { e.preventDefault(); resetEverything(); });
  el.collapseRailBtn.addEventListener('click', () => toggleRailCollapse());
  el.reopenRailBtn.addEventListener('click', () => toggleRailCollapse(isDrawerViewport() ? true : false));
  el.sidebarBackdrop.addEventListener('click', closeMobileRail);
  el.mobileBackBtn.addEventListener('click', () => el.workspace.classList.remove('mobile-reading'));
  el.focusToggleBtn.addEventListener('click', () => toggleFocusMode());

  window.addEventListener('resize', () => {
    if (!isDrawerViewport() && el.rail.classList.contains('open')) closeMobileRail();
    if (!isStackViewport() && el.workspace.classList.contains('mobile-reading')) {
      el.workspace.classList.remove('mobile-reading');
    }
    updateSubthemeOverflow();
  });

  el.rail.addEventListener('click', (e) => {
    if (e.target.closest('[data-scope="all"]')) { selectPillar('all'); return; }
    const pBtn = e.target.closest('[data-pillar]');
    if (pBtn) { selectPillar(pBtn.dataset.pillar); return; }
    const qBtn = e.target.closest('[data-quick]');
    if (qBtn) selectQuickView(qBtn.dataset.quick);
  });

  el.searchInput.addEventListener('input', () => {
    ui.search = el.searchInput.value;
    el.searchKbd.hidden = Boolean(ui.search);
    renderStream(getFilteredItems());
  });

  el.filterToggleBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = el.filterPopover.hidden;
    el.filterPopover.hidden = !open;
    el.filterToggleBtn.setAttribute('aria-expanded', String(open));
    el.filterToggleBtn.classList.toggle('active', open);
    el.moreMenu.hidden = true;
    el.moreMenuBtn.setAttribute('aria-expanded', 'false');
  });
  el.filterPopover.addEventListener('click', (e) => e.stopPropagation());

  el.formatSelect.addEventListener('change', () => { ui.format = el.formatSelect.value; el.streamList.scrollTop = 0; renderStream(getFilteredItems()); });
  el.statusSelect.addEventListener('change', () => { ui.status = el.statusSelect.value; el.streamList.scrollTop = 0; renderStream(getFilteredItems()); });
  el.authorSelect.addEventListener('change', () => { ui.author = el.authorSelect.value; el.streamList.scrollTop = 0; renderStream(getFilteredItems()); });
  el.tagSelect.addEventListener('change', () => { ui.tag = el.tagSelect.value; el.streamList.scrollTop = 0; renderStream(getFilteredItems()); });
  el.sortSelect.addEventListener('change', () => { ui.sort = el.sortSelect.value; el.streamList.scrollTop = 0; renderStream(getFilteredItems()); });
  el.clearFiltersBtn.addEventListener('click', resetSecondaryFilters);

  el.subthemeStrip.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-subtheme]');
    if (!tab) return;
    ui.subtheme = tab.dataset.subtheme;
    el.streamList.scrollTop = 0;
    renderStream(getFilteredItems());
    tab.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  });
  el.subthemeStrip.addEventListener('scroll', updateSubthemeOverflow, { passive: true });
  el.subthemeStrip.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && el.subthemeStrip.scrollWidth > el.subthemeStrip.clientWidth) {
      e.preventDefault();
      el.subthemeStrip.scrollLeft += e.deltaY;
    }
  }, { passive: false });

  el.activeChips.addEventListener('click', (e) => {
    if (e.target.closest('#inlineResetFilters')) resetSecondaryFilters();
  });

  el.streamList.addEventListener('click', (e) => {
    if (e.target.closest('#openSynthesisRow')) {
      ui.readerMode = 'synthesis'; ui.activeEntryId = null;
      el.workspace.classList.add('mobile-reading');
      renderStream(getFilteredItems());
      renderReaderPane();
      return;
    }
    if (e.target.closest('#streamSearchAllBtn')) {
      ui.pillar = 'all'; ui.subtheme = 'all'; ui.quickView = null;
      renderAll();
      return;
    }
    if (e.target.closest('#streamEmptyReset')) { resetEverything(); return; }
    const row = e.target.closest('[data-entry-id]');
    if (row) openEntry(row.dataset.entryId);
  });

  el.readerCanvas.addEventListener('pointerover', (e) => {
    const arc = e.target.closest('.dial-arc');
    if (!arc) return;
    const numEl = document.getElementById('dialCenterNum');
    const lblEl = document.getElementById('dialCenterLabel');
    if (numEl && lblEl) {
      numEl.textContent = arc.dataset.dialCount;
      lblEl.textContent = arc.dataset.dialName.split('&')[0].trim().toUpperCase();
    }
  });
  el.readerCanvas.addEventListener('pointerout', (e) => {
    if (!e.target.closest('.dial-arc')) return;
    const numEl = document.getElementById('dialCenterNum');
    const lblEl = document.getElementById('dialCenterLabel');
    if (numEl && lblEl) {
      numEl.textContent = String(DATA.items.length);
      lblEl.textContent = `ENTRIES · ${DATA.pillars.length} ARCS`;
    }
  });
  el.readerCanvas.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const arc = e.target.closest('.dial-arc');
    if (arc) {
      e.preventDefault();
      selectPillar(arc.dataset.jumpPillar);
    }
  });

  el.readerCanvas.addEventListener('click', (e) => {
    const jump = e.target.closest('[data-jump-pillar]');
    if (jump) { selectPillar(jump.dataset.jumpPillar); return; }
    const open = e.target.closest('[data-open-entry]');
    if (open) { openEntry(open.dataset.openEntry, true); return; }
    if (e.target.closest('#overviewOpenFirstBtn')) { if (DATA.items[0]) openEntry(DATA.items[0].id, true); return; }
    const tagBtn = e.target.closest('[data-filter-tag]');
    if (tagBtn) {
      ui.pillar = 'all'; ui.subtheme = 'all'; ui.quickView = null;
      ui.tag = tagBtn.dataset.filterTag;
      el.tagSelect.value = ui.tag;
      renderAll();
      showToast(`Filtered by #${ui.tag}`);
    }
  });

  el.readerScroll.addEventListener('scroll', () => {
    const max = el.readerScroll.scrollHeight - el.readerScroll.clientHeight;
    const ratio = max > 0 ? Math.min(1, el.readerScroll.scrollTop / max) : 0;
    el.readerProgressBar.style.transform = `scaleX(${ratio})`;
  });

  document.querySelectorAll('.js-theme-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme');
      applyTheme(current === 'dark' ? 'light' : 'dark');
    });
  });

  el.moreMenuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = el.moreMenu.hidden;
    el.moreMenu.hidden = !open;
    el.moreMenuBtn.setAttribute('aria-expanded', String(open));
    el.filterPopover.hidden = true;
    el.filterToggleBtn.setAttribute('aria-expanded', 'false');
    el.filterToggleBtn.classList.remove('active');
  });
  el.moreMenu.addEventListener('click', (e) => e.stopPropagation());

  document.addEventListener('click', closePopovers);

  el.exportNotesBtn.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(userState, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `signal-archive-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    el.moreMenu.hidden = true;
    showToast('Backup exported');
  });

  el.importNotesBtn.addEventListener('click', () => { el.moreMenu.hidden = true; el.importFileInput.click(); });

  el.importFileInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        userState.understood = parsed.understood || {};
        userState.favorites = parsed.favorites || {};
        userState.notes = parsed.notes || {};
        userState.lastReadId = parsed.lastReadId || null;
        saveUserState();
        renderAll();
        showToast('Backup imported');
      } catch (_) {
        showToast('Invalid JSON backup');
      }
    };
    reader.readAsText(file);
    el.importFileInput.value = '';
  });

  el.resetProgressBtn.addEventListener('click', () => {
    el.moreMenu.hidden = true;
    if (!confirm('Clear all understood marks, favorites, and personal notes saved in this browser?')) return;
    userState.understood = {}; userState.favorites = {}; userState.notes = {}; userState.lastReadId = null;
    saveUserState();
    renderAll();
    showToast('Reading progress cleared');
  });

  el.lightboxCloseBtn.addEventListener('click', closeLightbox);
  el.lightboxOverlay.addEventListener('click', (e) => { if (e.target === el.lightboxOverlay) closeLightbox(); });
  el.lightboxPrevBtn.addEventListener('click', () => { ui.lightboxIdx = (ui.lightboxIdx - 1 + ui.lightboxSlides.length) % ui.lightboxSlides.length; renderLightbox(); });
  el.lightboxNextBtn.addEventListener('click', () => { ui.lightboxIdx = (ui.lightboxIdx + 1) % ui.lightboxSlides.length; renderLightbox(); });

  el.reviewModeBtn.addEventListener('click', () => { closeMobileRail(); openReview(); });
  el.reviewCloseBtn.addEventListener('click', closeReview);
  el.reviewOverlay.addEventListener('click', (e) => { if (e.target === el.reviewOverlay) closeReview(); });
  el.reviewDeckSelect.addEventListener('change', () => buildReviewDeck(el.reviewDeckSelect.value));
  el.reviewShuffleBtn.addEventListener('click', shuffleReviewDeck);

  document.addEventListener('keydown', (e) => {
    const activeEl = document.activeElement;
    const tag = activeEl?.tagName;
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

    if (e.key === 'Escape') {
      if (!el.lightboxOverlay.hidden) { closeLightbox(); return; }
      if (!el.reviewOverlay.hidden) { closeReview(); return; }
      if (!el.filterPopover.hidden || !el.moreMenu.hidden) { closePopovers(); return; }
      if (activeEl === el.homeSearchInput) {
        if (ui.homeSearch) {
          ui.homeSearch = '';
          el.homeSearchInput.value = '';
          el.homeSearchKbd.hidden = false;
          renderHome();
        } else {
          el.homeSearchInput.blur();
        }
        return;
      }
      if (activeEl === el.searchInput) {
        if (ui.search) {
          ui.search = '';
          el.searchInput.value = '';
          el.searchKbd.hidden = false;
          el.streamList.scrollTop = 0;
          renderStream(getFilteredItems());
        } else {
          el.searchInput.blur();
        }
        return;
      }
      if (ui.view === 'library') {
        if (ui.focusMode) { toggleFocusMode(false); return; }
        if (el.rail.classList.contains('open')) { closeMobileRail(); return; }
        if (isStackViewport() && el.workspace.classList.contains('mobile-reading')) {
          el.workspace.classList.remove('mobile-reading');
          return;
        }
      }
      return;
    }

    if (!el.lightboxOverlay.hidden) {
      if (e.key === 'ArrowLeft') el.lightboxPrevBtn.click();
      if (e.key === 'ArrowRight') el.lightboxNextBtn.click();
      return;
    }

    if (e.metaKey || e.ctrlKey || e.altKey) return;

    if (!el.reviewOverlay.hidden && !typing) {
      if (e.code === 'Space' && (tag !== 'BUTTON' || activeEl?.id === 'revealCardBtn')) {
        e.preventDefault(); ui.reviewRevealed = !ui.reviewRevealed; renderReviewCard();
      }
      else if (e.key === 'ArrowRight') stepReview(1);
      else if (e.key === 'ArrowLeft') stepReview(-1);
      else if (e.key.toLowerCase() === 'u' && ui.reviewDeck[ui.reviewIdx]) { toggleUnderstood(ui.reviewDeck[ui.reviewIdx]); renderReviewCard(); }
      return;
    }

    if (typing) return;

    if (ui.view === 'home') {
      if (e.key === '/') { e.preventDefault(); el.homeSearchInput.focus(); }
      return;
    }

    if (e.key === '/') { e.preventDefault(); el.searchInput.focus(); }
    else if (e.key === '[') { e.preventDefault(); toggleRailCollapse(); }
    else if (e.key === 'j' || e.key === 'ArrowDown') { e.preventDefault(); stepEntry(1); }
    else if (e.key === 'k' || e.key === 'ArrowUp') { e.preventDefault(); stepEntry(-1); }
    else if (e.key.toLowerCase() === 'u' && ui.readerMode === 'entry' && ui.activeEntryId) toggleUnderstood(ui.activeEntryId);
    else if (e.key.toLowerCase() === 'f' && ui.readerMode === 'entry' && ui.activeEntryId) toggleFavorite(ui.activeEntryId);
    else if (e.key.toLowerCase() === 'z') toggleFocusMode();
    else if (e.key.toLowerCase() === 'r') openReview();
  });

  initTheme();
  populateFilterSelects();
  setAppView(ui.view, false);
})();
