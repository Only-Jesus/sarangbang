import { h, raw, today, addDays, sundayOf, iso, md, mdw, sd, uid, validDate, full, DEMO } from './util.js';
import * as V from './vault.js';
import * as M from './model.js';
import * as W from './views.js';
import * as I from './importer.js';
import * as T from './memo.js';
import * as F from './files.js';
import * as K from './keywords.js';
import * as D from './fmt.js';
import * as R from './rt.js';
import * as P from './pics.js';
import * as B from './bible.js';
const { ui } = M, $ = (s, r = document) => r.querySelector(s), root = $('#app'), dlg = $('#dlg'), menu = $('#mention');

// ---------- 기기별 환경 ----------
const pref = { theme: localStorage.theme || '', lockMin: +localStorage.lockMin || 30 };
const applyTheme = () => { document.documentElement.dataset.theme = pref.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); };
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme); applyTheme();

let toastT; const toast = (t) => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 3200); };
const ERR = {
  BADPIN: '비밀번호가 맞지 않습니다.', BADCODE: '연결 코드가 맞지 않습니다.', OFFLINE: '인터넷에 연결되지 않았습니다. 연결한 뒤 다시 시도해 주세요.',
  EXISTS: '이미 만들어 둔 사랑방이 있습니다. 쓰던 기기의 설정에서 연결 코드를 확인해 연결해 주세요.', NOVAULT: '아직 저장된 사랑방이 없습니다. 처음 만든 기기에서 앱을 한 번 열어 동기화해 주세요.',
  TOOMANY: '여러 번 틀려 잠시 막혔습니다. 몇 분 뒤 다시 시도해 주세요.', BADFILE: '사랑방 백업 파일이 아닙니다.', NOLOCAL: '이 기기에 저장된 기록이 없습니다.',
  SERVER: '동기화 서버가 요청을 받지 않았습니다. Firebase의 이메일/비밀번호 로그인 설정을 확인해 주세요.',
  DENIED: '동기화 서버가 접근을 막았습니다. Firebase 데이터베이스 규칙을 확인해 주세요.',
};
const errText = (e) => { if (e.code === 'WAIT') return `여러 번 틀려 잠시 막혔습니다. ${Math.ceil(e.wait / 60000)}분 뒤 다시 시도해 주세요.`; if (!ERR[e.code]) console.error(e); return ERR[e.code] || '문제가 생겨 완료하지 못했습니다. 잠시 뒤 다시 시도해 주세요.'; };

// ---------- 잠금 화면 ----------
const pin = (name, label) => h`<label class="fld"><span>${label}</span><input class="pin" type="password" name="${name}" inputmode="numeric" maxlength="4" autocomplete="off" data-pin required></label>`;
const pin2 = h`${pin('pin', '새 비밀번호 (숫자 4자리)')}${pin('pin2', '한 번 더')}`;
const codeField = h`<label class="fld"><span>연결 코드</span><input name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXXX-XXXXX-XXXXX-XXXXX" required></label>`;
const fileLink = h`<label class="link">백업 파일로 시작<input type="file" accept=".json,application/json" data-change="startFile" class="sr"></label>`;
async function gate(mode, msg = '') {
  const st = await V.localState();
  mode ||= st === 'pin' ? 'unlock' : st === 'code' ? 'code' : V.cloudOn() ? 'welcome' : 'create';
  closeMenu(); if (dlg.open) dlg.close();
  const err = h`<p class="err" role="alert">${msg}</p>`, back = (t) => st === 'none' && !V.cloudOn() ? '' : h`<button class="link" data-gate="">${t}</button>`;
  const body = {
    unlock: () => h`<h1>우리 사랑방</h1><p>비밀번호 4자리를 입력해 주세요.</p><form data-form="unlock">${pin('pin', '비밀번호')}${err}<button class="btn pri full">열기</button></form><div class="links"><button class="link" data-gate="code">비밀번호를 잊었어요</button></div>`,
    welcome: () => h`<h1>우리 사랑방</h1><p>이 기기에서 처음 여셨네요.</p><div class="choose"><button class="btn pri full" data-gate="code">쓰던 사랑방 연결하기</button><button class="btn soft full" data-gate="create">새로 시작하기</button></div>${err}<div class="links">${fileLink}</div>`,
    create: () => h`<h1>우리 사랑방 시작하기</h1><p>열 때마다 누를 숫자 4자리를 정해 주세요.</p><form data-form="create">${pin2}${err}<button class="btn pri full">시작하기</button></form><div class="links">${back('돌아가기')}${st === 'none' && !V.cloudOn() ? fileLink : ''}</div>`,
    code: () => h`<h1>연결 코드로 열기</h1><p>쓰던 기기의 설정에서 ‘연결 코드 보기’를 누르면 나옵니다. 이 기기에서 쓸 숫자 4자리도 함께 정해 주세요.</p><form data-form="code">${codeField}${pin2}${err}<button class="btn pri full">연결하기</button></form><div class="links">${st === 'code' ? '' : back('돌아가기')}</div>`,
  }[mode]();
  root.innerHTML = h`<main class="gate"><div class="card">${DEMO ? h`<p class="demo">연습용 사랑방 · 비밀번호 0000</p>` : ''}<img src="icons/icon-192.png" alt="" width="64" height="64">${body}</div></main>`;
  $('input:not(.sr)', root)?.focus();
}
const codeDlg = (title, code) => openDlg(title, h`<p>다른 기기를 처음 연결하거나 비밀번호 4자리를 잊었을 때 필요합니다. 종이에 적거나 안전한 곳에 보관하고, 다른 사람에게는 알려 주지 마세요.</p><output class="code">${code}</output><footer><span class="grow"></span><button class="btn pri">확인</button></footer>`, 'ok');
const badPin = (d) => !V.PIN.test(d.pin) ? '숫자 4자리로 정해 주세요.' : d.pin !== d.pin2 ? '두 비밀번호가 서로 다릅니다.' : '';

// ---------- 화면 그리기 ----------
const route = () => decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('/');
const wide = matchMedia('(min-width:1000px)'); wide.addEventListener('change', () => { if (V.isOpen() && ['', 'm'].includes(route()[0])) { if (isTyping()) stale = true; else render(); } });
let draft = null, stale = false, lastTop = null, shell = false; const scrolls = {};
const go = (hash, replace) => replace ? location.replace('#/' + hash) : (location.hash = '#/' + hash);
const isTyping = () => dlg.open || (document.activeElement?.matches?.('textarea,input,select,.rt') && $('#view')?.contains(document.activeElement));

// 성경 화면의 [책 번호(0부터), 장]
const bibAt = () => { const [a, b, c] = route(); return a === 'bible' && Number.isInteger(+c) && +c > 0 && B.COUNT[b - 1] >= +c ? [b - 1, +c] : null; };
function page() {
  const [a, b, c] = route();
  if (a === 'm') { const m = V.get(b); return m ? ['', W.home(b, wide.matches)] : go('', true); }
  if (a === 'cal') return ['cal', W.cal()];
  if (a === 'pray') return ['pray', W.pray()];
  if (a === 'sermon') return ['sermon', W.sermon()];
  if (a === 'bible') {
    const x = bibAt(); if (!x) { const [p, q] = (localStorage.bible || '').split('/').map(Number); return go(B.COUNT[p - 1] >= q && q > 0 ? `bible/${p}/${q}` : 'bible/1/1', true); }
    const k = x.join('/'); if (ui.bs.k !== k) ui.bs = { k, l: [] };
    localStorage.bible = `${x[0] + 1}/${x[1]}`; return ['bible', W.bible(...x)];
  }
  if (a === 'meet') return ['', W.meet()];
  if (a === 'train') return ['train', W.train()];
  if (a === 'set') return ['set', W.settings(pref)];
  if (a === 'new' && M.NOTE[b]) {
    if (draft?.type !== b) draft = { id: uid('n'), c: 'note', type: b, date: b === 'sermon' ? sundayOf(today()) : today() };
    return [b === 'sermon' ? 'sermon' : 'pray', W.noteEdit(draft)];
  }
  if (a === 'n') { const n = V.get(b); if (!n) return go('pray', true); return [n.type === 'sermon' ? 'sermon' : 'pray', c === 'edit' ? W.noteEdit(n) : W.note(n)]; }
  if (a) return go('', true);
  return ['', W.home('', wide.matches)];
}
function render() {
  if (!V.isOpen()) return;
  try { draw(); } catch (e) {   // 빈 화면으로 두지 않고, 앱 파일을 새로 받는 단추와 오류 내용을 보인다
    console.error(e); const at = /(\w+\.js)[^\s)]*?:(\d+):\d+/.exec(e.stack || '');
    $('#view').innerHTML = h`<section class="card broke"><h2>화면을 불러오지 못했습니다</h2><p>적어 둔 기록은 지워지지 않았습니다. 아래 단추를 누르면 앱 파일만 새로 받아 다시 엽니다.</p><div class="btns"><button class="btn soft" data-act="backup">백업 파일 저장</button><button class="btn pri" data-act="appFix">앱 새로 받기</button></div><small class="mut">다시 받아도 그대로면 이 화면을 찍어 보내 주세요.<br>${e.message}${at ? ` (${at[1]} ${at[2]})` : ''}</small></section>`;
  }
}
function draw() {
  if (!shell) {
    root.innerHTML = h`${DEMO ? h`<div class="demo">연습용입니다. 오늘을 ${full(today())}로 가정하며, 나오는 사람은 모두 가상입니다. <button class="link" data-act="demoReset">처음 상태로</button></div>` : ''}<header class="top"><a class="brand" href="#/"><img src="icons/icon-192.png" alt="" width="30" height="30"><span>우리 사랑방</span></a>
      <nav class="tabs" aria-label="화면">${W.TABS.map(([k, l, i]) => h`<a href="#/${k}" data-tab="${k}">${W.icon(i)}<span>${l}</span></a>`)}</nav>
      <div class="tools-r"><a class="sync" href="#/set" id="sync"></a><button class="ib" data-act="lock" aria-label="잠그기">${W.icon('lock')}</button><a class="ib" href="#/set" aria-label="설정">${W.icon('gear')}</a></div></header><main id="view"></main>`;
    shell = true; drawSync();
  }
  const p = page(); if (!p) return;
  const view = $('#view'), act = document.activeElement, key = view.contains(act) && act.dataset.act ? JSON.stringify(act.dataset) : null;
  const top = scrollY, sc = $('.tblwrap')?.scrollLeft, det = $('.col-detail')?.scrollTop;
  closeMenu(); view.innerHTML = p[1]; stale = false;
  view.querySelectorAll('textarea').forEach(grow); P.fill(view); drawWait();
  if (sc && $('.tblwrap')) $('.tblwrap').scrollLeft = sc;
  if (det && $('.col-detail')) $('.col-detail').scrollTop = det;
  if (scrollY !== top) scrollTo(0, top);
  if (p[0] === 'bible') bibReady();
  if (key) [...view.querySelectorAll('[data-act]')].find((e) => JSON.stringify(e.dataset) === key)?.focus({ preventScroll: true });
  root.querySelectorAll('[data-tab]').forEach((t) => t.dataset.tab === p[0] ? t.setAttribute('aria-current', 'page') : t.removeAttribute('aria-current'));
}
const drawSync = () => { const e = $('#sync'); if (e) { e.textContent = W.SYNC[V.getStatus()]; e.dataset.s = V.getStatus(); } };
// 글칸 높이를 다시 재는 동안 화면이 짧아져 위로 튀지 않도록, 스크롤 위치를 기억했다가 되돌린다
function grow(t) {
  const at = []; for (let e = t.parentElement; e; e = e.parentElement) if (e.scrollTop) at.push([e, e.scrollTop]);
  t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px';
  for (const [e, y] of at) if (e.scrollTop !== y) e.scrollTop = y;
}
let curHash = location.hash;
addEventListener('hashchange', () => {
  const from = curHash; scrolls[curHash] = scrollY; curHash = location.hash;
  if (!V.isOpen()) return;
  const [a, , , vs] = route(); ui.moreWeeks = false; if (a === 'bible') { ui.bgo = +vs || ui.bgo; if (+vs) ui.qb = ''; } else ui.qbBack = ''; if (a !== 'new') draft = null;
  render();
  const wideSplit = innerWidth >= 1000 && lastTop !== null && ['', 'm'].includes(a) && ['', 'm'].includes(lastTop);
  if (wideSplit) { const d = $('.col-detail'); if (d) d.scrollTop = 0; } else scrollTo(0, a === 'm' || a === 'n' || a === 'new' || (a === 'bible' && from.startsWith('#/bible')) ? 0 : scrolls[location.hash] || 0);
  lastTop = a;
});
V.on((t) => {
  if (t === 'status') { drawSync(); if (route()[0] === 'set' && V.isOpen() && !isTyping()) render(); }
  if (t === 'saved') { const s = $('#saved'); if (s?.textContent) s.textContent = '저장됨'; }
  if (t === 'savefail') toast('이 기기에 저장하지 못했습니다. 저장 공간을 확인해 주세요.');
  if (t === 'pics') drawWait();
  if (t === 'data' && V.isOpen()) { if (isTyping()) stale = true; else render(); }
});
document.addEventListener('focusout', () => setTimeout(() => { if (stale && !isTyping()) render(); }, 250));
// 앱을 켜 둔 채 날짜가 바뀌면 이번 주와 오늘로 옮긴다. 쓰는 중이면 다 쓴 뒤에 옮긴다
let day = today();
function newDay(force) {
  const t = today(); if (!force && (t === day || isTyping())) return;
  if (force || ui.week === sundayOf(day)) ui.week = sundayOf(t); if (force || ui.month === day.slice(0, 7)) ui.month = t.slice(0, 7); if (force || ui.day === day) ui.day = t;
  ui.prepPast = false; day = t; if (!force && V.isOpen()) render();
}
function enter() { shell = false; newDay(true); render(); lastTop = route()[0]; touchIdle(); navigator.storage?.persist?.(); }
async function lock() { closeMenu(); try { await V.lock(); } catch (e) { console.error(e); } shell = false; draft = null; imp = null; restoreText = ''; ui.q = ui.qs = ui.sTag = ui.qb = ui.qbBack = ''; ui.bf = null; ui.bs = { k: '', l: [] }; kwAi = null; evPics = null; P.clear(); pv.close(); pv.innerHTML = ''; dropPics(); dlg.innerHTML = ''; await gate(); }

