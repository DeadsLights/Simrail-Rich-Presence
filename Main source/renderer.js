const { t } = window.SimRailI18n;

const startButton = document.getElementById('start');
const testButton = document.getElementById('test');
const stopButton = document.getElementById('stop');
const statusText = document.getElementById('status');
const languageButton = document.getElementById('language');
const langLabel = document.getElementById('lang-label');
const settingsToggle = document.getElementById('settings-toggle');
const settingsPanel = document.getElementById('settings-panel');
const soundEnabledInput = document.getElementById('sound-enabled');

let locale = 'en';

const ALLOWED_HTML_TAGS = new Set(['STRONG', 'CODE', 'BR', 'A']);

function sanitizeHtmlFragment(node, doc) {
  if (node.nodeType === Node.TEXT_NODE) return doc.createTextNode(node.nodeValue);
  if (node.nodeType !== Node.ELEMENT_NODE) return null;
  if (node.tagName === 'SCRIPT' || node.tagName === 'STYLE') return null;
  const fragment = doc.createDocumentFragment();
  for (const child of node.childNodes) {
    const cleanChild = sanitizeHtmlFragment(child, doc);
    if (cleanChild) fragment.append(cleanChild);
  }
  if (!ALLOWED_HTML_TAGS.has(node.tagName)) return fragment;
  const element = doc.createElement(node.tagName.toLowerCase());
  if (node.tagName === 'A') {
    try {
      const url = new URL(node.getAttribute('href') || '');
      if (url.protocol === 'https:') {
        element.href = url.href;
        element.target = '_blank';
        element.rel = 'noopener noreferrer';
      }
    } catch { /* keep link without href */ }
  }
  element.append(fragment);
  return element;
}

function renderSafeHtml(element, html) {
  const parsed = new DOMParser().parseFromString(String(html), 'text/html');
  const fragment = document.createDocumentFragment();
  for (const child of parsed.body.childNodes) {
    const cleanChild = sanitizeHtmlFragment(child, document);
    if (cleanChild) fragment.append(cleanChild);
  }
  element.replaceChildren(fragment);
}

function setRunning(running) {
  startButton.disabled = running;
  testButton.disabled = running;
  stopButton.disabled = !running;
}

function applyLocale(nextLocale) {
  locale = nextLocale === 'fr' ? 'fr' : 'en';
  document.documentElement.lang = locale;
  document.title = t(locale, 'app.title');

  for (const el of document.querySelectorAll('[data-i18n]')) {
    el.textContent = t(locale, el.dataset.i18n);
  }
  for (const el of document.querySelectorAll('[data-i18n-html]')) {
    renderSafeHtml(el, t(locale, el.dataset.i18nHtml));
  }
  for (const el of document.querySelectorAll('[data-i18n-title]')) {
    el.title = t(locale, el.dataset.i18nTitle);
  }
  for (const el of document.querySelectorAll('[data-i18n-aria-label]')) {
    el.setAttribute('aria-label', t(locale, el.dataset.i18nAriaLabel));
  }

  const toFrench = locale !== 'fr';
  const label = toFrench ? t(locale, 'ui.switchToFr') : t(locale, 'ui.switchToEn');
  languageButton.title = label;
  languageButton.setAttribute('aria-label', label);
  langLabel.textContent = toFrench ? t(locale, 'ui.langFr') : t(locale, 'ui.langEn');
}

function showStatus(message) {
  delete statusText.dataset.i18nHtml;
  statusText.textContent = message;
}

function applyState(state) {
  if (!state) return;
  if (state.locale) applyLocale(state.locale);
  if (typeof state.soundEnabled === 'boolean') soundEnabledInput.checked = state.soundEnabled;
  setRunning(Boolean(state.running));
  if (state.message) showStatus(state.message);
}

async function lancer(testMode) {
  showStatus(t(locale, testMode ? 'status.testStarting' : 'status.starting'));
  try {
    await window.simrail.start(testMode);
    setRunning(true);
  } catch (error) {
    showStatus(error.message);
  }
}

startButton.addEventListener('click', () => lancer(false));
testButton.addEventListener('click', () => lancer(true));

stopButton.addEventListener('click', async () => {
  showStatus(t(locale, 'status.stopping'));
  try {
    await window.simrail.stop();
  } catch (error) {
    showStatus(error.message);
  }
});

languageButton.addEventListener('click', async () => {
  const next = locale === 'fr' ? 'en' : 'fr';
  applyLocale(next);
  try {
    await window.simrail.setLocale(next);
  } catch (error) {
    showStatus(error.message);
  }
});

settingsToggle.addEventListener('click', () => {
  const open = settingsPanel.hidden;
  settingsPanel.hidden = !open;
  settingsToggle.setAttribute('aria-expanded', String(open));
});

soundEnabledInput.addEventListener('change', async () => {
  try {
    await window.simrail.setSoundEnabled(soundEnabledInput.checked);
  } catch (error) {
    showStatus(error.message);
  }
});

window.simrail.onStatus(({ message, running }) => {
  if (message) showStatus(message);
  if (typeof running === 'boolean') setRunning(running);
});

let currentSound;

window.simrail.onPlaySound((payload) => {
  const files = { 'start.mp3': 'assets/start.mp3', 'stop.mp3': 'assets/stop.mp3' };
  const src = payload && files[payload.name];
  const id = payload?.id;
  if (!src || typeof id !== 'string') {
    if (typeof id === 'string') window.simrail.soundFinished(id).catch(() => {});
    return;
  }
  currentSound?.finish();
  const audio = new Audio(src);
  audio.volume = 1;
  let reported = false;
  let timer;
  const finish = () => {
    if (reported) return;
    reported = true;
    clearTimeout(timer);
    if (currentSound?.audio === audio) currentSound = undefined;
    audio.pause();
    audio.removeAttribute('src');
    window.simrail.soundFinished(id).catch(() => {});
  };
  currentSound = { audio, finish };
  timer = setTimeout(finish, 3500);
  audio.addEventListener('ended', finish, { once: true });
  audio.addEventListener('error', finish, { once: true });
  audio.play().catch(finish);
});

window.simrail.getState().then(applyState).catch((error) => {
  showStatus(error.message);
});
