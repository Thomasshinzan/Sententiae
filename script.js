/**
 * Sententiae — ラテン語格言100選
 * Pure vanilla ES module powering search, filtering, swipeable study cards,
 * bookmarks, copy-to-clipboard, detail bottom-sheet/modal.
 */


const STORAGE_KEYS = {
  bookmarks: 'sententiae_bookmarks_v1',
  theme: 'sententiae_theme_v1',
  prefs: 'sententiae_prefs_v1',
};

const CATEGORIES = [
  'すべて',
  '人生・時間',
  '知恵・学び',
  '勇気・行動',
  '愛・人間',
  '運命・哲学',
  '法・社会',
  'お気に入り',
];

const state = {
  allPhrases: [],
  filteredPhrases: [],
  activeCategory: 'すべて',
  searchQuery: '',
  sortOrder: 'id', // 'id' | 'alpha' | 'shuffle'
  shuffledIds: [],
  viewMode: 'list', // 'list' | 'card'
  studyIndex: 0,
  quizHidden: false,
  dailyPhraseId: 1,
  modalPhraseId: null,
  bookmarks: new Set(),
  displayPrefs: {
    reading: true,
    english: true,
    japanese: true,
    linguistics: true,
  },
  toastTimer: null,
};

const el = {
  // Header & Nav
  brandReset: document.getElementById('brand-reset'),
  desktopNavLinks: document.querySelectorAll('[data-nav]'),
  headerRandomBtn: document.getElementById('header-random-btn'),
  mobileTabs: document.querySelectorAll('[data-mobile-nav]'),
  mobileFavLabel: document.getElementById('mobile-fav-label'),

  // Daily Hero
  dailyIndex: document.getElementById('daily-index'),
  dailyCategory: document.getElementById('daily-category'),
  dailyAuthor: document.getElementById('daily-author'),
  dailyLatin: document.getElementById('daily-latin'),
  dailyReading: document.getElementById('daily-reading'),
  dailyEnglish: document.getElementById('daily-english'),
  dailyJapanese: document.getElementById('daily-japanese'),
  dailyDetailBtn: document.getElementById('daily-detail-btn'),
  dailyShuffleBtn: document.getElementById('daily-shuffle-btn'),

  // Toolbar
  searchInput: document.getElementById('search-input'),
  searchClearBtn: document.getElementById('search-clear-btn'),
  resultCount: document.getElementById('result-count'),
  categoryBar: document.getElementById('category-bar'),
  modeButtons: document.querySelectorAll('[data-mode]'),
  displayToggleButtons: document.querySelectorAll('[data-toggle]'),
  sortSelect: document.getElementById('sort-select'),
  themeToggleBtn: document.getElementById('theme-toggle-btn'),

  // States & Stages
  loadingState: document.getElementById('loading-state'),
  errorState: document.getElementById('error-state'),
  errorMessage: document.getElementById('error-message'),
  retryBtn: document.getElementById('retry-btn'),
  emptyState: document.getElementById('empty-state'),
  emptyTitle: document.getElementById('empty-title'),
  emptyDesc: document.getElementById('empty-desc'),
  resetFiltersBtn: document.getElementById('reset-filters-btn'),
  archiveGrid: document.getElementById('archive-grid'),

  // Study Card Stage
  cardStage: document.getElementById('card-stage'),
  cardProgress: document.getElementById('card-progress'),
  quizToggleBtn: document.getElementById('quiz-toggle-btn'),
  studyCard: document.getElementById('study-card'),
  studyMeta: document.getElementById('study-meta'),
  studyLatin: document.getElementById('study-latin'),
  studyReading: document.getElementById('study-reading'),
  studyTranslations: document.getElementById('study-translations'),
  studyEnglish: document.getElementById('study-english'),
  studyJapanese: document.getElementById('study-japanese'),
  studyWords: document.getElementById('study-words'),
  studyGrammar: document.getElementById('study-grammar'),
  studyNote: document.getElementById('study-note'),
  revealCover: document.getElementById('reveal-cover'),
  studyCopyBtn: document.getElementById('study-copy-btn'),
  studyFavBtn: document.getElementById('study-fav-btn'),
  cardPrevBtn: document.getElementById('card-prev-btn'),
  cardRandomBtn: document.getElementById('card-random-btn'),
  cardNextBtn: document.getElementById('card-next-btn'),

  // Modal / Bottom Sheet
  detailModal: document.getElementById('detail-modal'),
  modalSheet: document.getElementById('modal-sheet'),
  modalMeta: document.getElementById('modal-meta'),
  modalCloseBtn: document.getElementById('modal-close-btn'),
  modalLatin: document.getElementById('modal-latin'),
  modalReading: document.getElementById('modal-reading'),
  modalEnglish: document.getElementById('modal-english'),
  modalJapanese: document.getElementById('modal-japanese'),
  modalWords: document.getElementById('modal-words'),
  modalGrammar: document.getElementById('modal-grammar'),
  modalNote: document.getElementById('modal-note'),
  modalCopyBtn: document.getElementById('modal-copy-btn'),
  modalFavBtn: document.getElementById('modal-fav-btn'),
  modalPrevBtn: document.getElementById('modal-prev-btn'),
  modalNextBtn: document.getElementById('modal-next-btn'),

  // Toast
  toast: document.getElementById('toast'),
};