// ---------- 대화상자 ----------
let dirty = false, downOut = false;   // dirty: 창에 적다 만 내용이 있음
const openDlg = (title, body, form) => { closeMenu(); dirty = /^(memo2|import2|ask)$/.test(form); dlg.innerHTML = h`<form method="dialog" data-form="${form}" novalidate><header><h2>${title}</h2><button type="button" class="ib" data-act="close" aria-label="닫기">✕</button></header><div class="dbody">${body}</div></form>`; if (!dlg.open) dlg.showModal(); };
const closeDlg = () => { if (dlg.open) dlg.close(); dlg.innerHTML = ''; if (V.isOpen()) render(); };
// 바깥을 누르거나 Esc(휴대폰의 뒤로)로 닫을 때, 적던 내용이 있으면 닫지 않고 알린다
const unsaved = () => {
  if (!dirty && !evPics?.add.length) return false;
  const t = '적던 내용이 있습니다. 저장하거나 ✕를 눌러 닫아 주세요.', e = $('.err', dlg); if (e) { e.textContent = t; e.scrollIntoView({ block: 'nearest' }); } else toast(t);
  return true;
};
dlg.addEventListener('input', () => { dirty = true; });
dlg.addEventListener('pointerdown', (e) => { downOut = e.target === dlg; });
dlg.addEventListener('click', (e) => { if (e.target === dlg && downOut && !unsaved()) closeDlg(); });
dlg.addEventListener('cancel', (e) => { if (e.target === dlg && unsaved()) e.preventDefault(); });
dlg.addEventListener('close', () => { if (!dlg.open && dlg.innerHTML) closeDlg(); });   // Esc 로 닫은 경우
const fld = (l, name, v, type = 'text', ex = '') => h`<label class="fld"><span>${l}</span><input name="${name}" type="${type}" value="${v ?? ''}" ${raw(ex)}></label>`;
const sel = (l, name, opts, v) => h`<label class="fld"><span>${l}</span><select name="${name}">${opts.map(([k, t]) => h`<option value="${k}" ${String(v ?? '') === String(k) ? raw('selected') : ''}>${t}</option>`)}</select></label>`;
const txt = (l, name, v) => h`<label class="fld"><span>${l}</span><textarea name="${name}" rows="3">${v || ''}</textarea></label>`;
const foot = (del, label = '저장') => h`<p class="err" role="alert"></p><footer>${del}<span class="grow"></span><button class="btn pri">${label}</button></footer>`;
const nums = (n, s) => [['', s], ...Array.from({ length: n }, (_, i) => [i + 1, `${i + 1}${s}`])];
const hid = (o) => Object.entries(o).map(([k, v]) => h`<input type="hidden" name="${k}" value="${v || ''}">`);

