const { app, BrowserWindow, dialog, ipcMain, Menu, nativeImage, session, shell, Tray } = require('electron');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { VERSION_URL, WEBSITE_URL } = require('./config');
const { normalizeLocale, t } = require('./i18n');
const { startSession } = require('./simrail');
const { checkVersion } = require('./version');

const INDEX_HTML_PATH = path.join(__dirname, 'index.html');
const INDEX_HTML_URL = pathToFileURL(INDEX_HTML_PATH).href;
const TRAY_ICON_PATH = path.join(__dirname, 'assets', 'tray-icon.png');
const FALLBACK_TRAY_ICON = 'iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAGUlEQVR4nGOISP30nxLMMGrAqAGjBgwXAwCEoK4f/pwOKwAAAABJRU5ErkJggg==';
const SOUND_FILES = new Set(['start.mp3', 'stop.mp3']);
const SOUND_TIMEOUT_MS = 4_000;
const pendingSounds = new Map();

app.disableHardwareAcceleration();
app.commandLine.appendSwitch('in-process-gpu');
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=128');
app.commandLine.appendSwitch('disable-background-networking');
app.commandLine.appendSwitch('disable-component-update');
app.commandLine.appendSwitch('disable-default-apps');
app.commandLine.appendSwitch('disable-extensions');
app.commandLine.appendSwitch('disable-sync');
app.commandLine.appendSwitch('disable-breakpad');
app.commandLine.appendSwitch('disable-crash-reporter');
app.commandLine.appendSwitch('disable-http-cache');
app.commandLine.appendSwitch('metrics-recording-only');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('no-first-run');
app.commandLine.appendSwitch('renderer-process-limit', '1');
app.commandLine.appendSwitch(
  'disable-features',
  'MediaRouter,Translate,OptimizationHints,InterestFeedContentSuggestions,CalculateNativeWinOcclusion,BackForwardCache,AutofillServerCommunication',
);

let mainWindow;
let tray;
let activeSession;
let isQuitting = false;
let locale = 'en';
let soundEnabled = true;
let lastState = { status: 'idle', key: null, vars: undefined, message: '' };

function settingsPath() {
  return path.join(app.getPath('userData'), 'settings.json');
}

function loadSettings() {
  try {
    const data = JSON.parse(fs.readFileSync(settingsPath(), 'utf8'));
    return {
      locale: normalizeLocale(data.locale),
      soundEnabled: data.soundEnabled !== false,
    };
  } catch {
    return { locale: 'en', soundEnabled: true };
  }
}

function saveSettings() {
  try {
    fs.writeFileSync(settingsPath(), JSON.stringify({ locale, soundEnabled }));
  } catch { /* ignore */ }
}

function trayIcon() {
  try {
    const image = nativeImage.createFromPath(TRAY_ICON_PATH);
    if (!image.isEmpty()) return image;
  } catch { /* use fallback icon */ }
  return nativeImage.createFromDataURL(`data:image/png;base64,${FALLBACK_TRAY_ICON}`);
}

function cancelPendingSounds() {
  for (const finish of [...pendingSounds.values()]) finish(false);
}

function isTrustedSender(event) {
  const window = mainWindow;
  if (!window || window.isDestroyed() || window.webContents.isDestroyed()) return false;
  if (event.sender !== window.webContents) return false;
  if (!event.senderFrame || event.senderFrame !== window.webContents.mainFrame) return false;
  return event.senderFrame.url === INDEX_HTML_URL;
}

function handleIpc(channel, handler) {
  ipcMain.handle(channel, (event, ...args) => {
    if (!isTrustedSender(event)) throw new Error('Unauthorized IPC sender');
    return handler(event, ...args);
  });
}

function openExternalSafe(rawUrl) {
  if (typeof rawUrl !== 'string') return Promise.resolve(false);
  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    return Promise.resolve(false);
  }
  if (url.protocol !== 'https:') return Promise.resolve(false);
  return shell.openExternal(url.toString()).then(() => true).catch(() => false);
}

