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
          collapsedSynthesis: parsed.collapsedSynthesis || {},
        };
      }
    } catch (_) {}
    return { understood: {}, favorites: {}, notes: {}, collapsedSynthesis: {} };
  }

  const userState = loadUserState();
  function saveUserState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(userState));
    } catch (_) {}
  }

  // ---------- UI Filter State ----------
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
    activeReaderId: null,
    activeSlideIdx: 0,
    lightboxSlides: [],
    lightboxIdx: 0,
    reviewDeck: [],
    reviewIdx: 0,
    reviewRevealed: false,
  };

  // ---------- DOM Refs ----------
  const el = {
    globalProgressChip: document.getElementById('globalProgressChip'),
    searchInput: document.getElementById('searchInput'),
    searchKbd: document.getElementById('searchKbd'),
    filterToggleBtn: document.getElementById('filterToggleBtn'),
    activeFilterDot: document.getElementById('activeFilterDot'),
    filterShelf: document.getElementById('filterShelf'),
    formatSelect: document.getElementById('formatSelect'),
    statusSelect: document.getElementById('statusSelect'),
    authorSelect: document.getElementById('authorSelect'),
    tagSelect: document.getElementById('tagSelect'),
    sortSelect: document.getElementById('sortSelect'),
    clearFiltersBtn: document.getElementById('clearFiltersBtn'),
    themeToggleBtn: document.getElementById('themeToggleBtn'),
    moreMenuBtn: document.getElementById('moreMenuBtn'),
    moreMenu: document.getElementById('moreMenu'),
    exportNotesBtn: document.getElementById('exportNotesBtn'),
    importNotesBtn: document.getElementById('importNotesBtn'),
    importFileInput: document.getElementById('importFileInput'),
    resetProgressBtn: document.getElementById('resetProgressBtn'),
    mobileMenuBtn: document.getElementById('mobileMenuBtn'),
    sidebar: document.getElementById('sidebar'),
    sidebarBackdrop: document.getElementById('sidebarBackdrop'),
    pillarNav: document.getElementById('pillarNav'),
    brandHomeBtn: document.getElementById('brandHomeBtn'),
    contextHeader: document.getElementById('contextHeader'),
    subBar: document.getElementById('subBar'),
    cardsGrid: document.getElementById('cardsGrid'),
    emptyState: document.getElementById('emptyState'),
    emptyResetBtn: document.getElementById('emptyResetBtn'),
    countAll: document.getElementById('count-all'),
    countFavorite: document.getElementById('count-favorite'),
    countUnread: document.getElementById('count-unread'),
    countNoted: document.getElementById('count-noted'),
    countArticles: document.getElementById('count-articles'),

    // Reader
    readerOverlay: document.getElementById('readerOverlay'),
    readerScroll: document.getElementById('readerScroll'),
    readerProgressBar: document.getElementById('readerProgressBar'),
    readerBody: document.getElementById('readerBody'),
    readerPrevBtn: document.getElementById('readerPrevBtn'),
    readerNextBtn: document.getElementById('readerNextBtn'),
    readerPos: document.getElementById('readerPos'),
    readerUnderstoodBtn: document.getElementById('readerUnderstoodBtn'),
    readerFavoriteBtn: document.getElementById('readerFavoriteBtn'),
    readerExternalLink: document.getElementById('readerExternalLink'),
    readerCloseBtn: document.getElementById('readerCloseBtn'),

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
    toastTimer = setTimeout(() => { el.toast.hidden = true; }, 2400);
  }

  function isUnderstood(id) { return Boolean(userState.understood[id]); }
  function isFavorite(id) { return Boolean(userState.favorites[id]); }
  function hasNote(id) { return Boolean((userState.notes[id] || '').trim()); }

  function formatProse(text) {
    if (!text) return '';
    const blocks = text.split(/\n\n+/).map(b => b.trim()).filter(Boolean);
    const out = [];
    let listType = null;

    const closeList = () => {
      if (listType) {
        out.push(`</${listType}>`);
        listType = null;
      }
    };

    const linkify = (safeStr) =>
      safeStr.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer" style="color:var(--accent);word-break:break-all">$1</a>');

    for (let i = 0; i < blocks.length; i++) {
      const block = blocks[i];
      const nextBlock = blocks[i + 1] || '';
      const isOrderedItem = /^1\.\s+/.test(block) && !block.includes('\n') && (listType === 'ol' || (/^1\.\s+/.test(nextBlock) && !nextBlock.includes('\n')));
      if (block.startsWith('## ')) {
        closeList();
        out.push(`<h2>${esc(block.slice(3))}</h2>`);
      } else if (block.startsWith('> ')) {
        closeList();
        out.push(`<blockquote>${linkify(esc(block.slice(2)).replace(/\n/g, '<br>'))}</blockquote>`);
      } else if (/^[-•]\s+/.test(block)) {
        if (listType !== 'ul') {
          closeList();
          out.push('<ul>');
          listType = 'ul';
        }
        const lines = block.split(/\n+/).map(l => l.replace(/^[-•]\s+/, '').trim()).filter(Boolean);
        for (const l of lines) {
          out.push(`<li>${linkify(esc(l))}</li>`);
        }
      } else if (isOrderedItem) {
        if (listType !== 'ol') {
          closeList();
          out.push('<ol>');
          listType = 'ol';
        }
        out.push(`<li>${linkify(esc(block.replace(/^1\.\s+/, '')))}</li>`);
      } else {
        closeList();
        out.push(`<p>${linkify(esc(block).replace(/\n/g, '<br>'))}</p>`);
      }
    }
    closeList();
    return out.join('');
  }

  function formatCount(n) {
    if (!n) return '';
    if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
    if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
    return String(n);
  }

  // ---------- Theme ----------
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    try { localStorage.setItem(THEME_KEY, theme); } catch (_) {}
  }

  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') {
      applyTheme(saved);
    } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      applyTheme('dark');
    } else {
      applyTheme('light');
    }
  }

  // ---------- Populate Filter Selects ----------
  function populateFilterSelects() {
    const authorCounts = new Map();
    const tagCounts = new Map();
    for (const item of DATA.items) {
      const h = item.author.handle;
      authorCounts.set(h, (authorCounts.get(h) || 0) + 1);
      for (const t of item.tags) {
        tagCounts.set(t, (tagCounts.get(t) || 0) + 1);
      }
    }

    const sortedAuthors = [...authorCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    el.authorSelect.innerHTML = '<option value="all">All authors</option>' +
      sortedAuthors.map(([h, c]) => `<option value="${esc(h)}">@${esc(h)} (${c})</option>`).join('');

    const sortedTags = [...tagCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    el.tagSelect.innerHTML = '<option value="all">All tags</option>' +
      sortedTags.map(([t, c]) => `<option value="${esc(t)}">#${esc(t)} (${c})</option>`).join('');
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

  function hasActiveSecondaryFilters() {
    return ui.format !== 'all' || ui.status !== 'all' || ui.author !== 'all' || ui.tag !== 'all' || ui.sort !== 'curated';
  }

  // ---------- Render Sidebar (Aligned 36px rows, no mini-bar clutter) ----------
  function renderSidebar() {
    const total = DATA.items.length;
    const absorbedTotal = DATA.items.filter(i => isUnderstood(i.id)).length;
    const favTotal = DATA.items.filter(i => isFavorite(i.id)).length;
    const notedTotal = DATA.items.filter(i => hasNote(i.id)).length;
    const unreadTotal = total - absorbedTotal;

    el.globalProgressChip.textContent = `${absorbedTotal} / ${total} read`;
    el.countAll.textContent = total;
    el.countFavorite.textContent = favTotal;
    el.countUnread.textContent = unreadTotal;
    el.countNoted.textContent = notedTotal;
    el.countArticles.textContent = DATA.meta.totalArticles;

    document.querySelectorAll('.sidebar .nav-item[data-pillar="all"]').forEach(btn => {
      btn.classList.toggle('active', ui.pillar === 'all' && !ui.quickView);
    });
    document.querySelectorAll('.sidebar .nav-item[data-quick]').forEach(btn => {
      btn.classList.toggle('active', ui.quickView === btn.dataset.quick);
    });

    el.pillarNav.innerHTML = DATA.pillars.map(p => {
      const count = DATA.items.filter(i => i.pillar === p.id).length;
      const isActive = ui.pillar === p.id && !ui.quickView;
      return `
        <button class="nav-item ${isActive ? 'active' : ''}" data-pillar="${esc(p.id)}">
          <span class="nav-title-wrap">
            <span class="nav-icon-slot"><span class="pillar-dot" style="background:${esc(p.accent)}"></span></span>
            <span class="nav-label">${esc(p.shortName)}</span>
          </span>
          <span class="nav-count">${count}</span>
        </button>
      `;
    }).join('');

    el.activeFilterDot.hidden = !hasActiveSecondaryFilters();
  }

  // ---------- Render Context Header (Asymmetric Overview + Digestion Ledger OR Pillar Synthesis) ----------
  function renderContextHeader() {
    if (ui.quickView) {
      const labels = {
        favorite: { title: 'Favorites', sub: 'Your highest-signal bookmarks for quick re-reading or recall' },
        unread: { title: 'Unread queue', sub: 'Entries not yet marked as understood' },
        noted: { title: 'Personal notes', sub: 'Entries where you wrote a synthesis in your own words' },
        articles: { title: 'Long articles', sub: 'All 16 full-length essays, cleanly typeset for deep reading' },
      };
      const cfg = labels[ui.quickView];
      el.contextHeader.innerHTML = `
        <div class="view-header">
          <h1 class="hero-title">${cfg.title}</h1>
          <p class="hero-sub">${cfg.sub}</p>
        </div>
      `;
      return;
    }

    if (ui.pillar === 'all') {
      const total = DATA.items.length;
      const absorbed = DATA.items.filter(i => isUnderstood(i.id)).length;
      const maxCount = Math.max(...DATA.pillars.map(p => DATA.items.filter(i => i.pillar === p.id).length));

      const ledgerRows = DATA.pillars.map(p => {
        const items = DATA.items.filter(i => i.pillar === p.id);
        const done = items.filter(i => isUnderstood(i.id)).length;
        const sharePct = Math.round((items.length / maxCount) * 100);
        const donePct = items.length ? Math.round((done / items.length) * 100) : 0;
        const barWidth = done > 0 ? donePct : sharePct;
        const barOpacity = done > 0 ? 1 : 0.28;
        return `
          <button class="ledger-row" data-jump-pillar="${esc(p.id)}" title="Open ${esc(p.name)}">
            <span class="pillar-dot" style="background:${esc(p.accent)}"></span>
            <span class="ledger-name">${esc(p.shortName)}</span>
            <span class="ledger-track">
              <span class="ledger-fill" style="display:block;width:${barWidth}%;background:${esc(p.accent)};opacity:${barOpacity}"></span>
            </span>
            <span class="ledger-num">${done}/${items.length}</span>
          </button>
        `;
      }).join('');

      el.contextHeader.innerHTML = `
        <div class="overview-split">
          <div class="overview-copy">
            <div class="overview-kicker">${total} entries · ${DATA.meta.totalArticles} long articles · ${DATA.meta.totalVisuals} visual guides</div>
            <h1 class="hero-title">Ninety-four essays &amp; playbooks, indexed to stick</h1>
            <p class="hero-sub">Stripped of timeline noise, re-grouped from scratch into six disciplines, and paired with takeaways, slide viewers, and active recall</p>
            <div class="hero-actions">
              <button class="btn-primary" id="heroReviewBtn">Start recall review</button>
              <button class="btn-secondary" id="heroArticlesBtn">Browse long articles</button>
            </div>
          </div>

          <div class="ledger-card" aria-label="Pillar index and reading progress">
            <div class="ledger-head">
              <span class="ledger-title">Archive ledger</span>
              <span class="ledger-stat">${absorbed} of ${total} absorbed</span>
            </div>
            <div class="ledger-rows">${ledgerRows}</div>
          </div>
        </div>
      `;
      return;
    }

    const p = pillarMap.get(ui.pillar);
    const collapsed = Boolean(userState.collapsedSynthesis[p.id]);
    const pillarItems = DATA.items.filter(i => i.pillar === p.id);
    const done = pillarItems.filter(i => isUnderstood(i.id)).length;

    el.contextHeader.innerHTML = `
      <div class="synthesis-box" style="--pillar-accent:${esc(p.accent)}">
        <div class="synthesis-top">
          <div>
            <div class="synthesis-meta">
              <span class="pillar-dot" style="background:${esc(p.accent)}"></span>
              <span>Theme synthesis · ${pillarItems.length} entries · ${done} absorbed</span>
            </div>
            <h1 class="synthesis-title">${esc(p.name)}</h1>
          </div>
          <button class="btn-secondary btn-compact" id="toggleSynthesisBtn" data-pillar-id="${esc(p.id)}">
            ${collapsed ? 'Show synthesis' : 'Hide synthesis'}
          </button>
        </div>
        <div class="synthesis-body" ${collapsed ? 'hidden' : ''}>
          <p class="synthesis-headline">${esc(p.synthesis.headline.replace(/\.$/, ''))}</p>
          <p class="synthesis-overview">${esc(p.synthesis.overview)}</p>
          <ul class="synthesis-principles">
            ${p.synthesis.corePrinciples.map(cp => `<li>${esc(cp)}</li>`).join('')}
          </ul>
          ${p.synthesis.blindSpotNote ? `<div class="synthesis-note">${esc(p.synthesis.blindSpotNote)}</div>` : ''}
        </div>
      </div>
    `;
  }

  // ---------- Render Sub-bar ----------
  function renderSubBar(items) {
    let leftHtml = '';
    if (ui.pillar !== 'all' && !ui.quickView) {
      const p = pillarMap.get(ui.pillar);
      const allCount = DATA.items.filter(i => i.pillar === p.id).length;
      leftHtml = `
        <div class="pill-strip">
          <button class="sub-tab ${ui.subtheme === 'all' ? 'active' : ''}" data-subtheme="all">All (${allCount})</button>
          ${p.subthemes.map(st => {
            const c = DATA.items.filter(i => i.pillar === p.id && i.subtheme === st).length;
            return `<button class="sub-tab ${ui.subtheme === st ? 'active' : ''}" data-subtheme="${esc(st)}">${esc(st)} (${c})</button>`;
          }).join('')}
        </div>
      `;
    } else {
      const activeTags = [];
      if (ui.search.trim()) activeTags.push(`Search: “${esc(ui.search.trim())}”`);
      if (ui.format !== 'all') activeTags.push(esc(ui.format));
      if (ui.author !== 'all') activeTags.push(`@${esc(ui.author)}`);
      if (ui.tag !== 'all') activeTags.push(`#${esc(ui.tag)}`);
      leftHtml = activeTags.length
        ? `<div class="pill-strip">${activeTags.map(t => `<span class="tag-chip" style="cursor:default">${t}</span>`).join('')}<button class="btn-link" style="height:28px" id="inlineClearBtn">Clear</button></div>`
        : `<div class="result-meta">Select any entry to open the reader, slide gallery, and notes</div>`;
    }

    el.subBar.innerHTML = `
      ${leftHtml}
      <div class="result-meta">${items.length} ${items.length === 1 ? 'entry' : 'entries'}</div>
    `;
  }

  // ---------- Render Entry Cards (Signature § catalog numbers, calm hierarchy) ----------
  function renderCards(items) {
    ui.filteredIds = items.map(i => i.id);
    if (items.length === 0) {
      el.cardsGrid.innerHTML = '';
      el.emptyState.hidden = false;
      return;
    }
    el.emptyState.hidden = true;

    el.cardsGrid.innerHTML = items.map(item => {
      const p = pillarMap.get(item.pillar);
      const understood = isUnderstood(item.id);
      const fav = isFavorite(item.id);
      const noted = hasNote(item.id);

      const photoMedia = (item.media || []).filter(m => m.url);
      const slideCount = photoMedia.length;
      const formatLabel = item.format === 'Visual Thread' && slideCount > 1
        ? `${slideCount} slides`
        : item.format;

      const mediaHintHtml = slideCount > 0 ? `
        <div class="card-media-hint">
          ${photoMedia.slice(0, 3).map(m => `<img class="card-thumb" src="${esc(m.url)}" alt="" loading="lazy" referrerpolicy="no-referrer" />`).join('')}
          <span class="card-media-label">${slideCount === 1 ? (photoMedia[0].type === 'video' ? '1 video preview' : '1 visual card') : `${slideCount} slides`}</span>
        </div>
      ` : '';

      return `
        <article class="entry-card ${understood ? 'is-understood' : ''}" data-open-id="${esc(item.id)}" tabindex="0">
          <div>
            <div class="card-meta-top">
              <span class="card-kicker">
                <span class="catalog-num">${catNo(item.order)}</span>
                <span class="pillar-dot" style="background:${esc(p.accent)}"></span>
                <span class="card-kicker-text">${esc(ui.pillar === 'all' ? p.shortName : item.subtheme)}</span>
              </span>
              <span class="card-badges">
                ${item.lang !== 'EN' ? `<span title="Translated from ${esc(item.lang)} to English">${esc(item.lang)}→EN</span>` : ''}
                <span class="${item.isArticle ? 'badge-article' : ''}">${esc(formatLabel)}</span>
                <span>${item.readMinutes}m</span>
              </span>
            </div>

            <h2 class="card-title">${esc(item.title)}</h2>
            <p class="card-thesis">${esc(item.thesis)}</p>
            ${mediaHintHtml}
          </div>

          <div class="card-footer">
            <div class="card-author">
              <span class="card-author-handle">@${esc(item.author.handle)}</span>
              ${item.metrics.likes ? `<span class="card-likes">· ${formatCount(item.metrics.likes)} likes</span>` : ''}
            </div>
            <div class="card-quick-actions">
              ${noted ? '<span class="note-indicator" title="Personal note saved"></span>' : ''}
              <button class="card-icon-btn ${fav ? 'active-fav' : ''}" data-action="fav" data-id="${esc(item.id)}" title="${fav ? 'Remove favorite' : 'Favorite'}" aria-label="Toggle favorite">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="${fav ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
              </button>
              <button class="card-icon-btn ${understood ? 'active-ok' : ''}" data-action="ok" data-id="${esc(item.id)}" title="${understood ? 'Mark unread' : 'Mark understood'}" aria-label="Toggle understood">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
              </button>
            </div>
          </div>
        </article>
      `;
    }).join('');
  }

  function renderAll() {
    const items = getFilteredItems();
    renderSidebar();
    renderContextHeader();
    renderSubBar(items);
    renderCards(items);
  }

  // ---------- Reader Sheet ----------
  function openReader(id) {
    const item = itemMap.get(id);
    if (!item) return;
    ui.activeReaderId = id;
    ui.activeSlideIdx = 0;

    const p = pillarMap.get(item.pillar);
    const idx = ui.filteredIds.indexOf(id);
    const total = ui.filteredIds.length || DATA.items.length;

    el.readerPos.textContent = idx >= 0 ? `${idx + 1} / ${total}` : `${item.order} / ${DATA.items.length}`;
    el.readerExternalLink.href = item.url;
    syncReaderButtons(id);

    const slides = [];
    if (item.articleCover) {
      slides.push({ url: item.articleCover, type: 'photo', caption: 'Article cover' });
    }
    for (const m of item.media || []) {
      if (m.url && m.url !== item.articleCover) {
        slides.push({
          url: m.url,
          type: m.type || 'photo',
          videoUrl: m.video_url || '',
          caption: m.alt || '',
        });
      }
    }

    const galleryHtml = slides.length ? `
      <section class="gallery-block" id="readerGallery">
        <div class="gallery-head">
          <span class="brief-section-label" style="margin:0">Visual slides (${slides.length}) — click image to expand</span>
          <span class="reader-pos" id="slideCounter">1 / ${slides.length}</span>
        </div>
        <div class="gallery-stage">
          ${slides.length > 1 ? '<button class="gallery-nav prev" id="slidePrevBtn" aria-label="Previous slide"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg></button>' : ''}
          <img class="gallery-main-img" id="slideMainImg" src="${esc(slides[0].url)}" alt="${esc(slides[0].caption || item.title)}" referrerpolicy="no-referrer" />
          ${slides.length > 1 ? '<button class="gallery-nav next" id="slideNextBtn" aria-label="Next slide"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg></button>' : ''}
        </div>
        ${slides[0].type === 'video' ? `<p style="font-size:13px;color:var(--ink-muted);margin:8px 0 0">Video preview — <a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer" style="color:var(--accent)">watch full clip on X</a></p>` : ''}
        ${slides.length > 1 ? `
          <div class="gallery-thumbs" id="slideThumbs">
            ${slides.map((s, i) => `<img class="gallery-thumb ${i === 0 ? 'active' : ''}" data-slide-idx="${i}" src="${esc(s.url)}" alt="Slide ${i + 1}" loading="lazy" referrerpolicy="no-referrer" />`).join('')}
          </div>
        ` : ''}
      </section>
    ` : '';

    const quoteHtml = item.quote ? `
      <div class="quote-embed">
        <div class="quote-embed-head">Quoted @${esc(item.quote.author_handle)}${item.quote.author_name ? ` (${esc(item.quote.author_name)})` : ''}</div>
        <div>${esc(item.quote.text).replace(/\n/g, '<br>')}</div>
      </div>
    ` : '';

    const noteVal = userState.notes[item.id] || '';
    const langFull = item.lang === 'ZH' ? 'Chinese' : item.lang === 'TR' ? 'Turkish' : '';
    const langLabel = item.originalBodyText
      ? `Translated from ${langFull} to English`
      : (item.isArticle ? 'Full article' : 'Original post');

    el.readerBody.innerHTML = `
      <div class="reader-kicker">
        <span class="catalog-num">${catNo(item.order)}</span>
        <span class="pillar-dot" style="background:${esc(p.accent)}"></span>
        <span>${esc(p.shortName)}</span>
        <span>/</span>
        <span>${esc(item.subtheme)}</span>
        <span>·</span>
        <span>${esc(item.format)}</span>
      </div>

      <h1 class="reader-title" id="readerTitle">${esc(item.title)}</h1>

      <div class="reader-byline">
        <div class="author-block">
          ${item.author.avatar ? `<img class="author-avatar" src="${esc(item.author.avatar)}" alt="" referrerpolicy="no-referrer" />` : ''}
          <div>
            <div class="author-name">${esc(item.author.name)}</div>
            <div class="author-sub">@${esc(item.author.handle)}${item.dateLabel ? ` · ${esc(item.dateLabel)}` : ''} · ${item.readMinutes} min read</div>
          </div>
        </div>
        ${item.metrics.likes ? `<div class="reader-pos">${formatCount(item.metrics.likes)} likes${item.metrics.bookmarks ? ` · ${formatCount(item.metrics.bookmarks)} bookmarks` : ''}</div>` : ''}
      </div>

      <section class="brief-box" style="--pillar-accent:${esc(p.accent)}">
        <div class="brief-section-label">Core thesis</div>
        <p class="brief-thesis">${esc(item.thesis)}</p>

        <div class="brief-section-label">Key takeaways</div>
        <ul class="brief-list">
          ${item.takeaways.map(t => `<li>${esc(t)}</li>`).join('')}
        </ul>

        <div class="apply-callout">
          <strong>Apply this</strong>
          ${esc(item.action)}
        </div>
      </section>

      ${galleryHtml}

      <section class="source-section">
        <div class="source-header">
          <span class="brief-section-label" style="margin:0">${esc(langLabel)}${item.articleTitle ? ` — ${esc(item.articleTitle)}` : ''}</span>
          ${item.originalBodyText ? `<button class="btn-link" id="toggleOriginalLangBtn" style="height:28px">View original (${esc(item.lang)})</button>` : ''}
        </div>
        <div class="source-prose" id="readerSourceProse">${formatProse(item.bodyText)}</div>
        ${quoteHtml}
      </section>

      <div class="reader-tags">
        ${item.tags.map(t => `<button class="tag-chip" data-filter-tag="${esc(t)}">#${esc(t)}</button>`).join('')}
      </div>

      <section class="note-box">
        <div class="note-header">
          <label class="brief-section-label" for="readerNoteInput" style="margin:0">Personal notes</label>
          <span class="note-saved" id="noteSavedLabel"></span>
        </div>
        <textarea id="readerNoteInput" class="note-textarea" placeholder="Restate the sharpest idea in your own words to lock it in (saves locally)">${esc(noteVal)}</textarea>
      </section>
    `;

    if (slides.length) {
      const mainImg = document.getElementById('slideMainImg');
      const counter = document.getElementById('slideCounter');
      const thumbsWrap = document.getElementById('slideThumbs');

      const setSlide = (newIdx) => {
        ui.activeSlideIdx = (newIdx + slides.length) % slides.length;
        mainImg.src = slides[ui.activeSlideIdx].url;
        counter.textContent = `${ui.activeSlideIdx + 1} / ${slides.length}`;
        if (thumbsWrap) {
          thumbsWrap.querySelectorAll('.gallery-thumb').forEach((th, i) => {
            th.classList.toggle('active', i === ui.activeSlideIdx);
          });
        }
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
      origToggleBtn.addEventListener('click', () => {
        showingOriginal = !showingOriginal;
        proseEl.innerHTML = formatProse(showingOriginal ? item.originalBodyText : item.bodyText);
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
        const val = noteInput.value;
        if (val.trim()) userState.notes[item.id] = val;
        else delete userState.notes[item.id];
        saveUserState();
        savedLabel.textContent = 'Saved';
        renderSidebar();
        renderCards(getFilteredItems());
      }, 350);
    });

    el.readerBody.querySelectorAll('[data-filter-tag]').forEach(btn => {
      btn.addEventListener('click', () => {
        ui.tag = btn.dataset.filterTag;
        el.tagSelect.value = ui.tag;
        el.filterShelf.hidden = false;
        el.filterToggleBtn.setAttribute('aria-expanded', 'true');
        closeReader();
        renderAll();
      });
    });

    el.readerOverlay.hidden = false;
    el.readerScroll.scrollTop = 0;
    el.readerProgressBar.style.transform = 'scaleX(0)';
    document.body.style.overflow = 'hidden';
  }

  function syncReaderButtons(id) {
    const ok = isUnderstood(id);
    const fav = isFavorite(id);
    el.readerUnderstoodBtn.classList.toggle('active-ok', ok);
    el.readerUnderstoodBtn.querySelector('span').textContent = ok ? 'Understood' : 'Mark understood';
    el.readerFavoriteBtn.classList.toggle('active-fav', fav);
    el.readerFavoriteBtn.querySelector('span').textContent = fav ? 'Favorited' : 'Favorite';
  }

  function closeReader() {
    el.readerOverlay.hidden = true;
    ui.activeReaderId = null;
    if (el.reviewOverlay.hidden) document.body.style.overflow = '';
  }

  function stepReader(delta) {
    if (!ui.activeReaderId) return;
    const pool = ui.filteredIds.length ? ui.filteredIds : DATA.items.map(i => i.id);
    const idx = pool.indexOf(ui.activeReaderId);
    if (idx < 0) return;
    const nextIdx = (idx + delta + pool.length) % pool.length;
    openReader(pool[nextIdx]);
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

  function closeLightbox() {
    el.lightboxOverlay.hidden = true;
  }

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
          <p class="review-prompt-sub">Switch to All 94 entries above or favorite a few items first</p>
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
          <div class="reader-kicker" style="justify-content:center">
            <span class="catalog-num">${catNo(item.order)}</span>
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
          <div class="reader-kicker" style="margin-bottom:0">
            <span class="catalog-num">${catNo(item.order)}</span>
            <span class="pillar-dot" style="background:${esc(p.accent)}"></span>
            <span>${esc(item.subtheme)}</span>
          </div>
          <h3 class="card-title" style="margin:0;font-size:22px;line-height:28px">${esc(item.title)}</h3>
          <p class="brief-thesis" style="margin:0;font-size:17px;line-height:26px">${esc(item.thesis)}</p>
          <ul class="brief-list" style="margin:0">
            ${item.takeaways.map(t => `<li>${esc(t)}</li>`).join('')}
          </ul>
          <div class="apply-callout">
            <strong>Apply this</strong>
            ${esc(item.action)}
          </div>
          ${note ? `<div class="synthesis-note" style="margin-top:0"><strong>Your note:</strong> ${esc(note)}</div>` : ''}
        </div>
      `;

      el.reviewControls.innerHTML = `
        <button class="btn-secondary btn-compact" id="revOpenFullBtn">Read full entry</button>
        <button class="btn-secondary btn-compact ${ok ? 'active-ok' : ''}" id="revToggleOkBtn">${ok ? 'Understood' : 'Mark understood'}</button>
        <button class="btn-primary btn-compact" id="revNextBtn">Next card</button>
      `;

      document.getElementById('revOpenFullBtn').addEventListener('click', () => {
        el.reviewOverlay.hidden = true;
        openReader(id);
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
    document.body.style.overflow = 'hidden';
  }

  function closeReview() {
    el.reviewOverlay.hidden = true;
    if (el.readerOverlay.hidden) document.body.style.overflow = '';
  }

  // ---------- State Mutations ----------
  function toggleUnderstood(id) {
    if (userState.understood[id]) delete userState.understood[id];
    else userState.understood[id] = true;
    saveUserState();
    if (ui.activeReaderId === id) syncReaderButtons(id);
    renderAll();
  }

  function toggleFavorite(id) {
    if (userState.favorites[id]) delete userState.favorites[id];
    else userState.favorites[id] = true;
    saveUserState();
    if (ui.activeReaderId === id) syncReaderButtons(id);
    renderAll();
  }

  function resetAllFilters() {
    ui.pillar = 'all';
    ui.subtheme = 'all';
    ui.quickView = null;
    ui.search = '';
    ui.format = 'all';
    ui.status = 'all';
    ui.author = 'all';
    ui.tag = 'all';
    ui.sort = 'curated';
    el.searchInput.value = '';
    el.searchKbd.hidden = false;
    el.formatSelect.value = 'all';
    el.statusSelect.value = 'all';
    el.authorSelect.value = 'all';
    el.tagSelect.value = 'all';
    el.sortSelect.value = 'curated';
    renderAll();
  }

  function closeMobileSidebar() {
    el.sidebar.classList.remove('open');
    el.sidebarBackdrop.hidden = true;
  }

  // ---------- Event Wiring ----------
  el.brandHomeBtn.addEventListener('click', (e) => {
    e.preventDefault();
    resetAllFilters();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  el.searchInput.addEventListener('input', () => {
    ui.search = el.searchInput.value;
    el.searchKbd.hidden = Boolean(ui.search);
    renderAll();
  });

  el.filterToggleBtn.addEventListener('click', () => {
    const isHidden = el.filterShelf.hidden;
    el.filterShelf.hidden = !isHidden;
    el.filterToggleBtn.setAttribute('aria-expanded', String(isHidden));
    el.filterToggleBtn.classList.toggle('active', isHidden);
  });

  el.formatSelect.addEventListener('change', () => { ui.format = el.formatSelect.value; renderAll(); });
  el.statusSelect.addEventListener('change', () => { ui.status = el.statusSelect.value; renderAll(); });
  el.authorSelect.addEventListener('change', () => { ui.author = el.authorSelect.value; renderAll(); });
  el.tagSelect.addEventListener('change', () => { ui.tag = el.tagSelect.value; renderAll(); });
  el.sortSelect.addEventListener('change', () => { ui.sort = el.sortSelect.value; renderAll(); });
  el.clearFiltersBtn.addEventListener('click', resetAllFilters);
  el.emptyResetBtn.addEventListener('click', resetAllFilters);

  el.themeToggleBtn.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    applyTheme(current === 'dark' ? 'light' : 'dark');
  });

  el.moreMenuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    el.moreMenu.hidden = !el.moreMenu.hidden;
  });
  document.addEventListener('click', () => { el.moreMenu.hidden = true; });
  el.moreMenu.addEventListener('click', (e) => e.stopPropagation());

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
        userState.collapsedSynthesis = parsed.collapsedSynthesis || {};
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

  el.sidebar.addEventListener('click', (e) => {
    const pBtn = e.target.closest('[data-pillar]');
    if (pBtn) {
      ui.pillar = pBtn.dataset.pillar;
      ui.subtheme = 'all';
      ui.quickView = null;
      closeMobileSidebar();
      renderAll();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const qBtn = e.target.closest('[data-quick]');
    if (qBtn) {
      ui.quickView = qBtn.dataset.quick;
      ui.pillar = 'all';
      ui.subtheme = 'all';
      closeMobileSidebar();
      renderAll();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });

  el.mobileMenuBtn.addEventListener('click', () => {
    const open = el.sidebar.classList.toggle('open');
    el.sidebarBackdrop.hidden = !open;
  });
  el.sidebarBackdrop.addEventListener('click', closeMobileSidebar);

  el.contextHeader.addEventListener('click', (e) => {
    if (e.target.closest('#heroReviewBtn')) {
      openReview();
      return;
    }
    if (e.target.closest('#heroArticlesBtn')) {
      ui.quickView = 'articles';
      ui.pillar = 'all';
      ui.subtheme = 'all';
      renderAll();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const jump = e.target.closest('[data-jump-pillar]');
    if (jump) {
      ui.pillar = jump.dataset.jumpPillar;
      ui.subtheme = 'all';
      ui.quickView = null;
      renderAll();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const toggle = e.target.closest('#toggleSynthesisBtn');
    if (toggle) {
      const pid = toggle.dataset.pillarId;
      userState.collapsedSynthesis[pid] = !userState.collapsedSynthesis[pid];
      saveUserState();
      renderContextHeader();
    }
  });

  el.subBar.addEventListener('click', (e) => {
    const sub = e.target.closest('[data-subtheme]');
    if (sub) {
      ui.subtheme = sub.dataset.subtheme;
      renderAll();
      return;
    }
    if (e.target.closest('#inlineClearBtn')) {
      resetAllFilters();
    }
  });

  el.cardsGrid.addEventListener('click', (e) => {
    const actionBtn = e.target.closest('[data-action]');
    if (actionBtn) {
      e.stopPropagation();
      const id = actionBtn.dataset.id;
      if (actionBtn.dataset.action === 'fav') toggleFavorite(id);
      if (actionBtn.dataset.action === 'ok') toggleUnderstood(id);
      return;
    }
    const card = e.target.closest('[data-open-id]');
    if (card) openReader(card.dataset.openId);
  });

  el.cardsGrid.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const card = e.target.closest('[data-open-id]');
      if (card) openReader(card.dataset.openId);
    }
  });

  el.readerCloseBtn.addEventListener('click', closeReader);
  el.readerOverlay.addEventListener('click', (e) => {
    if (e.target === el.readerOverlay) closeReader();
  });
  el.readerPrevBtn.addEventListener('click', () => stepReader(-1));
  el.readerNextBtn.addEventListener('click', () => stepReader(1));
  el.readerUnderstoodBtn.addEventListener('click', () => {
    if (ui.activeReaderId) toggleUnderstood(ui.activeReaderId);
  });
  el.readerFavoriteBtn.addEventListener('click', () => {
    if (ui.activeReaderId) toggleFavorite(ui.activeReaderId);
  });
  el.readerScroll.addEventListener('scroll', () => {
    const max = el.readerScroll.scrollHeight - el.readerScroll.clientHeight;
    const ratio = max > 0 ? Math.min(1, el.readerScroll.scrollTop / max) : 0;
    el.readerProgressBar.style.transform = `scaleX(${ratio})`;
  });

  el.lightboxCloseBtn.addEventListener('click', closeLightbox);
  el.lightboxOverlay.addEventListener('click', (e) => {
    if (e.target === el.lightboxOverlay) closeLightbox();
  });
  el.lightboxPrevBtn.addEventListener('click', () => {
    ui.lightboxIdx = (ui.lightboxIdx - 1 + ui.lightboxSlides.length) % ui.lightboxSlides.length;
    renderLightbox();
  });
  el.lightboxNextBtn.addEventListener('click', () => {
    ui.lightboxIdx = (ui.lightboxIdx + 1) % ui.lightboxSlides.length;
    renderLightbox();
  });

  el.reviewModeBtn.addEventListener('click', openReview);
  el.reviewCloseBtn.addEventListener('click', closeReview);
  el.reviewOverlay.addEventListener('click', (e) => {
    if (e.target === el.reviewOverlay) closeReview();
  });
  el.reviewDeckSelect.addEventListener('change', () => buildReviewDeck(el.reviewDeckSelect.value));
  el.reviewShuffleBtn.addEventListener('click', shuffleReviewDeck);

  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

    if (e.key === 'Escape') {
      if (!el.lightboxOverlay.hidden) { closeLightbox(); return; }
      if (!el.readerOverlay.hidden) { closeReader(); return; }
      if (!el.reviewOverlay.hidden) { closeReview(); return; }
      if (el.sidebar.classList.contains('open')) { closeMobileSidebar(); return; }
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
      } else if (e.key === 'ArrowRight') {
        stepReview(1);
      } else if (e.key === 'ArrowLeft') {
        stepReview(-1);
      } else if (e.key.toLowerCase() === 'u' && ui.reviewDeck[ui.reviewIdx]) {
        toggleUnderstood(ui.reviewDeck[ui.reviewIdx]);
        renderReviewCard();
      }
      return;
    }

    if (!el.readerOverlay.hidden && !typing) {
      if (e.key === 'ArrowLeft') stepReader(-1);
      if (e.key === 'ArrowRight') stepReader(1);
      return;
    }

    if (!typing && e.key === '/') {
      e.preventDefault();
      el.searchInput.focus();
    }
  });

  initTheme();
  populateFilterSelects();
  renderAll();
})();