const acts = {
  demoReset: () => DEMO && openDlg('처음 상태로 되돌릴까요?', h`<p>연습용 사랑방에서 바꾼 내용이 모두 사라지고, 가상 인원 10명의 처음 기록으로 돌아갑니다. 실제 사랑방에는 영향이 없습니다.</p><footer><button type="button" class="btn danger" data-act="demoResetOk">되돌리기</button><span class="grow"></span><button class="btn pri">그대로 두기</button></footer>`, ''),
  demoResetOk: async () => { await V.resetDemo(); shell = false; draft = null; imp = null; dlg.close(); dlg.innerHTML = ''; await start(); },
  // 방금 쓴 글이 다른 기기에도 보이도록, 올리는 동안 잠깐(길어야 2.5초) 기다렸다가 잠근다
  lock: async () => { if (V.unsent()) { toast('기록을 올리고 잠급니다…'); await Promise.race([V.resume(), new Promise((r) => setTimeout(r, 2500))]); } await lock(); },
  close: () => closeDlg(), sync: () => V.resume(),
  week: (d) => { ui.week = addDays(ui.week, +d.d); render(); },
  weekPick: (d) => {
    const mon = d.mon || ui.week.slice(0, 7), [y, m] = mon.split('-').map(Number), cur = sundayOf(today()), move = (n) => iso(new Date(y, m - 1 + n, 1)).slice(0, 7), ms = M.members();
    const list = []; for (let s = sundayOf(iso(new Date(y, m - 1, 7))); s.slice(0, 7) === mon; s = addDays(s, 7)) list.push(s);
    openDlg('주일 고르기', h`<div class="sub in"><div class="weeknav"><button type="button" class="ib" data-act="weekPick" data-mon="${move(-1)}" aria-label="이전 달">${W.icon('left')}</button><div><strong>${y}년 ${m}월</strong></div><button type="button" class="ib" data-act="weekPick" data-mon="${move(1)}" aria-label="다음 달">${W.icon('right')}</button></div><button type="button" class="btn tiny" data-act="weekSet" data-d="${cur}">이번 주로</button></div>
      <div class="sundays">${list.map((s) => { const ws = ms.map((x) => M.week(s, x.id)), n = (f) => ws.filter((w) => w?.[f] === 'y').length, any = ws.some((w) => w?.worship || w?.group); return h`<button type="button" data-act="weekSet" data-d="${s}" aria-pressed="${String(s === ui.week)}"><strong>${md(s)}${s === cur ? h` <span class="tag">이번 주</span>` : ''}</strong><small>${any ? `예배 ${n('worship')}명 · 사랑방 ${n('group')}명` : s > cur ? '다가오는 주일' : '출석 기록 없음'}</small></button>`; })}</div>`, 'ok');
  },
  picOpen: (d) => {
    const mine = evPics?.add.find((p) => p.id === d.id), src = $(`img[data-pic="${CSS.escape(d.id)}"]`)?.src; if (!src) return toast('사진을 불러오지 못했습니다. 인터넷에 연결되어 있는지 확인해 주세요.');
    pv.innerHTML = h`<img src="${src}" alt="사진"><footer><button type="button" class="btn danger" data-act="picDel" data-id="${d.id}">${mine ? '빼기' : '삭제'}</button><span class="grow"></span><button type="button" class="btn pri" data-act="picClose">닫기</button></footer>`; pv.showModal();
  },
  picClose: () => pv.close(),
  picDel: (d) => { pv.close(); if (evPics?.add.some((p) => p.id === d.id)) evPics.add = evPics.add.filter((p) => p.id !== d.id); else { V.remove(d.id); binned('사진을'); } if ($('#pics')) drawPics(); else render(); },
  sView: (d) => { ui.sView = d.v; render(); }, sKind: (d) => { ui.sKind = d.v; render(); },
  copyLine: async (d) => {
    const n = V.get(d.id), t = M.pieces(n, d.f)[+d.i]; if (!t) return;
    try { await navigator.clipboard.writeText(`${D.strip(t)}\n- ${[M.noteName(n), n.who, n.ref].filter(Boolean).join(', ')}`); toast('출처와 함께 복사했습니다.'); } catch { toast('복사하지 못했습니다. 브라우저의 복사 권한을 확인해 주세요.'); }
  },
  fmt: (d) => decorate(d.k, d.v),
  tagGo: (d) => { Object.assign(ui, { sView: 'tags', sTag: d.v, qs: '' }); if (route()[0] === 'sermon') { render(); scrollTo(0, 0); } else go('sermon'); },
  kwAdd: (d) => addTags([d.v]), kwDel: (d) => setTags(curTags().filter((t) => t !== d.v)),
  kwAi: (d) => {
    const all = M.notes(['sermon']), list = d.id ? [V.get(d.id)].filter(Boolean) : all.filter((n) => !M.tagsOf(n).length);
    const ok = list.filter((n) => [n.title, n.body, n.apply].some((x) => x?.trim())); if (!ok.length) return toast('먼저 말씀 정리를 적어 주세요.');
    const p = K.prompt(ok, M.tagCount().map(([t]) => t), [...M.members(), ...M.archived()].map((m) => m.name)); kwAi = { text: p.text, one: d.id || '' };
    openDlg('Claude로 키워드 뽑기', h`<div class="ask"><p>1. <strong>부탁할 글 복사</strong>를 누르고 <a href="https://claude.ai/new" target="_blank" rel="noopener noreferrer">Claude</a>에 붙여 넣으세요. 설교 ${p.used.length}개${p.used.length < ok.length ? ` (남은 ${ok.length - p.used.length}개는 다음에)` : ''}가 들어 있습니다.</p><button type="button" class="btn tiny" data-act="kwCopy">부탁할 글 복사</button><p>2. 받은 답 전체를 아래에 붙여 넣으세요.</p><textarea name="reply" rows="5" placeholder="Claude의 답" aria-label="Claude의 답"></textarea></div><p class="mut">제목, 본문 구절, 말씀 정리, 적용이 전달됩니다. 나누고 싶은 생각, 질문, 비유는 보내지 않고 사랑방원 이름과 휴대폰 번호는 가립니다.</p>${foot('', '다음')}`, 'kwReply');
  },
  kwCopy: async () => { try { await navigator.clipboard.writeText(kwAi.text); toast('복사했습니다. Claude에 붙여 넣어 주세요.'); } catch { toast('복사하지 못했습니다. 브라우저의 복사 권한을 확인해 주세요.'); } },
  weekSet: (d) => { ui.week = d.d; closeDlg(); },
  why: (d) => { const mid = route()[1], v = M.week(ui.week, mid)?.why; M.patchWeek(ui.week, mid, { why: v === d.v ? '' : d.v }); render(); },
  goWeek: (d, el) => { ui.week = sundayOf(d.d); if (!el.hasAttribute('href')) { render(); $('.col-detail .weeknav')?.scrollIntoView({ block: 'center' }); } },
  att: (d) => { const v = M.week(ui.week, d.mid)?.[d.f]; M.patchWeek(ui.week, d.mid, { [d.f]: v === d.v ? '' : d.v }); render(); },
  allIn: () => { for (const m of M.members()) { const w = M.week(ui.week, m.id); if (!w?.worship) M.patchWeek(ui.week, m.id, { worship: 'y', group: w?.group || 'y' }); } render(); toast('체크하지 않은 인원을 모두 출석으로 표시했습니다.'); },
  level: (d) => { const mid = route()[1], v = M.week(ui.week, mid)?.[d.f]; M.patchWeek(ui.week, mid, { [d.f]: v === +d.v ? 0 : +d.v }); render(); },
  logF: (d) => { ui.logF = d.v; ui.moreWeeks = false; render(); },
  prayView: (d) => { ui.prayView = d.v; render(); }, prayMid: (d) => { ui.prayMid = d.v; render(); }, prayOrder: () => { ui.prayNew = !ui.prayNew; render(); },
  prayWho: (d) => { Object.assign(ui, { prayCat: 'member', prayView: 'who', prayMid: d.mid, q: '' }); go('pray'); },
  memoForm: (d) => {
    const x = (d.id && V.get(d.id)) || { mid: d.mid, k: d.k || 'etc', date: today() };
    openDlg(`${V.get(x.mid)?.name || ''} 메모`, h`${hid({ id: d.id, mid: x.mid })}<div class="two">${fld('날짜', 'date', x.date, 'date')}${sel('종류', 'k', Object.entries(M.MEMO), x.k)}</div><label class="fld"><span>내용</span><textarea name="text" rows="6">${x.text || ''}</textarea></label>${foot(d.id && h`<button type="button" class="btn danger" data-act="memoDel" data-id="${d.id}">삭제</button>`)}`, 'memo');
  },
  memoDel: (d) => openDlg('이 메모를 삭제할까요?', h`<p class="pre">${V.get(d.id)?.text}</p><p>휴지통에서 30일 동안 되돌릴 수 있습니다.</p><footer><button type="button" class="btn danger" data-act="memoKill" data-id="${d.id}">삭제</button><span class="grow"></span><button class="btn pri">그대로 두기</button></footer>`, ''),
  memoKill: (d) => { V.remove(d.id); closeDlg(); binned('메모를'); },
  careForm: (d) => {
    const x = (d.id && V.get(d.id)) || { mid: d.mid, how: 'talk', date: today(), why: M.recentWhy(d.mid) };
    openDlg(`${V.get(x.mid)?.name || ''} 연락 기록`, h`${hid({ id: d.id, mid: x.mid })}<fieldset class="radios"><legend>연락 결과</legend>${Object.entries(M.HOW).map(([v, l]) => h`<label><input type="radio" name="how" value="${v}" ${x.how === v ? raw('checked') : ''}><span>${l}</span></label>`)}</fieldset>
      <div class="two">${fld('연락한 날', 'date', x.date, 'date')}${sel('결석 사유 (선택)', 'why', [['', '선택 안 함'], ...Object.entries(M.WHY)], x.why)}</div>${txt('나눈 이야기 (선택)', 'text', x.text)}
      ${fld('다음에 연락할 날 (선택)', 'next', x.next, 'date')}<div class="btns">${[[3, '3일 뒤'], [7, '일주일 뒤'], [14, '2주 뒤']].map(([n, l]) => h`<button type="button" class="btn tiny" data-act="nextIn" data-n="${n}">${l}</button>`)}<button type="button" class="btn tiny" data-act="nextIn">비우기</button></div>
      ${foot(d.id && h`<button type="button" class="btn danger" data-act="careDel" data-id="${d.id}">삭제</button>`)}`, 'care');
  },
  nextIn: (d, el) => { const f = el.form.elements; f.next.value = d.n ? addDays(validDate(f.date.value) ? f.date.value : today(), +d.n) : ''; },
  careDel: (d) => { V.remove(d.id); closeDlg(); binned('연락 기록을'); },
  // 성경
  bibPick: (d) => { const [b, c] = bibAt() || [0, 1]; d.b ? openDlg(B.BOOKS[d.b], W.bibChaps(+d.b, +d.b === b ? c : 0), 'ok') : openDlg('어디를 읽을까요?', W.bibBooks(b), 'ok'); $('.dbody', dlg).scrollTop = 0; },
  bibGo: (d) => {
    if (ui.qb.trim() && !B.parse(ui.qb)) { ui.qbBack = ui.qb.trim(); ui.bibTop = scrollY; } else if (dlg.open) ui.qbBack = '';
    ui.qb = ''; ui.bgo = +d.v || 0; const to = `bible/${+d.b + 1}/${d.c}`; if (dlg.open) { dlg.innerHTML = ''; dlg.close(); }
    if (location.hash === '#/' + to) { render(); if (!ui.bgo) scrollTo(0, 0); } else go(to);
  },
  bibBack: () => { ui.qb = ui.qbBack; ui.qbBack = ''; render(); scrollTo(0, ui.bibTop || 0); },
  bibPart: (d) => { ui.bibPart = d.v; ui.bibMore = 1; render(); },
  bibMore: () => { ui.bibMore++; render(); },
  bibRetry: () => { ui.boff = ''; ui.bf = null; if (ui.qb.trim()) bibSeek(); render(); },
  bv: (d) => { const l = ui.bs.l, v = +d.v; ui.bs.l = l.includes(v) ? l.filter((x) => x !== v) : [...l, v].sort((a, b) => a - b); render(); },
  bvClear: () => { ui.bs.l = []; render(); },
  bvCopy: async () => { try { await navigator.clipboard.writeText(bibSel().text.trim()); toast('말씀을 복사했습니다.'); } catch { toast('복사하지 못했습니다. 브라우저의 복사 권한을 확인해 주세요.'); } },
  bvPut: () => {
    const row = (act, t, s) => h`<button type="button" class="lrow" data-act="bvTo" ${raw(act)}><span class="grow"><strong>${t}</strong><small>${s}</small></span>${W.icon('right')}</button>`, sun = prepSun();
    const near = (ty, n) => M.notes([ty]).slice(0, n).map((x) => row(`data-id="${x.id}"`, M.noteName(x), [M.kindOf(x), sd(x.date), x.ref].filter(Boolean).join(' · ')));
    openDlg('어디에 넣을까요?', h`<p class="mut">${bibSel().label}</p>${row('data-t="prep"', `${md(sun)} 사랑방 준비`, '준비 칸 끝에 넣습니다')}${row('data-t="sermon"', '새 설교 정리', '본문 구절도 함께 적습니다')}${row('data-t="medit"', '새 개인 묵상', '묵상 글을 새로 만듭니다')}${M.notes(['sermon', 'medit']).length ? h`<h3>최근 글 끝에 넣기</h3>${near('sermon', 5)}${near('medit', 3)}` : ''}`, 'ok');
  },
  bvTo: (d) => {
    const s = bibSel(), add = (t) => t?.trim() ? `${t.trimEnd()}\n${s.text}` : s.text; ui.bs.l = [];
    if (d.t === 'prep') { const sun = prepSun(); V.patch(M.prepId(sun), { c: 'prep', date: sun }, { plan: add(M.prep(sun)?.plan) }); closeDlg(); return toast(`${md(sun)} 사랑방 준비에 넣었습니다.`); }
    if (d.id) { const n = V.get(d.id); if (!n) { closeDlg(); return toast('그 글을 찾지 못했습니다. 삭제된 글일 수 있어요.'); } V.patch(d.id, {}, { body: add(n.body) }); closeDlg(); return toast(`‘${M.noteName(n)}’에 넣었습니다.`); }
    const id = uid('n'); V.patch(id, { c: 'note', type: d.t, date: d.t === 'sermon' ? sundayOf(today()) : today() }, { ref: s.label, body: s.text }); closeDlg(); go(`n/${id}/edit`);
  },
  prepGo: (d) => {
    ui.week = d.d; ui.prepPast = d.d === sundayOf(today()); ui.prepOpen = true; if (d.tab) ui.prepTab = { d: d.d, v: d.tab };
    if (route()[0]) go(''); else render(); setTimeout(() => $('.prep')?.scrollIntoView({ block: 'start' }), 60);
  },
  prepTab: (d) => { ui.prepTab = { d: d.d, v: d.v }; render(); },
  chore: (d) => { if (!V.get(d.id)) return; const v = M.setChore(d.id, d.t); render(); toast(v ? '끝낸 일로 표시했습니다. 지난 모임에서 되돌릴 수 있습니다.' : '다시 할 일로 바꿨습니다.'); },
  ansForm: (d) => {
    const r = V.get(d.id); if (!r) return;
    openDlg('기도 응답', h`${hid({ id: d.id })}<p class="pre clip2">${r.c === 'week' ? r.prayer : r.c === 'memo' ? r.text : M.noteName(r)}</p>${fld('응답된 날', 'ans', r.ans || today(), 'date')}${txt('어떻게 응답됐나요? (선택)', 'ansT', r.ansT)}${foot(r.ans && h`<button type="button" class="btn danger" data-act="ansDel" data-id="${d.id}">표시 지우기</button>`)}`, 'ans');
  },
  ansDel: (d) => { if (V.get(d.id)) V.patch(d.id, {}, { ans: '', ansT: '' }); closeDlg(); toast('응답 표시를 지웠습니다.'); },
  prepFold: (d, el) => { ui.prepOpen = el.getAttribute('aria-expanded') !== 'true'; render(); },
  leadAll: (d) => { ui.leadAll[d.id] = !ui.leadAll[d.id]; render(); },
  appFix: async (d, el) => {
    el.disabled = true; el.textContent = '받는 중…'; await V.flush().catch(() => {});
    const own = performance.getEntriesByType('resource').map((x) => x.name.split('?')[0]).filter((u) => u.startsWith(location.origin) && /\.(js|css)$/.test(u) && !/\/sw\.js$/.test(u));
    try { await Promise.all([...new Set([location.pathname, ...own])].map(async (u) => { const r = await fetch(u, { cache: 'reload' }); if (!r.ok) throw 0; })); } catch { el.disabled = false; el.textContent = '앱 새로 받기'; return toast('인터넷에 연결되지 않아 받지 못했습니다. 연결을 확인하고 다시 눌러 주세요.'); }
    for (const r of await navigator.serviceWorker?.getRegistrations() || []) if (location.href.startsWith(r.scope)) await r.unregister();
    for (const k of await caches.keys()) if (k.startsWith('sarangbang-') && !k.startsWith('sarangbang-bible')) await caches.delete(k);
    location.reload();
  },
  prepWeek: (d) => { ui.prepPast = d.v === '0'; render(); },
  todoFold: () => { ui.todoOpen = !ui.todoOpen; localStorage.todo = ui.todoOpen ? '1' : '0'; render(); },
  moreWeeks: () => { ui.moreWeeks = true; render(); },
  month: (d) => { const [y, m] = ui.month.split('-').map(Number); ui.month = iso(new Date(y, m - 1 + +d.d, 1)).slice(0, 7); render(); },
  thisMonth: () => { ui.month = today().slice(0, 7); ui.day = today(); render(); },
  day: (d) => { ui.day = d.d; render(); }, evFilter: (d) => { ui.evFilter = d.v; render(); },
  prayCat: (d) => { ui.prayCat = d.v; render(); },
  copyPray: async (d) => {
    const l = M.members().map((m) => [m.name, M.prayers(m.id).filter((x) => x.k !== 'note' && sundayOf(x.date) === d.d).map((x) => x.r.prayer || x.r.text).join('\n')]).filter((x) => x[1]);
    try { await navigator.clipboard.writeText(`[${md(d.d)} 주일 기도제목]\n\n` + l.map(([n, p]) => `${n}\n${p}`).join('\n\n')); toast('기도제목을 복사했습니다.'); } catch { toast('복사하지 못했습니다. 브라우저의 복사 권한을 확인해 주세요.'); }
  },
  memberForm: (d) => {
    const m = (d.id && V.get(d.id)) || {};
    openDlg(d.id ? '인적사항 수정' : '사랑방원 추가', h`${hid({ id: d.id })}${fld('이름', 'name', m.name, 'text', 'required autocomplete="off"')}
      <div class="three">${fld('태어난 해', 'by', m.by, 'number', 'min="1900" max="2100" placeholder="선택"')}${sel('월', 'bm', nums(12, '월'), m.bm)}${sel('일', 'bd', nums(31, '일'), m.bd)}</div>
      ${fld('연락처', 'phone', m.phone, 'tel', 'autocomplete="off"')}${txt('하는 일 · 학교', 'job', m.job)}${txt('사는 곳', 'home', m.home)}${fld('사랑방 등록일', 'joined', m.joined, 'date')}${Object.entries(T.TEXT).slice(2).map(([k, l]) => txt(l, k, m[k]))}${m.raw ? txt('날짜 없이 보관된 메모', 'raw', m.raw) : ''}
      ${foot(d.id && h`<button type="button" class="btn danger" data-act="memberDel" data-id="${d.id}">명단에서 빼기</button>`)}`, 'member');
  },
  importForm: (d) => openDlg('메모·파일 가져오기', h`${hid({ who: d.who })}<p>${d.who ? h`<strong>${d.who}</strong> 님에 대해 적어 둔 메모를 붙여 넣거나 파일을 고르세요.` : '메모나 엑셀 표를 붙여 넣거나 파일을 고르세요. 알아서 구분합니다.'}</p>
    <label class="drop"><strong>파일 고르기</strong><small>사진 · PDF · 한글 · 워드 · 엑셀 · 텍스트</small><input type="file" multiple class="sr" data-change="importFile"></label>
    <label class="fld"><span>직접 붙여넣기</span><textarea name="text" rows="7" placeholder="${d.who ? '' : '홍길동\n'}직장인, 본가 강릉 / 교대 근무라 예배는 격주로 / 등산 좋아함"></textarea></label>
    <p class="mut">${d.who ? '' : '메모는 사람마다 첫 줄에 이름을 적으면 여러 명도 나뉩니다. 엑셀은 제목 줄까지 복사해 주세요. '}이 단계에서는 이 앱 안에서만 처리되고, 파일 자체는 저장하지 않습니다.</p>${foot('', '다음')}`, 'import1'),
  fileCopy: async () => { try { await navigator.clipboard.writeText(T.filePrompt()); } catch { return toast('복사하지 못했습니다. 브라우저의 복사 권한을 확인해 주세요.'); } toast('복사했습니다. Claude에 붙여 넣고 파일도 첨부해 주세요.'); },
  sheetPick: (d) => useSheet(+d.i),
  memoCopy: async () => {
    memoRead(); const src = imp.people.map((p) => p.src).filter(Boolean).join('\n'), m = T.mask(imp.people.map((p) => ({ name: p.name, text: p.src || '' })), [...M.members(), ...M.archived()].map((x) => x.name));
    try { await navigator.clipboard.writeText(T.prompt(m.body)); } catch { return toast('복사하지 못했습니다. 브라우저의 복사 권한을 확인해 주세요.'); }
    imp.sent = { ...m, src }; drawMemo(); $('.ask', dlg)?.scrollIntoView({ block: 'nearest' }); toast('복사했습니다. Claude에 붙여 넣어 주세요.');
  },
  memoReply: () => { const t = $('.ask textarea', dlg).value, er = $('.ask .rerr', dlg); const r = T.isReply(t) && T.readReply(t, imp.sent); if (!r) { er.textContent = 'Claude가 답한 내용 전체를 복사해 붙여 넣어 주세요.'; return; } useReply(r); },
  memoDrop: (d) => { memoRead(); imp.people.splice(+d.i, 1); drawMemo(); },
  importUndo: () => { for (const u of imp.undo) u.old ? V.patch(u.id, {}, u.old) : V.wipe(u.id); const n = imp.count; imp = null; closeDlg(); toast(`방금 넣은 ${n}명을 되돌렸습니다.`); },
  memberDel: (d) => { const m = V.get(d.id); openDlg(`${m.name} 님을 명단에서 뺄까요?`, h`<p><strong>보관</strong>하면 명단에서만 빠지고 기록은 남습니다. 설정에서 언제든 되돌릴 수 있어요.</p><p><strong>삭제</strong>하면 출석, 기도제목, 일정, 훈련 기록까지 휴지통으로 옮기고, 30일 뒤 완전히 지웁니다.</p><footer><button type="button" class="btn danger" data-act="memberPurge" data-id="${d.id}">삭제</button><span class="grow"></span>${m.archived ? '' : h`<button type="button" class="btn pri" data-act="memberArchive" data-id="${d.id}">보관</button>`}</footer>`, ''); },
  memberArchive: (d) => { V.patch(d.id, {}, { archived: true }); closeDlg(); go(''); toast('보관했습니다. 설정에서 되돌릴 수 있어요.'); },
  memberPurge: (d) => { const n = V.get(d.id).name; M.purgeMember(d.id); closeDlg(); go(''); binned(`${n} 님의 기록을`); },
  unarchive: (d) => { V.patch(d.id, {}, { archived: false }); render(); },
  eventForm: (d) => {
    evPics = { id: d.id || uid('e'), add: [] };
    const e = (d.id && V.get(d.id)) || { type: d.type || 'church', mid: d.mid, date: d.date || (ui.day >= today() ? ui.day : today()) };
    const ms = [...M.members(), ...M.archived().filter((m) => m.id === e.mid)];
    openDlg(d.id ? '일정 수정' : '일정 추가', h`${hid({ id: evPics.id })}<div class="two">${sel('종류', 'type', Object.entries(M.EVENT), e.type)}${sel('사람', 'mid', [['', '전체 / 없음'], ...ms.map((m) => [m.id, m.name])], e.mid)}</div>
      ${fld('제목 (비우면 자동)', 'title', e.title, 'text', 'autocomplete="off"')}<div class="two">${fld('날짜', 'date', e.date, 'date', 'required')}${fld('시간', 'time', e.time, 'time')}</div>${fld('끝나는 날 (여러 날일 때)', 'end', e.end, 'date')}
      ${txt('메모 · 나눈 이야기', 'memo', e.memo)}${W.picBox(evPics.id)}<label class="ck"><input type="checkbox" name="yearly" ${e.yearly ? raw('checked') : ''}>매년 반복</label><label class="ck"><input type="checkbox" name="done" ${e.done ? raw('checked') : ''}>완료함</label>
      ${foot(d.id && h`<button type="button" class="btn danger" data-act="eventDel" data-id="${d.id}">삭제</button>`)}`, 'event'); P.fill(dlg); drawWait();
  },
  eventDel: (d) => { V.remove(...M.withPics(d.id)); closeDlg(); binned('일정을'); },
  trainForm: (d) => {
    const t = (d.id && V.get(d.id)) || {}, ts = M.trainings(), i = ts.findIndex((x) => x.id === d.id);
    openDlg(d.id ? '훈련 수정' : '훈련 추가', h`${hid({ id: d.id })}${fld('훈련 이름', 'name', t.name, 'text', 'required autocomplete="off"')}<div class="two">${fld('전체 주차 (선택)', 'steps', t.steps, 'number', 'min="1" max="200"')}${sel('순서', 'pos', Array.from({ length: ts.length + (d.id ? 0 : 1) }, (_, k) => [k, `${k + 1}번째`]), d.id ? i : ts.length)}</div>${foot(d.id && h`<button type="button" class="btn danger" data-act="trainDelAsk" data-id="${d.id}">삭제</button>`)}`, 'train');
  },
  trainDelAsk: (d) => { const t = V.get(d.id); openDlg(`‘${t.name}’ 훈련을 삭제할까요?`, h`<p>모든 사람의 이 훈련 수강 기록도 함께 지웁니다. 휴지통에서 30일 동안 되돌릴 수 있습니다.</p><footer><span class="grow"></span><button type="button" class="btn danger" data-act="trainDel" data-id="${d.id}">삭제</button></footer>`, ''); },
  trainDel: (d) => { V.remove(d.id, ...V.all('prog').filter((p) => p.tid === d.id).map((p) => p.id)); closeDlg(); binned('훈련을'); },
  trainSeed: () => { ['새가족반', '일대일 양육', '제자훈련', '사역훈련'].forEach((name, order) => V.patch(uid('t'), { c: 'training', name, order }, {})); render(); },
  progForm: (d) => {
    const t = V.get(d.tid), m = V.get(d.mid), p = M.prog(d.tid, d.mid) || {};
    openDlg(`${m.name} · ${t.name}`, h`${hid({ tid: d.tid, mid: d.mid })}<fieldset class="radios"><legend>수강 상태</legend>${[['', '미수강'], ['on', '진행 중'], ['done', '수료']].map(([v, l]) => h`<label><input type="radio" name="s" value="${v}" ${(p.s || '') === v ? raw('checked') : ''}><span>${l}</span></label>`)}</fieldset>
      <div class="two">${fld(`들은 주차${t.steps ? ` (전체 ${t.steps}주)` : ''}`, 'step', p.step, 'number', `min="0" max="${+t.steps || 200}"`)}${fld('수료일', 'date', p.date, 'date')}</div>${txt('메모', 'memo', p.memo)}${foot()}`, 'prog');
  },
  atBtn: () => { const t = $('.rt[data-f=body]'), at = (document.activeElement === t ? R.sel(t)?.e : null) ?? (ft === t && fsel ? fsel.e : R.plain(t).length); t.focus({ preventScroll: true }); R.setSel(t, at); const b = R.before(t); R.insert(t, (b && !/\s$/.test(b) ? ' ' : '') + '@'); },
  doneNote: (d) => V.get(d.id) ? go('n/' + d.id, true) : go(d.type === 'sermon' ? 'sermon' : 'pray', true),
  delNote: (d) => openDlg('이 글을 삭제할까요?', h`<p>${M.noteName(V.get(d.id))}</p><p>휴지통에서 30일 동안 되돌릴 수 있습니다.</p><footer><span class="grow"></span><button type="button" class="btn danger" data-act="delNoteYes" data-id="${d.id}">삭제</button></footer>`, ''),
  delNoteYes: (d) => { const t = V.get(d.id).type; V.remove(...M.withPics(d.id)); closeDlg(); go(t === 'sermon' ? 'sermon' : 'pray', true); binned('글을'); },
  pref: (d) => { pref[d.k] = d.k === 'lockMin' ? +d.v : d.v; localStorage[d.k] = d.v; applyTheme(); touchIdle(); render(); },
  pinForm: () => openDlg('비밀번호 변경', h`<p>이 기기에서 쓰는 숫자 4자리만 바뀝니다.</p>${pin('old', '지금 비밀번호')}${pin2}${foot('', '변경')}`, 'pin'),
  codeShow: () => openDlg('연결 코드 보기', h`${pin('pin', '비밀번호')}${foot('', '보기')}`, 'codeShow'),
  codeNew: () => openDlg('연결 코드 새로 만들기', h`<p>예전 코드는 쓸 수 없게 됩니다. 이미 연결된 다른 기기에서는 새 코드를 한 번 넣어야 할 수 있어요.</p>${pin('pin', '비밀번호')}${foot('', '새로 만들기')}`, 'codeNew'),
  joinForm: () => openDlg('다른 기기의 사랑방과 연결', h`<p>이 기기의 기록은 지워지지 않고 함께 합쳐집니다.</p>${codeField}${pin('pin', '이 기기의 비밀번호')}${foot('', '연결하기')}`, 'join'),
  backup: async () => { const u = URL.createObjectURL(new Blob([await V.exportFile()], { type: 'application/json' })), a = Object.assign(document.createElement('a'), { href: u, download: `사랑방-백업-${today()}.json` }); a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); M.setBackup({ at: today(), later: '' }); render(); toast(V.exportFile.missing ? `백업 파일을 만들었습니다. 사진 ${V.exportFile.missing}장은 이 기기에 없어 넣지 못했습니다.` : '백업 파일을 만들었습니다. 내려받은 파일을 안전한 곳에 두세요.'); },
  backupLater: () => { M.setBackup({ later: addDays(today(), 7) }); render(); },
  binBack: (d) => {
    const t = M.trash().find((x) => x.at === +d.at); if (!t) return render();
    if (M.orphan(t) && t.r.c === 'pic') return toast(V.peek(t.r.of)?.del && V.trashed().some((x) => x.id === t.r.of) ? '먼저 사진이 있던 글이나 일정을 되돌려 주세요.' : '사진이 있던 기록이 이미 지워져 되돌릴 수 없습니다.');
    if (M.orphan(t)) { const m = V.peek(t.r.mid); return toast(m?.name ? `먼저 ${m.name} 님을 되돌려 주세요.` : '이 기록의 사람이 이미 지워져 되돌릴 수 없습니다.'); }
    V.restore(...t.ids); render(); toast('되돌렸습니다.');
  },
  binAsk: (d) => { const t = d.at && M.trash().find((x) => x.at === +d.at); openDlg(t ? '지금 완전히 지울까요?' : '휴지통을 비울까요?', h`${t ? h`<p class="pre clip2">${t.name || t.kind}</p>` : ''}<p>동기화하는 모든 기기에서 지워지며 되돌릴 수 없습니다. 이미 저장해 둔 백업 파일에는 남아 있습니다.</p><footer><button type="button" class="btn danger" data-act="binKill" data-at="${d.at || ''}">완전히 지우기</button><span class="grow"></span><button class="btn pri">그대로 두기</button></footer>`, 'ok'); },
  binKill: (d) => {
    const l = M.trash().filter((x) => !d.at || x.at === +d.at), people = l.filter((x) => x.r.c === 'member').map((x) => x.r.id);
    V.wipe(...l.flatMap((x) => x.ids), ...V.trashed().filter((r) => people.includes(r.mid)).map((r) => r.id)); closeDlg(); toast('완전히 지웠습니다.');
  },
};
const binned = (what) => toast(`${what} 휴지통으로 옮겼습니다. 설정에서 30일 안에 되돌릴 수 있어요.`);

