/**
 * Language Notes — Professional Vocabulary Tracker
 * جميع البيانات محفوظة في localStorage
 */

/* ============================================
   Constants & State
   ============================================ */

const STORAGE_KEYS = {
  languages: 'ln_languages',
  words: 'ln_words',
  sentences: 'ln_sentences',
  settings: 'ln_settings',
};

const DEFAULT_COLORS = ['#6366f1', '#06b6d4', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'];

const STATUS_LABELS = {
  new: 'جديدة',
  learning: 'قيد التعلّم',
  mastered: 'متقنة',
};

let state = {
  languages: [],
  words: [],
  sentences: [],
};

let settings = {
  theme: 'light',
  streak: 0,
  lastStudyDate: null,
};

let flashcardIndex = 0;
let flashcardPool = [];
let sessionStats = { reviewed: 0, known: 0, unknown: 0 };
let confirmCallback = null;

/* ============================================
   Utilities
   ============================================ */

function generateId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text ?? '';
  return div.innerHTML;
}

function formatDate(isoString) {
  if (!isoString) return '';
  return new Date(isoString).toLocaleDateString('ar-SA', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function getLanguage(id) {
  return state.languages.find((l) => l.id === id);
}

function getLanguageName(id) {
  return getLanguage(id)?.name ?? 'غير معروف';
}

function getLanguageColor(id) {
  return getLanguage(id)?.color ?? '#6366f1';
}

function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast toast--${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.animation = 'toastOut 0.3s ease forwards';
    setTimeout(() => toast.remove(), 300);
  }, 3200);
}

function shuffleArray(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function migrateData() {
  state.languages = state.languages.map((lang, i) => ({
    ...lang,
    color: lang.color || DEFAULT_COLORS[i % DEFAULT_COLORS.length],
  }));

  state.words = state.words.map((w) => ({
    ...w,
    status: w.status || 'learning',
    favorite: Boolean(w.favorite),
    note: w.note || '',
  }));
}

function loadData() {
  try {
    state.languages = JSON.parse(localStorage.getItem(STORAGE_KEYS.languages)) || [];
    state.words = JSON.parse(localStorage.getItem(STORAGE_KEYS.words)) || [];
    state.sentences = JSON.parse(localStorage.getItem(STORAGE_KEYS.sentences)) || [];
    settings = {
      ...settings,
      ...(JSON.parse(localStorage.getItem(STORAGE_KEYS.settings)) || {}),
    };
    migrateData();
  } catch {
    state = { languages: [], words: [], sentences: [] };
    showToast('حدث خطأ أثناء تحميل البيانات', 'error');
  }
}

function saveCollection(key) {
  localStorage.setItem(STORAGE_KEYS[key], JSON.stringify(state[key]));
}

function saveSettings() {
  localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
}

function saveAll() {
  saveCollection('languages');
  saveCollection('words');
  saveCollection('sentences');
  saveSettings();
}

/* ============================================
   Theme
   ============================================ */

function applyTheme(theme) {
  settings.theme = theme;
  document.documentElement.setAttribute('data-theme', theme === 'dark' ? 'dark' : '');
  document.querySelector('meta[name="theme-color"]')?.setAttribute(
    'content',
    theme === 'dark' ? '#1e293b' : '#6366f1'
  );
  const toggle = document.getElementById('darkModeSetting');
  if (toggle) toggle.checked = theme === 'dark';
  saveSettings();
}

function toggleTheme() {
  applyTheme(settings.theme === 'dark' ? 'light' : 'dark');
}

function initTheme() {
  applyTheme(settings.theme || 'light');
  document.getElementById('themeToggle')?.addEventListener('click', toggleTheme);
  document.getElementById('darkModeSetting')?.addEventListener('change', (e) => {
    applyTheme(e.target.checked ? 'dark' : 'light');
  });
}

/* ============================================
   Modals
   ============================================ */

function openModal(title, bodyHtml) {
  const modal = document.getElementById('editModal');
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalBody').innerHTML = bodyHtml;
  modal.classList.add('active');
  modal.setAttribute('aria-hidden', 'false');
  modal.querySelector('input, select, textarea')?.focus();
}

function closeModal() {
  const modal = document.getElementById('editModal');
  modal.classList.remove('active');
  modal.setAttribute('aria-hidden', 'true');
  document.getElementById('modalBody').innerHTML = '';
}

function openConfirm(title, message, onConfirm) {
  document.getElementById('confirmTitle').textContent = title;
  document.getElementById('confirmMessage').textContent = message;
  confirmCallback = onConfirm;
  document.getElementById('confirmModal').classList.add('active');
}

function closeConfirm() {
  document.getElementById('confirmModal').classList.remove('active');
  confirmCallback = null;
}

function initModals() {
  document.querySelectorAll('[data-close-modal]').forEach((el) => {
    el.addEventListener('click', closeModal);
  });
  document.querySelectorAll('[data-close-confirm]').forEach((el) => {
    el.addEventListener('click', closeConfirm);
  });
  document.getElementById('confirmAction')?.addEventListener('click', () => {
    if (confirmCallback) confirmCallback();
    closeConfirm();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeModal();
      closeConfirm();
    }
  });
}

