/**
 * Sententiae — ラテン語格言100選
 * Compact E-Book Reader (1 Sententia per page), Table of Contents, and Lexicon (words.json).
 */

const STORAGE_KEYS = {
  bookmarks: 'sententiae_bookmarks_v1',
  theme: 'sententiae_theme_v1',
  prefs: 'sententiae_prefs_v1',
  lastPageId: 'sententiae_last_page_v1',
};

const TOC_CATEGORIES = [
  'すべて',
  '人生・時間',
  '知恵・学び',
  '勇気・行動',
  '愛・人間',
  '運命・哲学',
  '法・社会',
  '栞（保存済）',
];

const POS_FILTERS = ['すべて', '名詞', '動詞', '形容詞', '副詞', '前置詞', '代名詞', '接続詞・他'];

const state = {
  phrases: [],
  words: [],
  currentIndex: 0, // 0 .. phrases.length - 1
  activeView: 'reader', // 'reader' | 'toc' | 'lexicon'
  quizHidden: false,
  bookmarks: new Set(),
  displayPrefs: {
    reading: true,
    english: true,
    japanese: true,
    linguistics: true,
  },
  tocCategory: 'すべて',
  tocQuery: '',
  lexiconPos: 'すべて',
  lexiconQuery: '',
  highlightedLemma: null,
  toastTimer: null,
};

const el = {
  brandReset: document.getElementById('brand-reset'),
  viewButtons: document.querySelectorAll('[data-view]'),
  headerRandomBtn: document.getElementById('header-random-btn'),
  themeToggleBtn: document.getElementById('theme-toggle-btn'),
  mobileTocLabel: document.getElementById('mobile-toc-label'),

  // Loading / Error
  loadingState: document.getElementById('loading-state'),
  errorState: document.getElementById('error-state'),
  errorMessage: document.getElementById('error-message'),
  retryBtn: document.getElementById('retry-btn'),

  // Reader View
  readerView: document.getElementById('reader-view'),
  pageIndicator: document.getElementById('page-indicator'),
  readerCategory: document.getElementById('reader-category'),
  displayToggleButtons: document.querySelectorAll('[data-toggle]'),
  bookPage: document.getElementById('book-page'),
  pageAuthor: document.getElementById('page-author'),
  quizToggleBtn: document.getElementById('quiz-toggle-btn'),
  pageCopyBtn: document.getElementById('page-copy-btn'),
  pageFavBtn: document.getElementById('page-fav-btn'),
  pageLatin: document.getElementById('page-latin'),
  pageReading: document.getElementById('page-reading'),
  revealCover: document.getElementById('reveal-cover'),
  pageBody: document.getElementById('page-body'),
  pageEnglish: document.getElementById('page-english'),
  pageJapanese: document.getElementById('page-japanese'),
  pageWords: document.getElementById('page-words'),
  pageGrammar: document.getElementById('page-grammar'),
  pageNote: document.getElementById('page-note'),
  prevPageBtn: document.getElementById('prev-page-btn'),
  openTocBtn: document.getElementById('open-toc-btn'),
  nextPageBtn: document.getElementById('next-page-btn'),

  // TOC View
  tocView: document.getElementById('toc-view'),
  tocCount: document.getElementById('toc-count'),
  tocSearchInput: document.getElementById('toc-search-input'),
  tocSearchClear: document.getElementById('toc-search-clear'),
  tocCategoryBar: document.getElementById('toc-category-bar'),
  tocList: document.getElementById('toc-list'),
  tocEmpty: document.getElementById('toc-empty'),
  tocResetBtn: document.getElementById('toc-reset-btn'),

  // Lexicon View
  lexiconView: document.getElementById('lexicon-view'),
  lexiconCount: document.getElementById('lexicon-count'),
  lexiconSearchInput: document.getElementById('lexicon-search-input'),
  lexiconSearchClear: document.getElementById('lexicon-search-clear'),
  lexiconPosBar: document.getElementById('lexicon-pos-bar'),
  lexiconList: document.getElementById('lexicon-list'),
  lexiconEmpty: document.getElementById('lexicon-empty'),
  lexiconResetBtn: document.getElementById('lexicon-reset-btn'),

  toast: document.getElementById('toast'),
};