// ---------- 사진 ----------
let evPics = null; // 일정 창에서 고른, 아직 저장하지 않은 사진
const pv = Object.assign(document.createElement('dialog'), { id: 'pv' }); document.body.append(pv);
pv.addEventListener('click', (e) => { if (e.target === pv) pv.close(); });
const picHome = () => $('#pics', dlg.open ? dlg : document);
function drawPics() {
  const e = picHome(); if (!e) return; const l = [...M.pics(e.dataset.of), ...(dlg.open ? evPics?.add || [] : [])], box = e.closest('.picbox');
  e.innerHTML = W.picGrid(l); $('h3 small', box).textContent = l.length ? `${l.length}장` : ''; P.fill(e); drawWait();
}
async function drawWait() {
  const e = $('#picwait'); if (!e || !V.cloudOn()) return; const s = await V.picState();
  if (e.isConnected) e.textContent = !s.wait ? '' : s.denied ? `서버가 아직 사진을 받지 않아 ${s.wait}장이 이 기기에만 있습니다.` : `${s.wait}장을 올리는 중이거나 연결을 기다리고 있습니다.`;
}
let picBusy = Promise.resolve();
function addPics(files) {
  const of = picHome()?.dataset.of, ev = dlg.open ? evPics : null; if (!of) return Promise.resolve();
  const p = picBusy.then(() => takePics(files, of, ev)); picBusy = p.catch(() => {}); return p;
}
async function takePics(files, of, ev) {
  const l = files.filter((f) => f.type.startsWith('image/')); if (!l.length) return toast('사진 파일만 넣을 수 있습니다.');
  const take = l.slice(0, Math.max(0, P.MAX - M.pics(of).length - (ev ? ev.add.length : 0))); let bad = 0;
  if (take.length < l.length) toast(`사진은 ${P.MAX}장까지 넣을 수 있습니다.`);
  for (const f of take) try {
    const x = await P.shrink(f), p = { id: uid('i'), at: Date.now(), w: x.w, h: x.h };
    if (!V.isOpen() || (ev ? evPics !== ev : !V.get(of) && draft?.id !== of)) return;   // 잠갔거나 창을 닫음
    if (ev) { ev.add.push({ ...p, blob: x.blob }); P.hold(p.id, x.blob); } else { await P.put(p.id, x.blob); save({ dataset: { scope: `note|${of}` } }, {}); V.patch(p.id, { c: 'pic' }, { of, at: p.at, w: p.w, h: p.h }); }
    drawPics();
  } catch (x) { if (x.code === 'BADPIC') bad++; else throw x; }
  if (bad) toast(`사진 ${bad}장을 읽지 못했습니다. JPG나 PNG로 바꿔서 넣어 주세요.`);
}
// ---------- 성경 ----------
const prepSun = () => { const s = sundayOf(today()); return s === today() ? s : addDays(s, 7); };
const bibSel = () => { const [b, c] = bibAt(); return B.picked(b, c, B.rows(B.peek(b)[c - 1]).filter((x) => ui.bs.l.includes(x.a))); };
const bibDraw = () => { const e = $('#bmain'), x = bibAt(); if (e && x) { e.innerHTML = W.bibMain(...x); e.closest('.bib').classList.toggle('has-sel', !ui.qb.trim() && ui.bs.l.length > 0); if (!ui.qb.trim()) bibReady(); } };
// 아직 읽지 않은 책이면 읽어 와서 다시 그리고, 찾아온 절이 있으면 그 자리로 옮긴다
function bibReady() {
  const x = bibAt(); if (!x || ui.qb.trim()) return; const [b, c] = x, k = x.join('/');
  if (!B.peek(b)) { if (ui.boff !== k) B.load(b).then(() => { ui.boff = ''; }, () => { ui.boff = k; }).then(() => { if (V.isOpen() && bibAt()?.join('/') === k) bibDraw(); }); return; }
  if (ui.bgo) { const v = ui.bgo; ui.bgo = 0; setTimeout(() => { const e = [...document.querySelectorAll('.bv')].filter((y) => +y.dataset.v <= v).at(-1); if (e) { e.classList.add('hit'); e.scrollIntoView({ block: 'center' }); } }); }
}
let bibT;
function bibSeek() {
  clearTimeout(bibT); const q = ui.qb.trim(); ui.bibMore = 1; ui.bibPart = 'all';
  if (q.length < 2 || B.parse(q) || (ui.bf?.q === q && ui.bf.state === 'ok')) return bibDraw();
  bibT = setTimeout(async () => {
    const f = ui.bf = { q, state: 'load', n: 0 }, mine = () => ui.bf === f && V.isOpen();
    try { f.l = await B.search(q, (n) => { f.n = n; const e = $('#bwait'); if (e && mine()) e.textContent = `성경을 불러오는 중 ${n}/66`; }); f.state = 'ok'; } catch { f.state = 'off'; }
    if (mine() && ui.qb.trim() === q) bibDraw();
  }, 250);
  bibDraw();
}
let restoreText = '', imp = null, kwAi = null, kwT;
// 설교 쓰기 화면의 키워드
const kwNote = () => { const id = $('#kw')?.dataset.id; return id && (V.get(id) || (draft?.id === id ? draft : null)); };
const curTags = () => { const n = kwNote(); return n ? M.tagsOf(n) : []; };
const drawKeys = () => { const n = kwNote(); if (n) $('#kw').innerHTML = W.keyBox(n); };
function setTags(l) { const id = $('#kw')?.dataset.id; if (!id) return; save({ dataset: { scope: `note|${id}` } }, { tags: l.join(', ') }); drawKeys(); }
function addTags(l) { const has = curTags(), all = [...new Set([...has, ...l])]; if (all.length > K.MAX) toast(`키워드는 ${K.MAX}개까지 넣을 수 있습니다.`); setTags(all.slice(0, K.MAX)); }
const doneDlg = (n = imp.undo.length) => openDlg(`${imp.count = n}명을 넣었습니다`, h`<p>명단에서 이름을 누르면 내용을 확인하고 고칠 수 있어요. 생일은 캘린더에도 표시됩니다.</p><footer><button type="button" class="btn danger" data-act="importUndo">되돌리기</button><span class="grow"></span><button class="btn pri">확인</button></footer>`, 'ok');
const findM = (n) => [...M.members(), ...M.archived()].filter((m) => m.name === n.trim());
const memoTag = (n) => { const l = findM(n); return !n.trim() ? '이름 필요' : l.length > 1 ? `같은 이름 ${l.length}명` : l.length ? '기존 기록에 덧붙임' : '새로 추가'; };
function memoRead() { const f = $('form', dlg); if (!f || !imp?.people) return; if (f.elements.date) imp.date = f.elements.date.value; for (const [k, v] of new FormData(f)) { const m = k.match(/^(\d+)\.(\w+)$/); if (m) imp.people[+m[1]][m[2]] = v.trim(); } }
function takeText(text, who) {
  if (!text) return '메모나 표를 붙여 넣거나 파일을 골라 주세요.';
  if (T.isReply(text)) { const r = T.readReply(text, imp?.sent); if (!r) return 'Claude가 답한 내용 전체를 복사해 붙여 넣어 주세요.'; if (!imp?.people) imp = { who }; return useReply(r); }
  if (who || !T.isTable(text)) {
    let parts = T.splitPeople(text, [...M.members(), ...M.archived()].map((m) => m.name));
    const others = who ? parts.map((p) => p.name).filter((n) => n && n !== who) : [], mine = parts.filter((p) => p.name === who);
    if (who) parts = [{ name: who, text: others.length && mine.length ? mine.map((p) => p.text).join('\n') : others.length ? text : parts.map((p) => p.text).join('\n') }];   // 그 사람 부분만
    imp = { who, people: parts.map((p) => ({ name: p.name, src: p.text, ...T.classify(p.text) })) };
    if (others.length) imp.people[0].check.push(mine.length ? `${others.join(', ')} 님의 내용은 빼고 ${who} 님 부분만 가져왔습니다.` : `글에 다른 이름(${others.join(', ')})이 적혀 있습니다. ${who} 님의 내용이 맞는지 확인해 주세요.`);
    return drawMemo();
  }
  const rows = I.readTable(text);
  imp = I.analyze(rows); if (!imp.body.length) return '제목 줄만 있습니다. 사람이 적힌 줄까지 함께 복사해 주세요.';
  drawImport();
}
const dropPics = () => { imp?.pics?.forEach((x) => URL.revokeObjectURL(x.url)); };
// 고른 파일: 글과 표는 기기에서 읽고, 사진과 PDF 는 Claude 에게 첨부하도록 안내한다
async function takeFiles(list, who) {
  const files = [...list]; if (!files.length) return; const er = $('.err', dlg); er.textContent = '파일을 읽는 중…';
  try {
    const got = await Promise.all(files.map((f) => F.readFile(f))), asks = got.filter((x) => x.ask);
    if (!V.isOpen() || !er.isConnected) return;
    if (asks.length && asks.length < got.length) throw new F.FileError('사진·PDF와 다른 파일은 따로 넣어 주세요.');
    if (!asks.length && got.length > 1) throw new F.FileError('한글, 워드, 엑셀, 텍스트 파일은 한 번에 하나씩 넣어 주세요.');
    dropPics();
    if (asks.length) { imp = { who, pics: files.map((f, i) => ({ name: f.name, url: URL.createObjectURL(f), img: got[i].ask === 'image' })) }; return drawAsk(); }
    if (got[0].text) { imp = null; er.textContent = takeText(got[0].text, who) || ''; return; }
    imp = { who, sheets: got[0].sheets, rest: got[0].rest }; useSheet(0);
  } catch (e) { if (!(e instanceof F.FileError)) console.error(e); if (er.isConnected) er.textContent = e instanceof F.FileError ? e.message : '파일을 읽지 못했습니다. 파일이 열리는지 확인하거나 내용을 복사해 붙여 넣어 주세요.'; }
}
function useSheet(i) {
  const { who, sheets, rest } = imp, a = I.analyze(sheets[i].rows), at = a.map.indexOf('name');
  if (who) { a.body = a.body.filter((r) => r[at]?.replace(/\s+/g, ' ') === who); if (!a.body.length) { $('.err', dlg).textContent = `표에서 ${who} 님을 찾지 못했습니다.`; return; } }
  imp = { ...a, who, sheets, rest, sheet: i }; drawImport(); dlg.scrollTop = 0;
}
const picView = () => imp.pics?.length ? h`<div class="pics">${imp.pics.map((p) => h`<a href="${p.url}" target="_blank" rel="noopener">${p.img ? h`<img src="${p.url}" alt="${p.name}">` : h`<span>${p.name}</span>`}</a>`)}</div>` : '';
function drawAsk() {
  openDlg('사진 · PDF 읽기', h`${picView()}<div class="ask"><strong>Claude가 파일을 읽고 정리합니다</strong>
      <ol class="steps"><li><button type="button" class="btn tiny" data-act="fileCopy">부탁할 글 복사</button></li><li><a href="https://claude.ai/new" target="_blank" rel="noopener noreferrer">Claude 열기</a> → 글을 붙여넣고 <strong>위 파일${imp.pics.length > 1 ? ` ${imp.pics.length}개` : ''}를 첨부</strong>해 보내기</li><li>답을 복사해 아래에 붙여넣기</li></ol>
      <textarea rows="3" aria-label="Claude의 답" placeholder="Claude의 답"></textarea><p class="rerr" role="alert"></p><button type="button" class="btn soft" data-act="memoReply">답 가져오기</button>
      <small class="mut">파일을 첨부하면 이름과 연락처를 포함해 파일에 보이는 모든 내용이 Claude에 전달됩니다. 이 앱은 파일을 저장하거나 보내지 않습니다.</small></div>
    <footer><button type="button" class="btn soft" data-act="importForm" data-who="${imp.who || ''}">다른 파일 고르기</button></footer>`, 'ask');
}
function useReply({ people, missing }) {
  const src = (p, i) => p.src ?? imp.people?.find((x) => x.name && x.name === p.name)?.src ?? imp.people?.[i]?.src ?? '';
  imp = { ...imp, done: true, missing, people: people.map((p, i) => ({ ...p, src: src(p, i) })) }; if (imp.who && people.length === 1) { const x = imp.people[0]; if (x.name && x.name !== imp.who) x.check.push(`파일이나 메모에 다른 이름(${x.name})이 적혀 있습니다. ${imp.who} 님의 내용이 맞는지 확인해 주세요.`); x.name = imp.who; } drawMemo(); dlg.scrollTop = 0;
}
function drawMemo() {
  const at = dlg.scrollTop, n = imp.people.length;
  const row = (i, k, l, v, one) => h`<label class="fld"><span>${l}</span>${one ? h`<input name="${i}.${k}" value="${v || ''}" autocomplete="off">` : h`<textarea name="${i}.${k}" rows="1">${v || ''}</textarea>`}</label>`;
  openDlg(imp.done ? '이렇게 정리했어요' : '이렇게 나눠 봤어요', h`${imp.done ? picView() : ''}${imp.done ? h`<p class="mut">${imp.pics ? '사진·PDF는 앱이 직접 읽지 못합니다. 이름, 연락처, 날짜를 위 파일과 비교해 주세요.' : imp.missing ? '원래 메모와 대조했습니다. 빨간 글씨가 있으면 확인해 주세요.' : '원래 메모가 남아 있지 않아 대조하지 못했습니다. 내용을 직접 확인해 주세요.'}</p>${imp.missing?.length ? h`<div class="chk"><strong>정리에서 빠졌을 수 있는 내용</strong>${imp.missing.map((x) => h`<p>${x}</p>`)}</div>` : ''}` : h`<div class="ask"><strong>Claude가 문맥까지 읽고 정리하게 하기</strong>
      <p>아래 분류는 낱말만 보고 나눈 초안입니다. 더 정확하게 하려면 Claude에게 맡기세요.</p>
      <ol class="steps"><li><button type="button" class="btn tiny" data-act="memoCopy">${imp.sent ? '다시 복사' : '부탁할 글 복사'}</button></li><li><a href="https://claude.ai/new" target="_blank" rel="noopener noreferrer">Claude 열기</a> → 붙여넣고 보내기</li><li>답을 복사해 아래에 붙여넣기</li></ol>
      <textarea rows="2" aria-label="Claude의 답" placeholder="Claude의 답"></textarea><p class="rerr" role="alert"></p><button type="button" class="btn soft" data-act="memoReply">답 가져오기</button>
      <small class="mut">알아본 이름과 휴대폰 번호는 가리고 복사하지만, 나머지 메모 내용은 Claude에 전달됩니다.</small></div>`}
    ${imp.people.map((p, i) => h`<section class="person"><div class="sub in"><strong>${n > 1 ? `${i + 1}번째 사람` : '정리한 내용'}</strong><span class="tag" data-tag="${i}">${memoTag(p.name)}</span>${n > 1 ? h`<button type="button" class="btn tiny" data-act="memoDrop" data-i="${i}">빼기</button>` : ''}</div>
      ${p.check?.length ? h`<div class="chk"><strong>확인해 주세요</strong>${p.check.map((x) => h`<p>${x}</p>`)}</div>` : ''}
      <label class="fld"><span>이름</span><input name="${i}.name" value="${p.name}" list="mnames" autocomplete="off" data-change="memoName" data-i="${i}"></label>
      ${Object.entries(T.TEXT).map(([k, l]) => row(i, k, l, p[k]))}<div class="three">${Object.entries(T.FIXED).map(([k, l]) => row(i, k, l, p[k], true))}</div>
      ${p.src ? h`<details><summary>원래 메모</summary><p class="pre">${p.src}</p></details>` : ''}</section>`)}
    <datalist id="mnames">${M.members().map((m) => h`<option value="${m.name}">`)}</datalist>
    ${fld('메모한 날짜', 'date', imp.date || today(), 'date')}<p class="mut">원래 메모는 이 날짜로 ‘쌓인 기록’에 그대로 보관합니다. 이미 있는 내용은 지우지 않고 뒤에 덧붙입니다.</p>${foot(h`<button type="button" class="btn soft" data-act="importForm" data-who="${imp.who || ''}">다시 붙여넣기</button>`, `${n}명 넣기`)}`, 'memo2');
  dlg.scrollTop = at;
}
const KIND = { new: '새로 추가', fill: '빈칸 채움', same: '이미 있음', dup: '표 안에서 중복' };
function drawImport() {
  const at = dlg.scrollTop;
  imp.plan = I.plan(I.people(imp), [...M.members(), ...M.archived()]);
  const n = (k) => imp.plan.filter((x) => x.kind === k).length, go = n('new') + n('fill');
  const birth = (p) => p.bm ? `${p.by ? p.by + '.' : ''}${p.bm}.${p.bd}` : p.by ? `${p.by}년생` : '';
  openDlg('이렇게 넣을까요?', h`${imp.sheets?.length > 1 ? h`<h3>넣을 표</h3><div class="chips">${imp.sheets.map((s, i) => h`<button type="button" data-act="sheetPick" data-i="${i}" aria-pressed="${String(i === imp.sheet)}">${s.name}</button>`)}</div>` : ''}${imp.rest ? h`<p class="alert">표 밖에 적힌 글은 넣지 않습니다. 필요하면 그 부분만 복사해 따로 붙여 넣어 주세요.</p>` : ''}<h3>열 확인</h3><div class="cols">${imp.cols.map((c, i) => h`<label><span><strong>${c.title}</strong><small class="clip">${c.sample}</small></span><select data-change="impMap" data-i="${i}" aria-label="${c.title} 열을 넣을 곳">${Object.entries(I.FIELDS).map(([k, l]) => h`<option value="${k}" ${imp.map[i] === k ? raw('selected') : ''}>${l}</option>`)}</select></label>`)}</div>
    <h3>${imp.plan.length ? `미리보기 ${imp.plan.length}명` : '미리보기'}</h3>${imp.plan.length ? h`<div class="prev">${imp.plan.map((x) => h`<div><span class="grow"><strong>${x.p.name}</strong><small>${((v) => [birth(v), v.phone, v.job, v.home, ...['faith', 'attend', 'interest', 'trait'].filter((k) => v[k]).map((k) => I.FIELDS[k])].filter(Boolean).join(' · ') || (x.kind === 'new' ? '이름만' : ''))(x.kind === 'fill' ? x.add : x.p)}</small>${x.warn.length ? h`<small class="w">${x.warn.join(', ')}</small>` : ''}</span><span class="tag ${x.kind === 'new' ? 'k-member' : ''}">${KIND[x.kind]}</span></div>`)}</div>` : h`<p class="mut">이름 열을 골라 주세요.</p>`}
    ${n('fill') ? h`<p class="mut">이미 있는 사람은 비어 있는 칸만 채우고, 적어 둔 내용은 바꾸지 않습니다.</p>` : ''}
    <p class="err" role="alert"></p><footer><button type="button" class="btn soft" data-act="importForm">다시 붙여넣기</button><span class="grow"></span><button class="btn pri" ${go ? '' : raw('disabled')}>${go ? `${go}명 넣기` : '넣을 사람 없음'}</button></footer>`, 'import2');
  dlg.scrollTop = at;
}
const int = (v) => v ? +v : '';
const forms = {
  unlock: async (d, f) => { try { await V.unlock(d.pin); } catch (e) { f.reset(); f.elements.pin.focus(); throw e; } enter(); },
  create: async (d) => { const m = badPin(d); if (m) return m; const code = await V.create(d.pin); enter(); codeDlg('연결 코드를 적어 두세요', code); },
  code: async (d) => { const m = badPin(d); if (m) return m; await V.openWithCode(d.code, d.pin); enter(); toast('이 기기를 연결했습니다.'); },
  ok: () => closeDlg(), '': () => closeDlg(),
  member: (d) => {
    const name = d.name.trim(); if (!name) return '이름을 적어 주세요.';
    if (!!d.bm !== !!d.bd) return '생일은 월과 일을 함께 골라 주세요.';
    if (d.bm && !validDate(`2000-${d.bm.padStart(2, '0')}-${d.bd.padStart(2, '0')}`)) return '없는 날짜입니다. 생일을 확인해 주세요.';
    const id = d.id || uid('m');
    V.patch(id, { c: 'member' }, { name, by: int(d.by), bm: int(d.bm), bd: int(d.bd), phone: d.phone.trim(), job: d.job.trim(), home: d.home.trim(), joined: d.joined, ...Object.fromEntries(['faith', 'attend', 'interest', 'trait', 'raw'].filter((k) => k in d).map((k) => [k, d[k].trim()])) }); closeDlg();
  },
  ask: () => {},
  import1: (d) => takeText(d.text.trim(), d.who),
  import2: () => {
    imp.undo = [];
    for (const x of imp.plan) {
      if (x.kind === 'new') { const id = uid('m'); V.patch(id, { c: 'member' }, x.p); imp.undo.push({ id }); }
      if (x.kind === 'fill') { const m = V.get(x.id); imp.undo.push({ id: x.id, old: Object.fromEntries(Object.keys(x.add).map((k) => [k, m[k] ?? ''])) }); V.patch(x.id, {}, x.add); }
    }
    doneDlg();
  },
  memo: (d) => {
    const text = d.text.trim(); if (!text) return '내용을 적어 주세요.'; if (!validDate(d.date)) return '날짜를 골라 주세요.';
    V.patch(d.id || uid('k'), { c: 'memo', mid: d.mid }, { k: d.k, date: d.date, text }); closeDlg(); toast('메모를 저장했습니다.');
  },
  ans: (d) => {
    const r = V.get(d.id); if (!r) { closeDlg(); return toast('그 기도제목을 찾지 못했습니다.'); }
    if (!validDate(d.ans)) return '응답된 날을 골라 주세요.'; if (d.ans > today()) return '응답된 날은 오늘까지만 고를 수 있습니다.'; if (d.ans < r.date) return `기도제목을 적은 날(${md(r.date)})보다 앞설 수 없습니다.`;
    V.patch(d.id, {}, { ans: d.ans, ansT: d.ansT.trim() }); closeDlg(); toast('응답된 기도에 모아 두었습니다.');
  },
  kw: (d, f) => { const l = K.split(d.kw); if (l.length) addTags(l); f.elements.kw.value = ''; },
  kwReply: (d) => {
    const got = K.readReply(d.reply, M.notes(['sermon'])); if (!got?.length) return 'Claude가 답한 내용 전체를 복사해 붙여 넣어 주세요.';
    openDlg('키워드 확인', h`<p>쉼표로 나눠 고칠 수 있습니다. 비우면 넣지 않습니다.</p>${got.map(({ n, l }) => h`<label class="fld"><span>${M.noteName(n)}${n.tags ? ` · 지금: ${n.tags}` : ''}</span><input name="t:${n.id}" value="${l.join(', ')}" autocomplete="off"></label>`)}${foot('', '넣기')}`, 'kwSave');
  },
  kwSave: (d) => {
    let c = 0; for (const [k, v] of Object.entries(d)) { const id = k.slice(2), l = K.split(v).slice(0, K.MAX); if (k.startsWith('t:') && V.get(id) && l.length) { V.patch(id, {}, { tags: l.join(', ') }); c++; } }
    kwAi = null; closeDlg(); toast(c ? `설교 ${c}개에 키워드를 넣었습니다.` : '넣은 키워드가 없습니다.');
  },
  care: (d) => {
    if (!validDate(d.date)) return '연락한 날을 골라 주세요.'; if (d.next && d.next <= d.date) return '다음에 연락할 날은 연락한 날보다 뒤여야 합니다.';
    V.patch(d.id || uid('c'), { c: 'care', mid: d.mid }, { how: d.how, date: d.date, why: d.why, text: d.text.trim(), next: d.next }); closeDlg(); toast(d.next ? `${md(d.next)}에 다시 연락하도록 적어 두었습니다.` : '연락 기록을 저장했습니다.');
  },
  memo2: () => {
    memoRead(); const todo = [], seen = new Set();
    if (!imp.people.length) return '넣을 사람이 없습니다.'; if (!validDate(imp.date)) return '메모한 날짜를 골라 주세요.';
    for (const p of imp.people) {
      if (!p.name) return '이름이 빈 사람이 있습니다. 이름을 적어 주세요.';
      if (seen.has(p.name)) return `${p.name} 님이 두 번 있습니다. 이름을 구분하거나 한쪽을 빼 주세요.`; seen.add(p.name);
      const l = findM(p.name); if (l.length > 1) return `이름이 ${p.name}인 사람이 ${l.length}명입니다. 그 사람의 화면에서 메모를 붙여 넣으려면 먼저 이름을 구분해 주세요.`;
      const { out, err } = T.toPatch(p, l[0]); if (err) return err; todo.push({ p, m: l[0], out });
    }
    imp.undo = [];
    for (const { p, m, out } of todo) {
      const mid = m?.id || uid('m');
      if (!m) { V.patch(mid, { c: 'member' }, { name: p.name, ...out }); imp.undo.push({ id: mid }); }
      else if (Object.keys(out).length) { imp.undo.push({ id: m.id, old: Object.fromEntries(Object.keys(out).map((k) => [k, m[k] ?? ''])) }); V.patch(m.id, {}, out); }
      if (p.src && !M.memosOf(mid).some((x) => x.text === p.src && x.date === imp.date)) { const id = uid('k'); V.patch(id, { c: 'memo', mid }, { k: 'etc', date: imp.date, text: p.src }); imp.undo.push({ id }); }
    }
    doneDlg(todo.length);
  },
  event: async (d) => {
    if (!validDate(d.date)) return '날짜를 골라 주세요.'; if (d.end && d.end < d.date) return '끝나는 날이 시작하는 날보다 빠릅니다.';
    await picBusy;   // 고른 사진을 아직 줄이는 중이면 기다린다
    for (const p of evPics?.add || []) await P.put(p.id, p.blob);
    (evPics?.add || []).forEach((p) => V.patch(p.id, { c: 'pic' }, { of: d.id, mid: d.mid, at: p.at, w: p.w, h: p.h })); evPics = null;
    V.patch(d.id, { c: 'event' }, { type: d.type, mid: d.mid, title: d.title.trim(), date: d.date, time: d.time, end: d.end, memo: d.memo.trim(), yearly: !!d.yearly, done: !!d.done });
    if (route()[0] === 'cal') { ui.day = d.date; ui.month = d.date.slice(0, 7); } closeDlg();
  },
  train: (d) => {
    const name = d.name.trim(); if (!name) return '훈련 이름을 적어 주세요.';
    const id = d.id || uid('t'); V.patch(id, { c: 'training', order: 999 }, { name, steps: int(d.steps) });
    const l = M.trainings().filter((t) => t.id !== id); l.splice(+d.pos, 0, V.get(id)); l.forEach((t, i) => t.order !== i && V.patch(t.id, {}, { order: i })); closeDlg();
  },
  prog: (d) => { V.patch(M.progId(d.tid, d.mid), { c: 'prog', tid: d.tid, mid: d.mid }, { s: d.s || '', step: int(d.step), date: d.date, memo: d.memo.trim() }); closeDlg(); },
  pin: async (d) => { const m = badPin(d); if (m) return m; await V.changePin(d.old, d.pin); closeDlg(); toast('비밀번호를 바꿨습니다.'); },
  codeShow: async (d) => codeDlg('연결 코드', await V.showCode(d.pin)),
  codeNew: async (d) => codeDlg('새 연결 코드', await V.newCode(d.pin)),
  join: async (d) => { await V.join(d.pin, d.code); closeDlg(); toast('연결하고 기록을 합쳤습니다.'); },
  restore: async (d) => { const n = await V.importFile(restoreText, d.code); restoreText = ''; closeDlg(); toast(n ? `기록 ${n}개를 불러왔습니다.` : '새로 불러올 기록이 없습니다.'); },
};
const changes = {
  picAdd: (el) => { const l = [...el.files]; el.value = ''; return addPics(l); },
  memoName: (el) => { $(`[data-tag="${el.dataset.i}"]`, dlg).textContent = memoTag(el.value); },
  importFile: (el) => { const l = [...el.files]; el.value = ''; return takeFiles(l, el.form.elements.who.value); },
  impMap: (el) => { const v = el.value; if (!['extra', 'skip'].includes(v)) imp.map = imp.map.map((m) => m === v ? 'extra' : m); imp.map[+el.dataset.i] = v; drawImport(); },
  restore: async (el) => { const f = el.files[0]; el.value = ''; if (!f) return; restoreText = await f.text(); openDlg('백업 불러오기', h`<p>지워진 기록은 되살리고, 더 최근에 고친 기록은 그대로 둡니다.</p>${codeField}${foot('', '불러오기')}`, 'restore'); },
  startFile: async (el) => { const f = el.files[0]; if (!f) return; try { await V.startFromFile(await f.text()); await gate('code', '백업을 가져왔습니다. 백업할 때의 연결 코드를 입력해 주세요.'); } catch (e) { $('.err', root).textContent = errText(e); } },
};