/* ==========================================================================
   Persistence Helpers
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
    // Ignore storage quota errors
  }
}

function persistDisplayPrefs() {
  try {
    localStorage.setItem(STORAGE_KEYS.prefs, JSON.stringify(state.displayPrefs));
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
   Utility Functions
   ========================================================================== */

function formatIndex(id) {
  return String(id).padStart(3, '0');
}

function normalizeSearch(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[.,!?;:'"()「」（）・]/g, '')
    .trim();
}

function buildMetaFragment(phrase) {
  const frag = document.createDocumentFragment();

  const numSpan = document.createElement('span');
  numSpan.className = 'mono-num';
  numSpan.textContent = `No. ${formatIndex(phrase.id)}`;
  frag.appendChild(numSpan);

  const sep1 = document.createElement('span');
  sep1.setAttribute('aria-hidden', 'true');
  sep1.textContent = '·';
  frag.appendChild(sep1);

  const catSpan = document.createElement('span');
  catSpan.textContent = phrase.category;
  frag.appendChild(catSpan);

  const sep2 = document.createElement('span');
  sep2.setAttribute('aria-hidden', 'true');
  sep2.textContent = '·';
  frag.appendChild(sep2);

  const authorSpan = document.createElement('span');
  authorSpan.textContent = phrase.author;
  frag.appendChild(authorSpan);

  return frag;
}

function buildWordListFragment(words) {
  const frag = document.createDocumentFragment();
  if (!Array.isArray(words)) return frag;

  words.forEach((entry) => {
    const li = document.createElement('li');
    li.className = 'word-item';

    const head = document.createElement('div');
    head.className = 'word-head';

    const term = document.createElement('span');
    term.className = 'word-term';
    term.textContent = entry.word;
    head.appendChild(term);

    const meta = document.createElement('span');
    meta.className = 'word-meta';
    const metaParts = [];
    if (entry.lemma && entry.lemma !== entry.word) {
      metaParts.push(entry.lemma);
    }
    if (entry.pos) {
      metaParts.push(entry.pos);
    }
    meta.textContent = metaParts.join(' · ');
    if (meta.textContent) {
      head.appendChild(meta);
    }

    li.appendChild(head);

    const meaning = document.createElement('span');
    meaning.className = 'word-meaning';
    meaning.textContent = entry.meaning;
    li.appendChild(meaning);

    frag.appendChild(li);
  });

  return frag;
}

function showToast(message) {
  if (state.toastTimer) {
    clearTimeout(state.toastTimer);
  }
  el.toast.textContent = message;
  el.toast.hidden = false;
  state.toastTimer = window.setTimeout(() => {
    el.toast.hidden = true;
  }, 2200);
}

async function copyPhrase(phrase) {
  const formatted = `${phrase.latin}\n${phrase.english}\n${phrase.japanese} — ${phrase.author}`;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(formatted);
      showToast('原文・英訳・日本語訳をコピーしました');
      return;
    }
  } catch {
    // Fall through to execCommand fallback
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
    showToast('原文・英訳・日本語訳をコピーしました');
  } catch {
    showToast('コピーに失敗しました');
  } finally {
    document.body.removeChild(textarea);
  }
}