/* ==========================================================================
   Persistence & Theme
   ========================================================================== */

function loadSavedState() {
  try {
    const savedBookmarks = JSON.parse(localStorage.getItem(STORAGE_KEYS.bookmarks) || '[]');
    if (Array.isArray(savedBookmarks)) {
      state.bookmarks = new Set(savedBookmarks.map(Number).filter(Number.isFinite));
    }
  } catch {
    state.bookmarks = new Set();
  }

  try {
    const savedPrefs = JSON.parse(localStorage.getItem(STORAGE_KEYS.prefs) || 'null');
    if (savedPrefs && typeof savedPrefs === 'object') {
      state.displayPrefs = {
        reading: savedPrefs.reading !== false,
        english: savedPrefs.english !== false,
        japanese: savedPrefs.japanese !== false,
        linguistics: savedPrefs.linguistics !== false,
      };
    }
  } catch {
    // Keep defaults
  }

  let theme = null;
  try {
    theme = localStorage.getItem(STORAGE_KEYS.theme);
  } catch {
    theme = null;
  }
  if (!theme) {
    theme = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }
  applyTheme(theme, false);
  applyDisplayPrefs();
}

function persistBookmarks() {
  try {
    localStorage.setItem(STORAGE_KEYS.bookmarks, JSON.stringify([...state.bookmarks]));
  } catch {
    // Ignore storage errors
  }
}

function persistDisplayPrefs() {
  try {
    localStorage.setItem(STORAGE_KEYS.prefs, JSON.stringify(state.displayPrefs));
  } catch {
    // Ignore storage errors
  }
}

function persistCurrentPageId(id) {
  try {
    localStorage.setItem(STORAGE_KEYS.lastPageId, String(id));
  } catch {
    // Ignore storage errors
  }
}

function applyTheme(theme, save = true) {
  const isDark = theme === 'dark';
  document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', isDark ? '#121210' : '#FAF9F6');
  }
  el.themeToggleBtn.textContent = isDark ? '明色' : '暗色';
  el.themeToggleBtn.setAttribute('aria-pressed', String(isDark));
  if (save) {
    try {
      localStorage.setItem(STORAGE_KEYS.theme, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }
}

function applyDisplayPrefs() {
  document.body.classList.toggle('hide-reading', !state.displayPrefs.reading);
  document.body.classList.toggle('hide-english', !state.displayPrefs.english);
  document.body.classList.toggle('hide-japanese', !state.displayPrefs.japanese);
  document.body.classList.toggle('hide-linguistics', !state.displayPrefs.linguistics);

  el.displayToggleButtons.forEach((btn) => {
    const key = btn.dataset.toggle;
    const isActive = Boolean(state.displayPrefs[key]);
    btn.classList.toggle('is-active', isActive);
    btn.setAttribute('aria-pressed', String(isActive));
  });
}

/* ==========================================================================
   Utilities
   ========================================================================== */

function formatIndex(id) {
  return String(id).padStart(3, '0');
}

function normalizeSearch(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.,!?;:'"()「」（）・]/g, '')
    .trim();
}

function classifyPos(posText) {
  const s = String(posText || '');
  if (s.includes('代名詞')) return '代名詞';
  if (s.includes('名詞') && !s.includes('動名詞')) return '名詞';
  if (s.includes('動詞') || s.includes('動名詞') || s.includes('分詞') || s.includes('動形容詞')) return '動詞';
  if (s.includes('形容詞') || s.includes('数詞')) return '形容詞';
  if (s.includes('副詞')) return '副詞';
  if (s.includes('前置詞')) return '前置詞';
  return '接続詞・他';
}

function showToast(message) {
  if (state.toastTimer) {
    clearTimeout(state.toastTimer);
  }
  el.toast.textContent = message;
  el.toast.hidden = false;
  state.toastTimer = window.setTimeout(() => {
    el.toast.hidden = true;
  }, 2000);
}

async function copyPhrase(phrase) {
  const formatted = `${phrase.latin}\n${phrase.english}\n${phrase.japanese} — ${phrase.author}`;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(formatted);
      showToast('原文と訳をコピーしました');
      return;
    }
  } catch {
    // Fallback below
  }
  const textarea = document.createElement('textarea');
  textarea.value = formatted;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  try {
    document.execCommand('copy');
    showToast('原文と訳をコピーしました');
  } catch {
    showToast('コピーに失敗しました');
  } finally {
    document.body.removeChild(textarea);
  }
}