/* ============================================
   Navigation
   ============================================ */

function initNavigation() {
  const navLinks = document.querySelectorAll('[data-nav]');
  const navToggle = document.getElementById('navToggle');
  const mainNav = document.getElementById('mainNav');

  navLinks.forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      navigateTo(link.dataset.nav);
      mainNav.classList.remove('open');
      navToggle?.classList.remove('active');
      navToggle?.setAttribute('aria-expanded', 'false');
    });
  });

  document.querySelectorAll('[data-quick-nav]').forEach((btn) => {
    btn.addEventListener('click', () => navigateTo(btn.dataset.quickNav));
  });

  navToggle?.addEventListener('click', () => {
    const isOpen = mainNav.classList.toggle('open');
    navToggle.classList.toggle('active');
    navToggle.setAttribute('aria-expanded', isOpen);
  });
}

function navigateTo(sectionId) {
  document.querySelectorAll('.section').forEach((s) => s.classList.remove('section--active'));
  document.querySelectorAll('.nav__link').forEach((l) => {
    l.classList.toggle('active', l.dataset.nav === sectionId);
  });
  document.getElementById(sectionId)?.classList.add('section--active');
  window.scrollTo({ top: 0, behavior: 'smooth' });

  if (sectionId === 'flashcards') {
    refreshFlashcardPool();
    showFlashcard();
  }
  if (sectionId === 'home') refreshDashboard();
}

/* ============================================
   Language Selects
   ============================================ */

function populateLanguageSelects() {
  const filterSelects = [
    document.getElementById('wordFilterLang'),
    document.getElementById('sentenceFilterLang'),
    document.getElementById('flashcardLanguage'),
  ];
  const formSelects = [
    document.getElementById('wordLanguage'),
    document.getElementById('sentenceLanguage'),
  ];

  filterSelects.forEach((select) => {
    if (!select) return;
    const val = select.value;
    select.innerHTML = '<option value="">جميع اللغات</option>';
    state.languages.forEach((lang) => {
      const opt = document.createElement('option');
      opt.value = lang.id;
      opt.textContent = lang.name;
      select.appendChild(opt);
    });
    if (val) select.value = val;
  });

  formSelects.forEach((select) => {
    if (!select) return;
    const val = select.value;
    select.innerHTML = '<option value="">اختر اللغة</option>';
    state.languages.forEach((lang) => {
      const opt = document.createElement('option');
      opt.value = lang.id;
      opt.textContent = lang.name;
      select.appendChild(opt);
    });
    if (val) select.value = val;
  });
}

/* ============================================
   Dashboard
   ============================================ */

function updateStats() {
  const mastered = state.words.filter((w) => w.status === 'mastered').length;
  document.getElementById('statWords').textContent = state.words.length;
  document.getElementById('statSentences').textContent = state.sentences.length;
  document.getElementById('statLanguages').textContent = state.languages.length;
  document.getElementById('statMastered').textContent = mastered;
  document.getElementById('languageCount').textContent = state.languages.length;
  document.getElementById('wordsCount').textContent = state.words.length;
  document.getElementById('sentencesCount').textContent = state.sentences.length;
}

function renderLanguageProgress() {
  const container = document.getElementById('languageProgress');
  if (!state.languages.length) {
    container.innerHTML = '<p class="empty-state empty-state--compact">أضف لغات وكلمات لعرض التقدّم</p>';
    return;
  }

  container.innerHTML = `<div class="progress-list">${state.languages
    .map((lang) => {
      const words = state.words.filter((w) => w.language === lang.id);
      const mastered = words.filter((w) => w.status === 'mastered').length;
      const pct = words.length ? Math.round((mastered / words.length) * 100) : 0;
      return `
        <div class="progress-item">
          <div class="progress-item__header">
            <span class="progress-item__name">
              <span class="progress-item__dot" style="background:${lang.color}"></span>
              ${escapeHtml(lang.name)}
            </span>
            <span class="progress-item__count">${mastered}/${words.length} متقنة</span>
          </div>
          <div class="progress-bar">
            <div class="progress-bar__fill" style="width:${pct}%;background:${lang.color}"></div>
          </div>
        </div>`;
    })
    .join('')}</div>`;
}