function shuffleArray(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function getDailyPhraseIndex(total) {
  const now = new Date();
  const seed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
  return seed % total;
}

/* ==========================================================================
   Data Fetching
   ========================================================================== */

async function loadData() {
  el.loadingState.hidden = false;
  el.errorState.hidden = true;
  el.emptyState.hidden = true;
  el.archiveGrid.hidden = true;
  el.cardStage.hidden = true;

  try {
    const response = await fetch('./data.json', { cache: 'no-cache' });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = await response.json();
    if (!Array.isArray(data) || data.length === 0) {
      throw new Error('データが空です');
    }

    state.allPhrases = data;
    state.shuffledIds = shuffleArray(data.map((item) => item.id));

    const dailyPhrase = data[getDailyPhraseIndex(data.length)];
    state.dailyPhraseId = dailyPhrase.id;
    renderDailyHero(dailyPhrase);

    el.loadingState.hidden = true;
    updateAllViews();
  } catch (err) {
    el.loadingState.hidden = true;
    el.errorMessage.textContent = `data.json の読み込みに失敗しました (${err.message})。`;
    el.errorState.hidden = false;
  }
}

/* ==========================================================================
   Filtering, Sorting & State Synchronization
   ========================================================================== */

function computeFilteredPhrases() {
  const query = normalizeSearch(state.searchQuery);

  let items = state.allPhrases.filter((phrase) => {
    if (state.activeCategory === 'お気に入り') {
      if (!state.bookmarks.has(phrase.id)) return false;
    } else if (state.activeCategory !== 'すべて') {
      if (phrase.category !== state.activeCategory) return false;
    }

    if (!query) return true;

    const numericId = String(phrase.id);
    const paddedId = formatIndex(phrase.id);
    const wordTexts = Array.isArray(phrase.words)
      ? phrase.words.flatMap((w) => [w.word, w.lemma, w.pos, w.meaning])
      : [];
    const haystack = [
      phrase.latin,
      phrase.reading,
      phrase.english,
      phrase.japanese,
      phrase.author,
      phrase.category,
      phrase.note,
      phrase.grammar,
      ...wordTexts,
      numericId,
      paddedId,
    ]
      .map(normalizeSearch)
      .join(' ');

    return haystack.includes(query);
  });

  if (state.sortOrder === 'alpha') {
    items = [...items].sort((a, b) => a.latin.localeCompare(b.latin, 'en'));
  } else if (state.sortOrder === 'shuffle') {
    const rank = new Map(state.shuffledIds.map((id, idx) => [id, idx]));
    items = [...items].sort((a, b) => (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0));
  } else {
    items = [...items].sort((a, b) => a.id - b.id);
  }

  state.filteredPhrases = items;
  if (state.studyIndex >= items.length) {
    state.studyIndex = 0;
  }
}

function updateAllViews() {
  computeFilteredPhrases();
  renderCategoryTabs();
  updateNavActiveStates();
  updateResultCount();

  if (state.filteredPhrases.length === 0) {
    el.archiveGrid.hidden = true;
    el.cardStage.hidden = true;
    renderEmptyState();
    return;
  }

  el.emptyState.hidden = true;

  if (state.viewMode === 'list') {
    el.cardStage.hidden = true;
    el.archiveGrid.hidden = false;
    renderArchiveGrid();
  } else {
    el.archiveGrid.hidden = true;
    el.cardStage.hidden = false;
    renderStudyCard();
  }
}

function updateResultCount() {
  const total = state.allPhrases.length;
  const shown = state.filteredPhrases.length;
  el.resultCount.textContent = shown === total
    ? `全 ${total}件を表示`
    : `${total}件中 ${shown}件を表示`;
}

function updateNavActiveStates() {
  const isFav = state.activeCategory === 'お気に入り';
  const favCount = state.bookmarks.size;

  el.mobileFavLabel.textContent = favCount > 0 ? `保存(${favCount})` : '保存';

  el.desktopNavLinks.forEach((link) => {
    const nav = link.dataset.nav;
    const active =
      (nav === 'favorites' && isFav) ||
      (nav === 'list' && !isFav && state.viewMode === 'list') ||
      (nav === 'card' && !isFav && state.viewMode === 'card');
    link.classList.toggle('is-active', active);
  });

  el.mobileTabs.forEach((tab) => {
    const nav = tab.dataset.mobileNav;
    const active =
      (nav === 'favorites' && isFav) ||
      (nav === 'list' && !isFav && state.viewMode === 'list') ||
      (nav === 'card' && !isFav && state.viewMode === 'card');
    tab.classList.toggle('is-active', active);
  });

  el.modeButtons.forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.mode === state.viewMode);
  });
}

