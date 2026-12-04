(() => {
'use strict';
const CFG = window.TRAILMARK_CONFIG || {};
const WORKER = String(CFG.workerUrl || '').replace(/\/+$/, '');
const VERSION = self.APP_VERSION || '0.0.0';
const K_STATE = 'trailmark.state';
const K_SESSION = 'trailmark.session';
const K_THEME = 'trailmark.theme';
const K_NONCE = 'trailmark.nonce';
const K_REM = 'trailmark.reminders';
const K_STYLE = 'trailmark.style';
const K_PUSH = 'trailmark.push';
const DRIVE = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';
const FILE_NAME = 'trailmark-data.json';
const XP_PER_LEVEL = 50;
const XP_REP = 10;
const COIN_REP = 2;
const COLORS = ['#e9c27b', '#f0a05a', '#ff8a7a', '#ff7b9c', '#d58ae0', '#a392ff', '#7cc4ff', '#6ec6c8', '#7ed9a8', '#c9d36a'];
const EMOJIS = ['🎯', '💪', '🧠', '💧', '🥗', '🏃', '🧘', '📚', '✍️', '🎨', '🎵', '💰', '😴', '☕', '🌱', '🏔️', '🚭', '🧹', '🙏', '🔥'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TYPES = {
  daily: { label: 'Daily', hint: 'Once every day' },
  multi: { label: 'Multiple', hint: 'Several times a day' },
  weekly: { label: 'Weekly', hint: 'Some days each week' },
  break: { label: 'Quit', hint: 'Break a habit' }
};
const SHOP = [
  { id: 'shield1', icon: 'shield', name: 'Streak Shield', desc: 'Adds one shield to a habit. Shields automatically cover a missed day.', cost: 40, effect: 'shield', amount: 1 },
  { id: 'shield3', icon: 'shield', name: 'Shield Pack', desc: 'Adds three shields to a habit.', cost: 100, effect: 'shield', amount: 3 },
  { id: 'freeze', icon: 'snow', name: 'Streak Freeze', desc: 'Marks today as safe for a habit that is not logged yet.', cost: 60, effect: 'freeze', amount: 1 }
];

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = (v) =>
  String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const toInt = (v, d) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : d;
};
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const pad = (n) => String(n).padStart(2, '0');
const fmt = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayStr = () => fmt(new Date());
const parseDay = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (d, n) => {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() + n);
  return x;
};
const dayNum = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
};
const startOfWeek = (d) => addDays(d, -d.getDay());
const uid = () => (window.crypto && crypto.randomUUID ? crypto.randomUUID() : 'h_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
const haptic = (p) => {
  try {
    if (navigator.vibrate) navigator.vibrate(p);
  } catch (e) {}
};
const ic = (n, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const safeColor = (c) => (/^#[0-9a-f]{6}$/i.test(c) ? c : COLORS[0]);

function stable(v) {
  if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
  if (isObj(v)) {
    return (
      '{' +
      Object.keys(v)
        .sort()
        .map((k) => JSON.stringify(k) + ':' + stable(v[k]))
        .join(',') +
      '}'
    );
  }
  return JSON.stringify(v === undefined ? null : v);
}

function ago(ts) {
  const s = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (s < 45) return 'just now';
  if (s < 3600) return Math.round(s / 60) + ' min ago';
  if (s < 86400) return Math.round(s / 3600) + ' h ago';
  return Math.round(s / 86400) + ' d ago';
}

function normHabit(h) {
  h = isObj(h) ? h : {};
  const created = h.createdAt && !isNaN(Date.parse(h.createdAt)) ? h.createdAt : new Date().toISOString();
  const rem = isObj(h.reminder) ? h.reminder : {};
  let shield = 2;
  if (h.shieldBank != null) shield = toInt(h.shieldBank, 2);
  else if (h.freezeBank != null) shield = toInt(h.freezeBank, 2);
  return {
    id: String(h.id || uid()),
    name: String(h.name || 'Untitled').slice(0, 40),
    emoji: String(h.emoji || '🌱').slice(0, 8),
    color: safeColor(h.color),
    type: TYPES[h.type] ? h.type : 'daily',
    goal: clamp(toInt(h.goal, 60), 1, 3650),
    reminder: { enabled: !!rem.enabled, time: /^\d\d:\d\d$/.test(rem.time || '') ? rem.time : '09:00' },
    dailyTarget: clamp(toInt(h.dailyTarget, 3), 1, 50),
    weeklyGoal: clamp(toInt(h.weeklyGoal, 4), 1, 7),
    log: isObj(h.log) ? h.log : {},
    notes: isObj(h.notes) ? h.notes : {},
    shieldBank: Math.max(0, shield),
    createdAt: created,
    updatedAt: Number(h.updatedAt) || 0
  };
}

const normProfile = (p) => ({
  xp: Math.max(0, toInt(p && p.xp, 0)),
  coins: Math.max(0, toInt(p && p.coins, 0)),
  lastCheckIn: String((p && p.lastCheckIn) || ''),
  updatedAt: Number(p && p.updatedAt) || 0
});

const blankState = () => ({
  habits: [],
  deleted: {},
  profile: normProfile({}),
  meta: { dirty: false, guest: false, user: null, lastSync: 0 }
});

function loadState() {
  try {
    const raw = JSON.parse(localStorage.getItem(K_STATE) || 'null');
    if (raw && Array.isArray(raw.habits)) {
      return {
        habits: raw.habits.map(normHabit),
        deleted: isObj(raw.deleted) ? raw.deleted : {},
        profile: normProfile(raw.profile),
        meta: { ...blankState().meta, ...(isObj(raw.meta) ? raw.meta : {}) }
      };
    }
  } catch (e) {}
  const s = blankState();
  try {
    const old = JSON.parse(localStorage.getItem('heroProfile') || 'null');
    if (old && typeof old.xp === 'number') {
      s.profile = normProfile({ xp: old.xp, coins: old.coins, updatedAt: 1 });
    }
  } catch (e) {}
  return s;
}

let state = loadState();
let localRev = 0;

function saveState() {
  try {
    localStorage.setItem(K_STATE, JSON.stringify(state));
  } catch (e) {}
}

function mergeData(a, b) {
  const deleted = {};
  [a.deleted, b.deleted].forEach((m) => {
    Object.keys(m || {}).forEach((k) => {
      deleted[k] = Math.max(deleted[k] || 0, Number(m[k]) || 0);
    });
  });
  const cutoff = Date.now() - 120 * 86400000;
  Object.keys(deleted).forEach((k) => {
    if (deleted[k] < cutoff) delete deleted[k];
  });
  const map = new Map();
  [...(b.habits || []), ...(a.habits || [])].forEach((raw) => {
    const h = normHabit(raw);
    const cur = map.get(h.id);
    if (!cur || h.updatedAt >= cur.updatedAt) map.set(h.id, h);
  });
  const habits = [...map.values()]
    .filter((h) => !(deleted[h.id] && deleted[h.id] >= h.updatedAt))
    .sort((x, y) => (x.createdAt < y.createdAt ? -1 : x.createdAt > y.createdAt ? 1 : x.id < y.id ? -1 : 1));
  const pa = normProfile(a.profile);
  const pb = normProfile(b.profile);
  const win = pa.updatedAt >= pb.updatedAt ? pa : pb;
  const profile = { ...win, lastCheckIn: pa.lastCheckIn > pb.lastCheckIn ? pa.lastCheckIn : pb.lastCheckIn };
  return { habits, deleted, profile };
}

function snapshot() {
  return { habits: state.habits, deleted: state.deleted, profile: state.profile };
}

function signature(d) {
  return stable({
    h: (d.habits || []).map(normHabit).sort((x, y) => (x.id < y.id ? -1 : 1)),
    d: d.deleted || {},
    p: normProfile(d.profile)
  });
}

function parseRemote(j) {
  if (Array.isArray(j)) return { habits: j, deleted: {}, profile: {} };
  if (!isObj(j)) return { habits: [], deleted: {}, profile: {} };
  return {
    habits: Array.isArray(j.habits) ? j.habits : [],
    deleted: isObj(j.deleted) ? j.deleted : {},
    profile: isObj(j.profile) ? j.profile : {}
  };
}

const getSession = () => {
  try {
    return localStorage.getItem(K_SESSION) || '';
  } catch (e) {
    return '';
  }
};

function authError(msg) {
  const e = new Error(msg || 'Signed out');
  e.code = 'AUTH';
  return e;
}

let tokenCache = null;
let tokenPromise = null;

function accessToken() {
  if (tokenCache && tokenCache.exp > Date.now() + 60000) return Promise.resolve(tokenCache.token);
  if (tokenPromise) return tokenPromise;
  const s = getSession();
  if (!s) return Promise.reject(authError());
  tokenPromise = (async () => {
    let res;
    try {
      res = await fetch(WORKER + '/auth/token', { method: 'POST', headers: { Authorization: 'Bearer ' + s } });
    } catch (e) {
      throw new Error('Cannot reach the sign-in service');
    }
    if (res.status === 401) throw authError('Session expired');
    if (!res.ok) throw new Error('Sign-in service error ' + res.status);
    const j = await res.json();
    tokenCache = { token: j.access_token, exp: Date.now() + (j.expires_in || 3000) * 1000 };
    if (j.user && j.user.email) {
      state.meta.user = j.user;
      saveState();
    }
    return tokenCache.token;
  })().finally(() => {
    tokenPromise = null;
  });
  return tokenPromise;
}

async function gfetch(url, opts = {}, retry = true) {
  const token = await accessToken();
  const res = await fetch(url, { ...opts, headers: { ...(opts.headers || {}), Authorization: 'Bearer ' + token } });
  if (res.status === 401 && retry) {
    tokenCache = null;
    return gfetch(url, opts, false);
  }
  if (!res.ok) {
    let detail = '';
    try {
      const j = await res.json();
      detail = (j.error && j.error.message) || '';
    } catch (e) {}
    const err = new Error('Google Drive ' + res.status + (detail ? ': ' + detail : ''));
    err.status = res.status;
    throw err;
  }
  return res;
}

async function driveList() {
  const q = `name='${FILE_NAME}' and trashed=false`;
  const url =
    `${DRIVE}/files?spaces=appDataFolder&q=${encodeURIComponent(q)}` +
    `&fields=${encodeURIComponent('files(id,createdTime)')}&orderBy=createdTime&pageSize=10`;
  const res = await gfetch(url);
  const j = await res.json();
  return j.files || [];
}

async function driveRead(id) {
  const res = await gfetch(`${DRIVE}/files/${id}?alt=media`);
  const text = await res.text();
  try {
    return parseRemote(JSON.parse(text));
  } catch (e) {
    return parseRemote({});
  }
}

async function driveCreate(data) {
  const b = 'tm' + Math.random().toString(36).slice(2);
  const meta = { name: FILE_NAME, parents: ['appDataFolder'], mimeType: 'application/json' };
  const body =
    `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n` +
    `--${b}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(data)}\r\n--${b}--`;
  await gfetch(`${UPLOAD}/files?uploadType=multipart&fields=id`, {
    method: 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${b}` },
    body
  });
}

async function driveUpdate(id, data) {
  await gfetch(`${UPLOAD}/files/${id}?uploadType=media&fields=id`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
}

async function driveDelete(id) {
  try {
    await gfetch(`${DRIVE}/files/${id}`, { method: 'DELETE' });
  } catch (e) {}
}

const sync = { status: 'idle', msg: '', running: false, queued: false, timer: null };

async function runSync() {
  const files = await driveList();
  let remote = { habits: [], deleted: {}, profile: {} };
  let remoteSig = null;
  if (files.length) {
    remote = await driveRead(files[0].id);
    remoteSig = signature(remote);
    for (let i = 1; i < files.length; i++) {
      remote = mergeData(remote, await driveRead(files[i].id));
    }
  }
  const before = signature(snapshot());
  const merged = mergeData(snapshot(), remote);
  const revAtMerge = localRev;
  state.habits = merged.habits;
  state.deleted = merged.deleted;
  state.profile = merged.profile;
  const changed = signature(merged) !== before;
  const payload = { app: 'trailmark', schema: 2, savedAt: Date.now(), ...merged };
  if (!files.length) await driveCreate(payload);
  else if (files.length > 1 || signature(merged) !== remoteSig) {
    await driveUpdate(files[0].id, payload);
    for (let i = 1; i < files.length; i++) await driveDelete(files[i].id);
  }
  state.meta.lastSync = Date.now();
  if (localRev === revAtMerge) state.meta.dirty = false;
  saveState();
  return changed;
}

async function syncNow() {
  if (!getSession()) return false;
  if (!navigator.onLine) {
    setSync('offline');
    return false;
  }
  if (sync.running) {
    sync.queued = true;
    return false;
  }
  sync.running = true;
  setSync('syncing');
  let ok = false;
  try {
    const changed = await runSync();
    ok = true;
    const mutated = runCheckIn();
    setSync('synced');
    schedulePushSync(800);
    if (changed || mutated) render();
  } catch (e) {
    if (e.code === 'AUTH') handleSessionLost();
    else setSync(navigator.onLine ? 'error' : 'offline', e.message);
  } finally {
    sync.running = false;
    if (sync.queued) {
      sync.queued = false;
      scheduleSync(300);
    }
  }
  return ok;
}

function scheduleSync(delay = 1200) {
  if (!getSession()) return;
  clearTimeout(sync.timer);
  sync.timer = setTimeout(syncNow, delay);
}

function touch() {
  localRev++;
  state.meta.dirty = true;
  saveState();
  renderChrome();
  scheduleSync();
  schedulePushSync();
}

function syncView() {
  if (!getSession()) return { k: 'local', label: 'On this device', detail: 'Sign in to sync across devices' };
  if (sync.status === 'syncing') return { k: 'syncing', label: 'Syncing', detail: 'Talking to Google Drive' };
  if (!navigator.onLine || sync.status === 'offline') {
    return { k: 'offline', label: 'Offline', detail: state.meta.dirty ? 'Changes will sync when you reconnect' : 'Showing saved data' };
  }
  if (sync.status === 'error') return { k: 'error', label: 'Sync problem', detail: sync.msg || 'Tap sync to retry' };
  if (state.meta.dirty) return { k: 'pending', label: 'Waiting to sync', detail: 'Changes are saved on this device' };
  return { k: 'synced', label: 'Synced', detail: state.meta.lastSync ? 'Last synced ' + ago(state.meta.lastSync) : 'Up to date' };
}

function setSync(status, msg) {
  sync.status = status;
  sync.msg = msg || '';
  renderChrome();
  if (sheetOpen('settings')) renderSettings();
}

function consumeHash() {
  const h = location.hash || '';
  if (!/tm_(session|error)=/.test(h)) return null;
  const p = new URLSearchParams(h.slice(1));
  history.replaceState(null, '', location.pathname + location.search);
  if (p.get('tm_error')) return { error: p.get('tm_error') };
  const nonce = localStorage.getItem(K_NONCE);
  localStorage.removeItem(K_NONCE);
  if (!nonce || p.get('tm_nonce') !== nonce) return { error: 'nonce_mismatch' };
  localStorage.setItem(K_SESSION, p.get('tm_session'));
  return { ok: true };
}

const AUTH_ERRORS = {
  access_denied: 'Sign-in was cancelled.',
  drive_scope_missing: 'Trailmark needs permission to store its data in your Google Drive. Please try again and keep that box ticked.',
  no_refresh_token: 'Google did not issue a long-lived token. Remove Trailmark at myaccount.google.com/permissions and try again.',
  nonce_mismatch: 'Sign-in could not be verified on this device. Please try again.',
  token_exchange_failed: 'Google rejected the sign-in. Check the client ID, secret and redirect URI.',
  invalid_client: 'Google rejected the client credentials. Check the Worker secrets.'
};

function signIn() {
  if (!WORKER || /YOUR-SUBDOMAIN/.test(WORKER)) {
    toast('Set workerUrl in config.js first');
    return;
  }
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  const nonce = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  localStorage.setItem(K_NONCE, nonce);
  const ret = location.origin + location.pathname;
  location.href = `${WORKER}/auth/login?return=${encodeURIComponent(ret)}&nonce=${nonce}`;
}

function handleSessionLost() {
  try {
    localStorage.removeItem(K_SESSION);
  } catch (e) {}
  tokenCache = null;
  state.meta.guest = true;
  state.meta.user = null;
  saveState();
  setSync('idle');
  renderChrome();
  toast('Session expired. Sign in again to resume sync.');
}

async function signOut(force) {
  try {
    if (pushEnabled() && getSession()) await disablePush();
  } catch (e) {}
  if (!force && getSession() && state.meta.dirty) {
    await syncNow();
    if (state.meta.dirty) {
      toast('Some changes have not synced yet. Try again online.');
      return false;
    }
  }
  try {
    localStorage.removeItem(K_SESSION);
  } catch (e) {}
  tokenCache = null;
  state = blankState();
  saveState();
  location.reload();
  return true;
}

async function revokeEverywhere() {
  const s = getSession();
  if (s) {
    try {
      await fetch(WORKER + '/auth/revoke', { method: 'POST', headers: { Authorization: 'Bearer ' + s } });
    } catch (e) {}
  }
  return signOut(true);
}

function runCheckIn() {
  const t = todayStr();
  if (state.profile.lastCheckIn >= t) return false;
  const y = fmt(addDays(new Date(), -1));
  const y2 = fmt(addDays(new Date(), -2));
  let used = 0;
  state.habits.forEach((h) => {
    if (h.type === 'break' || h.type === 'weekly') return;
    if (!isCredited(h, y) && isCredited(h, y2) && h.shieldBank > 0) {
      h.log[y] = 'shield';
      h.shieldBank -= 1;
      h.updatedAt = Date.now();
      used++;
    }
  });
  state.profile.lastCheckIn = t;
  state.profile.updatedAt = Date.now();
  localRev++;
  state.meta.dirty = true;
  saveState();
  if (used) toast(used === 1 ? 'A shield saved your streak' : used + ' shields saved your streaks');
  scheduleSync();
  return true;
}

function creditedVal(h, v) {
  if (v === 'shield') return true;
  if (h.type === 'break') return false;
  if (h.type === 'multi') return v === true || (typeof v === 'number' && v >= h.dailyTarget);
  return v === true || (typeof v === 'number' && v > 0);
}
const isCredited = (h, d) => creditedVal(h, h.log[d]);
const isWin = (h, d) => h.log[d] !== 'shield' && isCredited(h, d);
const repsOf = (h, d) => (typeof h.log[d] === 'number' ? h.log[d] : 0);
const createdDay = (h) => fmt(new Date(h.createdAt));
const appliesOn = (h, d) => dayNum(d) >= dayNum(createdDay(h));

function weekCount(h, date) {
  const ws = startOfWeek(date);
  let c = 0;
  for (let i = 0; i < 7; i++) if (isCredited(h, fmt(addDays(ws, i)))) c++;
  return c;
}

function dailyStreak(h) {
  let d = new Date();
  d.setHours(0, 0, 0, 0);
  if (!isCredited(h, fmt(d))) d = addDays(d, -1);
  let n = 0;
  while (isCredited(h, fmt(d))) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

function weeklyStreak(h) {
  let ws = startOfWeek(new Date());
  let n = 0;
  if (weekCount(h, ws) >= h.weeklyGoal) n++;
  ws = addDays(ws, -7);
  while (weekCount(h, ws) >= h.weeklyGoal) {
    n++;
    ws = addDays(ws, -7);
  }
  return n;
}

function breakStreak(h) {
  const start = new Date(h.createdAt);
  start.setHours(0, 0, 0, 0);
  let d = new Date();
  d.setHours(0, 0, 0, 0);
  let n = 0;
  while (d >= start) {
    if (h.log[fmt(d)]) break;
    n++;
    d = addDays(d, -1);
  }
  return n;
}

function streakOf(h) {
  if (h.type === 'break') return breakStreak(h);
  if (h.type === 'weekly') return weeklyStreak(h);
  return dailyStreak(h);
}

function bestStreak(h) {
  const days = Object.keys(h.log)
    .filter((d) => isCredited(h, d))
    .map(dayNum)
    .sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  let prev = null;
  days.forEach((n) => {
    run = prev !== null && n === prev + 1 ? run + 1 : 1;
    if (run > best) best = run;
    prev = n;
  });
  return best;
}

function totalWins(h) {
  if (h.type === 'break') {
    const slips = Object.keys(h.log).filter((k) => h.log[k] === true).length;
    const total = Math.max(1, dayNum(todayStr()) - dayNum(createdDay(h)) + 1);
    return Math.max(0, total - slips);
  }
  return Object.keys(h.log).filter((d) => isWin(h, d)).length;
}

function countsToday(h, t) {
  if (h.type === 'break') return false;
  if (h.type === 'weekly') return isCredited(h, t) || weekCount(h, new Date()) < h.weeklyGoal;
  return true;
}

function dayRatio(d) {
  let n = 0;
  let c = 0;
  state.habits.forEach((h) => {
    if (h.type === 'break' || !appliesOn(h, d)) return;
    n++;
    if (isCredited(h, d)) c++;
  });
  return n ? c / n : 0;
}

function levelInfo() {
  const xp = state.profile.xp || 0;
  const level = Math.floor(xp / XP_PER_LEVEL) + 1;
  const into = xp % XP_PER_LEVEL;
  return { level, xp, into, next: XP_PER_LEVEL, pct: Math.round((into / XP_PER_LEVEL) * 100) };
}

function award(xp, coins) {
  const p = state.profile;
  p.xp = Math.max(0, p.xp + xp);
  p.coins = Math.max(0, p.coins + coins);
  p.updatedAt = Date.now();
}

function commit(h) {
  if (h) h.updatedAt = Date.now();
  touch();
}

function toggleDay(h, d) {
  const isToday = d === todayStr();
  const v = h.log[d];
  let flashOn = false;
  if (h.type === 'break') {
    if (v) delete h.log[d];
    else h.log[d] = true;
  } else if (h.type === 'multi') {
    const cur = repsOf(h, d);
    if (isCredited(h, d)) {
      delete h.log[d];
      if (isToday && v !== 'shield') award(-cur * XP_REP, -cur * COIN_REP);
    } else {
      h.log[d] = h.dailyTarget;
      flashOn = true;
      if (isToday) award((h.dailyTarget - cur) * XP_REP, (h.dailyTarget - cur) * COIN_REP);
    }
  } else if (v === true) {
    delete h.log[d];
    if (isToday) award(-XP_REP, -COIN_REP);
  } else {
    h.log[d] = true;
    flashOn = true;
    if (isToday) award(XP_REP, COIN_REP);
  }
  commit(h);
  return flashOn;
}

function adjustReps(h, dir) {
  const d = todayStr();
  const cur = repsOf(h, d);
  const next = Math.max(0, cur + dir);
  if (next === cur) return false;
  if (next === 0) delete h.log[d];
  else h.log[d] = next;
  award(dir * XP_REP, dir * COIN_REP);
  commit(h);
  return dir > 0;
}

function buyItem(item, h) {
  if (state.profile.coins < item.cost) return 'coins';
  if (item.effect === 'freeze') {
    const t = todayStr();
    if (h.log[t]) return 'logged';
    h.log[t] = 'shield';
  } else {
    h.shieldBank += item.amount;
  }
  award(0, -item.cost);
  commit(h);
  return 'ok';
}

function deleteHabit(id) {
  state.habits = state.habits.filter((x) => x.id !== id);
  state.deleted[id] = Date.now();
  touch();
}

function exportData() {
  const blob = new Blob([JSON.stringify({ app: 'trailmark', schema: 2, ...snapshot() }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `trailmark-backup-${todayStr()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function importData(text) {
  const parsed = JSON.parse(text);
  const incoming = parseRemote(parsed);
  if (!incoming.habits.length && !Array.isArray(parsed)) throw new Error('empty');
  const now = Date.now();
  const habits = incoming.habits.map((raw) => {
    const h = normHabit(raw);
    h.updatedAt = now;
    return h;
  });
  habits.forEach((h) => {
    delete state.deleted[h.id];
  });
  const merged = mergeData(snapshot(), { habits, deleted: {}, profile: {} });
  state.habits = merged.habits;
  if (isObj(parsed.profile)) {
    const p = normProfile(parsed.profile);
    if (p.xp > state.profile.xp) state.profile.xp = p.xp;
    if (p.coins > state.profile.coins) state.profile.coins = p.coins;
    state.profile.updatedAt = now;
  }
  touch();
  return habits.length;
}

function remindersDue() {
  const now = new Date();
  const t = todayStr();
  const mins = now.getHours() * 60 + now.getMinutes();
  let sent = {};
  try {
    sent = JSON.parse(localStorage.getItem(K_REM) || '{}');
  } catch (e) {}
  if (sent.d !== t) sent = { d: t, ids: [] };
  const due = state.habits.filter((h) => {
    if (!h.reminder.enabled || h.type === 'break' || sent.ids.includes(h.id) || isCredited(h, t)) return false;
    const [hh, mm] = h.reminder.time.split(':').map(Number);
    const diff = mins - (hh * 60 + mm);
    return diff >= 0 && diff < 30;
  });
  due.forEach((h) => sent.ids.push(h.id));
  try {
    localStorage.setItem(K_REM, JSON.stringify(sent));
  } catch (e) {}
  return due;
}

async function checkReminders() {
  if (pushEnabled()) return;
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const due = remindersDue();
  if (!due.length) return;
  try {
    const reg = await navigator.serviceWorker.ready;
    due.forEach((h) =>
      reg.showNotification('Trailmark', {
        body: `${h.emoji} ${h.name} is waiting for you today`,
        icon: 'icon-192.png',
        badge: 'icon-192.png',
        tag: h.id
      })
    );
  } catch (e) {}
}

const pushEnabled = () => {
  try {
    return localStorage.getItem(K_PUSH) === '1';
  } catch (e) {
    return false;
  }
};
const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const push = { timer: null, msg: '', busy: false, key: '' };

function keyBytes(s) {
  const raw = atob((s + '='.repeat((4 - (s.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function workerJson(path, method, body) {
  const s = getSession();
  const headers = {};
  if (s) headers.Authorization = 'Bearer ' + s;
  if (body) headers['Content-Type'] = 'application/json';
  let res;
  try {
    res = await fetch(WORKER + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  } catch (e) {
    throw new Error('Cannot reach the Worker');
  }
  let j = {};
  try {
    j = await res.json();
  } catch (e) {}
  if (res.status === 401) throw authError();
  if (res.status === 501) throw new Error('Push is not set up on the Worker yet (D1 binding missing)');
  if (!res.ok) throw new Error(j.error || 'Worker error ' + res.status);
  return j;
}

async function ensureSub() {
  if (!push.key) push.key = (await workerJson('/push/key', 'GET')).key;
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (sub) {
    const cur = sub.options && sub.options.applicationServerKey ? new Uint8Array(sub.options.applicationServerKey) : null;
    const want = keyBytes(push.key);
    const same = cur && cur.length === want.length && cur.every((b, i) => b === want[i]);
    if (!same) {
      await sub.unsubscribe();
      sub = null;
    }
  }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(push.key) });
  return sub;
}

function pushPayload(sub) {
  const t = todayStr();
  const done = state.habits
    .filter((h) => isCredited(h, t) || (h.type === 'weekly' && weekCount(h, new Date()) >= h.weeklyGoal))
    .map((h) => h.id);
  return {
    subscription: sub.toJSON(),
    tz: (Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'),
    date: t,
    doneIds: done,
    reminders: state.habits
      .filter((h) => h.reminder.enabled && h.type !== 'break')
      .map((h) => ({ id: h.id, name: h.name, emoji: h.emoji, time: h.reminder.time }))
  };
}

async function pushSyncNow() {
  if (!pushEnabled() || !getSession() || !navigator.onLine || !pushSupported() || Notification.permission !== 'granted') return;
  try {
    const sub = await ensureSub();
    await workerJson('/push/sync', 'POST', pushPayload(sub));
    push.msg = '';
  } catch (e) {
    if (e.code === 'AUTH') handleSessionLost();
    else push.msg = e.message;
  }
}

function schedulePushSync(delay = 2500) {
  if (!pushEnabled()) return;
  clearTimeout(push.timer);
  push.timer = setTimeout(pushSyncNow, delay);
}

async function enablePush() {
  if (!pushSupported()) throw new Error('This browser does not support push notifications');
  if (!getSession()) throw new Error('Sign in first');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('Notifications are blocked for this site');
  const sub = await ensureSub();
  await workerJson('/push/sync', 'POST', pushPayload(sub));
  localStorage.setItem(K_PUSH, '1');
}

async function disablePush() {
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  if (sub) {
    try {
      await workerJson('/push/unsubscribe', 'POST', { endpoint: sub.endpoint });
    } catch (e) {}
    await sub.unsubscribe();
  }
  localStorage.removeItem(K_PUSH);
}

async function testPush() {
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  if (!sub) throw new Error('This device is not subscribed');
  await workerJson('/push/sync', 'POST', pushPayload(sub));
  const r = await workerJson('/push/test', 'POST', { endpoint: sub.endpoint });
  if (!r.ok) throw new Error('Push service answered ' + r.status);
}
const ui = {
  view: 'today',
  activeId: null,
  cal: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  calSel: null,
  q: '',
  jf: '',
  flashId: null,
  authError: ''
};
const upd = { state: 'idle', latest: '', checkedAt: 0 };
let installPrompt = null;
let swReg = null;
let reloadOnChange = false;
let form = null;

const NAV = [
  { v: 'today', i: 'home', l: 'Today' },
  { v: 'calendar', i: 'calendar', l: 'Calendar' },
  { v: 'journal', i: 'book', l: 'Journal' },
  { v: 'shop', i: 'bag', l: 'Shop' },
  { v: 'stats', i: 'chart', l: 'Insights' }
];

const STYLES = [
  { id: 'obsidian', name: 'Obsidian', note: 'Gold on black', d: ['#0a0b0f', '#14161e', '#e9c27b'], l: ['#f5f2ec', '#ffffff', '#b8802c'] },
  { id: 'aurora', name: 'Aurora', note: 'Indigo night', d: ['#080a1a', '#11142b', '#9db8ff'], l: ['#eef0fb', '#ffffff', '#4f5bd5'] },
  { id: 'forest', name: 'Forest', note: 'Soft sage', d: ['#0b120e', '#121b16', '#8fdca9'], l: ['#f0f4ec', '#ffffff', '#2f8f5b'] },
  { id: 'sunrise', name: 'Sunrise', note: 'Warm coral', d: ['#140c0b', '#1e1311', '#ffa27a'], l: ['#fff3ec', '#ffffff', '#d9482a'] },
  { id: 'graphite', name: 'Graphite', note: 'Mono minimal', d: ['#0c0c0d', '#141415', '#f2f2f7'], l: ['#f2f2f4', '#ffffff', '#1c1c1e'] },
  { id: 'rose', name: 'Rose', note: 'Blush glow', d: ['#120a10', '#1c1119', '#ff8fb0'], l: ['#fdf0f4', '#ffffff', '#c42a62'] }
];

const getHabit = (id) => state.habits.find((h) => h.id === id);
const firstName = () => {
  const n = state.meta.user && state.meta.user.name;
  return n ? n.split(' ')[0] : '';
};
const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

function avatar(cls = '') {
  const u = state.meta.user;
  if (u && /^https:\/\//.test(u.picture || '')) {
    return `<span class="avatar ${cls}"><img src="${esc(u.picture)}" alt="" referrerpolicy="no-referrer"></span>`;
  }
  const ch = ((u && (u.name || u.email)) || 'T').trim().charAt(0).toUpperCase();
  return `<span class="avatar ${cls}">${esc(ch)}</span>`;
}

function ringSvg(pct, r = 40) {
  const c = 2 * Math.PI * r;
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="track" cx="50" cy="50" r="${r}" fill="none" stroke-width="9"/><circle class="bar" cx="50" cy="50" r="${r}" fill="none" stroke-width="9" stroke-linecap="round" stroke-dasharray="${((pct / 100) * c).toFixed(2)} ${c.toFixed(2)}"/></svg>`;
}

function renderChrome() {
  const sv = syncView();
  const coins = state.profile.coins;
  const u = state.meta.user;
  const side = $('#side');
  if (side) {
    side.innerHTML = `
      <div class="brand"><svg><use href="#logo"/></svg><span>Trailmark</span></div>
      ${NAV.map((n) => `<button class="nav-btn ${ui.view === n.v ? 'active' : ''}" data-act="nav" data-v="${n.v}">${ic(n.i)}<span>${n.l}</span></button>`).join('')}
      <div class="section-title" style="margin:18px 8px 6px"><span class="eyebrow">Habits</span><button class="btn-icon" style="width:30px;height:30px;border-radius:10px" data-act="add" aria-label="Add habit">${ic('plus', 'sm')}</button></div>
      <div class="side-list">
        ${state.habits.length ? state.habits.map((h) => `<button class="side-habit ${ui.view === 'habit' && ui.activeId === h.id ? 'active' : ''}" data-act="open" data-id="${esc(h.id)}"><span>${esc(h.emoji)}</span><span>${esc(h.name)}</span></button>`).join('') : '<div class="small muted" style="padding:6px 12px">No habits yet</div>'}
      </div>
      <div class="side-foot">
        <div class="chip" style="justify-content:center">${ic('coin')}<span class="num">${coins}</span> coins</div>
        <button class="side-user" data-act="settings">
          ${avatar()}
          <span class="grow"><b>${esc((u && (u.name || u.email)) || 'This device')}</b><small><i class="sync-dot ${sv.k}"></i>${esc(sv.label)}</small></span>
          ${ic('settings')}
        </button>
      </div>`;
  }
  const top = $('#top');
  if (top) {
    top.innerHTML = `
      <div class="brand"><svg><use href="#logo"/></svg><span>Trailmark</span></div>
      <div class="top-right">
        <button class="chip" data-act="settings" aria-label="Sync status: ${esc(sv.label)}"><i class="sync-dot ${sv.k}"></i></button>
        <button class="chip" data-act="nav" data-v="shop" aria-label="Coins">${ic('coin')}<span class="num">${coins}</span></button>
        <button data-act="settings" aria-label="Settings">${avatar()}</button>
      </div>`;
  }
  const tabs = $('#tabs');
  if (tabs) {
    const tab = (n) => `<button class="tab ${ui.view === n.v ? 'active' : ''}" data-act="nav" data-v="${n.v}">${ic(n.i)}<span>${n.l}</span></button>`;
    tabs.innerHTML = tab(NAV[0]) + tab(NAV[1]) + `<button class="tab-add" data-act="add" aria-label="Add habit">${ic('plus')}</button>` + tab(NAV[2]) + tab(NAV[4]);
  }
  const banner = $('#banner');
  if (banner) {
    if (upd.state === 'available') {
      banner.hidden = false;
      banner.innerHTML = `${ic('spark')}<span>Update available${upd.latest ? ' (v' + esc(upd.latest) + ')' : ''}</span><button class="btn gold sm" data-act="apply-update">Update</button>`;
    } else banner.hidden = true;
  }
}

function emptyState() {
  return `<div class="empty card">
    <div class="halo">${ic('spark', 'xl')}</div>
    <h2>Begin your first habit</h2>
    <p>Small daily actions compound. Add one and Trailmark will keep the streak, the shields and the story.</p>
    <button class="btn gold" data-act="add">${ic('plus')} New habit</button>
  </div>`;
}

function habitMeta(h) {
  const t = todayStr();
  if (h.type === 'break') {
    const n = breakStreak(h);
    return `<span class="streak">${ic('shield', 'sm')}${n} day${n === 1 ? '' : 's'} clean</span>`;
  }
  const s = streakOf(h);
  const noted = h.notes[t] ? `<span class="noted" title="Note today">${ic('book', 'sm')}</span>` : '';
  let extra = TYPES[h.type].label;
  if (h.type === 'multi') extra = `${repsOf(h, t)}/${h.dailyTarget} today`;
  else if (h.type === 'weekly') extra = `${weekCount(h, new Date())}/${h.weeklyGoal} this week`;
  return `<span class="streak">${ic('flame', 'sm')}${s}${h.type === 'weekly' ? ' wk' : ' d'}</span><i class="sep"></i><span>${esc(extra)}</span>${noted}`;
}

function habitAction(h) {
  const t = todayStr();
  const id = esc(h.id);
  if (h.type === 'multi') {
    return `<div class="stepper" style="--c:${h.color}">
      <button data-act="minus" data-id="${id}" aria-label="Remove one">${ic('minus', 'sm')}</button>
      <span class="val">${repsOf(h, t)}</span>
      <button class="plus" data-act="plus" data-id="${id}" aria-label="Add one">${ic('plus', 'sm')}</button>
    </div>`;
  }
  if (h.type === 'break') {
    const slip = !!h.log[t];
    return `<button class="check ${slip ? 'slip' : 'hold'}" data-act="toggle" data-id="${id}" aria-label="${slip ? 'Undo slip' : 'Mark a slip'}">${ic(slip ? 'x' : 'shield')}</button>`;
  }
  const on = isCredited(h, t);
  return `<button class="check ${on ? 'on' : ''}" style="--c:${h.color}" data-act="toggle" data-id="${id}" aria-pressed="${on}" aria-label="${on ? 'Mark not done' : 'Mark done'}">${ic('check')}</button>`;
}

function habitCard(h) {
  const t = todayStr();
  const done = h.type === 'break' ? !h.log[t] : isCredited(h, t);
  return `<article class="habit ${done && h.type !== 'break' ? 'is-done' : ''} ${ui.flashId === h.id ? 'flash' : ''}" style="--c:${h.color}">
    <button class="habit-main" data-act="open" data-id="${esc(h.id)}">
      <span class="tile">${esc(h.emoji)}</span>
      <span class="habit-text"><span class="habit-name">${esc(h.name)}</span><span class="habit-meta">${habitMeta(h)}</span></span>
    </button>
    ${habitAction(h)}
  </article>`;
}

function viewToday() {
  if (!state.habits.length) return emptyState();
  const t = todayStr();
  let total = 0;
  let done = 0;
  state.habits.forEach((h) => {
    if (countsToday(h, t)) {
      total++;
      if (isCredited(h, t)) done++;
    }
  });
  const pct = total ? Math.round((done / total) * 100) : 0;
  const lv = levelInfo();
  const name = firstName();
  const week = [];
  for (let i = 6; i >= 0; i--) {
    const d = addDays(new Date(), -i);
    const r = Math.round(dayRatio(fmt(d)) * 100);
    week.push(`<div class="wk ${i === 0 ? 'today' : ''}"><span>${DOW[d.getDay()].charAt(0)}</span><div class="wk-ring" style="--p:${r}"><span>${d.getDate()}</span></div></div>`);
  }
  const regular = state.habits.filter((h) => h.type !== 'break');
  const quits = state.habits.filter((h) => h.type === 'break');
  const recentNotes = allNotes().slice(0, 3);
  const msg = total === 0 ? 'Nothing scheduled' : done === total ? 'All done for today' : `${done} of ${total} complete`;
  return `
    <div class="page-head">
      <div class="eyebrow">${esc(new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }))}</div>
      <h1 style="margin-top:6px">${greeting()}${name ? ', ' + esc(name) : ''}</h1>
    </div>
    <div class="stack">
      <section class="card hero">
        <div class="ring">${ringSvg(pct)}<div class="label num">${pct}%</div></div>
        <div class="grow">
          <h2>${esc(msg)}</h2>
          <div class="lvl">
            <div class="lvl-top"><span>Level ${lv.level}</span><span class="num">${lv.into}/${lv.next} XP</span></div>
            <div class="bar-line"><i style="width:${lv.pct}%"></i></div>
          </div>
        </div>
      </section>
      <section class="card week" aria-label="Last 7 days">${week.join('')}</section>
    </div>
    ${regular.length ? `<div class="section-title"><span class="eyebrow">Habits</span></div><div class="list cols">${regular.map(habitCard).join('')}</div>` : ''}
    ${quits.length ? `<div class="section-title"><span class="eyebrow">Quitting</span></div><div class="list cols">${quits.map(habitCard).join('')}</div>` : ''}
    ${recentNotes.length ? `<div class="section-title"><span class="eyebrow">Recent notes</span><button class="link small" data-act="nav" data-v="journal">See all</button></div><div class="list">${recentNotes.map((n) => noteCard(n, '')).join('')}</div>` : ''}`;
}

function monthTitle(d) {
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function dayStatus(h, d) {
  const v = h.log[d];
  if (h.type === 'break') return v ? { k: 'slip', t: 'Slipped', c: 'rose' } : { k: 'clean', t: 'Clean', c: 'ok' };
  if (v === 'shield') return { k: 'shield', t: 'Shielded', c: 'sky' };
  if (isCredited(h, d)) return { k: 'done', t: h.type === 'multi' ? `${repsOf(h, d)}/${h.dailyTarget}` : 'Done', c: 'ok' };
  if (h.type === 'multi' && repsOf(h, d) > 0) return { k: 'part', t: `${repsOf(h, d)}/${h.dailyTarget}`, c: '' };
  return { k: 'none', t: 'Missed', c: '' };
}

function viewCalendar() {
  if (!state.habits.length) return emptyState();
  const y = ui.cal.getFullYear();
  const m = ui.cal.getMonth();
  const first = new Date(y, m, 1).getDay();
  const days = new Date(y, m + 1, 0).getDate();
  const t = todayStr();
  let cells = '';
  for (let i = 0; i < first; i++) cells += '<div></div>';
  for (let d = 1; d <= days; d++) {
    const ds = `${y}-${pad(m + 1)}-${pad(d)}`;
    const r = dayRatio(ds);
    const lvl = r >= 1 ? 4 : r >= 0.66 ? 3 : r >= 0.33 ? 2 : r > 0 ? 1 : 0;
    cells += `<button class="cell heat-${lvl} ${ds === t ? 'is-today' : ''} ${ds === ui.calSel ? 'sel' : ''} ${ds > t ? 'future' : ''}" data-act="cal-day" data-d="${ds}" aria-label="${ds}">${d}</button>`;
  }
  let detail = '';
  if (ui.calSel) {
    const rows = state.habits
      .filter((h) => appliesOn(h, ui.calSel))
      .map((h) => {
        const s = dayStatus(h, ui.calSel);
        return `<div class="day-row" style="--c:${h.color}"><span class="tile" style="width:36px;height:36px;font-size:18px;border-radius:12px">${esc(h.emoji)}</span><span class="habit-name">${esc(h.name)}</span><span class="st ${s.c}">${esc(s.t)}</span>${h.notes[ui.calSel] ? `<p class="day-note">${esc(h.notes[ui.calSel])}</p>` : ''}</div>`;
      })
      .join('');
    detail = `<div class="eyebrow" style="margin-top:20px">${esc(parseDay(ui.calSel).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }))}</div><div class="day-list">${rows || '<div class="small muted">No habits existed on this day.</div>'}</div>`;
  }
  return `
    <div class="page-head"><h1>Calendar</h1><p>Every day you showed up, at a glance.</p></div>
    <section class="card pad">
      <div class="cal-head">
        <button class="btn-icon" data-act="cal-prev" aria-label="Previous month">${ic('left')}</button>
        <h3>${esc(monthTitle(ui.cal))}</h3>
        <button class="btn-icon" data-act="cal-next" aria-label="Next month">${ic('right')}</button>
      </div>
      <div class="dow">${DOW.map((x) => `<span>${x.charAt(0)}</span>`).join('')}</div>
      <div class="grid7">${cells}</div>
      <div class="legend"><span>Less</span><i></i><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i><span>More</span></div>
      ${detail}
    </section>`;
}

function viewShop() {
  const items = SHOP.map((it) => {
    const can = state.profile.coins >= it.cost;
    return `<div class="card item" style="${can ? '' : 'opacity:.7'}">
      <div class="icon">${ic(it.icon, 'lg')}</div>
      <h3>${esc(it.name)}</h3>
      <p>${esc(it.desc)}</p>
      <button class="btn ${can ? 'gold' : ''} block" data-act="buy" data-id="${it.id}">${ic('coin')} ${it.cost}</button>
    </div>`;
  }).join('');
  return `
    <div class="page-head"><h1>Shop</h1><p>Spend coins to protect your streaks.</p></div>
    <section class="card shop-balance">
      <div><div class="eyebrow">Balance</div><div class="balance">${ic('coin')}<span class="num">${state.profile.coins}</span></div></div>
      <div class="small muted" style="max-width:190px;text-align:right">Earn ${COIN_REP} coins and ${XP_REP} XP for every completion.</div>
    </section>
    <div class="shop-grid">${items}</div>`;
}

function viewStats() {
  const lv = levelInfo();
  const regular = state.habits.filter((h) => h.type !== 'break');
  const wins = regular.reduce((n, h) => n + totalWins(h), 0);
  const best = state.habits.reduce((n, h) => Math.max(n, h.type === 'weekly' ? 0 : streakOf(h)), 0);
  let num = 0;
  let den = 0;
  for (let i = 0; i < 30; i++) {
    const d = fmt(addDays(new Date(), -i));
    regular.forEach((h) => {
      if (h.type === 'weekly' || !appliesOn(h, d)) return;
      den++;
      if (isCredited(h, d)) num++;
    });
  }
  const rate = den ? Math.round((num / den) * 100) : 0;
  const counts = [];
  for (let i = 6; i >= 0; i--) {
    const d = addDays(new Date(), -i);
    const ds = fmt(d);
    counts.push({ l: DOW[d.getDay()].charAt(0), n: regular.filter((h) => appliesOn(h, ds) && isCredited(h, ds)).length });
  }
  const max = Math.max(1, ...counts.map((c) => c.n));
  const bars = counts
    .map((c) => `<div class="bar-col"><em>${c.n}</em><i class="${c.n ? '' : 'zero'}" style="height:${Math.max(4, Math.round((c.n / max) * 80))}px"></i><span>${c.l}</span></div>`)
    .join('');
  const ranked = [...state.habits]
    .map((h) => ({ h, s: streakOf(h) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, 5);
  const topS = Math.max(1, ...ranked.map((r) => r.s));
  const rank = ranked
    .map(
      (r) => `<div class="rank-row" style="--c:${r.h.color}"><span class="tile">${esc(r.h.emoji)}</span><div class="grow"><div class="row between"><span class="habit-name">${esc(r.h.name)}</span><span class="small muted num">${r.s}${r.h.type === 'weekly' ? ' wk' : ' d'}</span></div><div class="bar-line" style="margin-top:6px"><i style="width:${Math.round((r.s / topS) * 100)}%;background:${r.h.color}"></i></div></div></div>`
    )
    .join('');
  return `
    <div class="page-head"><h1>Insights</h1><p>How your consistency is building up.</p></div>
    <div class="stack">
      <section class="card lvl-card">
        <div class="badge">${ic('trophy', 'lg')}</div>
        <h2>Level ${lv.level}</h2>
        <div class="small muted num">${lv.xp} XP total · ${lv.next - lv.into} to next level</div>
        <div class="bar-line"><i style="width:${lv.pct}%"></i></div>
      </section>
      <div class="tiles">
        <div class="card tile-stat"><b class="num">${wins}</b><span>Total wins</span></div>
        <div class="card tile-stat"><b class="num">${state.habits.length}</b><span>Habits</span></div>
        <div class="card tile-stat"><b class="num">${best}</b><span>Best live streak</span></div>
        <div class="card tile-stat"><b class="num">${rate}%</b><span>30 day rate</span></div>
      </div>
      <section class="card pad"><div class="eyebrow">Last 7 days</div><div class="bars">${bars}</div></section>
      <button class="card pad row between" style="width:100%;text-align:left" data-act="nav" data-v="shop"><span class="row">${ic('bag')}<b>Spend coins in the Shop</b></span>${ic('right')}</button>
      ${state.habits.length ? `<section class="card pad"><div class="eyebrow">Top streaks</div><div class="rank">${rank}</div></section>` : ''}
    </div>`;
}

function viewHabit() {
  const h = getHabit(ui.activeId);
  if (!h) {
    ui.view = 'today';
    return viewToday();
  }
  const t = todayStr();
  const id = esc(h.id);
  let action = '';
  let label = '';
  if (h.type === 'multi') {
    const cur = repsOf(h, t);
    const pct = clamp((cur / h.dailyTarget) * 100, 0, 100);
    const c = 2 * Math.PI * 70;
    action = `<div class="big-count num">${cur}<small>/${h.dailyTarget}</small></div>
      <div class="row">
        <button class="btn-icon" style="width:56px;height:56px;border-radius:18px" data-act="minus" data-id="${id}" aria-label="Remove one">${ic('minus')}</button>
        <button class="big-check ${cur >= h.dailyTarget ? 'on' : ''}" style="width:112px;height:112px;--c:${h.color}" data-act="plus" data-id="${id}" aria-label="Add one">
          <svg class="rg" viewBox="0 0 160 160"><circle class="t" cx="80" cy="80" r="70"/><circle class="b" cx="80" cy="80" r="70" stroke-dasharray="${((pct / 100) * c).toFixed(1)} ${c.toFixed(1)}"/></svg>
          ${ic('plus')}
        </button>
      </div>`;
    label = cur >= h.dailyTarget ? 'Target reached' : 'Tap plus to log a rep';
  } else if (h.type === 'break') {
    const slip = !!h.log[t];
    action = `<button class="big-check ${slip ? 'slip' : 'hold'}" style="--c:${h.color}" data-act="toggle" data-id="${id}" aria-label="${slip ? 'Undo slip' : 'Mark a slip'}">${ic(slip ? 'x' : 'shield')}</button>`;
    label = slip ? 'You slipped today. Tap to undo.' : 'Holding strong. Tap only if you slip.';
  } else {
    const on = isCredited(h, t);
    action = `<button class="big-check ${on ? 'on' : ''}" style="--c:${h.color}" data-act="toggle" data-id="${id}" aria-pressed="${on}" aria-label="${on ? 'Mark not done' : 'Mark done'}">${on ? ic('check') : `<span class="face">${esc(h.emoji)}</span>`}</button>`;
    label = on ? 'Completed today' : 'Tap to complete';
  }
  const streak = streakOf(h);
  const unit = h.type === 'weekly' ? 'Week streak' : h.type === 'break' ? 'Days clean' : 'Day streak';
  const third =
    h.type === 'weekly'
      ? { v: `${weekCount(h, new Date())}/${h.weeklyGoal}`, l: 'This week', i: 'calendar' }
      : { v: h.type === 'break' ? totalWins(h) : bestStreak(h), l: h.type === 'break' ? 'Total clean' : 'Best streak', i: 'trophy' };
  const wins = totalWins(h);
  const goalPct = clamp(Math.round((wins / h.goal) * 100), 0, 100);
  const y = ui.cal.getFullYear();
  const m = ui.cal.getMonth();
  const first = new Date(y, m, 1).getDay();
  const days = new Date(y, m + 1, 0).getDate();
  let cells = '';
  for (let i = 0; i < first; i++) cells += '<div></div>';
  for (let d = 1; d <= days; d++) {
    const ds = `${y}-${pad(m + 1)}-${pad(d)}`;
    const s = dayStatus(h, ds);
    const applies = appliesOn(h, ds);
    const cls = h.type === 'break' ? (applies && ds <= t ? 'st-' + s.k : '') : 'st-' + s.k;
    cells += `<button class="cell ${s.k === 'none' ? '' : cls} ${ds === t ? 'is-today' : ''} ${ds > t ? 'future' : ''}" style="--c:${h.color}" data-act="day" data-d="${ds}" aria-label="${ds}">${d}${h.notes[ds] ? '<i class="note-dot"></i>' : ''}</button>`;
  }
  const pastNotes = Object.keys(h.notes)
    .filter((d) => h.notes[d] && d !== t)
    .sort()
    .reverse();
  const recent = pastNotes.slice(0, 6);
  const todayNote = h.notes[t];
  return `
    <div class="detail-top">
      <button class="btn-icon" data-act="nav" data-v="today" aria-label="Back">${ic('back')}</button>
      <button class="btn sm" data-act="edit" data-id="${id}">${ic('edit', 'sm')} Edit</button>
    </div>
    <div class="stack">
      <section class="card detail-hero" style="--c:${h.color}">
        <span class="tile big">${esc(h.emoji)}</span>
        <h1>${esc(h.name)}</h1>
        <span class="pill">${esc(TYPES[h.type].label)}</span>
        <div class="big-action ${ui.flashId === h.id ? 'flash' : ''}">${action}<div class="muted" style="font-weight:700">${esc(label)}</div></div>
      </section>
      <div class="stats3">
        <div class="card stat">${ic('flame')}<b class="num">${streak}</b><span>${unit}</span></div>
        <div class="card stat">${ic('shield')}<b class="num">${h.type === 'break' ? '–' : h.shieldBank}</b><span>Shields</span></div>
        <div class="card stat">${ic(third.i)}<b class="num">${third.v}</b><span>${third.l}</span></div>
      </div>
      <section class="card pad">
        <div class="row between"><span class="eyebrow">Mastery goal</span><span class="small muted num">${wins}/${h.goal}</span></div>
        <div class="bar-line" style="margin-top:10px;height:8px"><i style="width:${goalPct}%"></i></div>
      </section>
      <div class="split">
        <section class="card pad">
          <div class="cal-head">
            <button class="btn-icon" data-act="cal-prev" aria-label="Previous month">${ic('left')}</button>
            <h3>${esc(monthTitle(ui.cal))}</h3>
            <button class="btn-icon" data-act="cal-next" aria-label="Next month">${ic('right')}</button>
          </div>
          <div class="dow">${DOW.map((x) => `<span>${x.charAt(0)}</span>`).join('')}</div>
          <div class="grid7">${cells}</div>
        </section>
        <section class="card pad stack">
          <div class="row between"><span class="eyebrow">${ic('book', 'sm')} Notes</span><button class="btn sm" data-act="day" data-d="${t}">${todayNote ? 'Edit' : 'Write'}</button></div>
          <div class="note-box ${todayNote ? '' : 'empty-note'}">${todayNote ? esc(todayNote) : 'Nothing written yet. Capture how it felt.'}</div>
          ${recent.map((d) => noteCard({ h, d, text: String(h.notes[d]) }, '')).join('')}
          ${pastNotes.length > 6 ? `<button class="btn sm" data-act="jf" data-id="${id}">All ${pastNotes.length + (todayNote ? 1 : 0)} notes in Journal</button>` : ''}
        </section>
      </div>
    </div>`;
}

function allNotes() {
  const out = [];
  state.habits.forEach((h) => {
    Object.keys(h.notes).forEach((d) => {
      const text = String(h.notes[d] || '');
      if (text.trim()) out.push({ h, d, text });
    });
  });
  out.sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : a.h.name < b.h.name ? -1 : 1));
  return out;
}

function hl(text, q) {
  const e = esc(text);
  if (!q || q.length < 2 || /^(amp|lt|gt|quot|39|#39)$/i.test(q)) return e;
  const eq = esc(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return e.replace(new RegExp(eq, 'gi'), (m) => `<mark>${m}</mark>`);
}

function noteCard(n, q) {
  const dt = parseDay(n.d);
  return `<button class="jentry" style="--c:${n.h.color}" data-act="note-open" data-id="${esc(n.h.id)}" data-d="${n.d}">
    <div class="jhead"><span>${esc(dt.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }))}</span><span class="tag">${esc(n.h.emoji)} ${esc(n.h.name)}</span></div>
    <p>${hl(n.text, q)}</p>
  </button>`;
}

function journalListHtml() {
  const q = ui.q.trim().toLowerCase();
  let items = allNotes();
  if (ui.jf) items = items.filter((n) => n.h.id === ui.jf);
  if (q) items = items.filter((n) => n.text.toLowerCase().includes(q) || n.h.name.toLowerCase().includes(q));
  if (!items.length) {
    return `<div class="empty card" style="padding:40px 20px">${ic('book', 'xl')}<h2>${q || ui.jf ? 'No matching notes' : 'No notes yet'}</h2><p>${q || ui.jf ? 'Try a different search or filter.' : 'Open any habit and write a note about how it went. Everything you write appears here.'}</p></div>`;
  }
  let html = '';
  let month = '';
  items.forEach((n) => {
    const key = n.d.slice(0, 7);
    if (key !== month) {
      month = key;
      html += `<div class="eyebrow jmonth">${esc(parseDay(n.d).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }))}</div>`;
    }
    html += noteCard(n, q);
  });
  return html;
}

function viewJournal() {
  if (!state.habits.length) return emptyState();
  const all = allNotes();
  const withNotes = state.habits.filter((h) => all.some((n) => n.h.id === h.id));
  return `
    <div class="page-head" style="display:flex;align-items:flex-end;justify-content:space-between;gap:12px">
      <div><h1>Journal</h1><p>${all.length} note${all.length === 1 ? '' : 's'} across ${withNotes.length} habit${withNotes.length === 1 ? '' : 's'}</p></div>
      <button class="btn gold sm" data-act="note-new">${ic('plus', 'sm')} New note</button>
    </div>
    <div class="stack">
      <div class="search">${ic('search')}<input id="jq" class="input" type="search" placeholder="Search notes" value="${esc(ui.q)}" autocomplete="off"></div>
      ${withNotes.length ? `<div class="jfilter"><button class="jchip ${ui.jf ? '' : 'sel'}" data-act="jf" data-id="">All</button>${withNotes.map((h) => `<button class="jchip ${ui.jf === h.id ? 'sel' : ''}" data-act="jf" data-id="${esc(h.id)}">${esc(h.emoji)} ${esc(h.name)}</button>`).join('')}</div>` : ''}
      <div id="jlist" class="list">${journalListHtml()}</div>
    </div>`;
}

function render() {
  const el = $('#view');
  if (!el) return;
  const fn = { today: viewToday, calendar: viewCalendar, journal: viewJournal, shop: viewShop, stats: viewStats, habit: viewHabit }[ui.view] || viewToday;
  el.innerHTML = fn();
  renderChrome();
  ui.flashId = null;
}

function go(view, id) {
  ui.view = view;
  if (id) ui.activeId = id;
  haptic(8);
  const el = $('#view');
  el.classList.remove('enter');
  render();
  void el.offsetWidth;
  el.classList.add('enter');
  window.scrollTo(0, 0);
}

const sheets = [];

function sheetOpen(name) {
  return sheets.some((s) => s.dataset.name === name);
}

function openSheet(name, html, onClose) {
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap';
  wrap.dataset.name = name;
  wrap.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div><div class="sheet-body">${html}</div></div>`;
  wrap._onClose = onClose;
  wrap.addEventListener('mousedown', (e) => {
    if (e.target === wrap) closeSheet(wrap);
  });
  $('#sheets').appendChild(wrap);
  sheets.push(wrap);
  document.body.classList.add('lock');
  requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add('open')));
  return wrap;
}

function closeSheet(wrap) {
  wrap = wrap || sheets[sheets.length - 1];
  if (!wrap) return;
  const i = sheets.indexOf(wrap);
  if (i >= 0) sheets.splice(i, 1);
  wrap.classList.remove('open');
  setTimeout(() => wrap.remove(), 320);
  if (!sheets.length) document.body.classList.remove('lock');
  if (wrap._onClose) wrap._onClose();
}

function topSheetBody(name) {
  const w = sheets.find((s) => s.dataset.name === name);
  return w ? $('.sheet-body', w) : null;
}

function confirmDialog(title, msg, okLabel, danger) {
  return new Promise((resolve) => {
    let result = false;
    const w = openSheet(
      'confirm',
      `<div class="confirm"><h2>${esc(title)}</h2><p>${esc(msg)}</p>
        <div class="row"><button class="btn" data-act="confirm-no">Cancel</button><button class="btn ${danger ? 'danger' : 'gold'}" data-act="confirm-yes">${esc(okLabel || 'Confirm')}</button></div></div>`,
      () => resolve(result)
    );
    w._yes = () => {
      result = true;
      closeSheet(w);
    };
  });
}

function pickHabit(title, list, onPick) {
  const w = openSheet(
    'pick',
    `<div class="sheet-head"><h2>${esc(title)}</h2><button class="btn-icon" data-act="close-sheet" aria-label="Close">${ic('x')}</button></div>
     <div class="pick">${list.map((h) => `<button class="habit-main" style="--c:${h.color}" data-act="pick" data-id="${esc(h.id)}"><span class="tile">${esc(h.emoji)}</span><span class="habit-text"><span class="habit-name">${esc(h.name)}</span><span class="habit-meta">${h.type === 'break' ? '' : h.shieldBank + ' shields'}</span></span></button>`).join('')}</div>`
  );
  w._pick = (id) => {
    closeSheet(w);
    onPick(getHabit(id));
  };
}

function openEditor(id) {
  const h = id ? getHabit(id) : null;
  form = {
    id: h ? h.id : null,
    emoji: h ? h.emoji : EMOJIS[0],
    color: h ? h.color : COLORS[0],
    type: h ? h.type : 'daily',
    reminder: h ? h.reminder.enabled : false
  };
  const body = `
    <div class="sheet-head"><h2>${h ? 'Edit habit' : 'New habit'}</h2><button class="btn-icon" data-act="close-sheet" aria-label="Close">${ic('x')}</button></div>
    <div class="field"><label for="fName">Name</label><input id="fName" class="input" maxlength="40" placeholder="Read ten pages" value="${esc(h ? h.name : '')}" autocomplete="off"></div>
    <div class="field"><label>Icon</label><div class="emoji-grid" id="fEmoji">${EMOJIS.map((e) => `<button type="button" class="emoji-btn ${e === form.emoji ? 'sel' : ''}" data-act="pick-emoji" data-v="${e}">${e}</button>`).join('')}</div></div>
    <div class="field"><label>Colour</label><div class="swatches" id="fColor">${COLORS.map((c) => `<button type="button" class="swatch ${c === form.color ? 'sel' : ''}" style="background:${c}" data-act="pick-color" data-v="${c}" aria-label="${c}"></button>`).join('')}</div></div>
    <div class="field"><label>Type</label><div class="seg types" id="fType">${Object.keys(TYPES).map((k) => `<button type="button" class="${k === form.type ? 'sel' : ''}" data-act="pick-type" data-v="${k}">${TYPES[k].label}<small>${TYPES[k].hint}</small></button>`).join('')}</div></div>
    <div id="fExtra"></div>
    <div class="field"><label for="fGoal">Mastery goal (days)</label><input id="fGoal" class="input" type="number" inputmode="numeric" min="1" max="3650" value="${h ? h.goal : 60}"></div>
    <div class="group" style="padding:14px 16px">
      <div class="row between"><div><b>Daily reminder</b><div class="small muted">${pushEnabled() ? 'Push notification at this time' : 'Notifies while the app is open'}</div></div><button type="button" id="fRem" class="switch" role="switch" aria-checked="${form.reminder}" data-act="toggle-rem" aria-label="Reminder"></button></div>
      <input id="fTime" class="input" type="time" value="${h ? h.reminder.time : '09:00'}" style="margin-top:12px">
    </div>
    <div class="row">
      ${h ? `<button class="btn danger" data-act="delete-habit" data-id="${esc(h.id)}" aria-label="Delete">${ic('trash')}</button>` : ''}
      <button class="btn gold grow" data-act="save-habit">Save habit</button>
    </div>`;
  openSheet('editor', body, () => {
    form = null;
  });
  drawExtra(h);
  setTimeout(() => {
    if (!h) {
      const n = $('#fName');
      if (n) n.focus();
    }
  }, 380);
}

function drawExtra(h) {
  const el = $('#fExtra');
  if (!el || !form) return;
  if (form.type === 'multi') {
    el.innerHTML = `<div class="field"><label for="fTarget">Times per day</label><input id="fTarget" class="input" type="number" inputmode="numeric" min="1" max="50" value="${h ? h.dailyTarget : 3}"></div>`;
  } else if (form.type === 'weekly') {
    el.innerHTML = `<div class="field"><label for="fWeekly">Days per week</label><input id="fWeekly" class="input" type="number" inputmode="numeric" min="1" max="7" value="${h ? h.weeklyGoal : 4}"></div>`;
  } else el.innerHTML = '';
}

function openDay(ds) {
  const h = getHabit(ui.activeId);
  if (!h) return;
  const t = todayStr();
  const s = dayStatus(h, ds);
  const canLog = ds <= t && appliesOn(h, ds);
  const body = `
    <div class="sheet-head"><h2>${esc(parseDay(ds).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }))}</h2><button class="btn-icon" data-act="close-sheet" aria-label="Close">${ic('x')}</button></div>
    <div class="group" style="padding:14px 16px">
      <div class="row between"><div><b>${esc(h.name)}</b><div class="small muted">Status: ${esc(s.t)}</div></div>
      ${canLog ? `<button class="btn sm" data-act="day-toggle" data-d="${ds}">${h.type === 'break' ? (h.log[ds] ? 'Undo slip' : 'Mark slip') : isCredited(h, ds) ? 'Unmark' : 'Mark done'}</button>` : ''}</div>
    </div>
    <div class="field"><label for="fNote">Note</label><textarea id="fNote" class="textarea" maxlength="400" placeholder="How did it go?">${esc(h.notes[ds] || '')}</textarea></div>
    <div class="row">
      ${h.notes[ds] ? `<button class="btn danger" data-act="note-delete" data-d="${ds}" aria-label="Delete note">${ic('trash')}</button>` : ''}
      <button class="btn gold grow" data-act="note-save" data-d="${ds}">Save note</button>
    </div>`;
  openSheet('day', body);
}

function themePref() {
  try {
    return localStorage.getItem(K_THEME) || 'system';
  } catch (e) {
    return 'system';
  }
}

function styleId() {
  try {
    const s = localStorage.getItem(K_STYLE);
    return STYLES.some((x) => x.id === s) ? s : 'obsidian';
  } catch (e) {
    return 'obsidian';
  }
}

function applyTheme() {
  const p = themePref();
  const dark = p === 'dark' || (p === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const root = document.documentElement;
  root.setAttribute('data-theme', dark ? 'dark' : 'light');
  root.setAttribute('data-style', styleId());
  const m = $('meta[name="theme-color"]');
  if (m) m.setAttribute('content', getComputedStyle(root).getPropertyValue('--bg').trim() || (dark ? '#0a0b0f' : '#f5f2ec'));
}

function updateRowHtml() {
  let sub = 'Version ' + VERSION;
  let btn = `<button class="btn sm" data-act="check-update">Check</button>`;
  if (upd.state === 'checking') {
    sub = 'Checking for updates';
    btn = `<button class="btn sm" disabled>${ic('refresh', 'sm spin')}</button>`;
  } else if (upd.state === 'current') {
    sub = `Version ${VERSION} · you have the latest`;
  } else if (upd.state === 'available') {
    sub = `Version ${upd.latest || 'new'} is ready`;
    btn = `<button class="btn gold sm" data-act="apply-update">Update</button>`;
  } else if (upd.state === 'applying') {
    sub = 'Installing update';
    btn = `<button class="btn sm" disabled>${ic('refresh', 'sm spin')}</button>`;
  } else if (upd.state === 'error') {
    sub = `Version ${VERSION} · could not check. Are you online?`;
  }
  return `<div class="item-row">${ic('refresh')}<span class="grow">Check for updates<small>${esc(sub)}</small></span>${btn}</div>
    <button class="item-row" data-act="hard-reload">${ic('download')}<span class="grow">Reload fresh copy<small>Clears the app cache and reloads</small></span></button>`;
}

function settingsHtml() {
  const sv = syncView();
  const u = state.meta.user;
  const signed = !!getSession();
  const pref = themePref();
  const perm = 'Notification' in window ? Notification.permission : 'unsupported';
  const spin = sv.k === 'syncing';
  const account = signed
    ? `<div class="account">${avatar('lg')}<div class="grow"><b>${esc((u && u.name) || 'Google account')}</b><span class="small muted">${esc((u && u.email) || '')}</span></div></div>`
    : `<div class="account"><div class="grow"><b>Not signed in</b><span class="small muted">Your habits live on this device only.</span></div><button class="btn gold sm" data-act="sign-in">Sign in</button></div>`;
  let install = '';
  if (installPrompt) {
    install = `<button class="item-row" data-act="install">${ic('phone')}<span class="grow">Install app<small>Add Trailmark to your home screen</small></span></button>`;
  } else if (!isStandalone() && /iphone|ipad|ipod/i.test(navigator.userAgent)) {
    install = `<div class="item-row">${ic('phone')}<span class="grow">Install app<small>Tap Share, then Add to Home Screen</small></span></div>`;
  }
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const pushOn = pushEnabled() && perm === 'granted';
  let pushRow = '';
  if (!pushSupported()) {
    pushRow = `<div class="item-row">${ic('bell')}<span class="grow">Push reminders<small>${isIos && !isStandalone() ? 'On iPhone, add Trailmark to your Home Screen first' : 'Not supported in this browser'}</small></span></div>`;
  } else if (!signed) {
    pushRow = `<div class="item-row">${ic('bell')}<span class="grow">Push reminders<small>Sign in to enable reminders that work when the app is closed</small></span></div>`;
  } else if (pushOn) {
    pushRow = `<div class="item-row">${ic('bell')}<span class="grow">Push reminders<small>On. Delivered even when the app is closed${push.msg ? ' · ' + esc(push.msg) : ''}</small></span><span class="push-row"><button class="btn sm" data-act="push-test"${push.busy ? ' disabled' : ''}>Test</button><button class="btn sm" data-act="push-off"${push.busy ? ' disabled' : ''}>Off</button></span></div>`;
  } else {
    pushRow = `<div class="item-row">${ic('bell')}<span class="grow">Push reminders<small>${push.msg ? esc(push.msg) : isIos && !isStandalone() ? 'Add to Home Screen first, then enable' : 'Get a nudge at each habit\'s reminder time, even when the app is closed'}</small></span><button class="btn gold sm" data-act="push-on"${push.busy ? ' disabled' : ''}>Enable</button></div>`;
  }
  const notif =
    perm === 'unsupported' || pushOn
      ? ''
      : `<div class="item-row">${ic('bell')}<span class="grow">Reminders<small>${perm === 'granted' ? 'Allowed. They fire while the app is open.' : perm === 'denied' ? 'Blocked in browser settings' : 'Not enabled yet'}</small></span>${perm === 'default' ? '<button class="btn sm" data-act="enable-notif">Allow</button>' : ''}</div>`;
  return `
    <div class="sheet-head"><h2>Settings</h2><button class="btn-icon" data-act="close-sheet" aria-label="Close">${ic('x')}</button></div>
    ${account}
    <div class="group sync-card" style="margin-bottom:20px"><i class="sync-dot ${sv.k}"></i><div class="grow"><b>${esc(sv.label)}</b><div class="small muted">${esc(sv.detail)}</div></div>${signed ? `<button class="btn-icon" data-act="sync-now" aria-label="Sync now">${ic('refresh', spin ? 'spin' : '')}</button>` : ''}</div>
    <div class="eyebrow group-title">Style</div>
    <div class="styles">
      ${STYLES.map((s) => {
        const c = document.documentElement.getAttribute('data-theme') === 'dark' ? s.d : s.l;
        return `<button class="style-opt ${styleId() === s.id ? 'sel' : ''}" data-act="style" data-v="${s.id}" aria-label="${esc(s.name)} style"><span class="style-prev" style="background:${c[0]}"><i style="background:${c[1]}"></i><b style="background:${c[2]}"></b></span><span>${esc(s.name)}<small>${esc(s.note)}</small></span></button>`;
      }).join('')}
    </div>
    <div class="eyebrow group-title">Appearance</div>
    <div class="seg" style="margin-bottom:20px">
      ${[['system', 'auto', 'Auto'], ['dark', 'moon', 'Dark'], ['light', 'sun', 'Light']].map((x) => `<button class="${pref === x[0] ? 'sel' : ''}" data-act="theme" data-v="${x[0]}">${ic(x[1])}${x[2]}</button>`).join('')}
    </div>
    <div class="eyebrow group-title">App</div>
    <div class="group">${install}${pushRow}${notif}${updateRowHtml()}</div>
    <div class="eyebrow group-title">Data</div>
    <div class="group">
      <button class="item-row" data-act="export">${ic('download')}<span class="grow">Download backup<small>JSON file with every habit</small></span></button>
      <button class="item-row" data-act="import">${ic('upload')}<span class="grow">Restore backup<small>Also reads backups from the old Supabase version</small></span></button>
    </div>
    <div class="eyebrow group-title">Account</div>
    <div class="group">
      ${signed ? `<button class="item-row" data-act="sign-out">${ic('logout')}<span class="grow">Sign out<small>Data stays safe in your Google Drive</small></span></button>` : ''}
      ${signed ? `<button class="item-row danger" data-act="revoke">${ic('x')}<span class="grow">Revoke access everywhere<small>Cuts Trailmark's Google access on all devices</small></span></button>` : ''}
      <button class="item-row danger" data-act="wipe">${ic('trash')}<span class="grow">Erase data on this device<small>Does not touch your Google Drive copy</small></span></button>
    </div>
    <p class="fine" style="text-align:center">Trailmark v${esc(VERSION)}</p>`;
}

function renderSettings() {
  const b = topSheetBody('settings');
  if (b) b.innerHTML = settingsHtml();
}

function openSettings() {
  if (sheetOpen('settings')) return;
  openSheet('settings', settingsHtml());
}

function renderWelcome() {
  const w = $('#welcome');
  const configured = WORKER && !/YOUR-SUBDOMAIN/.test(WORKER);
  w.innerHTML = `<div class="welcome-card">
    <svg class="welcome-logo"><use href="#logo"/></svg>
    <h1 class="serif">Trailmark</h1>
    <p class="tag">Build habits that last. Quietly.</p>
    <div class="feats">
      <div class="feat">${ic('cloud')}<span>Syncs through your own Google Drive</span></div>
      <div class="feat">${ic('cloud-off')}<span>Works fully offline, installs like an app</span></div>
      <div class="feat">${ic('shield')}<span>Private. Stored in a hidden app folder only Trailmark can open</span></div>
    </div>
    ${ui.authError ? `<div class="err">${esc(ui.authError)}</div>` : ''}
    ${configured ? '' : '<div class="err">Set workerUrl in config.js to enable Google sign-in.</div>'}
    <button class="google-btn" data-act="sign-in"><svg viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>Continue with Google</button>
    <button class="link" data-act="guest">Continue without an account</button>
    <p class="fine">You can sign in later and your habits will merge into your Drive.</p>
  </div>`;
}

let toastTimer = null;
function toast(msg) {
  const el = $('#toast');
  el.innerHTML = `${ic('spark')}<span>${esc(msg)}</span>`;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
}

function sparks(x, y, count = 14) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (let i = 0; i < count; i++) {
    const p = document.createElement('i');
    p.className = 'spark';
    p.style.background = COLORS[Math.floor(Math.random() * COLORS.length)];
    p.style.left = x + 'px';
    p.style.top = y + 'px';
    const a = Math.random() * Math.PI * 2;
    const sp = 30 + Math.random() * 70;
    p.style.setProperty('--tx', Math.cos(a) * sp + 'px');
    p.style.setProperty('--ty', Math.sin(a) * sp + 'px');
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 850);
  }
}

function burstAt(el, count) {
  const r = el.getBoundingClientRect();
  sparks(r.left + r.width / 2, r.top + r.height / 2, count);
}

function allDone() {
  const t = todayStr();
  let total = 0;
  let done = 0;
  state.habits.forEach((h) => {
    if (countsToday(h, t)) {
      total++;
      if (isCredited(h, t)) done++;
    }
  });
  return total > 0 && done === total;
}
function refreshUpdateUI() {
  renderChrome();
  if (sheetOpen('settings')) renderSettings();
}

async function clearShellCaches() {
  try {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('trailmark-shell')).map((k) => caches.delete(k)));
  } catch (e) {}
}

async function checkForUpdate() {
  if (upd.state === 'checking' || upd.state === 'applying') return;
  upd.state = 'checking';
  refreshUpdateUI();
  try {
    const res = await fetch('version.js?nc=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) throw new Error('bad');
    const m = (await res.text()).match(/APP_VERSION\s*=\s*['"]([^'"]+)['"]/);
    const latest = m ? m[1] : '';
    let waiting = false;
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        try {
          await reg.update();
        } catch (e) {}
        waiting = !!reg.waiting;
      }
    }
    if ((latest && latest !== VERSION) || waiting) {
      upd.state = 'available';
      upd.latest = latest;
    } else upd.state = 'current';
  } catch (e) {
    upd.state = 'error';
  }
  upd.checkedAt = Date.now();
  refreshUpdateUI();
}

function waitForWaiting(reg, ms) {
  return new Promise((resolve) => {
    if (reg.waiting) return resolve(reg.waiting);
    const w = reg.installing;
    if (!w) return resolve(null);
    const t = setTimeout(() => resolve(null), ms);
    w.addEventListener('statechange', () => {
      if (w.state === 'installed') {
        clearTimeout(t);
        resolve(reg.waiting || w);
      } else if (w.state === 'redundant') {
        clearTimeout(t);
        resolve(null);
      }
    });
  });
}

async function applyUpdate() {
  upd.state = 'applying';
  refreshUpdateUI();
  try {
    const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
    if (reg) {
      try {
        await reg.update();
      } catch (e) {}
      const waiting = await waitForWaiting(reg, 8000);
      if (waiting) {
        reloadOnChange = true;
        waiting.postMessage({ type: 'SKIP_WAITING' });
        setTimeout(() => location.reload(), 4000);
        return;
      }
    }
  } catch (e) {}
  await clearShellCaches();
  location.reload();
}

async function hardReload() {
  await clearShellCaches();
  try {
    const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
    if (reg) await reg.update();
  } catch (e) {}
  location.reload();
}

function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker
    .register('sw.js', { updateViaCache: 'none' })
    .then((reg) => {
      swReg = reg;
      if (reg.waiting && navigator.serviceWorker.controller) {
        upd.state = 'available';
        refreshUpdateUI();
      }
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        if (!w) return;
        w.addEventListener('statechange', () => {
          if (w.state === 'installed' && navigator.serviceWorker.controller) {
            upd.state = 'available';
            refreshUpdateUI();
          }
        });
      });
    })
    .catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloadOnChange) location.reload();
  });
}

function saveEditor() {
  if (!form) return;
  const name = ($('#fName').value || '').trim();
  if (!name) {
    toast('Give your habit a name');
    $('#fName').focus();
    return;
  }
  const goal = clamp(toInt($('#fGoal').value, 60), 1, 3650);
  const target = $('#fTarget') ? clamp(toInt($('#fTarget').value, 3), 1, 50) : null;
  const weekly = $('#fWeekly') ? clamp(toInt($('#fWeekly').value, 4), 1, 7) : null;
  const reminder = { enabled: form.reminder, time: $('#fTime').value || '09:00' };
  if (form.id) {
    const h = getHabit(form.id);
    if (h) {
      h.name = name;
      h.emoji = form.emoji;
      h.color = form.color;
      h.type = form.type;
      h.goal = goal;
      h.reminder = reminder;
      if (target) h.dailyTarget = target;
      if (weekly) h.weeklyGoal = weekly;
      commit(h);
      toast('Habit updated');
    }
  } else {
    const h = normHabit({
      id: uid(),
      name,
      emoji: form.emoji,
      color: form.color,
      type: form.type,
      goal,
      reminder,
      dailyTarget: target || 3,
      weeklyGoal: weekly || 4,
      createdAt: new Date().toISOString()
    });
    h.updatedAt = Date.now();
    state.habits.push(h);
    touch();
    ui.view = 'habit';
    ui.activeId = h.id;
    toast('Habit created');
  }
  closeSheet(sheets.find((s) => s.dataset.name === 'editor'));
  render();
}

function afterCompletion(el, flashOn, h) {
  if (!flashOn) return;
  haptic(18);
  if (el) burstAt(el, 14);
  if (h.type !== 'break') toast(`+${XP_REP} XP · +${COIN_REP} coins`);
  if (allDone()) {
    haptic([20, 40, 20]);
    sparks(window.innerWidth / 2, window.innerHeight / 3, 46);
    toast('Everything done today');
  }
}

const handlers = {
  nav: (el) => go(el.dataset.v),
  add: () => openEditor(),
  open: (el) => go('habit', el.dataset.id),
  edit: (el) => openEditor(el.dataset.id),
  settings: () => openSettings(),
  'close-sheet': () => closeSheet(),
  'confirm-no': () => closeSheet(),
  'confirm-yes': (el) => {
    const w = el.closest('.sheet-wrap');
    if (w && w._yes) w._yes();
  },
  pick: (el) => {
    const w = el.closest('.sheet-wrap');
    if (w && w._pick) w._pick(el.dataset.id);
  },
  toggle: (el) => {
    const h = getHabit(el.dataset.id);
    if (!h) return;
    const on = toggleDay(h, todayStr());
    ui.flashId = h.id;
    if (h.type === 'break' && h.log[todayStr()]) toast('Slip logged. Tomorrow is a fresh start.');
    haptic(12);
    afterCompletion(el, on, h);
    render();
  },
  plus: (el) => {
    const h = getHabit(el.dataset.id);
    if (!h) return;
    const on = adjustReps(h, 1);
    ui.flashId = h.id;
    afterCompletion(el, on, h);
    render();
  },
  minus: (el) => {
    const h = getHabit(el.dataset.id);
    if (!h) return;
    adjustReps(h, -1);
    haptic(8);
    render();
  },
  'cal-prev': () => {
    ui.cal = new Date(ui.cal.getFullYear(), ui.cal.getMonth() - 1, 1);
    render();
  },
  'cal-next': () => {
    ui.cal = new Date(ui.cal.getFullYear(), ui.cal.getMonth() + 1, 1);
    render();
  },
  'cal-day': (el) => {
    ui.calSel = ui.calSel === el.dataset.d ? null : el.dataset.d;
    render();
  },
  day: (el) => openDay(el.dataset.d),
  'day-toggle': (el) => {
    const h = getHabit(ui.activeId);
    if (!h) return;
    const d = el.dataset.d;
    const note = $('#fNote') ? $('#fNote').value : null;
    toggleDay(h, d);
    if (note !== null && note.trim() !== (h.notes[d] || '')) {
      if (note.trim()) h.notes[d] = note.trim().slice(0, 400);
      else delete h.notes[d];
      commit(h);
    }
    closeSheet(sheets.find((s) => s.dataset.name === 'day'));
    render();
    setTimeout(() => openDay(d), 340);
  },
  'note-save': (el) => {
    const h = getHabit(ui.activeId);
    if (!h) return;
    const text = $('#fNote').value.trim().slice(0, 400);
    if (text) h.notes[el.dataset.d] = text;
    else delete h.notes[el.dataset.d];
    commit(h);
    closeSheet();
    render();
    toast(text ? 'Note saved' : 'Note removed');
  },
  'note-delete': (el) => {
    const h = getHabit(ui.activeId);
    if (!h) return;
    delete h.notes[el.dataset.d];
    commit(h);
    closeSheet();
    render();
    toast('Note removed');
  },
  'pick-emoji': (el) => {
    form.emoji = el.dataset.v;
    $$('#fEmoji .emoji-btn').forEach((b) => b.classList.toggle('sel', b === el));
  },
  'pick-color': (el) => {
    form.color = el.dataset.v;
    $$('#fColor .swatch').forEach((b) => b.classList.toggle('sel', b === el));
  },
  'pick-type': (el) => {
    form.type = el.dataset.v;
    $$('#fType button').forEach((b) => b.classList.toggle('sel', b === el));
    drawExtra(form.id ? getHabit(form.id) : null);
  },
  'toggle-rem': (el) => {
    form.reminder = !form.reminder;
    el.setAttribute('aria-checked', String(form.reminder));
    if (form.reminder && 'Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().then(() => renderSettings());
    }
  },
  'save-habit': saveEditor,
  'delete-habit': async (el) => {
    const h = getHabit(el.dataset.id);
    if (!h) return;
    if (await confirmDialog('Delete habit', `"${h.name}" and its history will be removed from all your devices.`, 'Delete', true)) {
      closeSheet(sheets.find((s) => s.dataset.name === 'editor'));
      deleteHabit(h.id);
      if (ui.activeId === h.id) ui.view = 'today';
      render();
      toast('Habit deleted');
    }
  },
  buy: (el) => {
    const item = SHOP.find((s) => s.id === el.dataset.id);
    if (!item) return;
    if (state.profile.coins < item.cost) {
      toast('Not enough coins yet');
      return;
    }
    const t = todayStr();
    let list = state.habits.filter((h) => h.type !== 'break' && h.type !== 'weekly');
    if (item.effect === 'freeze') list = list.filter((h) => !h.log[t]);
    if (!list.length) {
      toast(item.effect === 'freeze' ? 'Nothing to freeze today' : 'Add a habit first');
      return;
    }
    pickHabit(item.name + ' for…', list, (h) => {
      const r = buyItem(item, h);
      if (r === 'ok') {
        haptic(15);
        toast(item.effect === 'freeze' ? `${h.name} is frozen for today` : `+${item.amount} shield for ${h.name}`);
      } else if (r === 'coins') toast('Not enough coins yet');
      else toast('Already logged today');
      render();
    });
  },
  jf: (el) => {
    ui.jf = el.dataset.id || '';
    if (ui.view !== 'journal') go('journal');
    else render();
  },
  'note-open': (el) => {
    ui.activeId = el.dataset.id;
    openDay(el.dataset.d);
  },
  'note-new': () => {
    if (state.habits.length === 1) {
      ui.activeId = state.habits[0].id;
      openDay(todayStr());
      return;
    }
    pickHabit('Note for…', state.habits, (h) => {
      ui.activeId = h.id;
      openDay(todayStr());
    });
  },
  style: (el) => {
    try {
      localStorage.setItem(K_STYLE, el.dataset.v);
    } catch (e) {}
    applyTheme();
    haptic(8);
    renderSettings();
  },
  'push-on': async () => {
    push.busy = true;
    push.msg = '';
    renderSettings();
    try {
      await enablePush();
      toast('Push reminders are on');
    } catch (e) {
      if (e.code === 'AUTH') handleSessionLost();
      else push.msg = e.message;
    }
    push.busy = false;
    renderSettings();
  },
  'push-off': async () => {
    push.busy = true;
    renderSettings();
    try {
      await disablePush();
      toast('Push reminders are off');
    } catch (e) {
      push.msg = e.message;
    }
    push.busy = false;
    renderSettings();
  },
  'push-test': async () => {
    push.busy = true;
    renderSettings();
    try {
      await testPush();
      toast('Test sent. It should arrive in a moment.');
    } catch (e) {
      push.msg = e.message;
      toast(e.message);
    }
    push.busy = false;
    renderSettings();
  },
  theme: (el) => {
    try {
      localStorage.setItem(K_THEME, el.dataset.v);
    } catch (e) {}
    applyTheme();
    renderSettings();
  },
  export: () => exportData(),
  import: () => {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'application/json,.json';
    inp.onchange = () => {
      const f = inp.files && inp.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const n = importData(String(r.result));
          render();
          toast(`Restored ${n} habit${n === 1 ? '' : 's'}`);
        } catch (e) {
          toast('That file could not be read');
        }
      };
      r.readAsText(f);
    };
    inp.click();
  },
  'sign-in': () => signIn(),
  guest: () => {
    state.meta.guest = true;
    saveState();
    showApp();
  },
  'sign-out': async () => {
    if (await confirmDialog('Sign out', 'Your habits stay in Google Drive. This device will be cleared.', 'Sign out', false)) signOut(false);
  },
  revoke: async () => {
    if (await confirmDialog('Revoke access', "Trailmark's Google access is cut on every device. You can sign in again any time.", 'Revoke', true)) revokeEverywhere();
  },
  wipe: async () => {
    if (await confirmDialog('Erase this device', 'Local habits and the sign-in on this device are deleted. Your Drive copy is untouched.', 'Erase', true)) signOut(true);
  },
  'sync-now': () => syncNow(),
  'check-update': () => checkForUpdate(),
  'apply-update': () => applyUpdate(),
  'hard-reload': () => hardReload(),
  install: async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    try {
      await installPrompt.userChoice;
    } catch (e) {}
    installPrompt = null;
    renderSettings();
  },
  'enable-notif': () => {
    Notification.requestPermission().then(() => renderSettings());
  }
};

function showApp() {
  $('#welcome').hidden = true;
  $('#app').hidden = false;
  if (!getSession() || !navigator.onLine) runCheckIn();
  const el = $('#view');
  render();
  el.classList.add('enter');
  const params = new URLSearchParams(location.search);
  if (params.get('action') === 'add') {
    history.replaceState(null, '', location.pathname);
    setTimeout(() => openEditor(), 200);
  }
}

function showWelcome() {
  $('#app').hidden = true;
  renderWelcome();
  $('#welcome').hidden = false;
}

function boot() {
  applyTheme();
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
  const r = consumeHash();
  if (r && r.error) ui.authError = AUTH_ERRORS[r.error] || 'Sign-in failed: ' + r.error;
  if (r && r.ok) {
    state.meta.guest = false;
    saveState();
  }
  registerSW();
  const sessionAtLoad = !!getSession();
  if (sessionAtLoad) {
    showApp();
    syncNow();
  } else if (state.meta.guest || state.habits.length) {
    state.meta.guest = true;
    showApp();
    if (ui.authError) toast(ui.authError);
  } else showWelcome();
  if (r && r.ok) toast('Signed in. Syncing with Drive');

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const fn = handlers[el.dataset.act];
    if (fn) fn(el, e);
  });
  document.addEventListener('input', (e) => {
    if (e.target && e.target.id === 'jq') {
      ui.q = e.target.value;
      const l = $('#jlist');
      if (l) l.innerHTML = journalListHtml();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && sheets.length) closeSheet();
    if (e.key === 'Enter' && e.target && e.target.id === 'fName') saveEditor();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (getSession() && Date.now() - (state.meta.lastSync || 0) > 15000) syncNow();
    if (Date.now() - upd.checkedAt > 600000) checkForUpdate();
    renderChrome();
  });
  window.addEventListener('online', () => {
    setSync('idle');
    syncNow();
  });
  window.addEventListener('offline', () => setSync('offline'));
  window.addEventListener('storage', (e) => {
    if (e.key === K_SESSION && e.newValue && !sessionAtLoad) location.reload();
  });
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    installPrompt = e;
    if (sheetOpen('settings')) renderSettings();
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    if (sheetOpen('settings')) renderSettings();
  });
  setInterval(() => {
    if (document.visibilityState === 'visible' && getSession()) syncNow();
  }, 60000);
  setInterval(checkReminders, 30000);
  setInterval(() => {
    if (document.visibilityState === 'visible') checkForUpdate();
  }, 1800000);
  setTimeout(checkForUpdate, 4000);
  setTimeout(checkReminders, 2000);
  schedulePushSync(2500);
}

boot();
})();