function renderStreak() {
  document.getElementById('streakCount').textContent = settings.streak || 0;
  const hint = document.getElementById('streakHint');
  if (!settings.lastStudyDate) {
    hint.textContent = 'راجع بطاقة واحدة اليوم لبدء سلسلتك';
  } else if (settings.lastStudyDate === todayKey()) {
    hint.textContent = 'أحسنت! واصل المراجعة غداً';
  } else {
    hint.textContent = `آخر مراجعة: ${formatDate(settings.lastStudyDate)}`;
  }
}

function recordStudyActivity() {
  const today = todayKey();
  if (settings.lastStudyDate === today) return;

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = yesterday.toISOString().slice(0, 10);

  if (settings.lastStudyDate === yesterdayKey) {
    settings.streak = (settings.streak || 0) + 1;
  } else {
    settings.streak = 1;
  }
  settings.lastStudyDate = today;
  saveSettings();
  renderStreak();
}

function renderRecentItems() {
  const recentWords = [...state.words]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 5);
  const recentSentences = [...state.sentences]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 5);

  document.getElementById('recentWords').innerHTML = recentWords.length
    ? recentWords
        .map(
          (w) => `
      <li class="recent-list__item">
        <div>
          <span class="recent-list__text">${escapeHtml(w.word)}</span>
          <span class="recent-list__sub">${escapeHtml(w.meaning)}</span>
        </div>
        <span class="lang-tag" style="--tag-color:${getLanguageColor(w.language)}">${escapeHtml(getLanguageName(w.language))}</span>
      </li>`
        )
        .join('')
    : '<li class="empty-state empty-state--compact">لا توجد كلمات بعد</li>';

  document.getElementById('recentSentences').innerHTML = recentSentences.length
    ? recentSentences
        .map(
          (s) => `
      <li class="recent-list__item">
        <div>
          <span class="recent-list__text">${escapeHtml(s.sentence)}</span>
          <span class="recent-list__sub">${escapeHtml(s.translation)}</span>
        </div>
        <span class="lang-tag" style="--tag-color:${getLanguageColor(s.language)}">${escapeHtml(getLanguageName(s.language))}</span>
      </li>`
        )
        .join('')
    : '<li class="empty-state empty-state--compact">لا توجد جمل بعد</li>';
}

function refreshDashboard() {
  updateStats();
  renderLanguageProgress();
  renderStreak();
  renderRecentItems();
}

/* ============================================
   Languages
   ============================================ */

function renderLanguages() {
  const container = document.getElementById('languageList');
  if (!state.languages.length) {
    container.innerHTML = '<p class="empty-state">لم تُضف أي لغة بعد. ابدأ بإضافة لغة جديدة.</p>';
    return;
  }

  container.innerHTML = state.languages
    .map((lang) => {
      const wordCount = state.words.filter((w) => w.language === lang.id).length;
      const sentenceCount = state.sentences.filter((s) => s.language === lang.id).length;
      return `
      <div class="language-item" style="--lang-color:${lang.color}">
        <div>
          <span class="language-item__name">${escapeHtml(lang.name)}</span>
          <div class="language-item__stats">
            <span>${wordCount} كلمة</span>
            <span>·</span>
            <span>${sentenceCount} جملة</span>
          </div>
        </div>
        <button class="btn btn--danger btn--sm" data-action="delete-language" data-id="${lang.id}">حذف</button>
      </div>`;
    })
    .join('');

  container.querySelectorAll('[data-action="delete-language"]').forEach((btn) => {
    btn.addEventListener('click', () => deleteLanguage(btn.dataset.id));
  });
}

function addLanguage(name, color) {
  const trimmed = name.trim();
  if (!trimmed) return;

  if (state.languages.some((l) => l.name.toLowerCase() === trimmed.toLowerCase())) {
    showToast('هذه اللغة موجودة بالفعل', 'warning');
    return;
  }

  state.languages.push({
    id: generateId(),
    name: trimmed,
    color: color || DEFAULT_COLORS[state.languages.length % DEFAULT_COLORS.length],
    createdAt: new Date().toISOString(),
  });

  saveCollection('languages');
  populateLanguageSelects();
  renderLanguages();
  refreshDashboard();
  showToast(`تمت إضافة اللغة: ${trimmed}`);
}