/* ==========================================================================
   Data Loading (data.json + words.json)
   ========================================================================== */

async function loadData() {
  el.loadingState.hidden = false;
  el.errorState.hidden = true;
  el.readerView.hidden = true;
  el.tocView.hidden = true;
  el.lexiconView.hidden = true;

  try {
    const [phrasesRes, wordsRes] = await Promise.all([
      fetch('./data.json', { cache: 'no-cache' }),
      fetch('./words.json', { cache: 'no-cache' }),
    ]);

    if (!phrasesRes.ok) throw new Error(`data.json HTTP ${phrasesRes.status}`);
    if (!wordsRes.ok) throw new Error(`words.json HTTP ${wordsRes.status}`);

    const phrasesData = await phrasesRes.json();
    const wordsData = await wordsRes.json();

    if (!Array.isArray(phrasesData) || phrasesData.length === 0) {
      throw new Error('data.json が空です');
    }
    if (!Array.isArray(wordsData)) {
      throw new Error('words.json の形式が不正です');
    }

    state.phrases = phrasesData;
    state.words = wordsData;

    // Restore last read page if available
    try {
      const savedId = Number(localStorage.getItem(STORAGE_KEYS.lastPageId));
      const foundIdx = state.phrases.findIndex((p) => p.id === savedId);
      if (foundIdx !== -1) {
        state.currentIndex = foundIdx;
      }
    } catch {
      // Start at page 1
    }

    el.loadingState.hidden = true;
    switchView('reader');
  } catch (err) {
    el.loadingState.hidden = true;
    el.errorMessage.textContent = `データの読み込みに失敗しました (${err.message})。`;
    el.errorState.hidden = false;
  }
}

/* ==========================================================================
   Navigation & View Switching
   ========================================================================== */

function switchView(viewName) {
  state.activeView = viewName;

  el.viewButtons.forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.view === viewName);
  });

  const favCount = state.bookmarks.size;
  el.mobileTocLabel.textContent = favCount > 0 ? `目次(${favCount})` : '目次';

  el.readerView.hidden = viewName !== 'reader';
  el.tocView.hidden = viewName !== 'toc';
  el.lexiconView.hidden = viewName !== 'lexicon';

  if (viewName === 'reader') {
    renderReaderPage();
  } else if (viewName === 'toc') {
    renderTocView();
  } else if (viewName === 'lexicon') {
    renderLexiconView();
  }
}

function goToPhraseId(id) {
  const idx = state.phrases.findIndex((p) => p.id === id);
  if (idx === -1) return;
  state.currentIndex = idx;
  persistCurrentPageId(id);
  switchView('reader');
  document.querySelector('.reader-shell')?.scrollTo({ top: 0, behavior: 'smooth' });
}

function jumpToLexiconLemma(lemma) {
  state.lexiconPos = 'すべて';
  state.lexiconQuery = lemma;
  state.highlightedLemma = lemma;
  el.lexiconSearchInput.value = lemma;
  el.lexiconSearchClear.hidden = false;
  switchView('lexicon');
  document.querySelector('.reader-shell')?.scrollTo({ top: 0, behavior: 'smooth' });
}

function stepPage(delta) {
  const len = state.phrases.length;
  if (!len) return;
  state.currentIndex = (state.currentIndex + delta + len) % len;
  persistCurrentPageId(state.phrases[state.currentIndex].id);
  if (el.quizToggleBtn.getAttribute('aria-pressed') === 'true') {
    state.quizHidden = true;
  }
  renderReaderPage();
}

