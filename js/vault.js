// 기록 보관함: 기기 저장(IndexedDB, 암호문) + 동기화(Firebase REST, 암호문)
import { CONFIG } from './config.js';
import * as C from './crypto.js';
import { DEMO, iso, validDate } from './util.js';

const STORE = DEMO ? 'sarangbang-demo' : 'sarangbang';

export class VaultError extends Error { constructor(code, wait) { super(code); this.code = code; this.wait = wait; } }
const fail = (c, wait) => { throw new VaultError(c, wait); };
export const cloudOn = () => !DEMO && !!(CONFIG.apiKey && CONFIG.databaseURL);

// ---------- 기기 저장 ----------
let dbp;
const idb = () => dbp ||= new Promise((ok, no) => {
  const r = indexedDB.open(STORE, 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
const kv = async (mode, fn) => {
  const db = await idb();
  return new Promise((ok, no) => {
    const t = db.transaction('kv', mode), q = fn(t.objectStore('kv'));
    t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error);
  });
};
const load = (key = 'vault') => kv('readonly', (s) => s.get(key));
const store = (v, key = 'vault') => kv('readwrite', (s) => s.put(v, key));
const locked = (fn) => navigator.locks ? navigator.locks.request(STORE + '-vault', fn) : fn();

// ---------- 상태 ----------
let S = null;            // { dek, header, pin, recs, cred: { code, sec, prev }, rev, dirty, stamp, edits }
let cloud = null;        // { uid, idToken, refreshToken, exp }
let status = 'local';    // local | syncing | synced | offline | auth | error
const subs = new Set();
export const on = (fn) => subs.add(fn);
const emit = (type) => subs.forEach((f) => f(type));
const setStatus = (s) => { if (s !== status) { status = s; emit('status'); } };
export const getStatus = () => status;
export const isOpen = () => !!S;
export const unsent = () => !!(S?.dirty && cloud);   // 아직 서버에 올리지 않은 기록이 있음
export const exists = async () => !!(await load());
export const localState = async () => { const v = await load(); return !v ? 'none' : v.pin ? 'pin' : 'code'; };

// 날짜, 이름, 연결 목록이 깨진 기록 하나 때문에 화면 전체가 비지 않도록, 보여 줄 때만 고쳐서 내준다(날짜는 마지막으로 고친 날)
const DATED = ['week', 'memo', 'note', 'prep', 'event', 'care'];
const sound = (r) => {
  const d = DATED.includes(r.c) && !validDate(r.date), l = r.links != null && !Array.isArray(r.links), m = r.c === 'member' && !r.name;
  return d || l || m ? { ...r, ...(d && { date: iso(new Date(r.u || 0)) }), ...(l && { links: [] }), ...(m && { name: '이름 없음' }) } : r;
};
export const get = (id) => { const r = S?.recs[id]; return r && !r.del ? sound(r) : null; };
export const all = (c) => S ? Object.values(S.recs).filter((r) => r.c === c && !r.del).map(sound) : [];

// 칸마다 고친 시각을 _t 에 함께 둔다: { u: 기록의 u, b: 따로 적지 않은 칸의 시각, f: { 칸: 시각 } }
// _t.u 가 기록의 u 와 다르면 예전 버전이 고친 것이므로, 기록 전체를 u 에 고친 것으로 본다.
const META = ['id', 'u', '_t'];
const fresh = (r) => r._t?.u === r.u;
const when = (r, k) => fresh(r) ? r._t.f[k] ?? r._t.b : r.u;
const bare = (r) => !!r.del && !fresh(r);          // 내용까지 지운 기록
const str = (x) => JSON.stringify(x ?? '');
const blank = (x) => x === '' || x === false || x == null || (Array.isArray(x) && !x.length);

function put(rec) { S.recs[rec.id] = rec; S.dirty = true; S.edits++; schedule(); }
function write(id, p) {
  const prev = S.recs[id], old = prev && !bare(prev) ? prev : null, u = Math.max(Date.now(), (prev?.u || 0) + 1);
  const rec = { ...old, id }, f = old && fresh(old) ? { ...old._t.f } : {}, b = !old ? u : fresh(old) ? old._t.b : old.u;
  let n = 0;
  for (const [k, x] of Object.entries(p)) {
    if (META.includes(k) || (old && (k in old ? str(old[k]) === str(x) : blank(x)))) continue;
    rec[k] = x ?? ''; f[k] = !old && blank(x) ? 0 : u; n++;   // 처음부터 빈 칸은 다른 기기가 적은 내용을 이기지 못한다
  }
  if (old && !n) return;
  rec.u = u; rec._t = { u, b, f }; put(rec);
}
export function patch(id, defaults, p) {
  const old = S.recs[id], d = old && !bare(old) ? Object.fromEntries(Object.entries(defaults).filter(([k]) => !(k in old))) : defaults;
  write(id, { ...d, ...p, ...(old?.del && !bare(old) ? { del: 0 } : {}) });
  return get(id);
}

// ---------- 휴지통 ----------
export const KEEP_DAYS = 30;
let lastDel = 0;
export const peek = (id) => S?.recs[id] || null;
export const trashed = () => S ? Object.values(S.recs).filter((r) => r.del && !bare(r)) : [];
// 함께 지운 기록은 같은 시각을 갖는다
export function remove(...ids) { lastDel = Math.max(Date.now(), lastDel + 1); for (const id of ids) if (get(id)) write(id, { del: lastDel }); }
export function restore(...ids) { for (const id of ids) { const r = S.recs[id]; if (r?.del && !bare(r)) write(id, { del: 0 }); } }
export function wipe(...ids) { for (const id of ids) { const r = S.recs[id]; if (r && !bare(r)) { put({ id, c: r.c, del: true, u: Math.max(Date.now(), r.u + 1) }); if (r.c === 'pic') dropPic(id); } } }
// 기한이 지난 기록의 내용을 지운다. 어느 기기에서 해도 같은 결과가 되도록 u 는 1만 올린다.
function sweep() { const t = Date.now() - KEEP_DAYS * 864e5; for (const r of trashed()) if (r.del < t) { put({ id: r.id, c: r.c, del: true, u: r.u + 1 }); if (r.c === 'pic') dropPic(r.id); } }

// ---------- 합치기 ----------
// 같은 기록은 칸마다 나중에 고친 쪽을 남긴다. 어느 쪽에서 합쳐도 결과가 같다.
const linkKey = (l) => `${l.id}|${l.label}`;
function joinLinks(a, b) {
  const m = new Map([...a, ...b].map((l) => [linkKey(l), l]));
  if (m.size === a.length && m.size === b.length) return str(a) > str(b) ? a : b;
  return m.size === a.length ? a : m.size === b.length ? b : [...m.keys()].sort().map((k) => m.get(k));
}
export function mergeRec(a, b) {
  if (bare(a) || bare(b)) return a.u === b.u ? (bare(a) ? a : b) : a.u > b.u ? a : b;
  const u = Math.max(a.u, b.u), out = { id: a.id, u, _t: { u, b: 0, f: {} } };
  let isA = a.u === u, isB = b.u === u;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (META.includes(k)) continue;
    const ta = k in a ? when(a, k) : -1, tb = k in b ? when(b, k) : -1;
    const x = ta < 0 ? b[k] : tb < 0 ? a[k] : Array.isArray(a[k]) && Array.isArray(b[k]) ? joinLinks(a[k], b[k])
      : ta === tb ? (str(a[k]) > str(b[k]) ? a[k] : b[k]) : ta > tb ? a[k] : b[k];
    const t = Math.max(ta, tb);
    out[k] = x; out._t.f[k] = t;
    isA &&= ta === t && str(a[k]) === str(x); isB &&= tb === t && str(b[k]) === str(x);
  }
  return isA ? a : isB ? b : out;
}
// changed: 이 기기의 기록이 바뀌었는지, ahead: 상대에게 없는 내용이 이 기기에 있는지
function merge(recs) {
  let changed = false, ahead = Object.keys(S.recs).some((id) => !recs[id]);
  for (const r of Object.values(recs)) {
    const mine = S.recs[r.id];
    if (!mine) { S.recs[r.id] = r; changed = true; continue; }
    const m = mergeRec(r, mine);
    if (m !== r) ahead = true;
    if (m !== mine && str(m) !== str(mine)) { S.recs[r.id] = m; changed = true; }
  }
  return { changed, ahead };
}

// ---------- 저장 ----------
let saveT, syncT;
const bc = 'BroadcastChannel' in self ? new BroadcastChannel(STORE) : null;
if (bc) bc.onmessage = () => { if (S) persist(true).catch(() => {}); };

function schedule() {
  clearTimeout(saveT); saveT = setTimeout(() => persist().catch(() => emit('savefail')), 400);
  clearTimeout(syncT); syncT = setTimeout(() => syncNow(), 2500);
}
function persist(readOnly = false) {
  const s = S;
  return locked(async () => {
    const cur = await load();
    if (S !== s || !s) return;
    if (cur && cur.stamp !== s.stamp) {       // 같은 기기의 다른 탭이 저장한 내용 합치기
      let data = null;
      try { data = await C.openJson(s.dek, cur); } catch { /* 다른 보관함 */ }
      if (S !== s) return;
      if (data) {
        const { changed } = merge(data.recs);
        if ((cur.header.at || 0) > (s.header.at || 0)) { s.header = cur.header; s.cred = data.cred; }
        if (!s.pinNew) s.pin = cur.pin;
        s.rev = Math.max(s.rev, cur.rev); s.dirty ||= cur.dirty; s.stamp = cur.stamp;
        if (changed) emit('data');
      }
    }
    if (readOnly) return;
    const box = await C.sealJson(s.dek, { recs: s.recs, cred: s.cred });
    const stamp = crypto.randomUUID();
    await store({ header: s.header, pin: s.pin, ...box, rev: s.rev, dirty: s.dirty, stamp });
    s.stamp = stamp; s.pinNew = false; bc?.postMessage(1); emit('saved');
  });
}
export async function flush() { clearTimeout(saveT); if (S) await persist(); }

// ---------- 서버 통신 ----------
const ID = CONFIG.authBase || 'https://identitytoolkit.googleapis.com';
const TOK = CONFIG.tokenBase || 'https://securetoken.googleapis.com';
async function req(url, opt) {
  let r; try { r = await fetch(url, { cache: 'no-store', referrerPolicy: 'strict-origin-when-cross-origin', ...opt }); } catch { fail('OFFLINE'); }
  let j = null; try { j = await r.json(); } catch { /* 빈 응답 */ }
  if (r.ok) return j;
  const m = typeof j?.error === 'string' ? j.error : j?.error?.message || '';
  if (r.status >= 500) fail('OFFLINE');
  if (/EMAIL_NOT_FOUND|INVALID_PASSWORD|INVALID_LOGIN_CREDENTIALS/.test(m)) fail('BADLOGIN');
  if (/EMAIL_EXISTS/.test(m)) fail('EMAIL_EXISTS');
  if (/TOO_MANY_ATTEMPTS/.test(m)) fail('TOOMANY');
  if (/TOKEN_EXPIRED|INVALID_REFRESH_TOKEN|USER_NOT_FOUND|USER_DISABLED|INVALID_ID_TOKEN/.test(m)) fail('RELOGIN');
  if (r.status === 401 || r.status === 403) fail('DENIED');
  console.error('동기화 서버 응답', r.status, m);
  fail('SERVER');
}
// print=silent: 서버가 방금 올린 내용을 그대로 되돌려 보내지 않게 한다(내려받기 사용량 절약)
const upload = (url, b) => req(url + '&print=silent', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
const jpost = (b) => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
const setSession = (j) => { cloud = { uid: j.localId || cloud.uid, idToken: j.idToken, refreshToken: j.refreshToken, exp: Date.now() + (+j.expiresIn - 120) * 1000 }; };
const account = async (op, body) => setSession(await req(`${ID}/v1/accounts:${op}?key=${encodeURIComponent(CONFIG.apiKey)}`, jpost({ ...body, returnSecureToken: true })));
const signIn = (sec) => account('signInWithPassword', { email: CONFIG.account, password: sec });
const signUp = (sec) => account('signUp', { email: CONFIG.account, password: sec });
async function token() {
  if (Date.now() > cloud.exp) {
    const j = await req(`${TOK}/v1/token?key=${encodeURIComponent(CONFIG.apiKey)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: cloud.refreshToken }),
    });
    setSession({ localId: j.user_id, idToken: j.id_token, refreshToken: j.refresh_token, expiresIn: j.expires_in });
  }
  return cloud.idToken;
}
const dbUrl = async (sub = '') => `${CONFIG.databaseURL.replace(/\/$/, '')}/vaults/${cloud.uid}${sub}.json?auth=${encodeURIComponent(await token())}`;
async function pullAll() {
  const r = await req(await dbUrl());
  return r ? { ...r, header: JSON.parse(r.header) } : null;
}

// ---------- 사진 ----------
// 사진은 기록과 따로 한 장씩 암호화해 둔다. 기기: 'pic:번호' = { iv, ct }, 서버: /pics/<uid>/<번호>
// 'picq:번호' 는 서버에 아직 하지 못한 일: 'up'(올리기) 또는 'gone'(지우기)
let picWork = null, picDenied = false;
const drop = (key) => kv('readwrite', (s) => s.delete(key));
const keys = async (pre) => (await kv('readonly', (s) => s.getAllKeys())).filter((k) => typeof k === 'string' && k.startsWith(pre)).map((k) => k.slice(pre.length));
const picUrl = async (id) => `${CONFIG.databaseURL.replace(/\/$/, '')}/pics/${cloud.uid}/${encodeURIComponent(id)}.json?auth=${encodeURIComponent(await token())}`;
const dropPic = (id) => drop('pic:' + id).then(() => cloudOn() ? store('gone', 'picq:' + id) : drop('picq:' + id)).then(syncPics).catch(() => {});
export async function savePic(id, bytes) {
  await store(await C.seal(S.dek, bytes), 'pic:' + id); await store('up', 'picq:' + id); syncPics();
}
async function picBox(id) {
  const box = await load('pic:' + id); if (box) return box;
  if (!cloud) return null;
  const r = await req(await picUrl(id)); if (!r?.ct) return null;
  await store({ iv: r.iv, ct: r.ct }, 'pic:' + id).catch(() => {}); return r;
}
export async function loadPic(id) { const s = S, box = s && await picBox(id); return box ? C.unseal(s.dek, box) : null; }
// 서버에 올리지 못한 사진 수와, 서버가 사진을 받지 않는 상태인지
export async function picState() {
  let wait = 0; if (cloudOn()) for (const id of await keys('picq:')) if (S?.recs[id] && await load('picq:' + id) === 'up') wait++;
  return { wait, denied: picDenied };
}
export function syncPics() {
  if (!S || !cloud) return Promise.resolve();
  return picWork ||= (async () => {
    const s = S;
    try {
      for (const id of await keys('pic:')) { const r = s.recs[id]; if (r && bare(r)) { await drop('pic:' + id); await store('gone', 'picq:' + id); } }
      for (const id of await keys('picq:')) {
        if (S !== s || !cloud) return;
        const job = await load('picq:' + id); if (job === 'up' && !s.recs[id]) continue;   // 기록이 아직 없거나 다른 사랑방의 사진
        const box = job === 'up' && await load('pic:' + id);
        if (box) await upload(await picUrl(id), box);
        else if (job === 'gone') await req(await picUrl(id), { method: 'DELETE' });
        picDenied = false; if (await load('picq:' + id) === job) await drop('picq:' + id);
      }
    } catch (e) { if (e.code === 'DENIED') picDenied = true; else if (!(e instanceof VaultError)) console.error(e); }
  })().finally(() => { picWork = null; if (S) emit('pics'); });
}
// 다른 사랑방에 합칠 때: 새 열쇠로 다시 잠그고 새 서버에 올린다
async function rekeyPics(from, to) {
  for (const id of await keys('pic:')) try { await store(await C.seal(to, await C.unseal(from, await load('pic:' + id))), 'pic:' + id); await store('up', 'picq:' + id); } catch (e) { console.error(e); }
}

// ---------- 동기화 ----------
let running = null, queued = null;
export function syncNow() {
  if (!S || !cloud) return Promise.resolve();
  if (running) return queued ||= running.then(() => { queued = null; return syncNow(); });
  running = doSync().finally(() => { running = null; });
  return running;
}
async function doSync() {
  const s = S; setStatus('syncing');
  try {
    for (let i = 0; i < 5; i++) {
      let rev;
      try { rev = (await req(await dbUrl('/rev'))) || 0; } catch (e) {
        if (e.code !== 'DENIED') throw e;
        cloud.exp = 0; rev = (await req(await dbUrl('/rev'))) || 0;   // 로그인 만료 여부를 다시 확인
      }
      if (S !== s) return;
      if (rev !== s.rev && rev > 0) {
        const remote = await pullAll();
        let data;
        try { data = await C.openJson(s.dek, remote); } catch { fail('RELOGIN'); }
        if (S !== s) return;
        const { changed, ahead } = merge(data.recs);
        if ((remote.header.at || 0) >= (s.header.at || 0)) { s.header = remote.header; if (data.cred) s.cred = data.cred; } else s.dirty = true;
        s.rev = remote.rev; s.dirty ||= ahead;
        await persist();
        if (changed) emit('data');
      } else if (rev === 0) { s.rev = 0; s.dirty = true; }
      if (!s.dirty) break;
      const edits = s.edits;
      const box = await C.sealJson(s.dek, { recs: s.recs, cred: s.cred });
      const next = s.rev + 1;
      try {
        await upload(await dbUrl(), { rev: next, at: Date.now(), header: JSON.stringify(s.header), ...box });
      } catch (e) {
        if (e.code === 'DENIED' && i < 4) continue;   // 그 사이 다른 기기가 저장함 → 다시 받아 합친다
        throw e;
      }
      if (S !== s) return;
      s.rev = next; s.dirty = s.edits !== edits;
      await persist();
      if (!s.dirty) break;
    }
    if (S === s) { setStatus('synced'); syncPics(); }
  } catch (e) {
    if (S !== s) return;
    setStatus(e.code === 'OFFLINE' ? 'offline' : e.code === 'RELOGIN' ? 'auth' : 'error');
    if (!(e instanceof VaultError)) console.error(e);
  }
}
// 저장된 로그인 비밀로 접속한다. 코드를 바꾸다 끊긴 경우(prev)도 여기서 이어서 끝낸다.
async function connect() {
  const s = S; if (!cloudOn() || !s?.cred) return;
  setStatus('syncing');
  try {
    const { sec, prev } = s.cred;
    try { await signIn(sec); } catch (e) {
      if (e.code !== 'BADLOGIN') throw e;
      let old = false;
      if (prev) { try { await signIn(prev); old = true; } catch (x) { if (x.code !== 'BADLOGIN') throw x; } }
      if (old) await account('update', { idToken: cloud.idToken, password: sec }); else await signUp(sec);
    }
    if (S !== s) { cloud = null; return; }
    if (prev) { s.cred = { code: s.cred.code, sec }; s.dirty = true; s.edits++; await persist(); }
    await syncNow();
  } catch (e) {
    if (S !== s) return;
    cloud = null;
    setStatus(e.code === 'OFFLINE' ? 'offline' : e.code === 'EMAIL_EXISTS' ? 'auth' : 'error');
  }
}
export const resume = () => cloud ? syncNow() : S && status !== 'auth' && status !== 'syncing' ? connect() : Promise.resolve();

// ---------- 숫자 4자리 ----------
export const PIN = /^\d{4}$/;
async function deviceKey() {
  let k = await load('device');
  if (!k) { k = await C.newDeviceKey(); await store(k, 'device'); }
  return k;
}
// 5번 틀리면 1분, 그 뒤로는 틀릴 때마다 두 배(최대 1시간) 기다린다.
async function openPin(box, pin) {
  const t = (await load('tries')) || { n: 0, until: 0 };
  if (Date.now() < t.until) fail('WAIT', t.until - Date.now());
  try {
    const dek = await C.pinOpen(box, pin, await deviceKey());
    if (t.n) await store({ n: 0, until: 0 }, 'tries');
    return dek;
  } catch {
    const n = t.n + 1, wait = n < 5 ? 0 : Math.min(3600e3, 60e3 * 2 ** (n - 5));
    await store({ n, until: wait ? Date.now() + wait : 0 }, 'tries');
    return wait ? fail('WAIT', wait) : fail('BADPIN');
  }
}
async function setPin(pin) {
  S.pin = await C.pinSeal(S.dek, pin, await deviceKey()); S.pinNew = true;
  await store({ n: 0, until: 0 }, 'tries');
}

// ---------- 열기 · 잠그기 ----------
const open = (dek, header, data, v = {}) => { S = { dek, header, pin: v.pin, recs: data.recs || {}, cred: data.cred, rev: v.rev || 0, dirty: !!v.dirty, stamp: v.stamp, edits: 0 }; sweep(); };
const shut = () => { clearTimeout(saveT); clearTimeout(syncT); S = null; cloud = null; status = 'local'; };
const makeCred = async (code) => ({ code: C.showCode(code), sec: await C.authSecret(code, CONFIG.account) });

export async function create(pin) {
  if (await exists()) fail('EXISTS');
  const dek = C.newDek(), { code, header } = await C.withCode({}, dek), cred = await makeCred(code);
  open(dek, header, { recs: {}, cred }, { dirty: true });
  try {
    await setPin(pin);
    await persist();                          // 코드를 먼저 기기에 남긴 뒤 서버 계정을 만든다
    if (cloudOn()) await signUp(cred.sec);
  } catch (e) {
    shut(); await kv('readwrite', (s) => s.delete('vault'));
    fail(e.code === 'EMAIL_EXISTS' ? 'EXISTS' : e.code || 'UNKNOWN');
  }
  setStatus('local'); syncNow();
  return code;
}
export async function unlock(pin) {
  const v = await load(); if (!v?.pin) fail('NOLOCAL');
  const dek = await openPin(v.pin, pin);
  open(dek, v.header, await C.openJson(dek, v), v);
  setStatus('local'); connect();
}
// 새 기기 연결, 4자리를 잊었을 때, 백업 파일로 시작할 때
export async function openWithCode(code, pin) {
  const v = await load();
  let dek = null;
  if (v) { try { dek = await C.dekByCode(v.header, code); } catch { /* 다른 코드 */ } }
  if (dek) {
    const data = await C.openJson(dek, v);
    open(dek, v.header, { ...data, cred: data.cred || await makeCred(code) }, v);
    await setPin(pin); await persist(); setStatus('local'); connect();
    return;
  }
  if (!cloudOn()) fail('BADCODE');
  const r = await fetchByCode(code);
  let mine = null;
  if (v) { try { mine = await C.openJson(r.dek, v); } catch { await store(v, 'vault-old-' + Date.now()); } }
  open(r.dek, r.header, { ...r.data, cred: r.cred }, { rev: r.rev, stamp: v?.stamp });
  if (mine) S.dirty = merge(mine.recs).changed || !!v.dirty;
  await setPin(pin); await persist(); setStatus('synced'); syncNow();
}
async function fetchByCode(code) {
  const cred = await makeCred(code);
  try { await signIn(cred.sec); } catch (e) { fail(e.code === 'BADLOGIN' ? 'BADCODE' : e.code); }
  try {
    const remote = await pullAll(); if (!remote) fail('NOVAULT');
    const dek = await C.dekByCode(remote.header, code);
    return { dek, header: remote.header, rev: remote.rev, cred, data: await C.openJson(dek, remote) };
  } catch (e) { cloud = null; throw e; }
}
// 열려 있는 이 기기의 기록을, 다른 기기에서 쓰는 사랑방에 합친다
export async function join(pin, code) {
  await openPin(S.pin, pin);
  const r = await fetchByCode(code);
  merge(r.data.recs); await rekeyPics(S.dek, r.dek);
  Object.assign(S, { dek: r.dek, header: r.header, cred: r.cred, rev: r.rev, dirty: true, stamp: null }); S.edits++;
  await setPin(pin); await persist(); emit('data'); await syncNow();
}
// 연습용 기록을 처음 상태로. 실제 사랑방에서는 아무것도 하지 않는다.
export async function resetDemo() { if (!DEMO) return; shut(); await kv('readwrite', (s) => s.clear()); }
export async function lock() { try { await flush(); } finally { shut(); } }

export async function changePin(old, pin) { await openPin(S.pin, old); await setPin(pin); await persist(); }
export async function showCode(pin) { await openPin(S.pin, pin); return S.cred.code; }
export async function newCode(pin) {
  await openPin(S.pin, pin);
  if (cloudOn()) { if (!cloud) fail('OFFLINE'); await syncNow(); if (status !== 'synced') fail('OFFLINE'); }
  const { code, header } = await C.withCode(S.header, S.dek);
  S.cred = { ...await makeCred(code), ...(cloudOn() ? { prev: S.cred.sec } : {}) };
  S.header = header; S.dirty = true; S.edits++;
  await persist(); await connect();
  return code;
}

// ---------- 백업 ----------
export async function exportFile() {
  await flush(); const v = await load(), pics = {}; let missing = 0;
  for (const r of Object.values(S.recs)) if (r.c === 'pic' && !bare(r)) { let b = null; try { b = await picBox(r.id); } catch { /* 연결되지 않음 */ } if (b) pics[r.id] = { iv: b.iv, ct: b.ct }; else missing++; }
  exportFile.missing = missing;
  return JSON.stringify({ app: 'sarangbang', v: 2, header: v.header, iv: v.iv, ct: v.ct, ...(Object.keys(pics).length ? { pics } : {}) });
}
function readFile(text) {
  let f; try { f = JSON.parse(text); } catch { fail('BADFILE'); }
  if (f?.app !== 'sarangbang' || !f.header || !f.ct) fail('BADFILE');
  return f;
}
export async function startFromFile(text) {
  const f = readFile(text); if (await exists()) fail('EXISTS');
  for (const [id, b] of Object.entries(f.pics || {})) { await store({ iv: b.iv, ct: b.ct }, 'pic:' + id); await store('up', 'picq:' + id); }
  await store({ header: f.header, iv: f.iv, ct: f.ct, rev: 0, dirty: true, stamp: crypto.randomUUID() });
}
export async function importFile(text, code) {
  const f = readFile(text);
  let dek; try { dek = await C.dekByCode(f.header, code); } catch { fail('BADCODE'); }
  const { recs } = await C.openJson(dek, f);
  let n = 0;
  for (const r of Object.values(recs)) {
    if (r.del) continue;
    const mine = S.recs[r.id];                  // 지워진 기록은 되살리고, 칸마다 더 최근에 고친 내용을 남긴다
    const m = !mine || bare(mine) ? { ...r, u: Math.max(r.u, (mine?.u || 0) + 1) } : mergeRec(mine, r);
    if (m !== mine) { put(m); n++; }
    if (m.del) { write(r.id, { del: 0 }); if (m === mine) n++; }
  }
  const have = new Set(await keys('pic:'));
  for (const [id, b] of Object.entries(f.pics || {})) if (S.recs[id] && !bare(S.recs[id]) && !have.has(id)) try { await savePic(id, await C.unseal(dek, b)); } catch (e) { console.error(e); }
  emit('data'); return n;
}