function deleteLanguage(id) {
  const lang = getLanguage(id);
  if (!lang) return;

  const wordsCount = state.words.filter((w) => w.language === id).length;
  const sentencesCount = state.sentences.filter((s) => s.language === id).length;
  let msg = `هل تريد حذف اللغة "${lang.name}"؟`;
  if (wordsCount || sentencesCount) {
    msg += `\nسيتم حذف ${wordsCount} كلمة و ${sentencesCount} جملة مرتبطة بها.`;
  }

  openConfirm('حذف اللغة', msg, () => {
    state.languages = state.languages.filter((l) => l.id !== id);
    state.words = state.words.filter((w) => w.language !== id);
    state.sentences = state.sentences.filter((s) => s.language !== id);
    saveAll();
    populateLanguageSelects();
    renderLanguages();
    renderWords();
    renderSentences();
    refreshDashboard();
    showToast('تم حذف اللغة');
  });
}

function initLanguageForm() {
  document.getElementById('languageForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('languageName');
    const color = document.getElementById('languageColor').value;
    addLanguage(input.value, color);
    input.value = '';
    input.focus();
  });

  document.getElementById('languagePresets')?.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-preset]');
    if (!chip) return;
    document.getElementById('languageName').value = chip.dataset.preset;
    document.getElementById('languageName').focus();
  });
}

/* ============================================
   Words
   ============================================ */

function getWordFilters() {
  return {
    search: document.getElementById('wordSearch').value,
    lang: document.getElementById('wordFilterLang').value,
    status: document.getElementById('wordFilterStatus').value,
    sort: document.getElementById('wordSort').value,
  };
}

function filterAndSortWords(filters) {
  let list = [...state.words];
  const q = filters.search.trim().toLowerCase();

  if (q) {
    list = list.filter(
      (w) =>
        w.word.toLowerCase().includes(q) ||
        w.meaning.toLowerCase().includes(q) ||
        (w.note && w.note.toLowerCase().includes(q)) ||
        getLanguageName(w.language).toLowerCase().includes(q)
    );
  }
  if (filters.lang) list = list.filter((w) => w.language === filters.lang);
  if (filters.status === 'favorite') list = list.filter((w) => w.favorite);
  else if (filters.status) list = list.filter((w) => w.status === filters.status);

  switch (filters.sort) {
    case 'oldest':
      list.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      break;
    case 'alpha':
      list.sort((a, b) => a.word.localeCompare(b.word, undefined, { sensitivity: 'base' }));
      break;
    default:
      list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }
  return list;
}

function renderWords() {
  const container = document.getElementById('wordsList');
  const filtered = filterAndSortWords(getWordFilters());

  if (!filtered.length) {
    container.innerHTML = `<p class="empty-state">${state.words.length ? 'لا توجد نتائج مطابقة' : 'لا توجد كلمات. أضف كلمتك الأولى!'}</p>`;
    return;
  }

  container.innerHTML = filtered
    .map(
      (w) => `
    <div class="item-card">
      <button class="icon-star ${w.favorite ? 'active' : ''}" data-action="toggle-favorite" data-id="${w.id}" aria-label="مفضلة">${w.favorite ? '★' : '☆'}</button>
      <div class="item-card__content">
        <div class="item-card__tags">
          <span class="lang-tag" style="--tag-color:${getLanguageColor(w.language)}">${escapeHtml(getLanguageName(w.language))}</span>
          <span class="badge badge--status-${w.status}">${STATUS_LABELS[w.status]}</span>
        </div>
        <p class="item-card__primary">${escapeHtml(w.word)}</p>
        <p class="item-card__secondary">${escapeHtml(w.meaning)}</p>
        ${w.note ? `<p class="item-card__note">${escapeHtml(w.note)}</p>` : ''}
        <p class="item-card__meta">${formatDate(w.createdAt)}</p>
      </div>
      <div class="item-card__actions">
        <button class="btn btn--ghost btn--sm" data-action="copy-word" data-id="${w.id}" title="نسخ">📋</button>
        <button class="btn btn--secondary btn--sm" data-action="edit-word" data-id="${w.id}">تعديل</button>
        <button class="btn btn--danger btn--sm" data-action="delete-word" data-id="${w.id}">حذف</button>
      </div>
    </div>`
    )
    .join('');

  bindWordActions(container);
}