function openRandomPage() {
  const len = state.phrases.length;
  if (!len) return;
  let nextIdx = Math.floor(Math.random() * len);
  if (len > 1 && nextIdx === state.currentIndex) {
    nextIdx = (nextIdx + 1) % len;
  }
  state.currentIndex = nextIdx;
  persistCurrentPageId(state.phrases[state.currentIndex].id);
  if (el.quizToggleBtn.getAttribute('aria-pressed') === 'true') {
    state.quizHidden = true;
  }
  switchView('reader');
}

/* ==========================================================================
   VIEW 1: Reader Rendering
   ========================================================================== */

function renderReaderPage() {
  const phrase = state.phrases[state.currentIndex];
  if (!phrase) return;

  const isSaved = state.bookmarks.has(phrase.id);
  el.pageIndicator.textContent = `${formatIndex(state.currentIndex + 1)} / ${formatIndex(state.phrases.length)}`;
  el.readerCategory.textContent = phrase.category;
  el.pageAuthor.textContent = phrase.author;

  el.pageLatin.textContent = phrase.latin;
  el.pageReading.textContent = phrase.reading;
  el.pageEnglish.textContent = phrase.english;
  el.pageJapanese.textContent = phrase.japanese;
  el.pageGrammar.textContent = phrase.grammar || '';
  el.pageNote.textContent = phrase.note || '';

  // Render clickable words that link directly to Lexicon
  el.pageWords.innerHTML = '';
  const frag = document.createDocumentFragment();
  if (Array.isArray(phrase.words)) {
    phrase.words.forEach((entry) => {
      const li = document.createElement('li');
      li.className = 'word-item';

      const head = document.createElement('div');
      head.className = 'word-head';

      const termBtn = document.createElement('button');
      termBtn.type = 'button';
      termBtn.className = 'word-term-link';
      termBtn.textContent = entry.word;
      termBtn.title = `単語集で「${entry.lemma}」を見る`;
      termBtn.addEventListener('click', () => jumpToLexiconLemma(entry.lemma));
      head.appendChild(termBtn);

      const meta = document.createElement('span');
      meta.className = 'word-meta';
      const parts = [];
      if (entry.lemma && entry.lemma !== entry.word) parts.push(entry.lemma);
      if (entry.pos) parts.push(entry.pos);
      meta.textContent = parts.join(' · ');
      if (meta.textContent) head.appendChild(meta);

      li.appendChild(head);

      const meaning = document.createElement('span');
      meaning.className = 'word-meaning';
      meaning.textContent = entry.meaning;
      li.appendChild(meaning);

      frag.appendChild(li);
    });
  }
  el.pageWords.appendChild(frag);

  el.pageFavBtn.classList.toggle('is-saved', isSaved);
  el.pageFavBtn.setAttribute('aria-pressed', String(isSaved));
  el.pageFavBtn.textContent = isSaved ? '栞済' : '栞';

  el.pageBody.hidden = state.quizHidden;
  el.revealCover.hidden = !state.quizHidden;
}

function toggleBookmark(id) {
  if (state.bookmarks.has(id)) {
    state.bookmarks.delete(id);
    showToast('栞を解除しました');
  } else {
    state.bookmarks.add(id);
    showToast('栞を挟みました');
  }
  persistBookmarks();
  const favCount = state.bookmarks.size;
  el.mobileTocLabel.textContent = favCount > 0 ? `目次(${favCount})` : '目次';

  if (state.activeView === 'reader') {
    renderReaderPage();
  } else if (state.activeView === 'toc') {
    renderTocView();
  }
}

/* ==========================================================================
   VIEW 2: Table of Contents Rendering
   ========================================================================== */