/* ==========================================================================
   Renderers
   ========================================================================== */

function renderDailyHero(phrase) {
  if (!phrase) return;
  el.dailyIndex.textContent = `No. ${formatIndex(phrase.id)}`;
  el.dailyCategory.textContent = phrase.category;
  el.dailyAuthor.textContent = phrase.author;
  el.dailyLatin.textContent = phrase.latin;
  el.dailyReading.textContent = phrase.reading;
  el.dailyEnglish.textContent = phrase.english;
  el.dailyJapanese.textContent = phrase.japanese;
}

function renderCategoryTabs() {
  const counts = {
    'すべて': state.allPhrases.length,
    'お気に入り': state.bookmarks.size,
  };
  for (const phrase of state.allPhrases) {
    counts[phrase.category] = (counts[phrase.category] || 0) + 1;
  }

  el.categoryBar.innerHTML = '';
  const frag = document.createDocumentFragment();

  CATEGORIES.forEach((category) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cat-tab';
    btn.setAttribute('role', 'tab');
    const isActive = state.activeCategory === category;
    btn.classList.toggle('is-active', isActive);
    btn.setAttribute('aria-selected', String(isActive));

    const labelNode = document.createTextNode(category);
    btn.appendChild(labelNode);

    const countSpan = document.createElement('span');
    countSpan.className = 'cat-count';
    countSpan.textContent = String(counts[category] || 0);
    btn.appendChild(countSpan);

    btn.addEventListener('click', () => {
      state.activeCategory = category;
      state.studyIndex = 0;
      updateAllViews();
    });

    frag.appendChild(btn);
  });

  el.categoryBar.appendChild(frag);
}

function renderEmptyState() {
  if (state.activeCategory === 'お気に入り' && state.bookmarks.size === 0) {
    el.emptyTitle.textContent = 'お気に入りに保存された格言はありません';
    el.emptyDesc.textContent = '気になるフレーズの「保存」ボタンを押すと、ここからすぐに読み返せます。';
  } else {
    el.emptyTitle.textContent = '一致する格言が見つかりませんでした';
    el.emptyDesc.textContent = '別のキーワードで検索するか、カテゴリ絞り込みを解除してください。';
  }
  el.emptyState.hidden = false;
}