function bindWordActions(container) {
  container.querySelectorAll('[data-action="edit-word"]').forEach((btn) => {
    btn.addEventListener('click', () => editWord(btn.dataset.id));
  });
  container.querySelectorAll('[data-action="delete-word"]').forEach((btn) => {
    btn.addEventListener('click', () => deleteWord(btn.dataset.id));
  });
  container.querySelectorAll('[data-action="toggle-favorite"]').forEach((btn) => {
    btn.addEventListener('click', () => toggleFavorite(btn.dataset.id));
  });
  container.querySelectorAll('[data-action="copy-word"]').forEach((btn) => {
    btn.addEventListener('click', () => copyWord(btn.dataset.id));
  });
}

function addWord(data) {
  if (!getLanguage(data.languageId)) {
    showToast('يرجى اختيار لغة صالحة', 'error');
    return;
  }

  state.words.push({
    id: generateId(),
    language: data.languageId,
    word: data.word.trim(),
    meaning: data.meaning.trim(),
    status: data.status || 'learning',
    favorite: false,
    note: data.note?.trim() || '',
    createdAt: new Date().toISOString(),
  });

  saveCollection('words');
  renderWords();
  refreshDashboard();
  showToast('تمت إضافة الكلمة');
}

function deleteWord(id) {
  const word = state.words.find((w) => w.id === id);
  if (!word) return;
  openConfirm('حذف الكلمة', `هل تريد حذف "${word.word}"؟`, () => {
    state.words = state.words.filter((w) => w.id !== id);
    saveCollection('words');
    renderWords();
    refreshDashboard();
    showToast('تم حذف الكلمة');
  });
}

function toggleFavorite(id) {
  const word = state.words.find((w) => w.id === id);
  if (!word) return;
  word.favorite = !word.favorite;
  saveCollection('words');
  renderWords();
  showToast(word.favorite ? 'أُضيفت للمفضلة' : 'أُزيلت من المفضلة');
}

function copyWord(id) {
  const word = state.words.find((w) => w.id === id);
  if (!word) return;
  navigator.clipboard.writeText(`${word.word} — ${word.meaning}`).then(() => {
    showToast('تم النسخ');
  });
}

function editWord(id) {
  const word = state.words.find((w) => w.id === id);
  if (!word) return;

  const langOpts = state.languages
    .map(
      (l) =>
        `<option value="${l.id}" ${l.id === word.language ? 'selected' : ''}>${escapeHtml(l.name)}</option>`
    )
    .join('');

  openModal(
    'تعديل الكلمة',
    `<form id="editWordForm" class="form">
      <div class="form-group"><label class="form-label">اللغة</label>
        <select id="editWordLanguage" class="form-select" required>${langOpts}</select></div>
      <div class="form-group"><label class="form-label">الكلمة</label>
        <input id="editWordText" class="form-input" value="${escapeHtml(word.word)}" required></div>
      <div class="form-group"><label class="form-label">المعنى</label>
        <input id="editWordMeaning" class="form-input" value="${escapeHtml(word.meaning)}" required></div>
      <div class="form-group"><label class="form-label">الحالة</label>
        <select id="editWordStatus" class="form-select">
          <option value="new" ${word.status === 'new' ? 'selected' : ''}>جديدة</option>
          <option value="learning" ${word.status === 'learning' ? 'selected' : ''}>قيد التعلّم</option>
          <option value="mastered" ${word.status === 'mastered' ? 'selected' : ''}>متقنة</option>
        </select></div>
      <div class="form-group"><label class="form-label">ملاحظة</label>
        <input id="editWordNote" class="form-input" value="${escapeHtml(word.note)}"></div>
      <button type="submit" class="btn btn--primary">حفظ</button>
    </form>`
  );

  document.getElementById('editWordForm').addEventListener('submit', (e) => {
    e.preventDefault();
    word.language = document.getElementById('editWordLanguage').value;
    word.word = document.getElementById('editWordText').value.trim();
    word.meaning = document.getElementById('editWordMeaning').value.trim();
    word.status = document.getElementById('editWordStatus').value;
    word.note = document.getElementById('editWordNote').value.trim();
    saveCollection('words');
    closeModal();
    renderWords();
    refreshDashboard();
    showToast('تم التحديث');
  });
}