function renderTocView() {
  const counts = {
    'すべて': state.phrases.length,
    '栞（保存済）': state.bookmarks.size,
  };
  state.phrases.forEach((p) => {
    counts[p.category] = (counts[p.category] || 0) + 1;
  });

  el.tocCategoryBar.innerHTML = '';
  const tabFrag = document.createDocumentFragment();
  TOC_CATEGORIES.forEach((cat) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cat-tab';
    const active = state.tocCategory === cat;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
    btn.appendChild(document.createTextNode(cat));

    const span = document.createElement('span');
    span.className = 'cat-count';
    span.textContent = String(counts[cat] || 0);
    btn.appendChild(span);

    btn.addEventListener('click', () => {
      state.tocCategory = cat;
      renderTocView();
    });
    tabFrag.appendChild(btn);
  });
  el.tocCategoryBar.appendChild(tabFrag);

  const q = normalizeSearch(state.tocQuery);
  const filtered = state.phrases.filter((p) => {
    if (state.tocCategory === '栞（保存済）') {
      if (!state.bookmarks.has(p.id)) return false;
    } else if (state.tocCategory !== 'すべて') {
      if (p.category !== state.tocCategory) return false;
    }

    if (!q) return true;
    const hay = [p.latin, p.reading, p.japanese, p.english, p.author, String(p.id), formatIndex(p.id)]
      .map(normalizeSearch)
      .join(' ');
    return hay.includes(q);
  });

  el.tocCount.textContent =
    filtered.length === state.phrases.length
      ? `全 ${state.phrases.length} 句`
      : `${state.phrases.length} 句中 ${filtered.length} 句を表示`;

  el.tocList.innerHTML = '';
  if (filtered.length === 0) {
    el.tocList.hidden = true;
    el.tocEmpty.hidden = false;
    return;
  }

  el.tocList.hidden = false;
  el.tocEmpty.hidden = true;

  const currentPhrase = state.phrases[state.currentIndex];
  const rowFrag = document.createDocumentFragment();

  filtered.forEach((phrase) => {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'toc-row';
    if (currentPhrase && currentPhrase.id === phrase.id) {
      row.classList.add('is-current');
    }

    const main = document.createElement('div');
    main.className = 'toc-row-main';

    const top = document.createElement('div');
    top.className = 'toc-row-top';

    const num = document.createElement('span');
    num.className = 'toc-num';
    num.textContent = formatIndex(phrase.id);
    top.appendChild(num);

    const latin = document.createElement('span');
    latin.className = 'toc-latin';
    latin.textContent = phrase.latin;
    top.appendChild(latin);

    main.appendChild(top);

    const jp = document.createElement('div');
    jp.className = 'toc-japanese';
    jp.textContent = phrase.japanese;
    main.appendChild(jp);

    row.appendChild(main);

    const side = document.createElement('div');
    side.className = 'toc-row-side';
    if (state.bookmarks.has(phrase.id)) {
      const bm = document.createElement('span');
      bm.className = 'toc-bookmark-mark';
      bm.textContent = '栞';
      side.appendChild(bm);
    }
    const catSpan = document.createElement('span');
    catSpan.textContent = phrase.category;
    side.appendChild(catSpan);

    row.appendChild(side);
    row.addEventListener('click', () => goToPhraseId(phrase.id));
    rowFrag.appendChild(row);
  });

  el.tocList.appendChild(rowFrag);
}

/* ==========================================================================
   VIEW 3: Lexicon Rendering (words.json)
   ========================================================================== */

