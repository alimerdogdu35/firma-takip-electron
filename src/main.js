const { app, BrowserWindow, dialog, ipcMain, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');

const APP_DIR = path.join(app.getPath('userData'));
const DATA_FILE = path.join(APP_DIR, 'companies.json');

function ensureDataFile() {
  if (!fs.existsSync(APP_DIR)) fs.mkdirSync(APP_DIR, { recursive: true });
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify({ lastId: 0, companies: [] }, null, 2), 'utf-8');
  }
}

function readDb() {
  ensureDataFile();
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.companies)) {
      return { lastId: 0, companies: [] };
    }
    return parsed;
  } catch {
    return { lastId: 0, companies: [] };
  }
}

function writeDb(db) {
  ensureDataFile();
  fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2), 'utf-8');
}

function normalizeText(value) {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

function normalizePhone(value) {
  return normalizeText(value).replace(/\s+/g, ' ');
}

function normalizeWebsite(value) {
  const website = normalizeText(value);
  if (!website) return '';
  if (/^https?:\/\//i.test(website)) return website;
  return `https://${website}`;
}

function parseWebsiteFlag(flag, website) {
  const raw = normalizeText(flag).toLowerCase();
  if (['evet', 'var', 'yes', 'true', '1'].includes(raw)) return true;
  if (['hayır', 'hayir', 'yok', 'no', 'false', '0'].includes(raw)) return false;
  return Boolean(normalizeText(website));
}

function normalizeDate(value) {
  if (!value) return "";

  // datetime-local formatı
  if (value.includes("T")) {
    return value.replace("T", " ");
  }

  return value;
}

function mapRecord(item) {
  const website = normalizeWebsite(item.website || '');
  return {
    companyName: normalizeText(item.isletme_adi || item.firma_ismi || item.company_name || item.name || 'İsimsiz Firma'),
    phone: normalizePhone(item.telefon || item.phone || ''),
    website,
    hasWebsite: parseWebsiteFlag(item.website_var_mi, website),
    city: normalizeText(item.il),
    district: normalizeText(item.ilce),
    address: normalizeText(item.adres),
    placeId: normalizeText(item.place_id),
    sourceQuery: normalizeText(item.kaynak_sorgular),
    status: 'Yeni',
    note: '',
    callHistory: '',
    meetingDate: '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

function extractRecords(payload) {
  if (Array.isArray(payload)) return payload.filter(x => x && typeof x === 'object');
  if (payload && typeof payload === 'object') {
    const keys = ['results', 'data', 'items', 'companies', 'firmalar', 'records', 'places', 'businesses', 'list'];
    for (const key of keys) {
      if (Array.isArray(payload[key])) return payload[key].filter(x => x && typeof x === 'object');
    }
    if (['isletme_adi', 'firma_ismi', 'telefon', 'adres', 'place_id'].some(k => k in payload)) return [payload];
    for (const value of Object.values(payload)) {
      if (Array.isArray(value)) {
        const dictItems = value.filter(x => x && typeof x === 'object');
        if (dictItems.length) return dictItems;
      }
    }
  }
  return [];
}

function isDuplicate(existing, candidate) {
  if (candidate.placeId && existing.placeId && candidate.placeId === existing.placeId) return true;
  return (
    existing.companyName.toLowerCase() === candidate.companyName.toLowerCase() &&
    normalizeText(existing.phone) === normalizeText(candidate.phone)
  );
}

function computeStats(companies) {
  return {
    'Tümü': companies.length,
    'Yeni': companies.filter(c => c.status === 'Yeni').length,
    'İlgileniyor': companies.filter(c => c.status === 'İlgileniyor').length,
    'Reddedildi': companies.filter(c => c.status === 'Reddedildi').length,
    'Toplantı planlandı': companies.filter(c => c.status === 'Toplantı planlandı').length
  };
}

function filterCompanies(companies, filters = {}) {
  const q = normalizeText(filters.q).toLowerCase();
  return companies.filter(company => {
    if (filters.tab && filters.tab !== 'Tümü' && company.status !== filters.tab) return false;
    if (filters.city && company.city !== filters.city) return false;
    if (filters.district && company.district !== filters.district) return false;
    if (filters.websiteFilter === 'Var' && !company.hasWebsite) return false;
    if (filters.websiteFilter === 'Yok' && company.hasWebsite) return false;
    if (q) {
      const haystack = [
        company.companyName,
        company.phone,
        company.website,
        company.address,
        company.city,
        company.district,
        company.note,
        company.callHistory
      ].join(' ').toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

function getFilterOptions(companies, tab) {
  const scoped = tab && tab !== 'Tümü' ? companies.filter(c => c.status === tab) : companies;
  const cities = [...new Set(scoped.map(c => c.city).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr'));
  const districts = [...new Set(scoped.map(c => c.district).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr'));
  return { cities, districts };
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1600,
    height: 960,
    minWidth: 1280,
    minHeight: 760,
    backgroundColor: '#081120',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  win.once('ready-to-show', () => win.show());
  win.loadFile(path.join(__dirname, 'index.html'));
}

app.whenReady().then(() => {
  ensureDataFile();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.handle('app:get-state', async (_, filters = {}) => {
  const db = readDb();
  return {
    companies: filterCompanies(db.companies, filters),
    stats: computeStats(db.companies),
    filterOptions: getFilterOptions(db.companies, filters.tab || 'Tümü')
  };
});

ipcMain.handle('app:import-json', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: 'JSON Dosyası Seç',
    properties: ['openFile'],
    filters: [{ name: 'JSON Files', extensions: ['json'] }]
  });

  if (canceled || !filePaths.length) return { ok: false, canceled: true };

  const filePath = filePaths[0];
  const raw = fs.readFileSync(filePath, 'utf-8').trim();
  if (!raw) throw new Error('Seçilen JSON dosyası boş.');

  const payload = JSON.parse(raw);
  const records = extractRecords(payload);
  if (!records.length) throw new Error('JSON içinden uygun kayıt bulunamadı.');

  const db = readDb();
  let inserted = 0;
  let skipped = 0;

  for (const item of records) {
    const candidate = mapRecord(item);
    if (!candidate.companyName) {
      skipped += 1;
      continue;
    }
    if (db.companies.some(existing => isDuplicate(existing, candidate))) {
      skipped += 1;
      continue;
    }
    db.lastId += 1;
    db.companies.push({ id: db.lastId, ...candidate });
    inserted += 1;
  }

  writeDb(db);
  return { ok: true, inserted, skipped };
});

ipcMain.handle('app:update-company', async (_, payload) => {
  const db = readDb();
  const target = db.companies.find(c => c.id === payload.id);
  if (!target) throw new Error('Kayıt bulunamadı.');

  if (payload.status) target.status = payload.status;
  if (payload.note !== undefined) target.note = normalizeText(payload.note);
  if (payload.callHistory !== undefined) target.callHistory = normalizeText(payload.callHistory);
  if (payload.meetingDate !== undefined) target.meetingDate = normalizeDate(payload.meetingDate);
  target.updatedAt = new Date().toISOString();
  writeDb(db);
  return { ok: true };
});

ipcMain.handle('app:delete-company', async (_, id) => {
  const db = readDb();
  const next = db.companies.filter(c => c.id !== id);
  db.companies = next;
  writeDb(db);
  return { ok: true };
});

ipcMain.handle('app:open-website', async (_, website) => {
  if (!website) throw new Error('Website bulunmuyor.');
  await shell.openExternal(website);
  return { ok: true };
});

ipcMain.handle('app:export-backup', async () => {
  const db = readDb();
  const { canceled, filePath } = await dialog.showSaveDialog({
    title: 'Yedek Kaydet',
    defaultPath: path.join(os.homedir(), 'firma-takip-yedek.json'),
    filters: [{ name: 'JSON Files', extensions: ['json'] }]
  });
  if (canceled || !filePath) return { ok: false, canceled: true };
  fs.writeFileSync(filePath, JSON.stringify(db, null, 2), 'utf-8');
  return { ok: true, filePath };
});