function renderArchiveGrid() {
  el.archiveGrid.innerHTML = '';
  const frag = document.createDocumentFragment();

  state.filteredPhrases.forEach((phrase) => {
    const isSaved = state.bookmarks.has(phrase.id);

    const card = document.createElement('article');
    card.className = 'phrase-card';
    card.dataset.id = String(phrase.id);

    const meta = document.createElement('div');
    meta.className = 'card-meta';
    meta.appendChild(buildMetaFragment(phrase));
    card.appendChild(meta);

    const bodyTrigger = document.createElement('button');
    bodyTrigger.type = 'button';
    bodyTrigger.className = 'card-body-trigger';
    bodyTrigger.setAttribute('aria-label', `${phrase.latin} の詳細を開く`);

    const latinEl = document.createElement('h2');
    latinEl.className = 'card-latin';
    latinEl.textContent = phrase.latin;
    bodyTrigger.appendChild(latinEl);

    const readingEl = document.createElement('p');
    readingEl.className = 'card-reading';
    readingEl.textContent = phrase.reading;
    bodyTrigger.appendChild(readingEl);

    const translations = document.createElement('div');
    translations.className = 'card-translations';

    const englishEl = document.createElement('p');
    englishEl.className = 'card-english';
    englishEl.textContent = phrase.english;
    translations.appendChild(englishEl);

    const japaneseEl = document.createElement('p');
    japaneseEl.className = 'card-japanese';
    japaneseEl.textContent = phrase.japanese;
    translations.appendChild(japaneseEl);

    bodyTrigger.appendChild(translations);
    bodyTrigger.addEventListener('click', () => openDetailModal(phrase.id));
    card.appendChild(bodyTrigger);

    if ((Array.isArray(phrase.words) && phrase.words.length > 0) || phrase.grammar) {
      const linguistics = document.createElement('div');
      linguistics.className = 'card-linguistics';

      if (Array.isArray(phrase.words) && phrase.words.length > 0) {
        const wordsWrap = document.createElement('div');
        wordsWrap.className = 'linguistics-block';

        const wordsLabel = document.createElement('span');
        wordsLabel.className = 'card-section-label';
        wordsLabel.textContent = '単語の意味';
        wordsWrap.appendChild(wordsLabel);

        const wordsUl = document.createElement('ul');
        wordsUl.className = 'word-list';
        wordsUl.appendChild(buildWordListFragment(phrase.words));
        wordsWrap.appendChild(wordsUl);

        linguistics.appendChild(wordsWrap);
      }

      if (phrase.grammar) {
        const grammarWrap = document.createElement('div');
        grammarWrap.className = 'linguistics-block';

        const grammarLabel = document.createElement('span');
        grammarLabel.className = 'card-section-label';
        grammarLabel.textContent = '文法的解説';
        grammarWrap.appendChild(grammarLabel);

        const grammarP = document.createElement('p');
        grammarP.className = 'grammar-text';
        grammarP.textContent = phrase.grammar;
        grammarWrap.appendChild(grammarP);

        linguistics.appendChild(grammarWrap);
      }

      card.appendChild(linguistics);
    }

    const footer = document.createElement('div');
    footer.className = 'card-footer';

    const detailBtn = document.createElement('button');
    detailBtn.type = 'button';
    detailBtn.className = 'card-detail-link';
    detailBtn.textContent = '背景・解説を見る';
    detailBtn.addEventListener('click', () => openDetailModal(phrase.id));
    footer.appendChild(detailBtn);

    const actions = document.createElement('div');
    actions.className = 'card-actions';

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'icon-action-btn';
    copyBtn.textContent = 'コピー';
    copyBtn.addEventListener('click', () => copyPhrase(phrase));
    actions.appendChild(copyBtn);

    const favBtn = document.createElement('button');
    favBtn.type = 'button';
    favBtn.className = `icon-action-btn${isSaved ? ' is-saved' : ''}`;
    favBtn.setAttribute('aria-pressed', String(isSaved));
    favBtn.textContent = isSaved ? '保存済' : '保存';
    favBtn.addEventListener('click', () => toggleBookmark(phrase.id));
    actions.appendChild(favBtn);

    footer.appendChild(actions);
    card.appendChild(footer);
    frag.appendChild(card);
  });

  el.archiveGrid.appendChild(frag);
}