function playSound(name) {
  if (!soundEnabled || !SOUND_FILES.has(name)) return Promise.resolve(false);
  const window = mainWindow;
  if (!window || window.isDestroyed() || window.webContents.isDestroyed()) return Promise.resolve(false);

  const id = crypto.randomUUID();
  return new Promise((resolve) => {
    let settled = false;
    const finish = (played) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      pendingSounds.delete(id);
      resolve(played);
    };
    const timer = setTimeout(() => finish(true), SOUND_TIMEOUT_MS);
    pendingSounds.set(id, finish);

    const send = () => {
      if (window.isDestroyed() || window.webContents.isDestroyed()) {
        finish(false);
        return;
      }
      window.webContents.send('simrail:play-sound', { id, name });
    };

    if (window.webContents.isLoadingMainFrame()) {
      window.webContents.once('did-finish-load', send);
    } else {
      send();
    }
  });
}

function updateTrayTooltip() {
  if (!tray || tray.isDestroyed()) return;
  const tooltip = lastState.message
    ? t(locale, 'tray.tooltip', { status: lastState.message.slice(0, 100) })
    : t(locale, 'tray.idle');
  tray.setToolTip(tooltip);
}

function sendStatus(status, key, vars) {
  const message = key ? t(locale, key, vars) : '';
  lastState = { status, key, vars, message };
  const payload = { status, message, running: Boolean(activeSession) };
  if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.webContents.isDestroyed()) {
    mainWindow.webContents.send('simrail:status', payload);
  }
  updateTrayTooltip();
}

function updateTrayMenu() {
  if (!tray || tray.isDestroyed()) return;
  const running = Boolean(activeSession);
  const windowOpen = Boolean(mainWindow && !mainWindow.isDestroyed());
  tray.setContextMenu(Menu.buildFromTemplate([
    {
      label: t(locale, windowOpen ? 'tray.hide' : 'tray.show'),
      click: () => toggleWindow(),
    },
    { type: 'separator' },
    {
      label: t(locale, 'tray.start'),
      enabled: !running,
      click: () => startRichPresence(false).catch(() => {}),
    },
    {
      label: t(locale, 'tray.test'),
      enabled: !running,
      click: () => startRichPresence(true).catch(() => {}),
    },
    {
      label: t(locale, 'tray.stop'),
      enabled: running,
      click: () => stopRichPresence().catch(() => {}),
    },
    { type: 'separator' },
    {
      label: t(locale, 'tray.quit'),
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]));
}

function showWindow() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.show();
    mainWindow.focus();
    return;
  }
  mainWindow = new BrowserWindow({
    width: 440,
    height: 420,
    show: false,
    resizable: false,
    maximizable: false,
    autoHideMenuBar: true,
    backgroundColor: '#17191f',
    icon: TRAY_ICON_PATH,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: false,
      allowRunningInsecureContent: false,
      devTools: !app.isPackaged,
      spellcheck: false,
      backgroundThrottling: true,
      v8CacheOptions: 'none',
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    openExternalSafe(url).catch(() => {});
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (url !== INDEX_HTML_URL) {
      event.preventDefault();
      openExternalSafe(url).catch(() => {});
    }
  });
  mainWindow.webContents.on('will-attach-webview', (event) => {
    event.preventDefault();
  });

  mainWindow.once('ready-to-show', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
      updateTrayMenu();
    }
  });
  mainWindow.on('close', (event) => {
    if (isQuitting) return;
    // Closing the panel only hides it to the tray; the app keeps running.
    event.preventDefault();
    closeWindow();
  });
  mainWindow.on('closed', () => {
    cancelPendingSounds();
    mainWindow = undefined;
    updateTrayMenu();
  });
  mainWindow.loadFile(INDEX_HTML_PATH).catch(() => {});
}

function closeWindow() {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.destroy();
  mainWindow = undefined;
  updateTrayMenu();
}

function toggleWindow() {
  if (mainWindow && !mainWindow.isDestroyed()) closeWindow();
  else showWindow();
}