function initWordForm() {
  document.getElementById('wordForm').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!state.languages.length) {
      showToast('أضف لغة أولاً', 'warning');
      navigateTo('languages');
      return;
    }
    addWord({
      languageId: document.getElementById('wordLanguage').value,
      word: document.getElementById('wordText').value,
      meaning: document.getElementById('wordMeaning').value,
      status: document.getElementById('wordStatus').value,
      note: document.getElementById('wordNote').value,
    });
    document.getElementById('wordText').value = '';
    document.getElementById('wordMeaning').value = '';
    document.getElementById('wordNote').value = '';
    document.getElementById('wordText').focus();
  });

  ['wordSearch', 'wordFilterLang', 'wordFilterStatus', 'wordSort'].forEach((id) => {
    document.getElementById(id)?.addEventListener('input', renderWords);
    document.getElementById(id)?.addEventListener('change', renderWords);
  });
}

/* ============================================
   Sentences
   ============================================ */

function getSentenceFilters() {
  return {
    search: document.getElementById('sentenceSearch').value,
    lang: document.getElementById('sentenceFilterLang').value,
    sort: document.getElementById('sentenceSort').value,
  };
}

function renderSentences() {
  const container = document.getElementById('sentencesList');
  let list = [...state.sentences];
  const q = getSentenceFilters().search.trim().toLowerCase();
  const { lang, sort } = getSentenceFilters();

  if (q) {
    list = list.filter(
      (s) =>
        s.sentence.toLowerCase().includes(q) ||
        s.translation.toLowerCase().includes(q) ||
        getLanguageName(s.language).toLowerCase().includes(q)
    );
  }
  if (lang) list = list.filter((s) => s.language === lang);
  list.sort((a, b) =>
    sort === 'oldest'
      ? new Date(a.createdAt) - new Date(b.createdAt)
      : new Date(b.createdAt) - new Date(a.createdAt)
  );

  if (!list.length) {
    container.innerHTML = `<p class="empty-state">${state.sentences.length ? 'لا توجد نتائج' : 'لا توجد جمل بعد'}</p>`;
    return;
  }

  container.innerHTML = list
    .map(
      (s) => `
    <div class="item-card">
      <div class="item-card__content">
        <div class="item-card__tags">
          <span class="lang-tag" style="--tag-color:${getLanguageColor(s.language)}">${escapeHtml(getLanguageName(s.language))}</span>
        </div>
        <p class="item-card__primary">${escapeHtml(s.sentence)}</p>
        <p class="item-card__secondary">${escapeHtml(s.translation)}</p>
        <p class="item-card__meta">${formatDate(s.createdAt)}</p>
      </div>
      <div class="item-card__actions">
        <button class="btn btn--ghost btn--sm" data-action="copy-sentence" data-id="${s.id}">📋</button>
        <button class="btn btn--secondary btn--sm" data-action="edit-sentence" data-id="${s.id}">تعديل</button>
        <button class="btn btn--danger btn--sm" data-action="delete-sentence" data-id="${s.id}">حذف</button>
      </div>
    </div>`
    )
    .join('');

  container.querySelectorAll('[data-action="edit-sentence"]').forEach((btn) => {
    btn.addEventListener('click', () => editSentence(btn.dataset.id));
  });
  container.querySelectorAll('[data-action="delete-sentence"]').forEach((btn) => {
    btn.addEventListener('click', () => deleteSentence(btn.dataset.id));
  });
  container.querySelectorAll('[data-action="copy-sentence"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const s = state.sentences.find((x) => x.id === btn.dataset.id);
      if (s) navigator.clipboard.writeText(`${s.sentence}\n${s.translation}`).then(() => showToast('تم النسخ'));
    });
  });
}

function addSentence(languageId, sentence, translation) {
  if (!getLanguage(languageId)) {
    showToast('يرجى اختيار لغة صالحة', 'error');
    return;
  }
  state.sentences.push({
    id: generateId(),
    language: languageId,
    sentence: sentence.trim(),
    translation: translation.trim(),
    createdAt: new Date().toISOString(),
  });
  saveCollection('sentences');
  renderSentences();
  refreshDashboard();
  showToast('تمت إضافة الجملة');
}

function deleteSentence(id) {
  openConfirm('حذف الجملة', 'هل تريد حذف هذه الجملة؟', () => {
    state.sentences = state.sentences.filter((s) => s.id !== id);
    saveCollection('sentences');
    renderSentences();
    refreshDashboard();
    showToast('تم الحذف');
  });
}

