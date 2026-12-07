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
const K_QN = 'trailmark.quicknote';
const SLOTS = { any: 'Anytime', morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening' };
const ALLDAYS = [0, 1, 2, 3, 4, 5, 6];
const MILESTONES = [7, 30, 100, 365];
const WEEK_MILESTONES = [4, 12, 26, 52];
const TEMPLATES = [
  {
    id: 'morning',
    name: 'Morning routine',
    emoji: '🌅',
    desc: 'Start the day with intention',
    habits: [
      { name: 'Drink water', emoji: '💧', color: '#7cc4ff', type: 'multi', dailyTarget: 4, slot: 'morning' },
      { name: 'Stretch', emoji: '🧘', color: '#7ed9a8', type: 'daily', slot: 'morning' },
      { name: 'Read 10 pages', emoji: '📚', color: '#a392ff', type: 'daily', slot: 'morning' },
      { name: 'Plan the day', emoji: '✍️', color: '#e9c27b', type: 'daily', slot: 'morning' }
    ]
  },
  {
    id: 'fitness',
    name: 'Fitness',
    emoji: '💪',
    desc: 'Move, fuel and recover',
    habits: [
      { name: 'Workout', emoji: '💪', color: '#ff8a7a', type: 'weekly', weeklyGoal: 4, slot: 'any' },
      { name: 'Walk 8,000 steps', emoji: '🏃', color: '#6ec6c8', type: 'daily', slot: 'afternoon' },
      { name: 'Eat protein', emoji: '🥗', color: '#c9d36a', type: 'daily', slot: 'any' },
      { name: 'Sleep by 11pm', emoji: '😴', color: '#a392ff', type: 'daily', slot: 'evening' }
    ]
  },
  {
    id: 'mind',
    name: 'Calm mind',
    emoji: '🧠',
    desc: 'Slow down and reflect',
    habits: [
      { name: 'Meditate', emoji: '🧘', color: '#7ed9a8', type: 'daily', slot: 'morning' },
      { name: 'Gratitude', emoji: '🙏', color: '#e9c27b', type: 'daily', slot: 'evening' },
      { name: 'Journal', emoji: '✍️', color: '#d58ae0', type: 'daily', slot: 'evening' },
      { name: 'Doomscrolling', emoji: '🚭', color: '#ff7b9c', type: 'break', slot: 'any' }
    ]
  },
  {
    id: 'focus',
    name: 'Work focus',
    emoji: '🎯',
    desc: 'Weekday habits for deep work',
    habits: [
      { name: 'Deep work block', emoji: '🎯', color: '#f0a05a', type: 'daily', days: [1, 2, 3, 4, 5], slot: 'morning' },
      { name: 'Inbox zero', emoji: '☕', color: '#7cc4ff', type: 'daily', days: [1, 2, 3, 4, 5], slot: 'afternoon' },
      { name: 'Learn something new', emoji: '📚', color: '#a392ff', type: 'daily', slot: 'evening' },
      { name: 'Tidy desk', emoji: '🧹', color: '#6ec6c8', type: 'daily', days: [1, 2, 3, 4, 5], slot: 'evening' }
    ]
  }
];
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

function cleanDays(v) {
  const a = Array.isArray(v) ? v.map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6) : [];
  const u = [...new Set(a)].sort();
  return u.length ? u : ALLDAYS.slice();
}

function cleanTimes(v, fallback) {
  const a = Array.isArray(v) ? v.filter((t) => /^\d\d:\d\d$/.test(t)) : [];
  const u = [...new Set(a)].sort().slice(0, 8);
  return u.length ? u : [fallback];
}

function tsMap(map, ts, base) {
  const out = {};
  Object.keys(map).forEach((k) => {
    out[k] = Number(ts[k]) || base;
  });
  Object.keys(ts).forEach((k) => {
    if (!(k in out)) out[k] = Number(ts[k]) || 0;
  });
  return out;
}

function normHabit(h) {
  h = isObj(h) ? h : {};
  const base = Number(h.updatedAt) || 0;
  const created = h.createdAt && !isNaN(Date.parse(h.createdAt)) ? h.createdAt : new Date().toISOString();
  const rem = isObj(h.reminder) ? h.reminder : {};
  const time = /^\d\d:\d\d$/.test(rem.time || '') ? rem.time : '09:00';
  const times = cleanTimes(rem.times, time);
  let shield = 2;
  if (h.shieldBank != null) shield = toInt(h.shieldBank, 2);
  else if (h.freezeBank != null) shield = toInt(h.freezeBank, 2);
  const log = isObj(h.log) ? h.log : {};
  const notes = isObj(h.notes) ? h.notes : {};
  const order = Number(h.order);
  return {
    id: String(h.id || uid()),
    name: String(h.name || 'Untitled').slice(0, 40),
    emoji: String(h.emoji || '🌱').slice(0, 8),
    color: safeColor(h.color),
    type: TYPES[h.type] ? h.type : 'daily',
    goal: clamp(toInt(h.goal, 60), 1, 3650),
    reminder: { enabled: !!rem.enabled, time: times[0], times },
    dailyTarget: clamp(toInt(h.dailyTarget, 3), 1, 50),
    weeklyGoal: clamp(toInt(h.weeklyGoal, 4), 1, 7),
    days: cleanDays(h.days),
    slot: SLOTS[h.slot] ? h.slot : 'any',
    archived: !!h.archived,
    order: Number.isFinite(order) ? order : 0,
    milestones: Array.isArray(h.milestones)
      ? [...new Set(h.milestones.map(Number).filter(Number.isFinite))].sort((a, b) => a - b)
      : [],
    log,
    notes,
    logTs: tsMap(log, isObj(h.logTs) ? h.logTs : {}, base),
    notesTs: tsMap(notes, isObj(h.notesTs) ? h.notesTs : {}, base),
    shieldBank: Math.max(0, shield),
    shieldTs: Number(h.shieldTs) || base,
    cfgTs: Number(h.cfgTs) || base,
    createdAt: created,
    updatedAt: base
  };
}

function habitSort(a, b) {
  return a.order - b.order || (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0) || (a.id < b.id ? -1 : 1);
}

function repsTotal(habits) {
  let n = 0;
  habits.forEach((h) => {
    if (h.type === 'break') return;
    Object.keys(h.log).forEach((d) => {
      const v = h.log[d];
      if (v === true) n++;
      else if (typeof v === 'number') n += v;
    });
  });
  return n;
}

function migrateProfile(p, habits) {
  if (p.v === 2) return p;
  const reps = repsTotal(habits);
  return { ...p, v: 2, bonusXp: p.xp - XP_REP * reps, bonusCoins: p.coins - COIN_REP * reps, spent: 0, updatedAt: Math.max(p.updatedAt, 1) };
}

const normProfile = (p) => ({
  v: p && p.v === 2 ? 2 : 1,
  xp: Math.max(0, toInt(p && p.xp, 0)),
  coins: Math.max(0, toInt(p && p.coins, 0)),
  bonusXp: toInt(p && p.bonusXp, 0),
  bonusCoins: toInt(p && p.bonusCoins, 0),
  spent: Math.max(0, toInt(p && p.spent, 0)),
  lastCheckIn: String((p && p.lastCheckIn) || ''),
  updatedAt: Number(p && p.updatedAt) || 0
});

const blankState = () => ({
  habits: [],
  deleted: {},
  reviews: {},
  profile: normProfile({ v: 2 }),
  meta: { dirty: false, guest: false, user: null, lastSync: 0 }
});

