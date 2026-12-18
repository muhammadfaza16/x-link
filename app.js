(() => {
  const DATA = window.CURATION_DATA;
  if (!DATA || !Array.isArray(DATA.items)) {
    document.body.innerHTML = '<p style="padding:32px;font-family:sans-serif">Could not load archive data</p>';
    return;
  }

  const STORAGE_KEY = 'signal_archive_state_v1';
  const THEME_KEY = 'signal_archive_theme_v1';

  const pillarMap = new Map(DATA.pillars.map(p => [p.id, p]));
  const itemMap = new Map(DATA.items.map(i => [i.id, i]));
  const LANG_NAMES = { ZH: 'Chinese', TR: 'Turkish', JA: 'Japanese', KO: 'Korean', ES: 'Spanish', PT: 'Portuguese' };

  // ---------- Persisted User State ----------
  function loadUserState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          understood: parsed.understood || {},
          favorites: parsed.favorites || {},
          notes: parsed.notes || {},
          expandedSynthesis: parsed.expandedSynthesis || {},
        };
      }
    } catch (_) {}
    return { understood: {}, favorites: {}, notes: {}, expandedSynthesis: {} };
  }

  const userState = loadUserState();
  function saveUserState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(userState)); } catch (_) {}
  }

  // ---------- UI State ----------
  const ui = {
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
    mode: 'index', // 'index' | 'reader'
    activeEntryId: null,
    savedIndexScroll: 0,
    sidebarCollapsed: false,
    activeSlideIdx: 0,
    lightboxSlides: [],
    lightboxIdx: 0,
    reviewDeck: [],
    reviewIdx: 0,
    reviewRevealed: false,
  };

  // ---------- DOM Refs ----------
  const el = {
    appShell: document.getElementById('appShell'),
    sidebar: document.getElementById('sidebar'),
    sidebarBackdrop: document.getElementById('sidebarBackdrop'),
    brandHomeBtn: document.getElementById('brandHomeBtn'),
    collapseSidebarBtn: document.getElementById('collapseSidebarBtn'),
    searchInput: document.getElementById('searchInput'),
    searchKbd: document.getElementById('searchKbd'),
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

    // Stage
    stageBarLeft: document.getElementById('stageBarLeft'),
    stageBarRight: document.getElementById('stageBarRight'),
    stageScroll: document.getElementById('stageScroll'),
    readProgressBar: document.getElementById('readProgressBar'),
    indexView: document.getElementById('indexView'),
    readerView: document.getElementById('readerView'),
    indexHeader: document.getElementById('indexHeader'),
    synthesisBox: document.getElementById('synthesisBox'),
    subthemeTabs: document.getElementById('subthemeTabs'),
    activeChips: document.getElementById('activeChips'),
    entryList: document.getElementById('entryList'),

    // Filter popover
    filterPopover: document.getElementById('filterPopover'),
    clearFiltersBtn: document.getElementById('clearFiltersBtn'),
    formatSelect: document.getElementById('formatSelect'),
    statusSelect: document.getElementById('statusSelect'),
    authorSelect: document.getElementById('authorSelect'),
    tagSelect: document.getElementById('tagSelect'),
    sortSelect: document.getElementById('sortSelect'),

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

  // ---------- Helpers ----------
  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function catNo(order) {
    return `§ ${String(order).padStart(2, '0')}`;
  }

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

  function scopeLabel() {
    if (ui.quickView) {
      return { unread: 'Unread', favorite: 'Favorites', noted: 'Notes', articles: 'Long articles' }[ui.quickView] || 'Entries';
    }
    if (ui.pillar !== 'all') return pillarMap.get(ui.pillar)?.shortName || 'Discipline';
    return 'All entries';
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

  // ---------- Theme ----------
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

  // ---------- Populate Filter Selects ----------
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

  // ---------- Filtering & Sorting ----------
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

  // ---------- Render Sidebar ----------
  function renderSidebar() {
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

    document.querySelectorAll('.sidebar .nav-row[data-scope="all"]').forEach(btn => {
      btn.classList.toggle('active', ui.pillar === 'all' && !ui.quickView);
    });
    document.querySelectorAll('.sidebar .nav-row[data-quick]').forEach(btn => {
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

  // ---------- Render Contextual Stage Top Bar ----------
  function renderStageBar(items) {
    const isMobile = window.innerWidth <= 860;
    const sidebarBtnHtml = (ui.sidebarCollapsed || isMobile) ? `
      <button class="icon-btn" id="openSidebarBtn" title="Show sidebar ([)" aria-label="Show sidebar">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="9" y1="4" x2="9" y2="20"/></svg>
      </button>
    ` : '';

    if (ui.mode === 'index') {
      el.stageBarLeft.innerHTML = `
        ${sidebarBtnHtml}
        <span class="bar-crumb">${esc(scopeLabel())}</span>
        <span class="mono-meta">${items.length} ${items.length === 1 ? 'entry' : 'entries'}</span>
      `;
      el.stageBarRight.innerHTML = `
        <button class="btn-secondary btn-compact ${!el.filterPopover.hidden ? 'active' : ''}" id="filterToggleBtn" aria-expanded="${!el.filterPopover.hidden}">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><line x1="4" y1="6" x2="20" y2="6"/><line x1="7" y1="12" x2="17" y2="12"/><line x1="10" y1="18" x2="14" y2="18"/></svg>
          <span>Filter &amp; sort</span>
          ${hasSecondaryFilters() ? '<span class="filter-dot"></span>' : ''}
        </button>
      `;
    } else {
      const item = itemMap.get(ui.activeEntryId);
      if (!item) return;
      const ok = isUnderstood(item.id);
      const fav = isFavorite(item.id);
      const idx = ui.filteredIds.indexOf(item.id);
      const posText = idx >= 0 ? `${idx + 1} / ${ui.filteredIds.length}` : catNo(item.order);

      el.stageBarLeft.innerHTML = `
        ${sidebarBtnHtml}
        <button class="btn-ghost" id="backToIndexBtn" title="Back to list (Esc)">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
          <span>${esc(scopeLabel())}</span>
        </button>
        <span class="mono-meta">${posText}</span>
      `;
      el.stageBarRight.innerHTML = `
        <button class="icon-btn" id="barPrevEntryBtn" title="Previous entry (←)" ${idx <= 0 ? 'disabled style="opacity:0.35;cursor:default"' : ''}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
        </button>
        <button class="icon-btn" id="barNextEntryBtn" title="Next entry (→)" ${idx < 0 || idx >= ui.filteredIds.length - 1 ? 'disabled style="opacity:0.35;cursor:default"' : ''}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
        </button>
        <button class="btn-secondary btn-compact ${ok ? 'active-ok' : ''}" id="barUnderstoodBtn" title="Mark understood (U)">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
          <span>${ok ? 'Understood' : 'Mark understood'}</span>
        </button>
        <button class="btn-secondary btn-compact ${fav ? 'active-fav' : ''}" id="barFavBtn" title="Favorite (F)">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="${fav ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
          <span>${fav ? 'Favorited' : 'Favorite'}</span>
        </button>
        <a class="btn-secondary btn-compact" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">
          <span>On X</span>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg>
        </a>
      `;
    }
  }

  // ---------- VIEW A: Render Clean Editorial Index ----------
  function renderIndexView(items) {
    el.indexView.hidden = false;
    el.readerView.hidden = true;
    el.readProgressBar.style.transform = 'scaleX(0)';

    // Header
    if (ui.quickView) {
      const subs = {
        unread: 'Entries you have not yet marked as understood',
        favorite: 'Your starred entries for quick re-reading or recall',
        noted: 'Entries where you wrote a personal synthesis',
        articles: `All ${DATA.meta.totalArticles} full-length essays, cleanly typeset`,
      };
      el.indexHeader.innerHTML = `
        <div>
          <h1 class="index-title">${esc(scopeLabel())}</h1>
          <p class="index-sub">${esc(subs[ui.quickView])}</p>
        </div>
      `;
    } else if (ui.pillar !== 'all') {
      const p = pillarMap.get(ui.pillar);
      el.indexHeader.innerHTML = `
        <div>
          <div class="index-title-row">
            <span class="pillar-dot" style="width:10px;height:10px;background:${esc(p.accent)}"></span>
            <h1 class="index-title">${esc(p.name)}</h1>
          </div>
          <p class="index-sub">${esc(p.tagline.replace(/\.$/, ''))}</p>
        </div>
      `;
    } else {
      el.indexHeader.innerHTML = `
        <div>
          <h1 class="index-title">All entries</h1>
          <p class="index-sub">${DATA.items.length} curated essays, visual guides, and notes across ${DATA.pillars.length} disciplines</p>
        </div>
      `;
    }

    // Compact Collapsible Synthesis Banner (only inside a discipline)
    if (ui.pillar !== 'all' && !ui.quickView) {
      const p = pillarMap.get(ui.pillar);
      const expanded = Boolean(userState.expandedSynthesis[p.id]);
      el.synthesisBox.hidden = false;
      el.synthesisBox.style.setProperty('--pillar-accent', p.accent);
      el.synthesisBox.innerHTML = `
        <button class="synthesis-summary-btn" id="toggleSynthesisBtn" aria-expanded="${expanded}">
          <div>
            <div class="synthesis-label">Big picture synthesis</div>
            <p class="synthesis-headline">${esc(p.synthesis.headline.replace(/\.$/, ''))}</p>
          </div>
          <span class="synthesis-chevron">${expanded ? 'Hide ▴' : 'Read overview ▾'}</span>
        </button>
        <div class="synthesis-details" ${expanded ? '' : 'hidden'}>
          <p class="synthesis-overview">${esc(p.synthesis.overview)}</p>
          <ul class="synthesis-principles">
            ${p.synthesis.corePrinciples.map(cp => `<li>${esc(cp)}</li>`).join('')}
          </ul>
          ${p.synthesis.blindSpotNote ? `<div class="synthesis-note">${esc(p.synthesis.blindSpotNote)}</div>` : ''}
        </div>
      `;
    } else {
      el.synthesisBox.hidden = true;
      el.synthesisBox.innerHTML = '';
    }

    // Clean Underline Sub-theme Tabs
    if (ui.pillar !== 'all' && !ui.quickView) {
      const p = pillarMap.get(ui.pillar);
      const allCount = DATA.items.filter(i => i.pillar === p.id).length;
      el.subthemeTabs.hidden = false;
      el.subthemeTabs.innerHTML = `
        <button class="sub-tab ${ui.subtheme === 'all' ? 'active' : ''}" data-subtheme="all">All (${allCount})</button>
        ${p.subthemes.map(st => {
          const c = DATA.items.filter(i => i.pillar === p.id && i.subtheme === st).length;
          return `<button class="sub-tab ${ui.subtheme === st ? 'active' : ''}" data-subtheme="${esc(st)}">${esc(st)} (${c})</button>`;
        }).join('')}
      `;
    } else {
      el.subthemeTabs.hidden = true;
      el.subthemeTabs.innerHTML = '';
    }

    // Active secondary filter chips
    const chips = [];
    if (ui.search.trim()) chips.push(`Search: “${ui.search.trim()}”`);
    if (ui.format !== 'all') chips.push(ui.format);
    if (ui.status !== 'all') chips.push(ui.status);
    if (ui.author !== 'all') chips.push(`@${ui.author}`);
    if (ui.tag !== 'all') chips.push(`#${ui.tag}`);
    if (ui.sort !== 'curated') chips.push(`Sort: ${ui.sort}`);
    if (chips.length) {
      el.activeChips.hidden = false;
      el.activeChips.innerHTML = chips.map(c => `<span class="active-chip">${esc(c)}</span>`).join('') +
        '<button class="btn-link-sm" id="inlineResetBtn">Clear</button>';
    } else {
      el.activeChips.hidden = true;
      el.activeChips.innerHTML = '';
    }

    // Entry rows
    if (items.length === 0) {
      const scopedSearch = ui.search.trim() && (ui.pillar !== 'all' || ui.quickView);
      el.entryList.innerHTML = `
        <div class="empty-state">
          <p class="empty-title">No entries match this filter</p>
          <p class="empty-sub">Try clearing your filters or searching the full archive</p>
          <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
            ${scopedSearch ? `<button class="btn-primary" id="searchAllScopeBtn">Search all ${DATA.items.length} entries</button>` : ''}
            <button class="btn-secondary" id="emptyResetBtn">Reset filters</button>
          </div>
        </div>
      `;
      return;
    }

    el.entryList.innerHTML = items.map(item => {
      const p = pillarMap.get(item.pillar);
      const understood = isUnderstood(item.id);
      const fav = isFavorite(item.id);
      const noted = hasNote(item.id);
      const slideCount = (item.media || []).filter(m => m.url).length;
      const fmtHtml = item.isArticle
        ? '<span class="badge-article">Article</span>'
        : (item.format === 'Visual Thread' && slideCount > 1 ? `<span class="badge-plain">${slideCount} slides</span>` : `<span class="badge-plain">${esc(item.format)}</span>`);

      return `
        <div class="entry-row ${understood ? 'is-understood' : ''}" data-open-id="${esc(item.id)}" role="listitem" tabindex="0">
          <div class="entry-row-num">${catNo(item.order)}</div>
          <div class="entry-row-body">
            <h2 class="entry-row-title">${esc(item.title)}</h2>
            <p class="entry-row-thesis">${esc(item.thesis)}</p>
            <div class="entry-row-meta">
              ${ui.pillar === 'all' ? `<span class="entry-row-pillar"><span class="pillar-dot" style="background:${esc(p.accent)}"></span>${esc(p.shortName)}</span>` : `<span>${esc(item.subtheme)}</span>`}
              <span>@${esc(item.author.handle)}</span>
              ${fmtHtml}
              <span class="badge-plain">${item.readMinutes}m</span>
              ${item.lang !== 'EN' ? `<span class="badge-plain">${esc(item.lang)}→EN</span>` : ''}
            </div>
          </div>
          <div class="entry-row-right">
            ${noted ? '<span class="note-dot" title="Personal note saved"></span>' : ''}
            <button class="row-action-btn ${fav ? 'active-fav is-active' : ''}" data-action="fav" data-id="${esc(item.id)}" title="${fav ? 'Remove favorite' : 'Favorite'}" aria-label="Toggle favorite">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="${fav ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
            </button>
            <button class="row-action-btn ${understood ? 'active-ok is-active' : ''}" data-action="ok" data-id="${esc(item.id)}" title="${understood ? 'Mark unread' : 'Mark understood'}" aria-label="Toggle understood">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  // ---------- VIEW B: Render Full Editorial Reader ----------
  function renderReaderView(item) {
    el.indexView.hidden = true;
    el.readerView.hidden = false;
    el.stageScroll.scrollTop = 0;
    el.readProgressBar.style.transform = 'scaleX(0)';
    ui.activeSlideIdx = 0;

    const p = pillarMap.get(item.pillar);
    const idx = ui.filteredIds.indexOf(item.id);
    const prevId = idx > 0 ? ui.filteredIds[idx - 1] : null;
    const nextId = idx >= 0 && idx < ui.filteredIds.length - 1 ? ui.filteredIds[idx + 1] : null;

    const slides = [];
    if (item.articleCover) slides.push({ url: item.articleCover, type: 'photo', caption: 'Article cover' });
    for (const m of item.media || []) {
      if (m.url && m.url !== item.articleCover) {
        slides.push({ url: m.url, type: m.type || 'photo', caption: m.alt || '' });
      }
    }

    const galleryHtml = slides.length ? `
      <section class="gallery-block">
        <div class="gallery-head">
          <span class="section-label" style="margin:0">Visual slides (${slides.length}) — click image to expand</span>
          <span class="mono-meta" id="slideCounter">1 / ${slides.length}</span>
        </div>
        <div class="gallery-stage">
          ${slides.length > 1 ? '<button class="gallery-nav prev" id="slidePrevBtn" aria-label="Previous slide"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg></button>' : ''}
          <img class="gallery-main-img" id="slideMainImg" src="${esc(slides[0].url)}" alt="${esc(slides[0].caption || item.title)}" referrerpolicy="no-referrer" />
          ${slides.length > 1 ? '<button class="gallery-nav next" id="slideNextBtn" aria-label="Next slide"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg></button>' : ''}
        </div>
        ${slides[0].type === 'video' ? `<p style="font-size:13px;color:var(--ink-muted);margin:8px 0 0">Video preview — <a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer" style="color:var(--accent)">watch full clip on X</a></p>` : ''}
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

    el.readerView.innerHTML = `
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

        <nav class="entry-pager" aria-label="Entry navigation">
          ${prevId ? `<button class="btn-secondary btn-compact" data-open-id="${esc(prevId)}">← Previous entry</button>` : '<span></span>'}
          ${nextId ? `<button class="btn-secondary btn-compact" data-open-id="${esc(nextId)}">Next entry →</button>` : '<span></span>'}
        </nav>
      </article>
    `;

    // Wire slide gallery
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

    // Wire original language toggle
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

    // Wire notes autosave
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
        renderSidebar();
      }, 320);
    });
  }

  // ---------- Render All ----------
  function renderAll() {
    const items = getFilteredItems();
    ui.filteredIds = items.map(i => i.id);
    renderSidebar();
    renderStageBar(items);
    if (ui.mode === 'reader' && ui.activeEntryId && itemMap.has(ui.activeEntryId)) {
      renderReaderView(itemMap.get(ui.activeEntryId));
    } else {
      ui.mode = 'index';
      renderIndexView(items);
    }
  }

  // ---------- Actions ----------
  function openEntry(id) {
    if (!itemMap.has(id)) return;
    if (ui.mode === 'index') ui.savedIndexScroll = el.stageScroll.scrollTop;
    ui.mode = 'reader';
    ui.activeEntryId = id;
    el.filterPopover.hidden = true;
    renderAll();
  }

  function backToIndex() {
    ui.mode = 'index';
    ui.activeEntryId = null;
    renderAll();
    el.stageScroll.scrollTop = ui.savedIndexScroll;
  }

  function stepEntry(delta) {
    if (ui.mode !== 'reader' || !ui.activeEntryId) return;
    const idx = ui.filteredIds.indexOf(ui.activeEntryId);
    if (idx < 0) return;
    const nextIdx = idx + delta;
    if (nextIdx >= 0 && nextIdx < ui.filteredIds.length) {
      openEntry(ui.filteredIds[nextIdx]);
    }
  }

  function toggleUnderstood(id) {
    if (userState.understood[id]) delete userState.understood[id];
    else userState.understood[id] = true;
    saveUserState();
    const items = getFilteredItems();
    renderSidebar();
    renderStageBar(items);
    if (ui.mode === 'index') renderIndexView(items);
  }

  function toggleFavorite(id) {
    if (userState.favorites[id]) delete userState.favorites[id];
    else userState.favorites[id] = true;
    saveUserState();
    const items = getFilteredItems();
    renderSidebar();
    renderStageBar(items);
    if (ui.mode === 'index') renderIndexView(items);
  }

  function toggleSidebarCollapse(force) {
    const isMobile = window.innerWidth <= 860;
    if (isMobile) {
      const open = typeof force === 'boolean' ? force : !el.sidebar.classList.contains('mobile-open');
      el.sidebar.classList.toggle('mobile-open', open);
      el.sidebarBackdrop.hidden = !open;
      return;
    }
    ui.sidebarCollapsed = typeof force === 'boolean' ? force : !ui.sidebarCollapsed;
    el.appShell.classList.toggle('sidebar-collapsed', ui.sidebarCollapsed);
    renderStageBar(getFilteredItems());
  }

  function closeMobileSidebar() {
    el.sidebar.classList.remove('mobile-open');
    el.sidebarBackdrop.hidden = true;
  }

  function resetSecondaryFilters() {
    ui.format = 'all';
    ui.status = 'all';
    ui.author = 'all';
    ui.tag = 'all';
    ui.sort = 'curated';
    el.formatSelect.value = 'all';
    el.statusSelect.value = 'all';
    el.authorSelect.value = 'all';
    el.tagSelect.value = 'all';
    el.sortSelect.value = 'curated';
    renderAll();
  }

  function resetEverything() {
    ui.pillar = 'all';
    ui.subtheme = 'all';
    ui.quickView = null;
    ui.search = '';
    el.searchInput.value = '';
    el.searchKbd.hidden = false;
    ui.mode = 'index';
    ui.activeEntryId = null;
    ui.savedIndexScroll = 0;
    resetSecondaryFilters();
    el.stageScroll.scrollTop = 0;
  }

  // ---------- Lightbox ----------
  function openLightbox(slides, idx) {
    ui.lightboxSlides = slides;
    ui.lightboxIdx = idx;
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
    ui.reviewIdx = 0;
    ui.reviewRevealed = false;
    renderReviewCard();
  }

  function shuffleReviewDeck() {
    for (let i = ui.reviewDeck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ui.reviewDeck[i], ui.reviewDeck[j]] = [ui.reviewDeck[j], ui.reviewDeck[i]];
    }
    ui.reviewIdx = 0;
    ui.reviewRevealed = false;
    renderReviewCard();
    showToast('Deck shuffled');
  }

  function renderReviewCard() {
    if (ui.reviewDeck.length === 0) {
      el.reviewCounter.textContent = '0 / 0';
      el.reviewCard.innerHTML = `
        <div class="review-prompt-box">
          <h2 class="review-card-title">This deck is empty</h2>
          <p class="review-prompt-sub">Switch to All entries above or favorite a few items first</p>
        </div>
      `;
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
          <h3 style="font-family:var(--font-serif);font-size:22px;line-height:28px;font-weight:500;margin:0">${esc(item.title)}</h3>
          <p class="brief-thesis" style="margin:0;font-size:17px;line-height:26px">${esc(item.thesis)}</p>
          <ul class="brief-list" style="margin:0">
            ${item.takeaways.map(t => `<li>${esc(t)}</li>`).join('')}
          </ul>
          <div class="apply-callout">
            <strong>Apply this</strong>
            ${esc(item.action)}
          </div>
          ${note ? `<div class="synthesis-note" style="margin:0"><strong>Your note:</strong> ${esc(note)}</div>` : ''}
        </div>
      `;

      el.reviewControls.innerHTML = `
        <button class="btn-secondary btn-compact" id="revOpenFullBtn">Read full entry</button>
        <button class="btn-secondary btn-compact ${ok ? 'active-ok' : ''}" id="revToggleOkBtn">${ok ? 'Understood' : 'Mark understood'}</button>
        <button class="btn-primary btn-compact" id="revNextBtn">Next card</button>
      `;

      document.getElementById('revOpenFullBtn').addEventListener('click', () => {
        closeReview();
        openEntry(id);
      });
      document.getElementById('revToggleOkBtn').addEventListener('click', () => {
        toggleUnderstood(id);
        renderReviewCard();
      });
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

  // ---------- Event Wiring ----------
  el.brandHomeBtn.addEventListener('click', (e) => {
    e.preventDefault();
    resetEverything();
    closeMobileSidebar();
  });

  el.collapseSidebarBtn.addEventListener('click', () => toggleSidebarCollapse());
  el.sidebarBackdrop.addEventListener('click', closeMobileSidebar);

  el.sidebar.addEventListener('click', (e) => {
    const scopeBtn = e.target.closest('[data-scope="all"]');
    if (scopeBtn) {
      ui.pillar = 'all'; ui.subtheme = 'all'; ui.quickView = null;
      ui.mode = 'index'; ui.activeEntryId = null; ui.savedIndexScroll = 0;
      closeMobileSidebar();
      renderAll();
      el.stageScroll.scrollTop = 0;
      return;
    }
    const pBtn = e.target.closest('[data-pillar]');
    if (pBtn) {
      ui.pillar = pBtn.dataset.pillar; ui.subtheme = 'all'; ui.quickView = null;
      ui.mode = 'index'; ui.activeEntryId = null; ui.savedIndexScroll = 0;
      closeMobileSidebar();
      renderAll();
      el.stageScroll.scrollTop = 0;
      return;
    }
    const qBtn = e.target.closest('[data-quick]');
    if (qBtn) {
      ui.quickView = qBtn.dataset.quick; ui.pillar = 'all'; ui.subtheme = 'all';
      ui.mode = 'index'; ui.activeEntryId = null; ui.savedIndexScroll = 0;
      closeMobileSidebar();
      renderAll();
      el.stageScroll.scrollTop = 0;
    }
  });

  // Search in sidebar
  el.searchInput.addEventListener('input', () => {
    ui.search = el.searchInput.value;
    el.searchKbd.hidden = Boolean(ui.search);
    if (ui.mode === 'reader') {
      ui.mode = 'index';
      ui.activeEntryId = null;
    }
    renderAll();
  });

  // Delegated stage bar clicks
  el.stageBarLeft.addEventListener('click', (e) => {
    if (e.target.closest('#openSidebarBtn')) { toggleSidebarCollapse(window.innerWidth <= 860 ? true : false); return; }
    if (e.target.closest('#backToIndexBtn')) { backToIndex(); }
  });

  el.stageBarRight.addEventListener('click', (e) => {
    const filterBtn = e.target.closest('#filterToggleBtn');
    if (filterBtn) {
      e.stopPropagation();
      el.filterPopover.hidden = !el.filterPopover.hidden;
      el.moreMenu.hidden = true;
      renderStageBar(getFilteredItems());
      return;
    }
    if (e.target.closest('#barPrevEntryBtn')) { stepEntry(-1); return; }
    if (e.target.closest('#barNextEntryBtn')) { stepEntry(1); return; }
    if (e.target.closest('#barUnderstoodBtn') && ui.activeEntryId) { toggleUnderstood(ui.activeEntryId); return; }
    if (e.target.closest('#barFavBtn') && ui.activeEntryId) { toggleFavorite(ui.activeEntryId); }
  });

  // Filter popover
  el.filterPopover.addEventListener('click', (e) => e.stopPropagation());
  el.formatSelect.addEventListener('change', () => { ui.format = el.formatSelect.value; renderAll(); });
  el.statusSelect.addEventListener('change', () => { ui.status = el.statusSelect.value; renderAll(); });
  el.authorSelect.addEventListener('change', () => { ui.author = el.authorSelect.value; renderAll(); });
  el.tagSelect.addEventListener('change', () => { ui.tag = el.tagSelect.value; renderAll(); });
  el.sortSelect.addEventListener('change', () => { ui.sort = el.sortSelect.value; renderAll(); });
  el.clearFiltersBtn.addEventListener('click', resetSecondaryFilters);

  // Synthesis accordion
  el.synthesisBox.addEventListener('click', (e) => {
    if (!e.target.closest('#toggleSynthesisBtn') || ui.pillar === 'all') return;
    userState.expandedSynthesis[ui.pillar] = !userState.expandedSynthesis[ui.pillar];
    saveUserState();
    renderIndexView(getFilteredItems());
  });

  // Sub-theme tabs
  el.subthemeTabs.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-subtheme]');
    if (!tab) return;
    ui.subtheme = tab.dataset.subtheme;
    renderAll();
  });

  // Active chips clear
  el.activeChips.addEventListener('click', (e) => {
    if (e.target.closest('#inlineResetBtn')) {
      ui.search = '';
      el.searchInput.value = '';
      el.searchKbd.hidden = false;
      resetSecondaryFilters();
    }
  });

  // Index list clicks
  el.entryList.addEventListener('click', (e) => {
    if (e.target.closest('#searchAllScopeBtn')) {
      ui.pillar = 'all'; ui.subtheme = 'all'; ui.quickView = null;
      renderAll();
      return;
    }
    if (e.target.closest('#emptyResetBtn')) {
      resetEverything();
      return;
    }
    const actionBtn = e.target.closest('[data-action]');
    if (actionBtn) {
      e.stopPropagation();
      const id = actionBtn.dataset.id;
      if (actionBtn.dataset.action === 'fav') toggleFavorite(id);
      if (actionBtn.dataset.action === 'ok') toggleUnderstood(id);
      return;
    }
    const row = e.target.closest('[data-open-id]');
    if (row) openEntry(row.dataset.openId);
  });

  el.entryList.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const row = e.target.closest('[data-open-id]');
      if (row) openEntry(row.dataset.openId);
    }
  });

  // Reader view delegated clicks
  el.readerView.addEventListener('click', (e) => {
    const open = e.target.closest('[data-open-id]');
    if (open) { openEntry(open.dataset.openId); return; }
    const tagBtn = e.target.closest('[data-filter-tag]');
    if (tagBtn) {
      ui.pillar = 'all'; ui.subtheme = 'all'; ui.quickView = null;
      ui.tag = tagBtn.dataset.filterTag;
      el.tagSelect.value = ui.tag;
      ui.mode = 'index'; ui.activeEntryId = null;
      renderAll();
      showToast(`Filtered by #${ui.tag}`);
    }
  });

  // Reading scroll progress
  el.stageScroll.addEventListener('scroll', () => {
    if (ui.mode !== 'reader') return;
    const max = el.stageScroll.scrollHeight - el.stageScroll.clientHeight;
    const ratio = max > 0 ? Math.min(1, el.stageScroll.scrollTop / max) : 0;
    el.readProgressBar.style.transform = `scaleX(${ratio})`;
  });

  // Theme & Backup
  el.themeToggleBtn.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    applyTheme(current === 'dark' ? 'light' : 'dark');
  });

  el.moreMenuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    el.moreMenu.hidden = !el.moreMenu.hidden;
    el.filterPopover.hidden = true;
  });
  el.moreMenu.addEventListener('click', (e) => e.stopPropagation());

  document.addEventListener('click', () => {
    el.moreMenu.hidden = true;
    if (!el.filterPopover.hidden) {
      el.filterPopover.hidden = true;
      renderStageBar(getFilteredItems());
    }
  });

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

  el.importNotesBtn.addEventListener('click', () => {
    el.moreMenu.hidden = true;
    el.importFileInput.click();
  });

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
        userState.expandedSynthesis = parsed.expandedSynthesis || {};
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
    userState.understood = {};
    userState.favorites = {};
    userState.notes = {};
    saveUserState();
    renderAll();
    showToast('Reading progress cleared');
  });

  // Lightbox
  el.lightboxCloseBtn.addEventListener('click', closeLightbox);
  el.lightboxOverlay.addEventListener('click', (e) => { if (e.target === el.lightboxOverlay) closeLightbox(); });
  el.lightboxPrevBtn.addEventListener('click', () => {
    ui.lightboxIdx = (ui.lightboxIdx - 1 + ui.lightboxSlides.length) % ui.lightboxSlides.length;
    renderLightbox();
  });
  el.lightboxNextBtn.addEventListener('click', () => {
    ui.lightboxIdx = (ui.lightboxIdx + 1) % ui.lightboxSlides.length;
    renderLightbox();
  });

  // Review Studio
  el.reviewModeBtn.addEventListener('click', openReview);
  el.reviewCloseBtn.addEventListener('click', closeReview);
  el.reviewOverlay.addEventListener('click', (e) => { if (e.target === el.reviewOverlay) closeReview(); });
  el.reviewDeckSelect.addEventListener('change', () => buildReviewDeck(el.reviewDeckSelect.value));
  el.reviewShuffleBtn.addEventListener('click', shuffleReviewDeck);

  // Resize listener to show/hide mobile sidebar button cleanly
  window.addEventListener('resize', () => renderStageBar(getFilteredItems()));

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

    if (e.key === 'Escape') {
      if (!el.lightboxOverlay.hidden) { closeLightbox(); return; }
      if (!el.reviewOverlay.hidden) { closeReview(); return; }
      if (!el.filterPopover.hidden) { el.filterPopover.hidden = true; renderStageBar(getFilteredItems()); return; }
      if (ui.mode === 'reader') { backToIndex(); return; }
      closeMobileSidebar();
      return;
    }

    if (!el.lightboxOverlay.hidden) {
      if (e.key === 'ArrowLeft') el.lightboxPrevBtn.click();
      if (e.key === 'ArrowRight') el.lightboxNextBtn.click();
      return;
    }

    if (!el.reviewOverlay.hidden && !typing) {
      if (e.code === 'Space') {
        e.preventDefault();
        ui.reviewRevealed = !ui.reviewRevealed;
        renderReviewCard();
      } else if (e.key === 'ArrowRight') { stepReview(1); }
      else if (e.key === 'ArrowLeft') { stepReview(-1); }
      else if (e.key.toLowerCase() === 'u' && ui.reviewDeck[ui.reviewIdx]) {
        toggleUnderstood(ui.reviewDeck[ui.reviewIdx]);
        renderReviewCard();
      }
      return;
    }

    if (typing) return;

    if (e.key === '/') {
      e.preventDefault();
      if (ui.sidebarCollapsed) toggleSidebarCollapse(false);
      el.searchInput.focus();
    } else if (e.key === '[') {
      e.preventDefault();
      toggleSidebarCollapse();
    } else if (e.key.toLowerCase() === 'r') {
      openReview();
    } else if (ui.mode === 'reader') {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'k') { e.preventDefault(); stepEntry(-1); }
      else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'j') { e.preventDefault(); stepEntry(1); }
      else if (e.key.toLowerCase() === 'u' && ui.activeEntryId) { toggleUnderstood(ui.activeEntryId); }
      else if (e.key.toLowerCase() === 'f' && ui.activeEntryId) { toggleFavorite(ui.activeEntryId); }
    }
  });

  // ---------- Init ----------
  initTheme();
  populateFilterSelects();
  renderAll();
})();