// ---------- 이벤트 ----------
document.addEventListener('click', (e) => {
  const g = e.target.closest('[data-gate]'); if (g) return gate(g.dataset.gate);
  const el = e.target.closest('[data-act]'); if (!el || !V.isOpen()) return;
  acts[el.dataset.act]?.(el.dataset, el);
});
// 설교의 접힌 칸: 펼친 상태를 기억하고, 펼칠 때 글칸 높이를 맞춘다
document.addEventListener('toggle', (e) => { const p = e.target.dataset?.part; if (!p) return; ui.parts[route()[1] + p] = ui.parts[draft?.id + p] = e.target.open; if (e.target.open) e.target.querySelectorAll('textarea').forEach(grow); }, true);
// 창에 파일을 끌어다 놓거나, 캡처한 사진을 붙여넣기
const inImport = () => $('form[data-form=import1]', dlg);
addEventListener('dragover', (e) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); });
addEventListener('drop', (e) => { if (!e.dataTransfer?.files.length) return; e.preventDefault(); const f = inImport(); if (f) takeFiles(e.dataTransfer.files, f.elements.who.value); else if (picHome()) addPics([...e.dataTransfer.files]).catch((x) => toast(errText(x))); });
dlg.addEventListener('paste', (e) => { const f = inImport(), d = e.clipboardData; if (f && d.files.length && !d.getData('text/plain')) { e.preventDefault(); takeFiles(d.files, f.elements.who.value); } });
document.addEventListener('submit', async (e) => {
  const f = e.target; e.preventDefault();
  const b = $('button.pri', f), er = $('.err', f); if (b?.disabled) return;
  if (b) b.disabled = true; if (er) er.textContent = '';
  const label = b?.textContent, slow = f.closest('.gate') && setTimeout(() => { b.textContent = '확인하는 중…'; }, 150);
  try { const m = await forms[f.dataset.form](Object.fromEntries(new FormData(f)), f); if (m && er) er.textContent = m; }
  catch (x) { if (er?.isConnected) er.textContent = errText(x); else toast(errText(x)); }
  clearTimeout(slow); if (b?.isConnected) { b.disabled = false; b.textContent = label; }
});
document.addEventListener('change', (e) => { const c = e.target.dataset?.change; if (c) changes[c](e.target); });
document.addEventListener('input', (e) => {
  const el = e.target;
  if ('pin' in el.dataset) {
    const v = el.value.replace(/\D/g, ''); if (v !== el.value) el.value = v;
    if (v.length === 4 && el.form.dataset.form === 'unlock') el.form.requestSubmit();
    return;
  }
  if (el.dataset.live === 'qb') { ui.qb = el.value; return bibSeek(); }
  if (el.dataset.live) { ui[el.dataset.live] = el.value; $('#list').innerHTML = el.dataset.live === 'q' ? h`${W.prayList()}` : h`${W.sermonList()}`; return; }
  const rt = el.matches('.rt'), val = rt ? R.value(el) : el.value;
  if (el.matches('textarea')) grow(el);
  if (rt) el.classList.toggle('blank', !val);
  // 키워드 칸보다 위에 쓸 때만 후보를 새로 그린다(아래에서 쓰는 중에 화면이 밀리지 않도록)
  if ($('#kw') && /^(title|body)$/.test(el.dataset.f || '')) { clearTimeout(kwT); kwT = setTimeout(drawKeys, 700); }
  if (!el.dataset.scope || !V.isOpen()) return;
  if (el.type === 'date' && !validDate(el.value)) return;
  save(el, { [el.dataset.f]: val });
  const s = $('#saved'); if (s) s.textContent = '저장 중…';
  if (el.hasAttribute('data-mention')) mention(el);
});
function save(el, p) {
  const [k, a, b] = el.dataset.scope.split('|');
  if (k === 'week') return M.patchWeek(a, b, p);
  if (k === 'prep') { const r = V.patch(a, { c: 'prep', date: b }, p), e = $('#preprefs'); if (e) e.innerHTML = h`${W.prepRefs(r)}`; const t = 'next' in p && $('.todo'); if (t) t.outerHTML = h`${W.todoCard(ui.todoOpen)}`; return r; }
  const isNew = !V.get(a);
  const r = V.patch(a, isNew ? draft || {} : {}, p);
  if (isNew && route()[0] === 'new') { history.replaceState(null, '', `#/n/${a}/edit`); curHash = location.hash; }
  const e = ('kind' in p || 'date' in p) && $('#lead'); if (e) e.textContent = W.leadHint(r);
  return r;
}