function renderLexiconView() {
  const posCounts = { 'すべて': state.words.length };
  POS_FILTERS.slice(1).forEach((k) => {
    posCounts[k] = 0;
  });

  state.words.forEach((w) => {
    const group = classifyPos(w.pos);
    posCounts[group] = (posCounts[group] || 0) + 1;
  });

  el.lexiconPosBar.innerHTML = '';
  const posFrag = document.createDocumentFragment();
  POS_FILTERS.forEach((pos) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cat-tab';
    const active = state.lexiconPos === pos;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
    btn.appendChild(document.createTextNode(pos));

    const span = document.createElement('span');
    span.className = 'cat-count';
    span.textContent = String(posCounts[pos] || 0);
    btn.appendChild(span);

    btn.addEventListener('click', () => {
      state.lexiconPos = pos;
      state.highlightedLemma = null;
      renderLexiconView();
    });
    posFrag.appendChild(btn);
  });
  el.lexiconPosBar.appendChild(posFrag);

  const q = normalizeSearch(state.lexiconQuery);
  const filtered = state.words.filter((entry) => {
    if (state.lexiconPos !== 'すべて') {
      if (classifyPos(entry.pos) !== state.lexiconPos) return false;
    }
    if (!q) return true;

    const forms = Array.isArray(entry.occurrences) ? entry.occurrences.map((o) => o.form) : [];
    const hay = [entry.lemma, entry.pos, ...(entry.meanings || []), ...forms]
      .map(normalizeSearch)
      .join(' ');
    return hay.includes(q);
  });

  el.lexiconCount.textContent =
    filtered.length === state.words.length
      ? `全 ${state.words.length} 語（基本形見出し）`
      : `${state.words.length} 語中 ${filtered.length} 語を表示`;

  el.lexiconList.innerHTML = '';
  if (filtered.length === 0) {
    el.lexiconList.hidden = true;
    el.lexiconEmpty.hidden = false;
    return;
  }

  el.lexiconList.hidden = false;
  el.lexiconEmpty.hidden = true;

  const listFrag = document.createDocumentFragment();

  filtered.forEach((entry) => {
    const item = document.createElement('article');
    item.className = 'lexicon-entry';
    if (state.highlightedLemma && entry.lemma === state.highlightedLemma) {
      item.classList.add('is-highlighted');
    }

    const head = document.createElement('div');
    head.className = 'lexicon-head';

    const lemmaEl = document.createElement('h2');
    lemmaEl.className = 'lexicon-lemma';
    lemmaEl.textContent = entry.lemma;
    head.appendChild(lemmaEl);

    const posEl = document.createElement('span');
    posEl.className = 'lexicon-pos';
    posEl.textContent = entry.pos;
    head.appendChild(posEl);

    item.appendChild(head);

    const meaningsEl = document.createElement('p');
    meaningsEl.className = 'lexicon-meanings';
    meaningsEl.textContent = Array.isArray(entry.meanings) ? entry.meanings.join(' ／ ') : '';
    item.appendChild(meaningsEl);

    if (Array.isArray(entry.occurrences) && entry.occurrences.length > 0) {
      const refs = document.createElement('div');
      refs.className = 'lexicon-refs';

      entry.occurrences.forEach((occ) => {
        const jumpBtn = document.createElement('button');
        jumpBtn.type = 'button';
        jumpBtn.className = 'ref-jump-btn';
        jumpBtn.innerHTML = `<span class="mono-num">No.${formatIndex(occ.sententiaId)}</span> ${occ.form}`;
        jumpBtn.title = `${occ.latin} を本文で開く`;
        jumpBtn.addEventListener('click', () => goToPhraseId(occ.sententiaId));
        refs.appendChild(jumpBtn);
      });

      item.appendChild(refs);
    }

    listFrag.appendChild(item);
  });

  el.lexiconList.appendChild(listFrag);
}

/* ==========================================================================
   Swipe & Event Wiring
   ========================================================================== */

function bindSwipeGestures() {
  let startX = 0;
  let startY = 0;
  let deltaX = 0;
  let isTracking = false;

  el.bookPage.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length !== 1) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      deltaX = 0;
      isTracking = true;
    },
    { passive: true },
  );

  el.bookPage.addEventListener(
    'touchmove',
    (e) => {
      if (!isTracking || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(deltaX) < 12) {
        isTracking = false;
        el.bookPage.style.transform = '';
        return;
      }
      deltaX = dx;
      const clamped = Math.max(-64, Math.min(64, dx * 0.42));
      el.bookPage.style.transform = `translateX(${clamped}px)`;
    },
    { passive: true },
  );

  const endSwipe = () => {
    if (!isTracking) return;
    isTracking = false;
    el.bookPage.style.transform = '';
    if (deltaX <= -48) {
      stepPage(1);
    } else if (deltaX >= 48) {
      stepPage(-1);
    }
    deltaX = 0;
  };

  el.bookPage.addEventListener('touchend', endSwipe, { passive: true });
  el.bookPage.addEventListener('touchcancel', endSwipe, { passive: true });
}