function editSentence(id) {
  const sentence = state.sentences.find((s) => s.id === id);
  if (!sentence) return;

  const langOpts = state.languages
    .map(
      (l) =>
        `<option value="${l.id}" ${l.id === sentence.language ? 'selected' : ''}>${escapeHtml(l.name)}</option>`
    )
    .join('');

  openModal(
    'تعديل الجملة',
    `<form id="editSentenceForm" class="form">
      <div class="form-group"><label class="form-label">اللغة</label>
        <select id="editSentenceLanguage" class="form-select" required>${langOpts}</select></div>
      <div class="form-group"><label class="form-label">الجملة</label>
        <input id="editSentenceText" class="form-input" value="${escapeHtml(sentence.sentence)}" required></div>
      <div class="form-group"><label class="form-label">الترجمة</label>
        <input id="editSentenceTranslation" class="form-input" value="${escapeHtml(sentence.translation)}" required></div>
      <button type="submit" class="btn btn--primary">حفظ</button>
    </form>`
  );

  document.getElementById('editSentenceForm').addEventListener('submit', (e) => {
    e.preventDefault();
    sentence.language = document.getElementById('editSentenceLanguage').value;
    sentence.sentence = document.getElementById('editSentenceText').value.trim();
    sentence.translation = document.getElementById('editSentenceTranslation').value.trim();
    saveCollection('sentences');
    closeModal();
    renderSentences();
    refreshDashboard();
    showToast('تم التحديث');
  });
}

function initSentenceForm() {
  document.getElementById('sentenceForm').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!state.languages.length) {
      showToast('أضف لغة أولاً', 'warning');
      navigateTo('languages');
      return;
    }
    addSentence(
      document.getElementById('sentenceLanguage').value,
      document.getElementById('sentenceText').value,
      document.getElementById('sentenceTranslation').value
    );
    document.getElementById('sentenceText').value = '';
    document.getElementById('sentenceTranslation').value = '';
  });

  ['sentenceSearch', 'sentenceFilterLang', 'sentenceSort'].forEach((id) => {
    document.getElementById(id)?.addEventListener('input', renderSentences);
    document.getElementById(id)?.addEventListener('change', renderSentences);
  });
}

/* ============================================
   Flashcards
   ============================================ */

function refreshFlashcardPool() {
  const langFilter = document.getElementById('flashcardLanguage').value;
  const mode = document.getElementById('flashcardMode').value;

  flashcardPool = state.words.filter((w) => {
    if (langFilter && w.language !== langFilter) return false;
    if (mode === 'learning') return w.status === 'learning' || w.status === 'new';
    if (mode === 'new') return w.status === 'new';
    return true;
  });

  shuffleArray(flashcardPool);
  flashcardIndex = 0;
  updateFlashcardProgress();
}

function updateFlashcardProgress() {
  const bar = document.getElementById('flashcardProgressBar');
  const pct = flashcardPool.length
    ? ((flashcardIndex + 1) / flashcardPool.length) * 100
    : 0;
  bar.style.width = `${pct}%`;
}

function updateSessionUI() {
  document.getElementById('sessionReviewed').textContent = sessionStats.reviewed;
  document.getElementById('sessionKnown').textContent = sessionStats.known;
  document.getElementById('sessionUnknown').textContent = sessionStats.unknown;
}

function showFlashcard() {
  const flashcard = document.getElementById('flashcard');
  flashcard.classList.remove('flipped');

  if (!flashcardPool.length) {
    flashcard.classList.add('flashcard--empty');
    document.getElementById('flashcardWord').textContent = state.words.length
      ? 'لا توجد كلمات لهذا الفلتر'
      : 'أضف كلمات للبدء';
    document.getElementById('flashcardMeaning').textContent = '—';
    document.getElementById('flashcardNote').textContent = '';
    document.getElementById('flashcardLang').textContent = '';
    document.getElementById('flashcardLangBack').textContent = '';
    document.getElementById('flashcardCounter').textContent = '';
    updateFlashcardProgress();
    return;
  }

  flashcard.classList.remove('flashcard--empty');
  const word = flashcardPool[flashcardIndex];
  const langName = getLanguageName(word.language);

  document.getElementById('flashcardWord').textContent = word.word;
  document.getElementById('flashcardMeaning').textContent = word.meaning;
  document.getElementById('flashcardNote').textContent = word.note || '';
  document.getElementById('flashcardLang').textContent = langName;
  document.getElementById('flashcardLangBack').textContent = langName;
  document.getElementById('flashcardCounter').textContent =
    `البطاقة ${flashcardIndex + 1} من ${flashcardPool.length}`;
  updateFlashcardProgress();
}

function goFlashcard(direction) {
  if (!flashcardPool.length) return;
  flashcardIndex = (flashcardIndex + direction + flashcardPool.length) % flashcardPool.length;
  if (direction > 0 && flashcardIndex === 0) shuffleArray(flashcardPool);
  showFlashcard();
}

