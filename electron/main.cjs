const { app, BrowserWindow, ipcMain, nativeImage, nativeTheme } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const APP_ID = 'com.matheuscantalupo.drivetrain';
const DESKTOP_NAME = `${APP_ID}.desktop`;
const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);

app.setName('drivetrain');
if (typeof app.setDesktopName === 'function') {
  app.setDesktopName(DESKTOP_NAME);
}

function resolveAppIcon() {
  const candidates = [
    path.join(process.resourcesPath || '', 'icons', '256x256.png'),
    path.join(process.resourcesPath || '', 'icons', '512x512.png'),
    path.join(__dirname, '..', 'build', 'icons', '256x256.png'),
    path.join(__dirname, '..', 'build', 'icons', '512x512.png'),
    path.join(__dirname, '..', 'build', 'icons', 'icon.png'),
  ];

  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) {
      const img = nativeImage.createFromPath(candidate);
      if (!img.isEmpty()) {
        return img;
      }
    }
  }
  return undefined;
}

function getSettingsFilePath() {
  // Resolves to $XDG_CONFIG_HOME/drivetrain on Linux (outside AppImage mount)
  const userDataDir = app.getPath('userData');
  return path.join(userDataDir, 'settings.json');
}

function validateSettingsPayload(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }

  const sanitized = {};

  if (typeof raw.chainringTeeth === 'number' && Number.isInteger(raw.chainringTeeth)) {
    sanitized.chainringTeeth = Math.min(130, Math.max(20, raw.chainringTeeth));
  }
  if (typeof raw.cogTeeth === 'number' && Number.isInteger(raw.cogTeeth)) {
    sanitized.cogTeeth = Math.min(52, Math.max(9, raw.cogTeeth));
  }
  if (typeof raw.tyreId === 'string' && raw.tyreId.length > 0 && raw.tyreId.length <= 64) {
    sanitized.tyreId = raw.tyreId;
  }
  if (typeof raw.crankLengthMm === 'number' && Number.isFinite(raw.crankLengthMm)) {
    sanitized.crankLengthMm = Math.min(200, Math.max(150, raw.crankLengthMm));
  }
  if (raw.mode === 'speed' || raw.mode === 'cadence') {
    sanitized.mode = raw.mode;
  }
  if (typeof raw.cadenceRpm === 'number' && Number.isFinite(raw.cadenceRpm)) {
    sanitized.cadenceRpm = Math.min(300, Math.max(0, Math.round(raw.cadenceRpm)));
  }
  if (raw.speedKmh === null) {
    sanitized.speedKmh = null;
  } else if (typeof raw.speedKmh === 'number' && Number.isFinite(raw.speedKmh) && raw.speedKmh >= 0) {
    sanitized.speedKmh = raw.speedKmh;
  }
  if (typeof raw.inputValue === 'string' && raw.inputValue.length <= 32) {
    sanitized.inputValue = raw.inputValue;
  }
  if (raw.theme === 'system' || raw.theme === 'light' || raw.theme === 'dark') {
    sanitized.theme = raw.theme;
  }

  return sanitized;
}

function readPersistedSettings() {
  try {
    const filePath = getSettingsFilePath();
    if (!fs.existsSync(filePath)) return null;
    const rawText = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(rawText);
    return validateSettingsPayload(parsed);
  } catch {
    return null;
  }
}

function writePersistedSettings(payload) {
  const validated = validateSettingsPayload(payload);
  if (!validated) return false;

  const filePath = getSettingsFilePath();
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });

  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(validated, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);

  if (validated.theme === 'light' || validated.theme === 'dark' || validated.theme === 'system') {
    nativeTheme.themeSource = validated.theme;
  }

  return true;
}

function createMainWindow() {
  const appIcon = resolveAppIcon();
  const win = new BrowserWindow({
    width: 1180,
    height: 780,
    minWidth: 380,
    minHeight: 600,
    title: 'DRIVETRAIN — Bicycle Speed & Cadence',
    autoHideMenuBar: true,
    icon: appIcon,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  if (appIcon && typeof win.setIcon === 'function') {
    win.setIcon(appIcon);
  }

  win.setMenuBarVisibility(false);

  // Block unexpected navigation or popup windows
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event, targetUrl) => {
    const allowedDevPrefix = process.env.VITE_DEV_SERVER_URL;
    if (isDev && allowedDevPrefix && targetUrl.startsWith(allowedDevPrefix)) {
      return;
    }
    if (!isDev && targetUrl.startsWith('file://')) {
      return;
    }
    event.preventDefault();
  });

  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    win.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

app.whenReady().then(() => {
  const initialSettings = readPersistedSettings();
  if (initialSettings?.theme) {
    nativeTheme.themeSource = initialSettings.theme;
  }

  ipcMain.handle('drivetrain:load-settings', () => {
    return readPersistedSettings();
  });

  ipcMain.handle('drivetrain:save-settings', (_event, payload) => {
    return writePersistedSettings(payload);
  });

  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