function bindEvents() {
  el.brandReset.addEventListener('click', (e) => {
    e.preventDefault();
    switchView('reader');
    document.querySelector('.reader-shell')?.scrollTo({ top: 0, behavior: 'smooth' });
  });

  el.viewButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      switchView(btn.dataset.view);
      document.querySelector('.reader-shell')?.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  el.headerRandomBtn.addEventListener('click', openRandomPage);

  el.themeToggleBtn.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    applyTheme(current === 'dark' ? 'light' : 'dark', true);
  });

  el.retryBtn.addEventListener('click', loadData);

  // Reader toggles & actions
  el.displayToggleButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.toggle;
      state.displayPrefs[key] = !state.displayPrefs[key];
      applyDisplayPrefs();
      persistDisplayPrefs();
    });
  });

  el.quizToggleBtn.addEventListener('click', () => {
    const next = el.quizToggleBtn.getAttribute('aria-pressed') !== 'true';
    el.quizToggleBtn.setAttribute('aria-pressed', String(next));
    el.quizToggleBtn.classList.toggle('is-active', next);
    state.quizHidden = next;
    renderReaderPage();
  });

  el.revealCover.addEventListener('click', () => {
    state.quizHidden = false;
    el.pageBody.hidden = false;
    el.revealCover.hidden = true;
  });

  el.pageCopyBtn.addEventListener('click', () => {
    const phrase = state.phrases[state.currentIndex];
    if (phrase) copyPhrase(phrase);
  });

  el.pageFavBtn.addEventListener('click', () => {
    const phrase = state.phrases[state.currentIndex];
    if (phrase) toggleBookmark(phrase.id);
  });

  el.prevPageBtn.addEventListener('click', () => stepPage(-1));
  document.getElementById('mobile-prev-btn')?.addEventListener('click', () => { switchView('reader'); stepPage(-1); });
  document.getElementById('mobile-next-btn')?.addEventListener('click', () => { switchView('reader'); stepPage(1); });
  el.nextPageBtn.addEventListener('click', () => stepPage(1));
  el.openTocBtn.addEventListener('click', () => {
    switchView('toc');
    document.querySelector('.reader-shell')?.scrollTo({ top: 0, behavior: 'smooth' });
  });

  // TOC search
  el.tocSearchInput.addEventListener('input', (e) => {
    state.tocQuery = e.target.value;
    el.tocSearchClear.hidden = state.tocQuery.length === 0;
    renderTocView();
  });

  el.tocSearchClear.addEventListener('click', () => {
    state.tocQuery = '';
    el.tocSearchInput.value = '';
    el.tocSearchClear.hidden = true;
    renderTocView();
    el.tocSearchInput.focus();
  });

  el.tocResetBtn.addEventListener('click', () => {
    state.tocCategory = 'すべて';
    state.tocQuery = '';
    el.tocSearchInput.value = '';
    el.tocSearchClear.hidden = true;
    renderTocView();
  });

  // Lexicon search
  el.lexiconSearchInput.addEventListener('input', (e) => {
    state.lexiconQuery = e.target.value;
    state.highlightedLemma = null;
    el.lexiconSearchClear.hidden = state.lexiconQuery.length === 0;
    renderLexiconView();
  });

  el.lexiconSearchClear.addEventListener('click', () => {
    state.lexiconQuery = '';
    state.highlightedLemma = null;
    el.lexiconSearchInput.value = '';
    el.lexiconSearchClear.hidden = true;
    renderLexiconView();
    el.lexiconSearchInput.focus();
  });

  el.lexiconResetBtn.addEventListener('click', () => {
    state.lexiconPos = 'すべて';
    state.lexiconQuery = '';
    state.highlightedLemma = null;
    el.lexiconSearchInput.value = '';
    el.lexiconSearchClear.hidden = true;
    renderLexiconView();
  });

  // Keyboard navigation
  document.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement) return;
    if (state.activeView === 'reader' && state.phrases.length > 0) {
      if (e.key === 'ArrowLeft') stepPage(-1);
      if (e.key === 'ArrowRight') stepPage(1);
    }
  });

  bindSwipeGestures();
}

loadSavedState();
bindEvents();
loadData();