function markFlashcardResult(known) {
  if (!flashcardPool.length) return;

  const word = flashcardPool[flashcardIndex];
  sessionStats.reviewed++;
  if (known) {
    sessionStats.known++;
    if (word.status !== 'mastered') word.status = 'mastered';
  } else {
    sessionStats.unknown++;
    word.status = 'learning';
  }

  saveCollection('words');
  recordStudyActivity();
  updateSessionUI();
  refreshDashboard();
  goFlashcard(1);
}

function resetSession() {
  sessionStats = { reviewed: 0, known: 0, unknown: 0 };
  updateSessionUI();
  refreshFlashcardPool();
  showFlashcard();
  showToast('بدأت جلسة جديدة');
}

function initFlashcards() {
  const flashcard = document.getElementById('flashcard');

  flashcard.addEventListener('click', () => {
    if (flashcardPool.length) flashcard.classList.toggle('flipped');
  });

  document.getElementById('nextFlashcard').addEventListener('click', () => goFlashcard(1));
  document.getElementById('prevFlashcard').addEventListener('click', () => goFlashcard(-1));
  document.getElementById('markKnown').addEventListener('click', () => markFlashcardResult(true));
  document.getElementById('markUnknown').addEventListener('click', () => markFlashcardResult(false));
  document.getElementById('resetSession').addEventListener('click', resetSession);

  document.getElementById('flashcardLanguage').addEventListener('change', () => {
    refreshFlashcardPool();
    showFlashcard();
  });
  document.getElementById('flashcardMode').addEventListener('change', () => {
    refreshFlashcardPool();
    showFlashcard();
  });

  document.addEventListener('keydown', (e) => {
    const flashSection = document.getElementById('flashcards');
    if (!flashSection.classList.contains('section--active')) return;
    if (e.target.matches('input, textarea, select')) return;

    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (flashcardPool.length) flashcard.classList.toggle('flipped');
    } else if (e.key === 'ArrowLeft') {
      goFlashcard(1);
    } else if (e.key === 'ArrowRight') {
      goFlashcard(-1);
    }
  });
}

/* ============================================
   Settings — Export / Import / Clear
   ============================================ */

function exportData() {
  const payload = {
    version: 2,
    exportedAt: new Date().toISOString(),
    languages: state.languages,
    words: state.words,
    sentences: state.sentences,
    settings,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `language-notes-backup-${todayKey()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('تم تصدير البيانات');
}

function importData(file) {
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = JSON.parse(e.target.result);
      openConfirm(
        'استيراد البيانات',
        'سيتم استبدال جميع البيانات الحالية. هل تريد المتابعة؟',
        () => {
          state.languages = data.languages || [];
          state.words = data.words || [];
          state.sentences = data.sentences || [];
          if (data.settings) settings = { ...settings, ...data.settings };
          migrateData();
          saveAll();
          applyTheme(settings.theme || 'light');
          populateLanguageSelects();
          renderLanguages();
          renderWords();
          renderSentences();
          refreshDashboard();
          showToast('تم استيراد البيانات بنجاح');
        }
      );
    } catch {
      showToast('ملف غير صالح', 'error');
    }
  };
  reader.readAsText(file);
}

function clearAllData() {
  openConfirm(
    'حذف كل البيانات',
    'سيتم حذف جميع اللغات والكلمات والجمل نهائياً.\nلا يمكن التراجع عن هذا الإجراء.',
    () => {
      state = { languages: [], words: [], sentences: [] };
      settings.streak = 0;
      settings.lastStudyDate = null;
      saveAll();
      populateLanguageSelects();
      renderLanguages();
      renderWords();
      renderSentences();
      refreshDashboard();
      showToast('تم حذف جميع البيانات');
    }
  );
}

function initSettings() {
  document.getElementById('exportData')?.addEventListener('click', exportData);
  document.getElementById('importData')?.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) importData(file);
    e.target.value = '';
  });
  document.getElementById('clearAllData')?.addEventListener('click', clearAllData);
}

/* ============================================
   Init
   ============================================ */

function initApp() {
  loadData();
  initTheme();
  initModals();
  initNavigation();
  initLanguageForm();
  initWordForm();
  initSentenceForm();
  initFlashcards();
  initSettings();

  populateLanguageSelects();
  renderLanguages();
  renderWords();
  renderSentences();
  refreshDashboard();
  updateSessionUI();
}

document.addEventListener('DOMContentLoaded', initApp);