async function startRichPresence(testMode) {
  if (typeof testMode !== 'boolean') throw new Error(t(locale, 'status.invalidMode'));
  if (activeSession) throw new Error(t(locale, 'status.alreadyRunning'));

  let next;
  try {
    next = startSession({
      getLocale: () => locale,
      onStatus: (status, key, vars) => sendStatus(status, key, vars),
      testMode,
    });
  } catch (error) {
    sendStatus('stopped', 'status.fatalError', {
      type: error.name || 'Error',
      location: error.message || '',
    });
    throw error;
  }
  activeSession = next;
  sendStatus('starting', testMode ? 'status.testStarting' : 'status.starting');
  // The panel stays open after launch so the user keeps control and sees live status.
  if (!mainWindow || mainWindow.isDestroyed()) showWindow();
  playSound('start.mp3').catch(() => {});
  updateTrayMenu();
  return { started: true };
}

async function stopRichPresence() {
  if (!activeSession) return { stopped: false };
  const current = activeSession;
  activeSession = undefined;
  sendStatus('stopping', 'status.stopping');
  await current.stop();
  sendStatus('stopped', 'status.stopped');
  if (!mainWindow || mainWindow.isDestroyed()) showWindow();
  playSound('stop.mp3').catch(() => {});
  updateTrayMenu();
  return { stopped: true };
}

handleIpc('app:get-locale', () => ({ locale }));
handleIpc('app:set-locale', (_event, next) => {
  const normalized = normalizeLocale(next);
  if (normalized !== locale) {
    locale = normalized;
    saveSettings();
    updateTrayMenu();
    activeSession?.setLocale();
    if (lastState.key) sendStatus(lastState.status, lastState.key, lastState.vars);
    else updateTrayTooltip();
  }
  return { locale };
});
handleIpc('app:get-state', () => ({
  locale,
  soundEnabled,
  running: Boolean(activeSession),
  status: lastState.status,
  message: lastState.message,
}));
handleIpc('app:set-sound-enabled', (_event, next) => {
  soundEnabled = Boolean(next);
  saveSettings();
  return { soundEnabled };
});
handleIpc('window:minimize', () => {
  closeWindow();
});
handleIpc('simrail:start', (_event, testMode) => startRichPresence(testMode));
handleIpc('simrail:stop', () => stopRichPresence());
ipcMain.handle('app:sound-finished', (event, id) => {
  if (!isTrustedSender(event) || typeof id !== 'string') return { ok: false };
  pendingSounds.get(id)?.(true);
  return { ok: true };
});

async function promptUpdate(latestVersion) {
  const { response } = await dialog.showMessageBox({
    type: 'info',
    buttons: [t(locale, 'update.download'), t(locale, 'update.cancel')],
    defaultId: 0,
    cancelId: 1,
    noLink: true,
    title: t(locale, 'update.title'),
    message: t(locale, 'update.title'),
    detail: t(locale, 'update.message', {
      local: app.getVersion(),
      latest: latestVersion,
    }),
  });
  if (response === 0) await openExternalSafe(WEBSITE_URL);
}

app.whenReady().then(async () => {
  ({ locale, soundEnabled } = loadSettings());
  session.defaultSession.setSpellCheckerEnabled(false);
  session.defaultSession.setPermissionCheckHandler(() => false);
  session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => {
    callback(false);
  });

  const { outdated, latestVersion } = await checkVersion({
    localVersion: app.getVersion(),
    url: VERSION_URL,
  });
  if (outdated) {
    await promptUpdate(latestVersion);
    app.quit();
    return;
  }

  tray = new Tray(trayIcon());
  updateTrayTooltip();
  updateTrayMenu();
  tray.on('double-click', toggleWindow);
  showWindow();
}).catch((error) => {
  console.error('Startup failed:', error);
  isQuitting = true;
  app.quit();
});

app.on('before-quit', (event) => {
  isQuitting = true;
  if (activeSession) {
    event.preventDefault();
    stopRichPresence().finally(() => app.quit());
  }
});

app.on('window-all-closed', () => {
  if (isQuitting) app.quit();
});