// ---------- 글 꾸미기 ----------
let ft = null, fsel = null, busy = false; // 마지막에 쓰던 글칸과 그 안의 커서 자리
const rtOf = (e) => e?.closest?.('.rt') || null;
const drawFmt = () => {
  const on = rtOf(document.activeElement), st = on ? R.state() : {};
  document.querySelectorAll('.fmt button').forEach((b) => { const { k, v } = b.dataset; if (k !== 'x') b.setAttribute('aria-pressed', String(!!on && (k === 'c' ? st.c === v : st[k]))); });
};
document.addEventListener('selectionchange', () => { const t = rtOf(document.activeElement); if (!t) return; const x = R.sel(t); if (x) { ft = t; fsel = { s: x.s, e: x.e }; } drawFmt(); });
function decorate(k, v) {
  const t = rtOf(document.activeElement) || (ft?.isConnected ? ft : null); if (!t) return toast('꾸밀 글을 먼저 골라 주세요.');
  if (document.activeElement !== t) t.focus({ preventScroll: true });
  if (!R.sel(t) || (ft === t && fsel && fsel.s !== fsel.e && R.sel(t).s === R.sel(t).e)) R.setSel(t, fsel?.s || 0, fsel?.e || 0);
  busy = true; try { R.decorate(t, k, v, (recOf(t)?.links || []).map((l) => l.label)); } finally { busy = false; }
  closeMenu(); drawFmt();
}
document.addEventListener('focusin', (e) => { const t = rtOf(e.target); if (t !== ft) { ft = t || (e.target.closest('.fmt') ? ft : null); fsel = null; } });
document.addEventListener('focusout', () => setTimeout(drawFmt));
for (const k of ['pointerdown', 'mousedown']) document.addEventListener(k, (e) => { if (e.target.closest?.('.fmt')) e.preventDefault(); });
document.addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.isComposing || !rtOf(e.target)) return;
  const k = { KeyB: 'b', KeyU: 'u' }[e.code]; if (k) { e.preventDefault(); decorate(k); }
});
// 여러 줄을 고르고 한글을 치면 브라우저가 줄을 남기거나 글자를 겹쳐 넣을 때가 있어, 고른 글을 먼저 지우고 쓰게 한다
document.addEventListener('keydown', (e) => {
  const t = e.keyCode === 229 && /^Key[A-Z]$/.test(e.code) && !e.isComposing && !e.ctrlKey && !e.metaKey && !e.altKey && rtOf(e.target), x = t && R.sel(t);
  if (x && R.plain(t).slice(x.s, x.e).includes('\n')) document.execCommand('delete');
});
// 저장하지 않는 꾸밈(기울임, 목록 등)은 들어오지 않게 한다
document.addEventListener('beforeinput', (e) => {
  if (busy || !rtOf(e.target)) return;
  const k = { formatBold: 'b', formatUnderline: 'u' }[e.inputType];
  if (k || /^format|List$|HorizontalRule$/.test(e.inputType)) e.preventDefault();
  if (e.inputType === 'insertLineBreak' && !e.isComposing) { e.preventDefault(); document.execCommand('insertParagraph'); }   // Shift+Enter 도 같은 줄 바꿈으로
  if (k) decorate(k);
});
const MARK = 'text/x-sarangbang';
for (const n of ['copy', 'cut']) document.addEventListener(n, (e) => {
  const t = rtOf(e.target?.nodeType === 3 ? e.target.parentElement : e.target), x = t && R.picked(t); if (!x) return;
  e.preventDefault(); e.clipboardData.setData('text/plain', x.plain); e.clipboardData.setData('text/html', x.html); e.clipboardData.setData(MARK, x.marked);
  if (n === 'cut') document.execCommand('delete');
});
document.addEventListener('paste', (e) => {
  const t = rtOf(e.target?.nodeType === 3 ? e.target.parentElement : e.target); if (!t) return;
  const m = e.clipboardData.getData(MARK), p = e.clipboardData.getData('text/plain'), f = [...e.clipboardData.files]; e.preventDefault();
  if (!m && !p && f.length) return void addPics(f).catch((x) => toast(errText(x)));
  if (m || p) R.insert(t, m || p, !!m);
});