function renderStudyCard() {
  const list = state.filteredPhrases;
  if (!list.length) return;

  const phrase = list[state.studyIndex] || list[0];
  const isSaved = state.bookmarks.has(phrase.id);

  el.cardProgress.textContent = `${formatIndex(state.studyIndex + 1)} / ${formatIndex(list.length)}`;
  el.studyMeta.innerHTML = '';
  el.studyMeta.appendChild(buildMetaFragment(phrase));

  el.studyLatin.textContent = phrase.latin;
  el.studyReading.textContent = phrase.reading;
  el.studyEnglish.textContent = phrase.english;
  el.studyJapanese.textContent = phrase.japanese;
  el.studyWords.innerHTML = '';
  el.studyWords.appendChild(buildWordListFragment(phrase.words));
  el.studyGrammar.textContent = phrase.grammar || '';
  el.studyNote.textContent = phrase.note;

  el.studyFavBtn.classList.toggle('is-saved', isSaved);
  el.studyFavBtn.setAttribute('aria-pressed', String(isSaved));
  el.studyFavBtn.textContent = isSaved ? '保存済' : '保存';

  el.studyTranslations.hidden = state.quizHidden;
  el.revealCover.hidden = !state.quizHidden;
}

/* ==========================================================================
   Bookmarks & Random Selection
   ========================================================================== */

function toggleBookmark(id) {
  if (state.bookmarks.has(id)) {
    state.bookmarks.delete(id);
    showToast('お気に入りから解除しました');
  } else {
    state.bookmarks.add(id);
    showToast('お気に入りに保存しました');
  }
  persistBookmarks();
  updateAllViews();

  if (state.modalPhraseId === id) {
    renderModalContent(id);
  }
}

function openRandomPhrase() {
  const pool = state.filteredPhrases.length > 0 ? state.filteredPhrases : state.allPhrases;
  if (!pool.length) return;

  if (state.viewMode === 'card') {
    let nextIdx = Math.floor(Math.random() * pool.length);
    if (pool.length > 1 && nextIdx === state.studyIndex) {
      nextIdx = (nextIdx + 1) % pool.length;
    }
    state.studyIndex = nextIdx;
    renderStudyCard();
    return;
  }

  let candidate = pool[Math.floor(Math.random() * pool.length)];
  if (pool.length > 1 && candidate.id === state.modalPhraseId) {
    candidate = pool[(pool.indexOf(candidate) + 1) % pool.length];
  }
  openDetailModal(candidate.id);
}

function shuffleDailyHero() {
  if (state.allPhrases.length < 2) return;
  let next = state.allPhrases[Math.floor(Math.random() * state.allPhrases.length)];
  if (next.id === state.dailyPhraseId) {
    next = state.allPhrases[(state.allPhrases.indexOf(next) + 1) % state.allPhrases.length];
  }
  state.dailyPhraseId = next.id;
  renderDailyHero(next);
}

/* ==========================================================================
   Detail Modal / Mobile Bottom Sheet
   ========================================================================== */

function openDetailModal(id) {
  state.modalPhraseId = id;
  renderModalContent(id);
  el.detailModal.hidden = false;
  document.body.style.overflow = 'hidden';
  el.modalCloseBtn.focus();
}

function closeDetailModal() {
  el.detailModal.hidden = true;
  document.body.style.overflow = '';
  state.modalPhraseId = null;
}

function renderModalContent(id) {
  const phrase = state.allPhrases.find((item) => item.id === id);
  if (!phrase) return;

  const isSaved = state.bookmarks.has(phrase.id);
  el.modalMeta.innerHTML = '';
  el.modalMeta.appendChild(buildMetaFragment(phrase));
  el.modalLatin.textContent = phrase.latin;
  el.modalReading.textContent = phrase.reading;
  el.modalEnglish.textContent = phrase.english;
  el.modalJapanese.textContent = phrase.japanese;
  el.modalWords.innerHTML = '';
  el.modalWords.appendChild(buildWordListFragment(phrase.words));
  el.modalGrammar.textContent = phrase.grammar || '';
  el.modalNote.textContent = phrase.note;

  el.modalFavBtn.classList.toggle('is-saved', isSaved);
  el.modalFavBtn.setAttribute('aria-pressed', String(isSaved));
  el.modalFavBtn.textContent = isSaved ? '保存済' : '保存';
}

