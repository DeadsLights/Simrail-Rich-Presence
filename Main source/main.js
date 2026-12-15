const { app, BrowserWindow, ipcMain, utilityProcess } = require('electron');
const path = require('node:path');

let mainWindow;
let simrailProcess;

function sendStatus(status, message) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('simrail:status', { status, message });
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 440,
    height: 400,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadFile(path.join(__dirname, 'index.html'));
  mainWindow.once('ready-to-show', () => mainWindow.minimize());
}

ipcMain.handle('window:minimize', () => {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.minimize();
});

ipcMain.handle('simrail:start', (_event, testMode = false) => {
  if (typeof testMode !== 'boolean') throw new Error('Mode de lancement invalide.');
  if (simrailProcess) throw new Error('SimRail est déjà en cours.');

  const child = utilityProcess.fork(path.join(__dirname, 'simrail.js'), [], {
    cwd: __dirname,
    env: { ...process.env, SIMRAIL_TEST_MODE: testMode ? '1' : '0' },
    stdio: 'pipe',
    serviceName: 'SimRail Rich Presence',
  });
  simrailProcess = child;

  child.stdout?.on('data', (data) => sendStatus('running', data.toString().trim()));
  child.stderr?.on('data', (data) => sendStatus('error', data.toString().trim()));
  child.on('error', (type, location) => {
    sendStatus('error', `Le processus SimRail a rencontré une erreur fatale (${type}, ${location}).`);
  });
  child.on('exit', (code) => {
    if (simrailProcess === child) simrailProcess = undefined;
    sendStatus('stopped', `SimRail arrêté (code ${code}).`);
  });

  sendStatus('starting', testMode ? 'Démarrage du test…' : 'Démarrage de SimRail…');
  return { started: true };
});

ipcMain.handle('simrail:stop', () => {
  if (!simrailProcess) return { stopped: false };
  simrailProcess.kill();
  return { stopped: true };
});

app.whenReady().then(createWindow);

app.on('before-quit', () => {
  if (simrailProcess) simrailProcess.kill();
});

app.on('window-all-closed', () => app.quit());