function loadState() {
  try {
    const raw = JSON.parse(localStorage.getItem(K_STATE) || 'null');
    if (raw && Array.isArray(raw.habits)) {
      const habits = raw.habits.map(normHabit).sort(habitSort);
      return {
        habits,
        deleted: isObj(raw.deleted) ? raw.deleted : {},
        reviews: isObj(raw.reviews) ? raw.reviews : {},
        profile: migrateProfile(normProfile(raw.profile), habits),
        meta: { ...blankState().meta, ...(isObj(raw.meta) ? raw.meta : {}) }
      };
    }
  } catch (e) {}
  const s = blankState();
  try {
    const old = JSON.parse(localStorage.getItem('heroProfile') || 'null');
    if (old && typeof old.xp === 'number') {
      s.profile = migrateProfile(normProfile({ xp: old.xp, coins: old.coins, updatedAt: 1 }), []);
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

function mergeDays(la, ta, lb, tb, outL, outT) {
  const keys = new Set([...Object.keys(ta), ...Object.keys(tb), ...Object.keys(la), ...Object.keys(lb)]);
  keys.forEach((k) => {
    const xa = ta[k] || 0;
    const xb = tb[k] || 0;
    const useB = xb > xa;
    const src = useB ? lb : la;
    if (Object.prototype.hasOwnProperty.call(src, k)) outL[k] = src[k];
    outT[k] = useB ? xb : xa;
  });
}

function mergeHabit(a, b) {
  const cfg = b.cfgTs > a.cfgTs ? b : a;
  const sh = b.shieldTs > a.shieldTs ? b : a;
  const out = { ...cfg };
  out.id = a.id;
  out.createdAt = a.createdAt < b.createdAt ? a.createdAt : b.createdAt;
  out.shieldBank = sh.shieldBank;
  out.shieldTs = sh.shieldTs;
  out.log = {};
  out.logTs = {};
  mergeDays(a.log, a.logTs, b.log, b.logTs, out.log, out.logTs);
  out.notes = {};
  out.notesTs = {};
  mergeDays(a.notes, a.notesTs, b.notes, b.notesTs, out.notes, out.notesTs);
  out.milestones = [...new Set([...a.milestones, ...b.milestones])].sort((x, y) => x - y);
  out.updatedAt = Math.max(a.updatedAt, b.updatedAt);
  return out;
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
  (b.habits || []).forEach((raw) => {
    const h = normHabit(raw);
    map.set(h.id, h);
  });
  (a.habits || []).forEach((raw) => {
    const h = normHabit(raw);
    const cur = map.get(h.id);
    map.set(h.id, cur ? mergeHabit(h, cur) : h);
  });
  const habits = [...map.values()].filter((h) => !(deleted[h.id] && deleted[h.id] >= h.updatedAt)).sort(habitSort);
  const pa = normProfile(a.profile);
  const pb = normProfile(b.profile);
  let profile;
  if (pa.v !== pb.v) profile = pa.v === 2 ? pa : pb;
  else {
    const win = pa.updatedAt >= pb.updatedAt ? pa : pb;
    profile = { ...win, spent: Math.max(pa.spent, pb.spent), lastCheckIn: pa.lastCheckIn > pb.lastCheckIn ? pa.lastCheckIn : pb.lastCheckIn };
  }
  profile = migrateProfile(profile, habits);
  const reviews = {};
  [b.reviews, a.reviews].forEach((m) => {
    Object.keys(isObj(m) ? m : {}).forEach((k) => {
      const v = m[k];
      if (!isObj(v)) return;
      if (!reviews[k] || (Number(v.ts) || 0) >= (Number(reviews[k].ts) || 0)) reviews[k] = { text: String(v.text || '').slice(0, 2000), ts: Number(v.ts) || 0 };
    });
  });
  return { habits, deleted, profile, reviews };
}

function snapshot() {
  return { habits: state.habits, deleted: state.deleted, profile: state.profile, reviews: state.reviews };
}

function signature(d) {
  return stable({
    h: (d.habits || []).map(normHabit).sort((x, y) => (x.id < y.id ? -1 : 1)),
    d: d.deleted || {},
    p: normProfile(d.profile),
    r: isObj(d.reviews) ? d.reviews : {}
  });
}

function parseRemote(j) {
  if (Array.isArray(j)) return { habits: j, deleted: {}, profile: {}, reviews: {} };
  if (!isObj(j)) return { habits: [], deleted: {}, profile: {}, reviews: {} };
  return {
    habits: Array.isArray(j.habits) ? j.habits : [],
    deleted: isObj(j.deleted) ? j.deleted : {},
    profile: isObj(j.profile) ? j.profile : {},
    reviews: isObj(j.reviews) ? j.reviews : {}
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
  let remote = { habits: [], deleted: {}, profile: {}, reviews: {} };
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
  state.reviews = merged.reviews;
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
    if (h.archived || h.type === 'break' || h.type === 'weekly') return;
    if (isScheduled(h, y) && !isCredited(h, y) && h.shieldBank > 0 && streakEnding(h, y2, false) > 0) {
      setLog(h, y, 'shield');
      setShield(h, h.shieldBank - 1);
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
  if (v === 'shield' || v === 'skip') return true;
  if (h.type === 'break') return false;
  if (h.type === 'multi') return v === true || (typeof v === 'number' && v >= h.dailyTarget);
  return v === true || (typeof v === 'number' && v > 0);
}
const isCredited = (h, d) => creditedVal(h, h.log[d]);
const isWin = (h, d) => h.log[d] !== 'shield' && h.log[d] !== 'skip' && isCredited(h, d);
const isSkipped = (h, d) => h.log[d] === 'skip';
const isScheduled = (h, d) => h.days.includes(parseDay(d).getDay());
const schedOnNum = (h, n) => h.days.includes(new Date(n * 86400000).getUTCDay());
const numToDay = (n) => {
  const d = new Date(n * 86400000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
};
const live = () => state.habits.filter((h) => !h.archived);
const repsOf = (h, d) => (typeof h.log[d] === 'number' ? h.log[d] : 0);
const createdDay = (h) => fmt(new Date(h.createdAt));
const appliesOn = (h, d) => dayNum(d) >= dayNum(createdDay(h));

function weekCount(h, date) {
  const ws = startOfWeek(date);
  let c = 0;
  for (let i = 0; i < 7; i++) {
    const d = fmt(addDays(ws, i));
    if (isCredited(h, d) && h.log[d] !== 'skip') c++;
  }
  return c;
}

function streakEnding(h, endStr, lenient) {
  let d = parseDay(endStr);
  let n = 0;
  let first = true;
  for (let i = 0; i < 4000; i++) {
    const ds = fmt(d);
    if (isCredited(h, ds)) {
      if (h.log[ds] !== 'skip') n++;
    } else if (isScheduled(h, ds)) {
      if (!(first && lenient)) break;
    }
    first = false;
    d = addDays(d, -1);
  }
  return n;
}

function dailyStreak(h) {
  return streakEnding(h, todayStr(), true);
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
  const keys = Object.keys(h.log);
  if (!keys.length) return 0;
  const startN = Math.min(dayNum(createdDay(h)), ...keys.map(dayNum));
  const endN = dayNum(todayStr());
  let best = 0;
  let run = 0;
  for (let n = startN; n <= endN; n++) {
    const ds = numToDay(n);
    if (isCredited(h, ds)) {
      if (h.log[ds] !== 'skip') run++;
      if (run > best) best = run;
    } else if (schedOnNum(h, n) && n !== endN) run = 0;
  }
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
  if (h.archived || h.type === 'break' || h.log[t] === 'skip') return false;
  if (h.type === 'weekly') return isCredited(h, t) || weekCount(h, parseDay(t)) < h.weeklyGoal;
  return isScheduled(h, t) || isCredited(h, t);
}

function dayCount(h, d) {
  if (h.type === 'break' || !appliesOn(h, d) || h.log[d] === 'skip') return null;
  const done = isCredited(h, d);
  if (h.type === 'weekly') return done ? { n: 1, c: 1 } : null;
  if (isScheduled(h, d) || done) return { n: 1, c: done ? 1 : 0 };
  return null;
}

function dayRatio(d) {
  let n = 0;
  let c = 0;
  state.habits.forEach((h) => {
    if (h.archived) return;
    const r = dayCount(h, d);
    if (r) {
      n += r.n;
      c += r.c;
    }
  });
  return n ? c / n : 0;
}

function xpNow() {
  return Math.max(0, state.profile.bonusXp + XP_REP * repsTotal(state.habits));
}

function coinsNow() {
  return Math.max(0, state.profile.bonusCoins + COIN_REP * repsTotal(state.habits) - state.profile.spent);
}

function levelInfo() {
  const xp = xpNow();
  const level = Math.floor(xp / XP_PER_LEVEL) + 1;
  const into = xp % XP_PER_LEVEL;
  return { level, xp, into, next: XP_PER_LEVEL, pct: Math.round((into / XP_PER_LEVEL) * 100) };
}

const viewDate = () => (ui.day && ui.day < todayStr() ? ui.day : todayStr());

function setLog(h, d, val) {
  const now = Date.now();
  if (d < createdDay(h)) h.createdAt = new Date(d + 'T12:00:00').toISOString();
  if (val === undefined || val === null) delete h.log[d];
  else h.log[d] = val;
  h.logTs[d] = now;
  h.updatedAt = now;
}

function setNote(h, d, text) {
  const now = Date.now();
  if (!text) delete h.notes[d];
  else h.notes[d] = text;
  h.notesTs[d] = now;
  h.updatedAt = now;
}

function setCfg(h) {
  h.cfgTs = Date.now();
  h.updatedAt = h.cfgTs;
}

function setShield(h, n) {
  h.shieldBank = Math.max(0, n);
  h.shieldTs = Date.now();
  h.updatedAt = h.shieldTs;
}

function commit(h) {
  if (h) h.updatedAt = Date.now();
  touch();
}

function toggleDay(h, d) {
  const v = h.log[d];
  let on = false;
  if (h.type === 'break') {
    if (v) setLog(h, d, null);
    else setLog(h, d, true);
  } else if (h.type === 'multi') {
    if (isCredited(h, d) && v !== 'skip') setLog(h, d, null);
    else {
      setLog(h, d, h.dailyTarget);
      on = true;
    }
  } else if (v === true) setLog(h, d, null);
  else {
    setLog(h, d, true);
    on = true;
  }
  commit(h);
  return { on, prev: v };
}

function adjustReps(h, dir, d) {
  d = d || todayStr();
  const prev = h.log[d];
  const cur = repsOf(h, d);
  const next = Math.max(0, cur + dir);
  if (next === cur) return { on: false, reached: false, prev, changed: false };
  if (next === 0) setLog(h, d, null);
  else setLog(h, d, next);
  commit(h);
  return { on: dir > 0, reached: dir > 0 && next >= h.dailyTarget && cur < h.dailyTarget, prev, changed: true };
}

function skipDay(h, d) {
  const prev = h.log[d];
  if (prev === 'skip') setLog(h, d, null);
  else setLog(h, d, 'skip');
  commit(h);
  return { prev };
}

function undoLog(h, d, prev) {
  setLog(h, d, prev === undefined ? null : prev);
  commit(h);
}

function buyItem(item, h) {
  if (coinsNow() < item.cost) return 'coins';
  if (item.effect === 'freeze') {
    const t = todayStr();
    if (h.log[t]) return 'logged';
    setLog(h, t, 'shield');
  } else setShield(h, h.shieldBank + item.amount);
  state.profile.spent += item.cost;
  state.profile.updatedAt = Date.now();
  commit(h);
  return 'ok';
}

function sortHabits() {
  state.habits.sort(habitSort);
}

function deleteHabit(id) {
  const h = state.habits.find((x) => x.id === id);
  const copy = h ? JSON.parse(JSON.stringify(h)) : null;
  state.habits = state.habits.filter((x) => x.id !== id);
  state.deleted[id] = Date.now();
  touch();
  return copy;
}

function restoreHabit(copy) {
  const now = Date.now();
  const h = normHabit(copy);
  h.updatedAt = now;
  h.cfgTs = now;
  delete state.deleted[h.id];
  state.habits.push(h);
  sortHabits();
  touch();
}

function archiveHabit(h, flag) {
  h.archived = flag;
  setCfg(h);
  commit(h);
}

function nextOrder() {
  return Math.max(-1, ...state.habits.map((h) => h.order)) + 1;
}

function moveHabit(id, dir, groupIds) {
  const gi = groupIds.indexOf(id);
  const nj = gi + dir;
  if (gi < 0 || nj < 0 || nj >= groupIds.length) return false;
  const orders = state.habits.map((h) => h.order);
  if (new Set(orders).size !== orders.length) {
    state.habits.forEach((h, i) => {
      if (h.order !== i) {
        h.order = i;
        setCfg(h);
      }
    });
  }
  const a = state.habits.find((h) => h.id === id);
  const b = state.habits.find((h) => h.id === groupIds[nj]);
  const t = a.order;
  a.order = b.order;
  b.order = t;
  setCfg(a);
  setCfg(b);
  sortHabits();
  touch();
  return true;
}

function addTemplate(t) {
  let order = nextOrder();
  const now = Date.now();
  t.habits.forEach((x) => {
    const h = normHabit({ ...x, id: uid(), createdAt: new Date().toISOString(), order: order++ });
    h.updatedAt = now;
    h.cfgTs = now;
    h.shieldTs = now;
    state.habits.push(h);
  });
  sortHabits();
  touch();
  return t.habits.length;
}

function milestoneFor(h) {
  const list = h.type === 'weekly' ? WEEK_MILESTONES : MILESTONES;
  const s = streakOf(h);
  let hit = 0;
  list.forEach((m) => {
    if (s >= m && !h.milestones.includes(m)) hit = m;
  });
  return hit;
}

function findMilestone() {
  for (const h of state.habits) {
    if (h.archived) continue;
    const m = milestoneFor(h);
    if (m) return { h, m };
  }
  return null;
}

function markMilestone(h, m) {
  const list = h.type === 'weekly' ? WEEK_MILESTONES : MILESTONES;
  list.forEach((x) => {
    if (x <= m && !h.milestones.includes(x)) h.milestones.push(x);
  });
  h.milestones.sort((a, b) => a - b);
  commit(h);
}

const weekKey = () => fmt(startOfWeek(new Date()));

function weekStats() {
  const liveHabits = state.habits.filter((h) => !h.archived);
  const tally = (offset) => {
    const per = new Map();
    let n = 0;
    let c = 0;
    for (let i = 0; i < 7; i++) {
      const ds = fmt(addDays(new Date(), -(offset + i)));
      liveHabits.forEach((h) => {
        const r = dayCount(h, ds);
        if (!r) return;
        n += r.n;
        c += r.c;
        const p = per.get(h.id) || { h, n: 0, c: 0 };
        p.n += r.n;
        p.c += r.c;
        per.set(h.id, p);
      });
    }
    return { n, c, per };
  };
  const cur = tally(0);
  const prev = tally(7);
  const rows = [...cur.per.values()]
    .filter((p) => p.n > 0)
    .map((p) => ({ h: p.h, pct: Math.round((p.c / p.n) * 100), c: p.c, n: p.n }))
    .sort((a, b) => b.pct - a.pct || b.c - a.c);
  const worst = rows.length > 1 ? rows[rows.length - 1] : null;
  let notes = 0;
  for (let i = 0; i < 7; i++) {
    const ds = fmt(addDays(new Date(), -i));
    state.habits.forEach((h) => {
      if (h.notes[ds]) notes++;
    });
  }
  const top = [...liveHabits].map((h) => ({ h, s: streakOf(h) })).sort((a, b) => b.s - a.s)[0] || null;
  return {
    pct: cur.n ? Math.round((cur.c / cur.n) * 100) : 0,
    prevPct: prev.n ? Math.round((prev.c / prev.n) * 100) : null,
    done: cur.c,
    total: cur.n,
    best: rows[0] || null,
    worst: worst && worst.pct < 100 ? worst : null,
    notes,
    top: top && top.s > 0 ? top : null
  };
}

function badgeList() {
  const reps = repsTotal(state.habits);
  let best = 0;
  let shielded = false;
  state.habits.forEach((h) => {
    best = Math.max(best, h.type === 'break' ? breakStreak(h) : h.type === 'weekly' ? 0 : bestStreak(h));
    if (Object.keys(h.log).some((d) => h.log[d] === 'shield')) shielded = true;
  });
  const notes = state.habits.reduce((n, h) => n + Object.keys(h.notes).filter((d) => h.notes[d]).length, 0);
  let perfect = false;
  for (let i = 1; i < 365 && !perfect; i++) {
    const ds = fmt(addDays(new Date(), -i));
    let n = 0;
    let c = 0;
    state.habits.forEach((h) => {
      if (h.archived) return;
      const r = dayCount(h, ds);
      if (r) {
        n += r.n;
        c += r.c;
      }
    });
    if (n >= 2 && c === n) perfect = true;
  }
  const lv = levelInfo().level;
  return [
    { id: 'first', name: 'First step', desc: 'Complete a habit', on: reps >= 1, icon: 'check' },
    { id: 'week', name: 'Week strong', desc: '7 day streak', on: best >= 7, icon: 'flame' },
    { id: 'month', name: 'Month master', desc: '30 day streak', on: best >= 30, icon: 'flame' },
    { id: 'century', name: 'Centurion', desc: '100 day streak', on: best >= 100, icon: 'trophy' },
    { id: 'r50', name: 'Fifty strong', desc: '50 completions', on: reps >= 50, icon: 'spark' },
    { id: 'r250', name: 'Quarter thousand', desc: '250 completions', on: reps >= 250, icon: 'spark' },
    { id: 'perfect', name: 'Perfect day', desc: 'Finish every habit in a day', on: perfect, icon: 'award' },
    { id: 'writer', name: 'Reflective', desc: 'Write 10 notes', on: notes >= 10, icon: 'book' },
    { id: 'shield', name: 'Safety net', desc: 'Have a shield save a day', on: shielded, icon: 'shield' },
    { id: 'lv5', name: 'Level 5', desc: 'Reach level 5', on: lv >= 5, icon: 'trophy' }
  ];
}

const quickNoteOn = () => {
  try {
    return localStorage.getItem(K_QN) === '1';
  } catch (e) {
    return false;
  }
};

function updateBadge() {
  if (!('setAppBadge' in navigator)) return;
  const t = todayStr();
  const n = state.habits.filter((h) => countsToday(h, t) && !isCredited(h, t)).length;
  try {
    const p = n > 0 ? navigator.setAppBadge(n) : navigator.clearAppBadge();
    if (p && p.catch) p.catch(() => {});
  } catch (e) {}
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
    h.cfgTs = now;
    h.shieldTs = now;
    Object.keys(h.logTs).forEach((k) => {
      h.logTs[k] = now;
    });
    Object.keys(h.notesTs).forEach((k) => {
      h.notesTs[k] = now;
    });
    return h;
  });
  habits.forEach((h) => {
    delete state.deleted[h.id];
  });
  const merged = mergeData(snapshot(), { habits, deleted: {}, profile: {}, reviews: incoming.reviews });
  state.habits = merged.habits;
  state.reviews = merged.reviews;
  touch();
  return habits.length;
}

function alertDone(h, idx, t) {
  if (isCredited(h, t)) return true;
  if (h.type === 'weekly' && weekCount(h, new Date()) >= h.weeklyGoal) return true;
  if (h.type === 'multi') {
    const n = h.reminder.times.length;
    return repsOf(h, t) >= Math.ceil(((idx + 1) * h.dailyTarget) / n);
  }
  return false;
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
  const due = [];
  state.habits.forEach((h) => {
    if (h.archived || !h.reminder.enabled || h.type === 'break') return;
    if (h.type !== 'weekly' && !isScheduled(h, t)) return;
    h.reminder.times.forEach((tm, idx) => {
      const key = h.id + '@' + tm;
      if (sent.ids.includes(key) || alertDone(h, idx, t)) return;
      const [hh, mm] = tm.split(':').map(Number);
      const diff = mins - (hh * 60 + mm);
      if (diff >= 0 && diff < 30) {
        sent.ids.push(key);
        if (!due.includes(h)) due.push(h);
      }
    });
  });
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
  const reminders = [];
  const doneIds = [];
  state.habits.forEach((h) => {
    if (h.archived || !h.reminder.enabled || h.type === 'break') return;
    const days = h.type === 'weekly' ? ALLDAYS : h.days;
    h.reminder.times.forEach((tm, idx) => {
      const id = h.id + '@' + tm;
      reminders.push({ id, name: h.name, emoji: h.emoji, time: tm, days });
      if (alertDone(h, idx, t)) doneIds.push(id);
    });
  });
  const remaining = state.habits.filter((h) => countsToday(h, t) && !isCredited(h, t)).length;
  return {
    subscription: sub.toJSON(),
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    date: t,
    doneIds,
    reminders,
    remaining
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
  authError: '',
  reorder: false
};
let undoFn = null;
ui.day = null;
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
  const coins = coinsNow();
  const u = state.meta.user;
  const side = $('#side');
  if (side) {
    side.innerHTML = `
      <div class="brand"><svg><use href="#logo"/></svg><span>Trailmark</span></div>
      ${NAV.map((n) => `<button class="nav-btn ${ui.view === n.v ? 'active' : ''}" data-act="nav" data-v="${n.v}">${ic(n.i)}<span>${n.l}</span></button>`).join('')}
      <div class="section-title" style="margin:18px 8px 6px"><span class="eyebrow">Habits</span><button class="btn-icon" style="width:30px;height:30px;border-radius:10px" data-act="add" aria-label="Add habit">${ic('plus', 'sm')}</button></div>
      <div class="side-list">
        ${live().length ? live().map((h) => `<button class="side-habit ${ui.view === 'habit' && ui.activeId === h.id ? 'active' : ''}" data-act="open" data-id="${esc(h.id)}"><span>${esc(h.emoji)}</span><span>${esc(h.name)}</span></button>`).join('') : '<div class="small muted" style="padding:6px 12px">No habits yet</div>'}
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
    <p>Small daily actions compound. Start from a template or build your own.</p>
    <div class="tpl-list">${TEMPLATES.map((t) => `<button class="tpl" data-act="tpl-add" data-id="${t.id}"><span class="tpl-e">${t.emoji}</span><span class="grow"><b>${esc(t.name)}</b><small>${esc(t.desc)}</small></span>${ic('plus', 'sm')}</button>`).join('')}</div>
    <button class="btn gold" data-act="add">${ic('plus')} New habit</button>
  </div>`;
}

function daysLabel(h) {
  if (h.type === 'weekly' || h.type === 'break' || h.days.length === 7) return '';
  if (h.days.join() === '1,2,3,4,5') return 'Weekdays';
  if (h.days.join() === '0,6') return 'Weekends';
  return h.days.map((d) => DOW[d]).join(' ');
}

function habitMeta(h) {
  const t = viewDate();
  if (h.type === 'break') {
    const n = breakStreak(h);
    return `<span class="streak">${ic('shield', 'sm')}${n} day${n === 1 ? '' : 's'} clean</span>`;
  }
  const s = streakOf(h);
  const noted = h.notes[t] ? `<span class="noted" title="Note today">${ic('book', 'sm')}</span>` : '';
  let extra = TYPES[h.type].label;
  if (h.log[t] === 'skip') extra = t === todayStr() ? 'Skipped today' : 'Skipped';
  else if (h.type === 'multi') extra = `${repsOf(h, t)}/${h.dailyTarget} ${t === todayStr() ? 'today' : 'that day'}`;
  else if (h.type === 'weekly') extra = `${weekCount(h, parseDay(t))}/${h.weeklyGoal} ${t === todayStr() ? 'this week' : 'that week'}`;
  else if (daysLabel(h)) extra = daysLabel(h);
  return `<span class="streak">${ic('flame', 'sm')}${s}${h.type === 'weekly' ? ' wk' : ' d'}</span><i class="sep"></i><span>${esc(extra)}</span>${noted}`;
}

function habitAction(h) {
  const t = viewDate();
  const id = esc(h.id);
  if (h.log[t] === 'skip') {
    return `<button class="check skip" data-act="skip" data-id="${id}" aria-label="Undo skip">${ic('skip')}</button>`;
  }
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

function habitCard(h, grp, rest) {
  const t = viewDate();
  const skipped = h.log[t] === 'skip';
  const done = h.type === 'break' ? !h.log[t] : isCredited(h, t) && !skipped;
  let mv = '';
  if (ui.reorder && grp && grp.length > 1) {
    const g = esc(grp.join('|'));
    const i = grp.indexOf(h.id);
    mv = `<span class="mv"><button data-act="mv" data-id="${esc(h.id)}" data-dir="-1" data-grp="${g}" aria-label="Move up"${i === 0 ? ' disabled' : ''}>${ic('up', 'sm')}</button><button data-act="mv" data-id="${esc(h.id)}" data-dir="1" data-grp="${g}" aria-label="Move down"${i === grp.length - 1 ? ' disabled' : ''}>${ic('down', 'sm')}</button></span>`;
  }
  return `<article class="habit ${done && h.type !== 'break' ? 'is-done' : ''} ${skipped ? 'is-skip' : ''} ${rest ? 'is-rest' : ''} ${ui.flashId === h.id ? 'flash' : ''}" style="--c:${h.color}">
    <button class="habit-main" data-act="open" data-id="${esc(h.id)}">
      <span class="tile">${esc(h.emoji)}</span>
      <span class="habit-text"><span class="habit-name">${esc(h.name)}</span><span class="habit-meta">${habitMeta(h)}</span></span>
    </button>
    ${ui.reorder ? mv : habitAction(h)}
  </article>`;
}

function habitGroup(label, list) {
  if (!list.length) return '';
  const ids = list.map((h) => h.id);
  return `<div class="section-title"><span class="eyebrow">${esc(label)}</span></div><div class="list cols">${list.map((h) => habitCard(h, ids, false)).join('')}</div>`;
}

function viewToday() {
  const act = live();
  if (!act.length) return state.habits.length ? archivedOnly() : emptyState();
  const t = viewDate();
  const isToday = t === todayStr();
  let total = 0;
  let done = 0;
  act.forEach((h) => {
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
    const ds = fmt(d);
    const r = Math.round(dayRatio(ds) * 100);
    week.push(`<button class="wk ${i === 0 ? 'today' : ''} ${ds === t ? 'sel' : ''}" data-act="day-set" data-d="${ds}" aria-label="${ds}"><span>${DOW[d.getDay()].charAt(0)}</span><div class="wk-ring" style="--p:${r}"><span>${d.getDate()}</span></div></button>`);
  }
  const isRest = (h) => h.type !== 'break' && h.log[t] !== 'skip' && !countsToday(h, t) && !isCredited(h, t);
  const regular = act.filter((h) => h.type !== 'break' && !isRest(h));
  const rest = act.filter((h) => h.type !== 'break' && isRest(h));
  const quits = act.filter((h) => h.type === 'break');
  const hasSlots = act.some((h) => h.slot !== 'any');
  let groups = '';
  if (hasSlots) {
    ['morning', 'afternoon', 'evening', 'any'].forEach((k) => {
      groups += habitGroup(SLOTS[k], regular.filter((h) => h.slot === k));
    });
  } else groups = habitGroup('Habits', regular);
  const restHtml = rest.length
    ? `<div class="section-title"><span class="eyebrow">Off today</span></div><div class="list cols">${rest.map((h) => habitCard(h, null, true)).join('')}</div>`
    : '';
  const recentNotes = allNotes().slice(0, 3);
  const msg = total === 0 ? 'Nothing scheduled' : done === total ? 'All done for today' : `${done} of ${total} complete`;
  const ws = weekStats();
  const dow = new Date().getDay();
  return `
    <div class="page-head">
      <div class="daynav">
        <button class="btn-icon" data-act="day-shift" data-dir="-1" aria-label="Previous day">${ic('left')}</button>
        <button class="daynav-label" data-act="day-today">${esc(parseDay(t).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }))}${isToday ? '' : '<small>Tap for today</small>'}</button>
        <button class="btn-icon" data-act="day-shift" data-dir="1" aria-label="Next day"${isToday ? ' disabled' : ''}>${ic('right')}</button>
      </div>
      <h1 style="margin-top:10px">${isToday ? greeting() + (name ? ', ' + esc(name) : '') : esc(dayWord(t))}</h1>
    </div>
    <div class="today-grid">
    <div class="today-rail stack">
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
      <button class="card pad review-card ${dow === 0 || dow === 1 ? 'hot' : ''}" data-act="review">${ic('chart')}<span class="grow"><b>Weekly review</b><small>${ws.total ? ws.pct + '% of this week done' : 'Look back on your week'}</small></span>${ic('right')}</button>
    </div>
    <div class="today-main">
    <div class="row between" style="margin-top:22px"><span></span><button class="link small" data-act="reorder">${ui.reorder ? 'Done' : 'Reorder'}</button></div>
    ${groups}
    ${habitGroup('Quitting', quits)}
    ${restHtml}
    ${!ui.reorder && recentNotes.length ? `<div class="section-title"><span class="eyebrow">Recent notes</span><button class="link small" data-act="nav" data-v="journal">See all</button></div><div class="list">${recentNotes.map((n) => noteCard(n, '')).join('')}</div>` : ''}
    </div>
    </div>`;
}

function dayWord(ds) {
  const diff = dayNum(todayStr()) - dayNum(ds);
  if (diff === 1) return 'Yesterday';
  if (diff < 7) return diff + ' days ago';
  return 'Catching up';
}

function archivedOnly() {
  return `<div class="empty card">
    <div class="halo">${ic('archive', 'xl')}</div>
    <h2>All habits are archived</h2>
    <p>Restore one from your archive or start something new.</p>
    <button class="btn" data-act="archived">${ic('archive')} Open archive</button>
    <button class="btn gold" data-act="add">${ic('plus')} New habit</button>
  </div>`;
}

function monthTitle(d) {
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function dayStatus(h, d) {
  const v = h.log[d];
  if (h.type === 'break') return v ? { k: 'slip', t: 'Slipped', c: 'rose' } : { k: 'clean', t: 'Clean', c: 'ok' };
  if (v === 'shield') return { k: 'shield', t: 'Shielded', c: 'sky' };
  if (v === 'skip') return { k: 'skip', t: 'Skipped', c: '' };
  if (isCredited(h, d)) return { k: 'done', t: h.type === 'multi' ? `${repsOf(h, d)}/${h.dailyTarget}` : 'Done', c: 'ok' };
  if (h.type === 'multi' && repsOf(h, d) > 0) return { k: 'part', t: `${repsOf(h, d)}/${h.dailyTarget}`, c: '' };
  if (h.type !== 'weekly' && !isScheduled(h, d)) return { k: 'rest', t: 'Rest day', c: '' };
  return { k: 'none', t: 'Missed', c: '' };
}

function heatmapHtml(h) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const created = startOfWeek(parseDay(createdDay(h)));
  const span = Math.round((startOfWeek(today) - created) / (7 * 86400000)) + 1;
  const W = clamp(span, 12, 53);
  const start = addDays(startOfWeek(today), -(W - 1) * 7);
  const t = todayStr();
  let cells = '';
  let months = '';
  let lastM = -1;
  for (let w = 0; w < W; w++) {
    const ws = addDays(start, w * 7);
    if (ws.getMonth() !== lastM && ws.getDate() <= 7) {
      lastM = ws.getMonth();
      months += `<span style="grid-column:${w + 1}">${ws.toLocaleDateString('en-US', { month: 'short' })}</span>`;
    }
    for (let i = 0; i < 7; i++) {
      const d = addDays(ws, i);
      const ds = fmt(d);
      if (ds > t) {
        cells += '<i class="hy-x"></i>';
        continue;
      }
      if (!appliesOn(h, ds)) {
        cells += '<i class="hy-n"></i>';
        continue;
      }
      const s = dayStatus(h, ds);
      cells += `<i class="hy-${s.k}" title="${ds}"></i>`;
    }
  }
  return `<div class="hy-wrap" style="--c:${h.color}"><div class="hy-months" style="grid-template-columns:repeat(${W},var(--hs,12px))">${months}</div><div class="hy">${cells}</div></div>`;
}

function viewCalendar() {
  if (!live().length) return state.habits.length ? archivedOnly() : emptyState();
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
    cells += `<button class="cell heat-${lvl} ${ds === t ? 'is-today' : ''} ${ds === (ui.calSel || (window.matchMedia('(min-width: 1000px)').matches ? t : '')) ? 'sel' : ''} ${ds > t ? 'future' : ''}" data-act="cal-day" data-d="${ds}" aria-label="${ds}">${d}</button>`;
  }
  let detail = '';
  const selDay = ui.calSel || (window.matchMedia('(min-width: 1000px)').matches ? t : '');
  if (selDay) {
    const rows = live()
      .filter((h) => appliesOn(h, selDay))
      .map((h) => {
        const s = dayStatus(h, selDay);
        return `<div class="day-row" style="--c:${h.color}"><span class="tile" style="width:36px;height:36px;font-size:18px;border-radius:12px">${esc(h.emoji)}</span><span class="habit-name">${esc(h.name)}</span><span class="st ${s.c}">${esc(s.t)}</span>${h.notes[selDay] ? `<p class="day-note">${esc(h.notes[selDay])}</p>` : ''}</div>`;
      })
      .join('');
    detail = `<div class="row between"><div class="eyebrow">${esc(parseDay(selDay).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }))}</div>${selDay <= t ? `<button class="btn sm" data-act="cal-goto" data-d="${selDay}">Open day</button>` : ''}</div><div class="day-list">${rows || '<div class="small muted">No habits existed on this day.</div>'}</div>`;
  }
  return `
    <div class="page-head"><h1>Calendar</h1><p>Every day you showed up, at a glance.</p></div>
    <div class="cal-layout">
    <section class="card pad cal-card">
      <div class="cal-head">
        <button class="btn-icon" data-act="cal-prev" aria-label="Previous month">${ic('left')}</button>
        <h3>${esc(monthTitle(ui.cal))}</h3>
        <button class="btn-icon" data-act="cal-next" aria-label="Next month">${ic('right')}</button>
      </div>
      <div class="dow">${DOW.map((x) => `<span>${x.charAt(0)}</span>`).join('')}</div>
      <div class="grid7">${cells}</div>
      <div class="legend"><span>Less</span><i></i><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i><span>More</span></div>
    </section>
    <section class="card pad cal-detail">${detail || '<div class="small muted">Select a day to see its habits.</div>'}</section>
    </div>`;
}

function viewShop() {
  const items = SHOP.map((it) => {
    const can = coinsNow() >= it.cost;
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
      <div><div class="eyebrow">Balance</div><div class="balance">${ic('coin')}<span class="num">${coinsNow()}</span></div></div>
      <div class="small muted" style="max-width:190px;text-align:right">Earn ${COIN_REP} coins and ${XP_REP} XP for every completion.</div>
    </section>
    <div class="shop-grid">${items}</div>`;
}

function viewStats() {
  const lv = levelInfo();
  const badges = badgeList();
  const regular = live().filter((h) => h.type !== 'break');
  const wins = regular.reduce((n, h) => n + totalWins(h), 0);
  const best = live().reduce((n, h) => Math.max(n, h.type === 'weekly' ? 0 : streakOf(h)), 0);
  let num = 0;
  let den = 0;
  for (let i = 0; i < 30; i++) {
    const d = fmt(addDays(new Date(), -i));
    regular.forEach((h) => {
      if (h.type === 'weekly') return;
      const r = dayCount(h, d);
      if (!r) return;
      den += r.n;
      num += r.c;
    });
  }
  const rate = den ? Math.round((num / den) * 100) : 0;
  const counts = [];
  for (let i = 6; i >= 0; i--) {
    const d = addDays(new Date(), -i);
    const ds = fmt(d);
    counts.push({ l: DOW[d.getDay()].charAt(0), n: regular.filter((h) => appliesOn(h, ds) && isWin(h, ds)).length });
  }
  const max = Math.max(1, ...counts.map((c) => c.n));
  const bars = counts
    .map((c) => `<div class="bar-col"><em>${c.n}</em><i class="${c.n ? '' : 'zero'}" style="height:${Math.max(4, Math.round((c.n / max) * 80))}px"></i><span>${c.l}</span></div>`)
    .join('');
  const ranked = live()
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
    <div class="stack stats-stack">
      <section class="card lvl-card">
        <div class="badge">${ic('trophy', 'lg')}</div>
        <h2>Level ${lv.level}</h2>
        <div class="small muted num">${lv.xp} XP total · ${lv.next - lv.into} to next level</div>
        <div class="bar-line"><i style="width:${lv.pct}%"></i></div>
      </section>
      <div class="tiles">
        <div class="card tile-stat"><b class="num">${wins}</b><span>Total wins</span></div>
        <div class="card tile-stat"><b class="num">${live().length}</b><span>Habits</span></div>
        <div class="card tile-stat"><b class="num">${best}</b><span>Best live streak</span></div>
        <div class="card tile-stat"><b class="num">${rate}%</b><span>30 day rate</span></div>
      </div>
      <section class="card pad s-bars"><div class="eyebrow">Last 7 days</div><div class="bars">${bars}</div></section>
      <section class="card pad s-badges"><div class="row between"><span class="eyebrow">Badges</span><span class="small muted num">${badges.filter((b) => b.on).length}/${badges.length}</span></div><div class="badges">${badges.map((b) => `<div class="bdg ${b.on ? 'on' : ''}" title="${esc(b.desc)}"><span>${ic(b.icon)}</span><b>${esc(b.name)}</b><small>${esc(b.desc)}</small></div>`).join('')}</div></section>
      <button class="card pad row between s-review" style="width:100%;text-align:left" data-act="review"><span class="row">${ic('chart')}<b>Weekly review</b></span>${ic('right')}</button>
      <button class="card pad row between s-shop" style="width:100%;text-align:left" data-act="nav" data-v="shop"><span class="row">${ic('bag')}<b>Spend coins in the Shop</b></span>${ic('right')}</button>
      ${live().length ? `<section class="card pad s-top"><div class="eyebrow">Top streaks</div><div class="rank">${rank}</div></section>` : ''}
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
  const skipOn = h.log[t] === 'skip';
  const skipBtn = h.type === 'break' || h.archived ? '' : `<button class="btn sm" data-act="skip" data-id="${id}">${ic('skip', 'sm')} ${skipOn ? 'Undo skip' : 'Skip today'}</button>`;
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
    <div class="stack habit-stack">
      <section class="card detail-hero" style="--c:${h.color}">
        <span class="tile big">${esc(h.emoji)}</span>
        <h1>${esc(h.name)}</h1>
        <span class="pill">${esc(TYPES[h.type].label)}${daysLabel(h) ? ' · ' + esc(daysLabel(h)) : ''}${h.slot !== 'any' ? ' · ' + esc(SLOTS[h.slot]) : ''}</span>
        <div class="big-action ${ui.flashId === h.id ? 'flash' : ''}">${action}<div class="muted" style="font-weight:700">${esc(label)}</div>${skipBtn}</div>
      </section>
      ${h.archived ? `<section class="card pad row between">${ic('archive')}<span class="grow"><b>Archived</b><div class="small muted">Hidden from Today. History is kept.</div></span><button class="btn gold sm" data-act="unarchive" data-id="${id}">Restore</button></section>` : ''}
      <div class="stats3">
        <div class="card stat">${ic('flame')}<b class="num">${streak}</b><span>${unit}</span></div>
        <div class="card stat">${ic('shield')}<b class="num">${h.type === 'break' ? '–' : h.shieldBank}</b><span>Shields</span></div>
        <div class="card stat">${ic(third.i)}<b class="num">${third.v}</b><span>${third.l}</span></div>
      </div>
      <section class="card pad h-mastery">
        <div class="row between"><span class="eyebrow">Mastery goal</span><span class="small muted num">${wins}/${h.goal}</span></div>
        <div class="bar-line" style="margin-top:10px;height:8px"><i style="width:${goalPct}%"></i></div>
      </section>
      <section class="card pad h-activity">
        <div class="row between"><span class="eyebrow">Activity</span><span class="small muted num">${totalWins(h)} wins</span></div>
        ${heatmapHtml(h)}
      </section>
      ${h.type === 'break' ? '' : `<section class="card pad h-miles"><div class="eyebrow">Milestones</div><div class="miles">${(h.type === 'weekly' ? WEEK_MILESTONES : MILESTONES).map((m) => `<span class="mile ${h.milestones.includes(m) ? 'on' : ''}">${ic('trophy', 'sm')}${m}${h.type === 'weekly' ? ' wk' : ' d'}</span>`).join('')}</div></section>`}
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
  updateBadge();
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

function timeRowsHtml() {
  const multi = form.type === 'multi';
  const list = multi ? form.times : [form.times[0]];
  return (
    list
      .map(
        (tm, i) =>
          `<div class="time-row"><input class="input fTime" type="time" value="${esc(tm)}">${multi && list.length > 1 ? `<button type="button" class="btn-icon" data-act="time-del" data-i="${i}" aria-label="Remove time">${ic('x', 'sm')}</button>` : ''}</div>`
      )
      .join('') + (multi && list.length < 8 ? `<button type="button" class="btn sm" data-act="time-add" style="margin-top:10px">${ic('plus', 'sm')} Add another time</button>` : '')
  );
}

function drawRem() {
  const el = $('#fRemBox');
  if (!el || !form) return;
  el.innerHTML = form.reminder ? `<div id="fTimes" style="margin-top:12px">${timeRowsHtml()}</div>${form.type === 'multi' ? `<div class="small muted" style="margin-top:8px">Reminders stop once you are on pace for today's target.</div>` : ''}` : '';
}

function readTimes() {
  const vals = $$('.fTime').map((i) => i.value).filter((v) => /^\d\d:\d\d$/.test(v));
  if (form) form.times = vals.length ? vals : form.times;
}

function drawDays() {
  const el = $('#fDays');
  if (!el || !form) return;
  const show = form.type === 'daily' || form.type === 'multi';
  el.hidden = !show;
  if (!show) return;
  el.innerHTML = `<label>Repeat on</label><div class="dayrow">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<button type="button" class="daychip ${form.days.includes(d) ? 'sel' : ''}" data-act="pick-day" data-v="${d}">${DOW[d].charAt(0)}<small>${DOW[d]}</small></button>`).join('')}</div>`;
}

function openEditor(id) {
  const h = id ? getHabit(id) : null;
  form = {
    id: h ? h.id : null,
    emoji: h ? h.emoji : EMOJIS[0],
    color: h ? h.color : COLORS[0],
    type: h ? h.type : 'daily',
    reminder: h ? h.reminder.enabled : false,
    days: h ? h.days.slice() : ALLDAYS.slice(),
    slot: h ? h.slot : 'any',
    times: h ? h.reminder.times.slice() : ['09:00']
  };
  const body = `
    <div class="sheet-head"><h2>${h ? 'Edit habit' : 'New habit'}</h2><button class="btn-icon" data-act="close-sheet" aria-label="Close">${ic('x')}</button></div>
    <div class="field"><label for="fName">Name</label><input id="fName" class="input" maxlength="40" placeholder="Read ten pages" value="${esc(h ? h.name : '')}" autocomplete="off"></div>
    <div class="field"><label>Icon</label><div class="emoji-grid" id="fEmoji">${EMOJIS.map((e) => `<button type="button" class="emoji-btn ${e === form.emoji ? 'sel' : ''}" data-act="pick-emoji" data-v="${e}">${e}</button>`).join('')}</div></div>
    <div class="field"><label>Colour</label><div class="swatches" id="fColor">${COLORS.map((c) => `<button type="button" class="swatch ${c === form.color ? 'sel' : ''}" style="background:${c}" data-act="pick-color" data-v="${c}" aria-label="${c}"></button>`).join('')}</div></div>
    <div class="field"><label>Type</label><div class="seg types" id="fType">${Object.keys(TYPES).map((k) => `<button type="button" class="${k === form.type ? 'sel' : ''}" data-act="pick-type" data-v="${k}">${TYPES[k].label}<small>${TYPES[k].hint}</small></button>`).join('')}</div></div>
    <div id="fExtra"></div>
    <div class="field" id="fDays"></div>
    <div class="field"><label>Time of day</label><div class="seg slots" id="fSlot">${Object.keys(SLOTS).map((k) => `<button type="button" class="${k === form.slot ? 'sel' : ''}" data-act="pick-slot" data-v="${k}">${SLOTS[k]}</button>`).join('')}</div></div>
    <div class="field"><label for="fGoal">Mastery goal (days)</label><input id="fGoal" class="input" type="number" inputmode="numeric" min="1" max="3650" value="${h ? h.goal : 60}"></div>
    <div class="group" style="padding:14px 16px">
      <div class="row between"><div><b>Reminder</b><div class="small muted">${pushEnabled() ? 'Push notification at each time' : 'Notifies while the app is open'}</div></div><button type="button" id="fRem" class="switch" role="switch" aria-checked="${form.reminder}" data-act="toggle-rem" aria-label="Reminder"></button></div>
      <div id="fRemBox"></div>
    </div>
    <div class="row">
      ${h ? `<button class="btn" data-act="archive-habit" data-id="${esc(h.id)}" aria-label="Archive">${ic('archive')}</button><button class="btn danger" data-act="delete-habit" data-id="${esc(h.id)}" aria-label="Delete">${ic('trash')}</button>` : ''}
      <button class="btn gold grow" data-act="save-habit">Save habit</button>
    </div>`;
  openSheet('editor', body, () => {
    form = null;
  });
  drawExtra(h);
  drawDays();
  drawRem();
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
  const canLog = ds <= t;
  const skipped = h.log[ds] === 'skip';
  const body = `
    <div class="sheet-head"><h2>${esc(parseDay(ds).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }))}</h2><button class="btn-icon" data-act="close-sheet" aria-label="Close">${ic('x')}</button></div>
    <div class="group" style="padding:14px 16px">
      <div class="row between"><div><b>${esc(h.name)}</b><div class="small muted">Status: ${esc(s.t)}</div></div>
      ${canLog ? `<span class="row" style="gap:8px">${h.type === 'break' ? '' : `<button class="btn sm" data-act="day-skip" data-d="${ds}">${skipped ? 'Unskip' : 'Skip'}</button>`}<button class="btn sm" data-act="day-toggle" data-d="${ds}">${h.type === 'break' ? (h.log[ds] ? 'Undo slip' : 'Mark slip') : isCredited(h, ds) && !skipped ? 'Unmark' : 'Mark done'}</button></span>` : ''}</div>
    </div>
    <div class="field"><label for="fNote">Note</label><textarea id="fNote" class="textarea" maxlength="400" placeholder="How did it go?">${esc(h.notes[ds] || '')}</textarea></div>
    <div class="row">
      ${h.notes[ds] ? `<button class="btn danger" data-act="note-delete" data-d="${ds}" aria-label="Delete note">${ic('trash')}</button>` : ''}
      <button class="btn gold grow" data-act="note-save" data-d="${ds}">Save note</button>
    </div>`;
  openSheet('day', body);
}

function openQuickNote(h, ds) {
  const body = `
    <div class="sheet-head"><h2>${esc(h.emoji)} ${esc(h.name)} done</h2><button class="btn-icon" data-act="close-sheet" aria-label="Close">${ic('x')}</button></div>
    <div class="field"><label for="fQn">Quick note</label><textarea id="fQn" class="textarea" maxlength="400" placeholder="How did it feel?">${esc(h.notes[ds] || '')}</textarea></div>
    <div class="row"><button class="btn" data-act="close-sheet">Skip</button><button class="btn gold grow" data-act="qnote-save" data-id="${esc(h.id)}" data-d="${ds}">Save note</button></div>`;
  openSheet('qnote', body);
  setTimeout(() => {
    const el = $('#fQn');
    if (el) el.focus();
  }, 380);
}

function openMilestone(h, m) {
  const unit = h.type === 'weekly' ? 'week' : 'day';
  const body = `
    <div class="mile-pop" style="--c:${h.color}">
      <div class="mile-ring">${ic('trophy', 'xl')}</div>
      <h2>${m} ${unit} streak</h2>
      <p>${esc(h.emoji)} ${esc(h.name)} is now ${m} ${unit}s strong. Keep the chain going.</p>
      <button class="btn gold block" data-act="close-sheet">Keep going</button>
    </div>`;
  openSheet('milestone', body);
  haptic([20, 40, 20, 40, 30]);
  setTimeout(() => sparks(window.innerWidth / 2, window.innerHeight / 2.4, 60), 250);
}

function openReview() {
  const ws = weekStats();
  const wk = weekKey();
  const cur = state.reviews[wk] ? state.reviews[wk].text : '';
  const delta = ws.prevPct === null ? '' : ws.pct - ws.prevPct === 0 ? 'Same as last week' : (ws.pct > ws.prevPct ? '+' : '') + (ws.pct - ws.prevPct) + ' pts vs last week';
  const past = Object.keys(state.reviews)
    .filter((k) => k !== wk && state.reviews[k].text)
    .sort()
    .reverse()
    .slice(0, 3);
  const row = (label, r) => (r ? `<div class="rv-row" style="--c:${r.h.color}"><span class="tile" style="width:34px;height:34px;font-size:17px;border-radius:11px">${esc(r.h.emoji)}</span><span class="grow"><b>${esc(r.h.name)}</b><small>${label}</small></span><span class="num">${r.pct}%</span></div>` : '');
  const body = `
    <div class="sheet-head"><h2>Weekly review</h2><button class="btn-icon" data-act="close-sheet" aria-label="Close">${ic('x')}</button></div>
    <div class="rv-hero"><div class="ring">${ringSvg(ws.pct)}<div class="label num">${ws.pct}%</div></div><div class="grow"><b>${ws.done} of ${ws.total} completed</b><div class="small muted">${esc(delta || 'Your first full week')}</div></div></div>
    <div class="group" style="padding:6px 14px;margin-bottom:16px">
      ${row('Strongest habit', ws.best)}
      ${row('Needs attention', ws.worst)}
      ${ws.top ? `<div class="rv-row" style="--c:${ws.top.h.color}"><span class="tile" style="width:34px;height:34px;font-size:17px;border-radius:11px">${esc(ws.top.h.emoji)}</span><span class="grow"><b>${esc(ws.top.h.name)}</b><small>Longest live streak</small></span><span class="num">${ws.top.s}</span></div>` : ''}
      <div class="rv-row"><span class="tile" style="width:34px;height:34px;border-radius:11px">${ic('book', 'sm')}</span><span class="grow"><b>Notes written</b><small>This week</small></span><span class="num">${ws.notes}</span></div>
    </div>
    <div class="field"><label for="fRv">Reflection</label><textarea id="fRv" class="textarea" maxlength="1000" placeholder="What went well? What will you change next week?">${esc(cur)}</textarea></div>
    ${past.length ? `<div class="eyebrow group-title">Earlier</div>${past.map((k) => `<div class="rv-past"><small>Week of ${esc(parseDay(k).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }))}</small><p>${esc(state.reviews[k].text)}</p></div>`).join('')}` : ''}
    <button class="btn gold block" data-act="review-save">Save reflection</button>`;
  openSheet('review', body);
}

function openTemplates() {
  const body = `
    <div class="sheet-head"><h2>Starter templates</h2><button class="btn-icon" data-act="close-sheet" aria-label="Close">${ic('x')}</button></div>
    <p class="small muted" style="margin-bottom:14px">Adds a ready-made set of habits you can edit afterwards.</p>
    <div class="tpl-list">${TEMPLATES.map((t) => `<button class="tpl" data-act="tpl-add" data-id="${t.id}"><span class="tpl-e">${t.emoji}</span><span class="grow"><b>${esc(t.name)}</b><small>${t.habits.map((x) => esc(x.name)).join(' · ')}</small></span>${ic('plus', 'sm')}</button>`).join('')}</div>`;
  openSheet('templates', body);
}

function openArchived() {
  const list = state.habits.filter((h) => h.archived);
  const body = `
    <div class="sheet-head"><h2>Archive</h2><button class="btn-icon" data-act="close-sheet" aria-label="Close">${ic('x')}</button></div>
    ${list.length ? `<div class="pick">${list.map((h) => `<div class="arch-row" style="--c:${h.color}"><span class="tile">${esc(h.emoji)}</span><span class="grow"><b>${esc(h.name)}</b><small>${totalWins(h)} wins · best ${h.type === 'break' ? breakStreak(h) : bestStreak(h)}</small></span><button class="btn sm" data-act="arch-view" data-id="${esc(h.id)}">View</button><button class="btn gold sm" data-act="unarchive" data-id="${esc(h.id)}">Restore</button></div>`).join('')}</div>` : '<div class="small muted">Nothing archived. Archiving hides a habit but keeps all its history.</div>'}`;
  const w = sheets.find((x) => x.dataset.name === 'archived');
  if (w) $('.sheet-body', w).innerHTML = body;
  else openSheet('archived', body);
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
    <div class="eyebrow group-title">Habits</div>
    <div class="group">
      <div class="item-row">${ic('book')}<span class="grow">Quick note after completing<small>Offer a note right after you finish a habit</small></span><button type="button" class="switch" role="switch" aria-checked="${quickNoteOn()}" data-act="toggle-qn" aria-label="Quick note"></button></div>
      <button class="item-row" data-act="templates">${ic('layers')}<span class="grow">Starter templates<small>Add a ready-made set of habits</small></span>${ic('right', 'sm')}</button>
      <button class="item-row" data-act="archived">${ic('archive')}<span class="grow">Archive<small>${state.habits.filter((h) => h.archived).length} archived habit${state.habits.filter((h) => h.archived).length === 1 ? '' : 's'}</small></span>${ic('right', 'sm')}</button>
    </div>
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
function toast(msg, undo) {
  const el = $('#toast');
  undoFn = undo || null;
  el.innerHTML = `${ic('spark')}<span>${esc(msg)}</span>${undo ? '<button class="toast-act" data-act="undo">Undo</button>' : ''}`;
  el.classList.add('show');
  el.classList.toggle('has-act', !!undo);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove('show');
    undoFn = null;
  }, undo ? 6500 : 2800);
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
  const t = viewDate();
  let total = 0;
  let done = 0;
  live().forEach((h) => {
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
  readTimes();
  const goal = clamp(toInt($('#fGoal').value, 60), 1, 3650);
  const target = $('#fTarget') ? clamp(toInt($('#fTarget').value, 3), 1, 50) : null;
  const weekly = $('#fWeekly') ? clamp(toInt($('#fWeekly').value, 4), 1, 7) : null;
  const times = form.type === 'multi' ? cleanTimes(form.times, '09:00') : [cleanTimes(form.times, '09:00')[0]];
  const reminder = { enabled: form.reminder, time: times[0], times };
  const days = form.type === 'daily' || form.type === 'multi' ? cleanDays(form.days) : ALLDAYS.slice();
  if (form.id) {
    const h = getHabit(form.id);
    if (h) {
      h.name = name;
      h.emoji = form.emoji;
      h.color = form.color;
      h.type = form.type;
      h.goal = goal;
      h.reminder = reminder;
      h.days = days;
      h.slot = form.slot;
      if (target) h.dailyTarget = target;
      if (weekly) h.weeklyGoal = weekly;
      setCfg(h);
      commit(h);
      toast('Habit updated');
    }
  } else {
    const now = Date.now();
    const h = normHabit({
      id: uid(),
      name,
      emoji: form.emoji,
      color: form.color,
      type: form.type,
      goal,
      reminder,
      days,
      slot: form.slot,
      order: nextOrder(),
      dailyTarget: target || 3,
      weeklyGoal: weekly || 4,
      createdAt: new Date().toISOString()
    });
    h.updatedAt = now;
    h.cfgTs = now;
    h.shieldTs = now;
    state.habits.push(h);
    sortHabits();
    touch();
    ui.view = 'habit';
    ui.activeId = h.id;
    toast('Habit created');
  }
  closeSheet(sheets.find((s) => s.dataset.name === 'editor'));
  render();
}

function afterCompletion(el, flashOn, h, undo) {
  if (!flashOn) {
    if (undo) toast('Updated', undo);
    return;
  }
  haptic(18);
  if (el) burstAt(el, 14);
  const m = h.type === 'break' ? 0 : milestoneFor(h);
  if (m) {
    markMilestone(h, m);
    setTimeout(() => openMilestone(h, m), 350);
    return;
  }
  if (allDone()) {
    haptic([20, 40, 20]);
    sparks(window.innerWidth / 2, window.innerHeight / 3, 46);
    toast(viewDate() === todayStr() ? 'Everything done today' : 'Everything done that day', undo);
  } else if (h.type !== 'break') toast(`+${XP_REP} XP · +${COIN_REP} coins`, undo);
  if (h.type !== 'break' && quickNoteOn() && !m) setTimeout(() => openQuickNote(h, viewDate()), 450);
}

function undoTo(h, d, prev) {
  return () => {
    undoLog(h, d, prev);
    render();
  };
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
    const t = viewDate();
    const r = toggleDay(h, t);
    ui.flashId = h.id;
    haptic(12);
    const undo = undoTo(h, t, r.prev);
    if (h.type === 'break' && h.log[t]) toast(t === todayStr() ? 'Slip logged. Tomorrow is a fresh start.' : 'Slip logged', undo);
    else afterCompletion(el, r.on, h, undo);
    render();
  },
  plus: (el) => {
    const h = getHabit(el.dataset.id);
    if (!h) return;
    const t = viewDate();
    const r = adjustReps(h, 1, t);
    ui.flashId = h.id;
    if (r.changed) {
      if (r.reached) afterCompletion(el, true, h, undoTo(h, t, r.prev));
      else {
        haptic(10);
        if (el) burstAt(el, 5);
        toast(`+${XP_REP} XP`, undoTo(h, t, r.prev));
      }
    }
    render();
  },
  minus: (el) => {
    const h = getHabit(el.dataset.id);
    if (!h) return;
    const t = viewDate();
    const r = adjustReps(h, -1, t);
    haptic(8);
    if (r.changed) toast('Removed one', undoTo(h, t, r.prev));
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
    if (h.log[d] === 'skip') setLog(h, d, null);
    else toggleDay(h, d);
    if (note !== null && note.trim() !== (h.notes[d] || '')) {
      setNote(h, d, note.trim().slice(0, 400));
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
    setNote(h, el.dataset.d, text);
    commit(h);
    closeSheet();
    render();
    toast(text ? 'Note saved' : 'Note removed');
  },
  'note-delete': (el) => {
    const h = getHabit(ui.activeId);
    if (!h) return;
    setNote(h, el.dataset.d, '');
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
    readTimes();
    drawExtra(form.id ? getHabit(form.id) : null);
    drawDays();
    drawRem();
  },
  'pick-slot': (el) => {
    form.slot = el.dataset.v;
    $$('#fSlot button').forEach((b) => b.classList.toggle('sel', b === el));
  },
  'pick-day': (el) => {
    const d = Number(el.dataset.v);
    if (form.days.includes(d)) {
      if (form.days.length > 1) form.days = form.days.filter((x) => x !== d);
    } else form.days.push(d);
    drawDays();
  },
  'time-add': () => {
    readTimes();
    const last = form.times[form.times.length - 1] || '09:00';
    const [hh, mm] = last.split(':').map(Number);
    const nh = (hh + 3) % 24;
    form.times.push(`${pad(nh)}:${pad(mm)}`);
    drawRem();
  },
  'time-del': (el) => {
    readTimes();
    form.times.splice(Number(el.dataset.i), 1);
    if (!form.times.length) form.times = ['09:00'];
    drawRem();
  },
  'toggle-rem': (el) => {
    readTimes();
    form.reminder = !form.reminder;
    el.setAttribute('aria-checked', String(form.reminder));
    drawRem();
    if (form.reminder && 'Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().then(() => renderSettings());
    }
  },
  'save-habit': saveEditor,
  undo: () => {
    if (!undoFn) return;
    const f = undoFn;
    undoFn = null;
    $('#toast').classList.remove('show');
    f();
    haptic(8);
  },
  skip: (el) => {
    const h = getHabit(el.dataset.id);
    if (!h) return;
    const t = viewDate();
    const r = skipDay(h, t);
    ui.flashId = h.id;
    haptic(10);
    toast(h.log[t] === 'skip' ? (t === todayStr() ? 'Skipped for today. Your streak is safe.' : 'Day skipped. Your streak is safe.') : 'Skip removed', undoTo(h, t, r.prev));
    render();
  },
  'day-skip': (el) => {
    const h = getHabit(ui.activeId);
    if (!h) return;
    const d = el.dataset.d;
    const note = $('#fNote') ? $('#fNote').value : null;
    skipDay(h, d);
    if (note !== null && note.trim() !== (h.notes[d] || '')) {
      setNote(h, d, note.trim().slice(0, 400));
      commit(h);
    }
    closeSheet(sheets.find((s) => s.dataset.name === 'day'));
    render();
    setTimeout(() => openDay(d), 340);
  },
  reorder: () => {
    ui.reorder = !ui.reorder;
    render();
  },
  mv: (el) => {
    const ids = el.dataset.grp.split('|');
    if (moveHabit(el.dataset.id, Number(el.dataset.dir), ids)) {
      haptic(8);
      render();
    }
  },
  'archive-habit': (el) => {
    const h = getHabit(el.dataset.id);
    if (!h) return;
    archiveHabit(h, true);
    closeSheet(sheets.find((s) => s.dataset.name === 'editor'));
    if (ui.activeId === h.id) ui.view = 'today';
    render();
    toast(h.name + ' archived', () => {
      archiveHabit(h, false);
      render();
    });
  },
  unarchive: (el) => {
    const h = getHabit(el.dataset.id);
    if (!h) return;
    archiveHabit(h, false);
    if (sheetOpen('archived')) openArchived();
    render();
    toast(h.name + ' restored');
  },
  archived: () => openArchived(),
  'arch-view': (el) => {
    closeSheet(sheets.find((s) => s.dataset.name === 'archived'));
    closeSheet(sheets.find((s) => s.dataset.name === 'settings'));
    go('habit', el.dataset.id);
  },
  templates: () => openTemplates(),
  'tpl-add': (el) => {
    const t = TEMPLATES.find((x) => x.id === el.dataset.id);
    if (!t) return;
    const n = addTemplate(t);
    closeSheet(sheets.find((s) => s.dataset.name === 'templates'));
    closeSheet(sheets.find((s) => s.dataset.name === 'settings'));
    ui.reorder = false;
    go('today');
    toast(`Added ${n} habits`);
  },
  review: () => openReview(),
  'day-set': (el) => {
    const d = el.dataset.d;
    ui.day = d >= todayStr() ? null : d;
    haptic(8);
    render();
  },
  'day-shift': (el) => {
    const n = dayNum(viewDate()) + Number(el.dataset.dir);
    const d = numToDay(n);
    ui.day = d >= todayStr() ? null : d;
    haptic(8);
    render();
  },
  'cal-goto': (el) => {
    const d = el.dataset.d;
    ui.day = d >= todayStr() ? null : d;
    go('today');
  },
  'day-today': () => {
    if (!ui.day) return;
    ui.day = null;
    render();
  },
  'review-save': () => {
    const text = ($('#fRv').value || '').trim().slice(0, 1000);
    const wk = weekKey();
    if (text) state.reviews[wk] = { text, ts: Date.now() };
    else delete state.reviews[wk];
    touch();
    closeSheet(sheets.find((s) => s.dataset.name === 'review'));
    toast(text ? 'Reflection saved' : 'Review closed');
  },
  'qnote-save': (el) => {
    const h = getHabit(el.dataset.id);
    if (!h) return;
    const text = ($('#fQn').value || '').trim().slice(0, 400);
    if (text !== (h.notes[el.dataset.d] || '')) {
      setNote(h, el.dataset.d, text);
      commit(h);
    }
    closeSheet(sheets.find((s) => s.dataset.name === 'qnote'));
    render();
    if (text) toast('Note saved');
  },
  'toggle-qn': (el) => {
    const on = !quickNoteOn();
    try {
      localStorage.setItem(K_QN, on ? '1' : '0');
    } catch (e) {}
    el.setAttribute('aria-checked', String(on));
  },
  'delete-habit': async (el) => {
    const h = getHabit(el.dataset.id);
    if (!h) return;
    if (await confirmDialog('Delete habit', `"${h.name}" and its history will be removed from all your devices.`, 'Delete', true)) {
      closeSheet(sheets.find((s) => s.dataset.name === 'editor'));
      const copy = deleteHabit(h.id);
      if (ui.activeId === h.id) ui.view = 'today';
      render();
      toast('Habit deleted', () => {
        restoreHabit(copy);
        render();
      });
    }
  },
  buy: (el) => {
    const item = SHOP.find((s) => s.id === el.dataset.id);
    if (!item) return;
    if (coinsNow() < item.cost) {
      toast('Not enough coins yet');
      return;
    }
    const t = todayStr();
    let list = live().filter((h) => h.type !== 'break' && h.type !== 'weekly');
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
    const list = live();
    if (list.length === 1) {
      ui.activeId = list[0].id;
      openDay(todayStr());
      return;
    }
    pickHabit('Note for…', list, (h) => {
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
    updateBadge();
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
  setInterval(updateBadge, 60000);
  setInterval(() => {
    if (document.visibilityState === 'visible') checkForUpdate();
  }, 1800000);
  setTimeout(checkForUpdate, 4000);
  setTimeout(checkReminders, 2000);
  schedulePushSync(2500);
}

boot();
})();