// ---------- @ 불러오기 ----------
let mt = null, mItems = [], mi = 0, verse = {};
function closeMenu() { menu.hidden = true; mt = null; }
const recOf = (el) => { const [k, a, b] = el.dataset.scope.split('|'); return k === 'week' ? M.week(a, b) : V.get(a); };
function mention(t) {
  const before = t.matches('.rt') ? R.before(t) : t.value.slice(0, t.selectionStart), x = before.match(/(?:^|[^A-Za-z0-9])@([^\n@]{0,30})$/), links = recOf(t)?.links || [];
  if (!x || links.some((l) => x[1].startsWith(l.label))) return closeMenu();
  const q = x[1].trim().toLowerCase(), self = t.dataset.scope.split('|')[1];
  const S = M.notes(['sermon']).filter((n) => n.id !== self && (!q || `${M.noteName(n)} ${n.ref || ''} ${n.who || ''} ${n.church || ''} ${n.kind || ''} ${n.tags || ''} ${sd(n.date)}`.toLowerCase().includes(q))).slice(0, 8).map((n) => ({ t: 'sermon', id: n.id, label: M.noteName(n).replace(/[\n@]/g, ' '), sub: [`${M.kindOf(n)} · ${sd(n.date)}`, n.ref, n.who].filter(Boolean).join(' · '), date: n.date }));
  const P = M.members().filter((m) => !q || m.name.toLowerCase().includes(q)).slice(0, q ? 8 : 4).map((m) => ({ t: 'member', id: m.id, label: m.name, sub: '사랑방원' }));
  // 구절로 찾으면 구절 그대로도 넣을 수 있다
  const sq = q.replace(/\s+/g, ''), refs = sq ? M.notes(['sermon']).filter((n) => n.id !== self && n.ref?.trim() && n.ref.replace(/\s+/g, '').toLowerCase().includes(sq)).slice(0, 5).map((n) => ({ t: 'sermon', id: n.id, label: n.ref.trim().replace(/[\n@]/g, ' '), sub: `구절 · ${M.noteName(n)} · ${sd(n.date)}`, date: n.date })) : [];
  const vr = B.parse(q); let V1 = [];
  if (vr) {
    const key = JSON.stringify(vr), hit = verse.key === key ? verse : null; if (!hit) { verse = { key }; B.find(vr).then((x) => ({ x }), () => ({ off: true })).then((r) => { if (verse.key !== key) return; Object.assign(verse, r, { ok: true }); if (t.isConnected && document.activeElement === t) mention(t); }); }
    V1 = !hit?.ok ? [{ t: 'wait', label: B.label(vr), sub: '말씀을 찾는 중…' }] : hit.off ? [{ t: 'verse', label: B.label(vr), sub: '본문을 불러오지 못했습니다. 장절만 넣습니다.', text: B.label(vr) }] : hit.x ? [{ t: 'verse', label: hit.x.label, sub: hit.x.list.map((v) => v[1]).join(' '), text: B.text(hit.x) }] : [];
  }
  mItems = [...V1, ...refs, ...S, ...P];
  if (!mItems.length && q) return closeMenu();
  mt = t; mi = 0; menu.dataset.len = x[1].length + 1; drawMenu(); place(t);
}
function drawMenu() {
  menu.innerHTML = mItems.length ? h`${mItems.map((m, i) => h`<button type="button" role="option" aria-selected="${String(i === mi)}" data-i="${i}"><strong>${m.label}</strong><small>${m.sub}</small></button>`)}` : h`<p>불러올 설교가 없습니다. 설교 탭에서 먼저 정리해 주세요.</p>`;
  menu.hidden = false; $('[aria-selected=true]', menu)?.scrollIntoView({ block: 'nearest' });
}
function place(t) {
  if (t.matches('.rt')) {
    const c = R.caretRect(t), w = Math.min(340, innerWidth - 24), vh = visualViewport?.height || innerHeight, hgt = menu.offsetHeight;
    Object.assign(menu.style, { width: w + 'px', left: Math.max(12, Math.min(c.left - 12, innerWidth - w - 12)) + scrollX + 'px', top: (c.bottom + 6 + hgt > vh && c.top > hgt ? c.top - hgt - 4 : c.bottom + 6) + scrollY + 'px' });
    return;
  }
  const c = getComputedStyle(t), m = document.createElement('div');
  for (const k of ['font', 'letterSpacing', 'lineHeight', 'padding', 'border', 'boxSizing', 'wordBreak', 'overflowWrap']) m.style[k] = c[k];
  Object.assign(m.style, { position: 'absolute', visibility: 'hidden', whiteSpace: 'pre-wrap', width: t.offsetWidth + 'px' });
  m.textContent = t.value.slice(0, t.selectionStart); const s = document.createElement('span'); s.textContent = '.'; m.append(s); document.body.append(m);
  const r = t.getBoundingClientRect(), w = Math.min(340, innerWidth - 24), y = r.top + s.offsetTop - t.scrollTop, lh = s.offsetHeight + 6;
  const left = Math.max(12, Math.min(r.left + s.offsetLeft - 12, innerWidth - w - 12)); m.remove();
  const vh = visualViewport?.height || innerHeight, hgt = menu.offsetHeight;
  Object.assign(menu.style, { width: w + 'px', left: left + scrollX + 'px', top: (y + lh + hgt > vh && y > hgt ? y - hgt - 4 : y + lh) + scrollY + 'px' });
}
function pick(i) {
  const it = mItems[i], t = mt; if (!it || !t) return;
  if (it.t === 'wait') return;
  if (it.t === 'verse') {
    const n = +menu.dataset.len;
    if (t.matches('.rt')) { const end = R.sel(t).e; R.setSel(t, end - n, end); R.insert(t, it.text + (it.text.endsWith('\n') ? '' : ' ')); const y = R.caretRect(t).bottom - ((visualViewport?.height || innerHeight) - 110); if (y > 0) scrollBy(0, y); }
    else { const end = t.selectionStart; t.setRangeText(it.text + (it.text.endsWith('\n') ? '' : ' '), end - n, end, 'end'); t.dispatchEvent(new Event('input', { bubbles: true })); t.focus(); }
    return closeMenu();
  }
  const links = [...(recOf(t)?.links || [])]; let label = it.label;
  const clash = links.find((l) => l.label === label && l.id !== it.id); if (clash) label += it.date ? ` (${sd(it.date)})` : ' ';
  if (!links.some((l) => l.id === it.id && l.label === label)) links.push({ t: it.t, id: it.id, label });
  if (t.matches('.rt')) {
    const end = R.sel(t).e; R.setSel(t, end - +menu.dataset.len, end); R.insert(t, `@${label} `);
    save(t, { [t.dataset.f]: R.value(t), links }); return closeMenu();
  }
  const end = t.selectionStart; t.setRangeText(`@${label} `, end - +menu.dataset.len, end, 'end');
  save(t, { [t.dataset.f]: t.value, links }); grow(t); closeMenu(); t.focus();
}
menu.addEventListener('pointerdown', (e) => e.preventDefault());
menu.addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b) pick(+b.dataset.i); });
document.addEventListener('keydown', (e) => {
  if (menu.hidden || e.isComposing || e.target !== mt) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (mItems.length) { mi = (mi + (e.key === 'ArrowDown' ? 1 : -1) + mItems.length) % mItems.length; drawMenu(); } }
  else if ((e.key === 'Enter' || e.key === 'Tab') && mItems.length) { e.preventDefault(); pick(mi); }
  else if (e.key === 'Escape') { e.preventDefault(); closeMenu(); }
});
document.addEventListener('focusout', (e) => { if (e.target === mt) closeMenu(); });