function stepModalPhrase(delta) {
  const pool = state.filteredPhrases.length > 0 ? state.filteredPhrases : state.allPhrases;
  if (!pool.length || state.modalPhraseId === null) return;

  const idx = pool.findIndex((item) => item.id === state.modalPhraseId);
  const nextIdx = idx === -1 ? 0 : (idx + delta + pool.length) % pool.length;
  state.modalPhraseId = pool[nextIdx].id;
  renderModalContent(state.modalPhraseId);
}

/* ==========================================================================
   Study Card Navigation & Touch Swipe Gesture
   ========================================================================== */

function stepStudyCard(delta) {
  const len = state.filteredPhrases.length;
  if (!len) return;
  state.studyIndex = (state.studyIndex + delta + len) % len;
  if (el.quizToggleBtn.getAttribute('aria-pressed') === 'true') {
    state.quizHidden = true;
  }
  renderStudyCard();
}

function bindSwipeGestures() {
  let startX = 0;
  let startY = 0;
  let deltaX = 0;
  let isTracking = false;

  el.studyCard.addEventListener(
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

  el.studyCard.addEventListener(
    'touchmove',
    (e) => {
      if (!isTracking || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(deltaX) < 12) {
        isTracking = false;
        el.studyCard.style.transform = '';
        return;
      }
      deltaX = dx;
      const clamped = Math.max(-72, Math.min(72, dx * 0.45));
      el.studyCard.style.transform = `translateX(${clamped}px)`;
    },
    { passive: true },
  );

  const endSwipe = () => {
    if (!isTracking) return;
    isTracking = false;
    el.studyCard.style.transform = '';
    if (deltaX <= -48) {
      stepStudyCard(1);
    } else if (deltaX >= 48) {
      stepStudyCard(-1);
    }
    deltaX = 0;
  };

  el.studyCard.addEventListener('touchend', endSwipe, { passive: true });
  el.studyCard.addEventListener('touchcancel', endSwipe, { passive: true });
}

/* ==========================================================================
   Event Wiring
   ========================================================================== */

function bindEvents() {
  // Brand reset
  el.brandReset.addEventListener('click', (e) => {
    e.preventDefault();
    state.activeCategory = 'すべて';
    state.searchQuery = '';
    state.viewMode = 'list';
    el.searchInput.value = '';
    el.searchClearBtn.hidden = true;
    updateAllViews();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  // Desktop nav
  el.desktopNavLinks.forEach((link) => {
    link.addEventListener('click', (e) => {
      const target = link.dataset.nav;
      e.preventDefault();
      if (target === 'favorites') {
        state.activeCategory = 'お気に入り';
        state.viewMode = 'list';
      } else if (target === 'card') {
        if (state.activeCategory === 'お気に入り') state.activeCategory = 'すべて';
        state.viewMode = 'card';
      } else {
        if (state.activeCategory === 'お気に入り') state.activeCategory = 'すべて';
        state.viewMode = 'list';
      }
      updateAllViews();
    });
  });

  // Mobile bottom nav
  el.mobileTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.mobileNav;
      if (target === 'random') {
        openRandomPhrase();
        return;
      }
      if (target === 'favorites') {
        state.activeCategory = 'お気に入り';
        state.viewMode = 'list';
      } else if (target === 'card') {
        if (state.activeCategory === 'お気に入り') state.activeCategory = 'すべて';
        state.viewMode = 'card';
      } else {
        if (state.activeCategory === 'お気に入り') state.activeCategory = 'すべて';
        state.viewMode = 'list';
      }
      updateAllViews();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  // Header Random CTA
  el.headerRandomBtn.addEventListener('click', openRandomPhrase);

  // Daily Hero actions
  el.dailyDetailBtn.addEventListener('click', () => openDetailModal(state.dailyPhraseId));
  el.dailyShuffleBtn.addEventListener('click', shuffleDailyHero);

  // Search
  el.searchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    el.searchClearBtn.hidden = state.searchQuery.length === 0;
    state.studyIndex = 0;
    updateAllViews();
  });

  el.searchClearBtn.addEventListener('click', () => {
    state.searchQuery = '';
    el.searchInput.value = '';
    el.searchClearBtn.hidden = true;
    state.studyIndex = 0;
    updateAllViews();
    el.searchInput.focus();
  });

  // View mode segmented buttons
  el.modeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.viewMode = btn.dataset.mode;
      updateAllViews();
    });
  });

  // Display preference toggles (Reading / English / Japanese)
  el.displayToggleButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.toggle;
      state.displayPrefs[key] = !state.displayPrefs[key];
      applyDisplayPrefs();
      persistDisplayPrefs();
    });
  });

  // Sort select
  el.sortSelect.addEventListener('change', (e) => {
    state.sortOrder = e.target.value;
    if (state.sortOrder === 'shuffle') {
      state.shuffledIds = shuffleArray(state.allPhrases.map((item) => item.id));
    }
    state.studyIndex = 0;
    updateAllViews();
  });

  // Theme toggle
  el.themeToggleBtn.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    applyTheme(current === 'dark' ? 'light' : 'dark', true);
  });

  // Retry & Reset Filters
  el.retryBtn.addEventListener('click', loadData);
  el.resetFiltersBtn.addEventListener('click', () => {
    state.activeCategory = 'すべて';
    state.searchQuery = '';
    el.searchInput.value = '';
    el.searchClearBtn.hidden = true;
    updateAllViews();
  });

  // Study card controls
  el.quizToggleBtn.addEventListener('click', () => {
    const next = el.quizToggleBtn.getAttribute('aria-pressed') !== 'true';
    el.quizToggleBtn.setAttribute('aria-pressed', String(next));
    el.quizToggleBtn.classList.toggle('is-active', next);
    state.quizHidden = next;
    renderStudyCard();
  });

  el.revealCover.addEventListener('click', () => {
    state.quizHidden = false;
    el.studyTranslations.hidden = false;
    el.revealCover.hidden = true;
  });

  el.studyCopyBtn.addEventListener('click', () => {
    const phrase = state.filteredPhrases[state.studyIndex];
    if (phrase) copyPhrase(phrase);
  });

  el.studyFavBtn.addEventListener('click', () => {
    const phrase = state.filteredPhrases[state.studyIndex];
    if (phrase) toggleBookmark(phrase.id);
  });

  el.cardPrevBtn.addEventListener('click', () => stepStudyCard(-1));
  el.cardNextBtn.addEventListener('click', () => stepStudyCard(1));
  el.cardRandomBtn.addEventListener('click', openRandomPhrase);

  // Modal controls
  el.modalCloseBtn.addEventListener('click', closeDetailModal);
  el.detailModal.addEventListener('click', (e) => {
    if (e.target === el.detailModal) {
      closeDetailModal();
    }
  });
  el.modalCopyBtn.addEventListener('click', () => {
    const phrase = state.allPhrases.find((item) => item.id === state.modalPhraseId);
    if (phrase) copyPhrase(phrase);
  });
  el.modalFavBtn.addEventListener('click', () => {
    if (state.modalPhraseId !== null) toggleBookmark(state.modalPhraseId);
  });
  el.modalPrevBtn.addEventListener('click', () => stepModalPhrase(-1));
  el.modalNextBtn.addEventListener('click', () => stepModalPhrase(1));



  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) {
      return;
    }
    if (!el.detailModal.hidden) {
      if (e.key === 'Escape') closeDetailModal();
      if (e.key === 'ArrowLeft') stepModalPhrase(-1);
      if (e.key === 'ArrowRight') stepModalPhrase(1);
      return;
    }
    if (state.viewMode === 'card' && state.filteredPhrases.length > 0) {
      if (e.key === 'ArrowLeft') stepStudyCard(-1);
      if (e.key === 'ArrowRight') stepStudyCard(1);
    }
  });

  bindSwipeGestures();
}

/* ==========================================================================
   Bootstrap
   ========================================================================== */

loadSavedState();
bindEvents();
loadData();