// ---------- 자동 잠금 · 동기화 시점 ----------
let lastUse = Date.now(); const touchIdle = () => { lastUse = Date.now(); };
for (const t of ['pointerdown', 'keydown', 'wheel', 'touchmove']) addEventListener(t, touchIdle, { passive: true });
const idleCheck = () => { if (V.isOpen() && Date.now() - lastUse > pref.lockMin * 60000) { lock(); return true; } };
setInterval(() => { if (!idleCheck() && V.isOpen() && document.visibilityState === 'visible') { newDay(); V.resume(); } }, 30000);
document.addEventListener('visibilitychange', () => { if (!V.isOpen()) return; if (document.visibilityState === 'hidden') { V.flush().catch(() => {}); V.resume(); } else if (!idleCheck()) { newDay(); V.resume(); } });
addEventListener('online', () => V.resume()); addEventListener('pagehide', () => { V.flush().catch(() => {}); });

// 연습용 화면은 처음 열 때 가상 기록을 준비한다
async function start() {
  root.textContent = '';   // 파일을 모두 받았으니 '불러오지 못하고 있습니다' 안내는 치운다
  if (DEMO && await V.localState() === 'none') try { const r = await fetch('demo.json', { cache: 'no-cache' }); if (r.ok) { const t = await r.text(); await V.startFromFile(t); await V.openWithCode(JSON.parse(t).code, '0000'); await V.lock(); } } catch (e) { console.error(e); }
  await gate();
}

// 글꼴은 화면이 뜬 뒤에 받는다. 인터넷이 먹통이어도 앱이 기다리지 않는다
document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+KR:wght@400;500;600;700&display=swap' }));
// 새 버전은 다 받은 뒤 기다리게 해 두고, 앱 파일을 모두 읽은 화면에서만 바꾼다(옛 파일과 새 파일이 섞이지 않게).
// 비밀번호를 누르기 전이면 바로 새로 열고, 쓰는 중이면 앱을 닫았다 열 때 바뀐다
if ('serviceWorker' in navigator) {
  const sw = navigator.serviceWorker, had = !!sw.controller;
  const inUse = () => V.isOpen() || $('input', root)?.value || $('form[data-form=code],form[data-form=create]', root), later = () => toast('새 버전을 받았습니다. 앱을 닫았다 열면 바뀝니다.');
  sw.addEventListener('controllerchange', () => { if (!had) return; if (inUse()) later(); else location.reload(); });
  sw.register('sw.js').then((r) => {
    const ready = () => { if (r.waiting && had) { if (inUse()) later(); else r.waiting.postMessage('go'); } };
    ready(); r.addEventListener('updatefound', () => { const n = r.installing; n?.addEventListener('statechange', () => { if (n.state === 'installed') ready(); }); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') r.update().catch(() => {}); });
  }).catch(() => {});
}
if (!crypto?.subtle) root.textContent = '이 앱은 https 주소에서 열어야 합니다.'; else start();
