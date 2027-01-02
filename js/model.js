// 사랑방 도메인: 기록 종류와 계산
import * as V from './vault.js';
import * as K from './keywords.js';
import * as B from './bible.js';
import { strip } from './fmt.js';
import { iso, ymd, parse, today, addDays, sundayOf, validDate, sd, daysBetween } from './util.js';

export const HEART = ['힘듦', '지침', '보통', '좋음', '기쁨'];
export const SPIRIT = ['메마름', '약함', '보통', '회복', '충만'];
export const EVENT = { one: '원투원', birth: '생일', grad: '졸업', church: '행사', etc: '기타' };
export const NOTE = {
  pulpit: { name: '강단기도', title: '기도 주제문', body: '기도 내용 정리' },
  medit: { name: '개인 묵상', title: '제목', body: '묵상 내용' },
  thought: { name: '기도 중 생각', title: '제목', body: '사랑방을 위해 기도하며 든 생각' },
  sermon: { name: '설교', title: '설교 제목', body: '말씀 정리' },
};
// 설교에만 있는 칸. open: 처음부터 보이는 칸, lines: 한 줄에 하나씩 적는 칸(모아 보기가 된다)
export const PARTS = {
  quote: { name: '사랑방과 나누고 싶은 생각', ph: '사랑방원들과 나누고 싶은 생각을 한 줄에 하나씩', open: true, lines: true },
  ask: { name: '질문', ph: '들으면서 생긴 질문을 한 줄에 하나씩', open: true, lines: true },
  easy: { name: '쉬운 비유', ph: '사랑방원에게 쉽게 설명할 비유나 예화' },
  apply: { name: '적용과 결단', ph: '이번 주 삶에 적용할 것' },
  think: { name: '든 생각', ph: '설교를 들으면서 든 생각', open: true, old: true }, // 없앤 칸. 전에 적은 글이 있을 때만 보인다
};
const KINDS = ['주일 설교', '토요 리더모임', '수요 예배', '금요 집회', '새벽 기도', '수련회'];
// 전에 적은 이름을 최근에 쓴 순서로
export function used(f, except) {
  const l = notes(['sermon']).filter((n) => n.id !== except).map((n) => n[f]?.trim()).filter(Boolean);
  return [...new Set([...l, ...(f === 'kind' ? KINDS : [])])];
}
export const kindOf = (n) => (n.type === 'sermon' && n.kind?.trim()) || NOTE[n.type].name;
export const lines = (t) => (t || '').split('\n').map((x) => x.replace(/^\s*(?:[-•*·]|\d+[.)])\s+/, '').trim()).filter(Boolean);
// 키워드: 많이 쓴 순서로, 함께 나온 키워드와 관련 설교까지
export const tagsOf = (n) => K.split(n.tags);
export function tagCount(list = notes(['sermon'])) {
  const c = new Map(); for (const n of list) for (const t of tagsOf(n)) c.set(t, (c.get(t) || 0) + 1);
  return [...c].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko'));
}
const chapter = (r) => (r || '').replace(/\s+/g, '').match(/^([가-힣]+\d+)(?:[:장편]|$)/)?.[1] || '';
export function related(n) {
  const mine = tagsOf(n), ch = chapter(n.ref);
  return notes(['sermon']).filter((x) => x.id !== n.id).map((x) => { const both = tagsOf(x).filter((t) => mine.includes(t)), same = !!ch && chapter(x.ref) === ch; return { n: x, both, same, s: both.length * 2 + (same ? 3 : 0) }; }).filter((x) => x.s).sort((a, b) => b.s - a.s || b.n.date.localeCompare(a.n.date)).slice(0, 5);
}
// 모아 보기의 한 덩어리: 줄마다 적는 칸은 줄로, 나머지는 통째로
export const pieces = (n, f) => PARTS[f]?.lines ? lines(n?.[f]) : n?.[f]?.trim() ? [n[f].trim()] : [];
// 성경의 한 장을 다룬 내 글. vs: 그 장에서 다룬 절들, main: 본문 구절 칸에 적은 글인지
export function notesOn(b, c) {
  const at = (l) => l.map((r) => B.within(r, b, c)).filter(Boolean);
  const ns = notes(Object.keys(NOTE)).map((n) => { const m = at(B.refs(n.ref)); return { r: n, main: m.length > 0, vs: [...m, ...at(noteTexts(n).flatMap((t) => B.scan(t)))] }; });
  const ps = V.all('prep').map((p) => ({ r: p, main: false, vs: at(B.scan(prepText(p))) }));
  return [...ns, ...ps].filter((x) => x.vs.length).sort((x, y) => y.main - x.main || y.r.date.localeCompare(x.r.date));
}
export const noteTexts = (n) => [n.body, ...Object.keys(PARTS).map((k) => n[k])].map(strip);
export const CARE_WEEKS = 2;

const byName = (a, b) => a.name.localeCompare(b.name, 'ko');
export const members = () => V.all('member').filter((m) => !m.archived).sort(byName);
export const archived = () => V.all('member').filter((m) => m.archived).sort(byName);
export const weekId = (date, mid) => `w-${date}-${mid}`;
export const week = (date, mid) => V.get(weekId(date, mid));
export const patchWeek = (date, mid, p) => V.patch(weekId(date, mid), { c: 'week', date, mid }, p);
export const weeksOf = (mid) => V.all('week').filter((w) => w.mid === mid).sort((a, b) => b.date.localeCompare(a.date));
// 결석 사유는 예배와 사랑방을 모두 결석한 주에만 적는다
export const bothOut = (w) => w?.worship === 'n' && w?.group === 'n';
export const hasText = (w) => !!((bothOut(w) && (w.why || w.whyT)) || w.prayer || w.memo || w.heartT || w.spiritT || w.heart || w.spirit);

// 날짜별로 쌓이는 메모
export const MEMO = { pray: '기도', faith: '신앙 · 영성', etc: '메모' };
export const memosOf = (mid) => V.all('memo').filter((x) => x.mid === mid).sort((a, b) => b.date.localeCompare(a.date) || b.u - a.u);
// 한 사람의 기도 기록: 주간 기도제목 + 기도 메모 + 그 사람을 @로 언급한 기도·묵상 글
export const prayers = (mid) => [
  ...weeksOf(mid).filter((w) => w.prayer).map((w) => ({ date: w.date, k: 'week', r: w })),
  ...memosOf(mid).filter((x) => x.k === 'pray').map((x) => ({ date: x.date, k: 'memo', r: x })),
  ...mentions(mid).filter((n) => n.c === 'note' && n.type !== 'sermon').map((n) => ({ date: n.date, k: 'note', r: n })),
].sort((a, b) => a.date.localeCompare(b.date));

// 리더모임 공지와 사랑방 준비: 주일마다 하나. 이번 주를 볼 때는 다가오는 주일의 것을 보인다
export const prepId = (date) => `g-${date}`;
export const prep = (date) => V.get(prepId(date));
// 설교에 종류를 '리더모임'으로 적은 글은 그 주에 다가오는 주일(주일에 적었으면 그날)의 공지에 함께 보인다
export const isLead = (n) => n?.type === 'sermon' && /리더모임/.test((n.kind || '').replace(/\s+/g, ''));
export const leadSun = (d) => sundayOf(addDays(d, 6));
export const leads = (date) => notes(['sermon']).filter((n) => isLead(n) && validDate(n.date) && leadSun(n.date) === date).reverse();
export const prepText = (r) => ['notice', 'plan', 'talk', 'grace', 'next'].map((k) => r?.[k] || '').join('\n');
// 모인 뒤에 적는 칸(나눈 이야기, 은혜받은 점, 챙길 일)
export const hasLog = (r) => !!(r?.talk?.trim() || r?.grace?.trim() || r?.next?.trim());
export const meets = () => V.all('prep').filter((r) => r.date <= today() && prepText(r).trim()).sort((a, b) => b.date.localeCompare(a.date));
export const came = (date) => V.all('week').filter((w) => w.date === date && w.group === 'y').map((w) => V.get(w.mid)?.name).filter(Boolean).sort((a, b) => a.localeCompare(b, 'ko'));
// 챙길 일: 한 줄에 하나. 끝냈는지는 줄마다 따로 적어 두어 두 기기에서 체크해도 섞이지 않는다
const doneKey = (t) => { let n = 5381; for (const c of t) n = (n * 33 + c.codePointAt(0)) >>> 0; return 'x' + n.toString(36); };
export const chores = (r) => [...new Set(lines(r.next))].map((t) => ({ id: r.id, date: r.date, t, ok: !!r[doneKey(t)] }));
export const setChore = (id, t) => { const k = doneKey(t), v = V.get(id)?.[k] ? 0 : 1; V.patch(id, {}, { [k]: v }); return v; };
// 기도 응답: 주간 기도제목, 기도 메모, 강단기도에 응답된 날(ans)과 내용(ansT)을 붙인다
export const canAns = (r) => r.date <= today() && !!(r.c === 'week' ? r.prayer?.trim() : r.c === 'memo' ? r.k === 'pray' : r.c === 'note' && r.type === 'pulpit');
export function answered() {
  const ms = new Set(members().map((m) => m.id));
  return [...V.all('week'), ...V.all('memo'), ...V.all('note')].filter((r) => r.ans && canAns(r) && (r.c === 'note' || ms.has(r.mid))).sort((a, b) => b.ans.localeCompare(a.ans) || b.date.localeCompare(a.date));
}
export function prepDate() {
  const cur = sundayOf(today()), mid = today() !== cur;      // mid: 주일이 지난 뒤, 다음 주일 전
  return { date: ui.week === cur && mid && !ui.prepPast ? addDays(cur, 7) : ui.week, both: ui.week === cur && mid ? [cur, addDays(cur, 7)] : null };
}

// 연속 결석: 예배 출석을 표시한 주만 센다. 표시하지 않은 주는 건너뛴다.
export function absence(mid) {
  const ws = weeksOf(mid).filter((w) => w.worship && w.date <= today());
  const i = ws.findIndex((w) => w.worship === 'y');
  return { n: i < 0 ? ws.length : i, last: i < 0 ? null : ws[i].date };
}
// 연락 기록: 어떻게 닿았는지, 결석 사유, 다음에 연락할 날
export const HOW = { talk: '연락함', meet: '만남', none: '답 없음' };
export const WHY = { work: '근무 · 학업', health: '건강', away: '여행 · 집안일', heart: '마음 · 신앙', etc: '기타' };
export const cares = (mid) => V.all('care').filter((x) => x.mid === mid).sort((a, b) => b.date.localeCompare(a.date) || b.u - a.u);
// log: 마지막으로 출석한 뒤에 연락한 기록 가운데 가장 최근 것
export const careList = () => members().map((m) => ({ m, ...absence(m.id) })).filter((x) => x.n >= CARE_WEEKS).sort((a, b) => b.n - a.n)
  .map((x) => { const log = cares(x.m.id).find((c) => !x.last || c.date > x.last); return { ...x, log, why: recentWhy(x.m.id, x.last) || log?.why }; });
// 마지막 출석 뒤 주간 기록에 적은 결석 사유
export function recentWhy(mid, last = absence(mid).last) { return weeksOf(mid).find((w) => w.date <= today() && (!last || w.date > last) && bothOut(w) && w.why)?.why || ''; }

// 살펴볼 사람: 관리 대상은 아니지만 사랑방에 자주 빠지거나 심적·영적 상태가 내려간 사람.
// 그 뒤에 연락이 닿았거나 원투원을 마쳤으면 빠지고, 새로 같은 일이 생기면 다시 나온다
export const WATCH = { days: 28, of: 4, miss: 3 };
export function watchOf(m) {
  const ab = absence(m.id); if (ab.n >= CARE_WEEKS) return null;
  const now = today(), recent = addDays(now, -WATCH.days), ws = weeksOf(m.id).filter((w) => w.date <= now && w.date >= addDays(now, -WATCH.days * 2)), why = [];
  const gs = ws.filter((w) => w.group), g = gs.slice(0, WATCH.of), miss = g.filter((w) => w.group === 'n').length;
  if (g[0]?.group === 'n' && g[0].date >= recent && miss >= WATCH.miss) {
    const i = gs.findIndex((w) => w.group === 'y'), run = i < 0 ? gs.length : i;
    why.push({ date: g[0].date, t: run >= WATCH.miss ? `사랑방 ${run}번 연속 결석` : `사랑방 최근 ${g.length}번 중 ${miss}번 결석` });
  }
  for (const [f, l, names] of [['heart', '심적 상태', HEART], ['spirit', '영적 상태', SPIRIT]]) {
    const [a, b] = ws.filter((w) => w[f]), v = a?.[f], p = b?.[f]; if (!v || a.date < recent) continue;
    if (p && v < p && (v <= 2 || p - v >= 2)) why.push({ date: a.date, t: `${l} ${names[p - 1]} → ${names[v - 1]}` });
    else if (p ? v <= 2 && p <= 2 : v === 1) why.push({ date: a.date, t: `${l} ${p === v ? '계속 ' : ''}${names[v - 1]}` });
  }
  const met = [...cares(m.id).filter((c) => c.how !== 'none'), ...V.all('event').filter((e) => e.mid === m.id && e.type === 'one' && e.done)].map((x) => x.date).filter((d) => d <= now).sort().at(-1) || '';
  const left = why.filter((x) => x.date > met);
  return left.length ? { m, why: left.map((x) => x.t), worship: ab.n === 0 && !!ab.last } : null;
}
export const watchList = () => members().map(watchOf).filter(Boolean);

// 이번 주 할 일: 오늘부터 7일
export const prayedIn = (mid, week) => prayers(mid).filter((x) => x.k !== 'note' && sundayOf(x.date) === week);
export function todo() {
  const from = today(), to = addDays(from, 6), ms = members(), week = sundayOf(from);
  const calls = ms.map((m) => ({ m, log: cares(m.id)[0] })).filter((x) => x.log?.next && x.log.next <= to).sort((a, b) => a.log.next.localeCompare(b.log.next));
  const fresh = careList().filter((x) => !x.log && !calls.some((c) => c.m.id === x.m.id));
  const late = V.all('event').filter((e) => e.type === 'one' && !e.done && !e.yearly && e.date < from && e.date >= addDays(from, -14)).sort((a, b) => a.date.localeCompare(b.date));
  const plans = agenda(from, to).filter((e) => !e.done && (e.mid || e.type === 'one')).filter((e, i, l) => !e.id || l.findIndex((x) => x.id === e.id) === i);
  const pray = ms.filter((m) => !prayedIn(m.id, week).length);
  const jobs = V.all('prep').filter((r) => r.date <= from && r.date >= addDays(from, -28)).sort((a, b) => a.date.localeCompare(b.date)).flatMap(chores).filter((x) => !x.ok);
  const nolog = week < from && came(week).length > 0 && !hasLog(prep(week)) ? week : '';      // 모였는데 기록이 없는 지난 주일
  return { from, to, week, calls, fresh, late, plans, pray, jobs, nolog, n: jobs.length + (nolog ? 1 : 0) + calls.length + (fresh.length && 1) + late.length + plans.length + (pray.length && 1) };
}

export const trainings = () => V.all('training').sort((a, b) => a.order - b.order);
export const progId = (tid, mid) => `p-${tid}-${mid}`;
export const prog = (tid, mid) => V.get(progId(tid, mid));
export const progText = (t, p) => p?.s === 'done' ? '수료' : p?.s === 'on' ? (p.step ? `${p.step}${t.steps ? '/' + t.steps : ''}주` : '진행 중') : '';

export const notes = (types) => V.all('note').filter((n) => types.includes(n.type)).sort((a, b) => b.date.localeCompare(a.date) || b.u - a.u);
export const noteName = (n) => n.title?.trim() || `${sd(n.date)} ${NOTE[n.type].name}`;
export const mentions = (id) => [...V.all('note'), ...V.all('week'), ...V.all('prep')].filter((r) => r.links?.some((l) => l.id === id && [...noteTexts(r), r.c === 'prep' ? prepText(r) : '', r.prayer, r.memo, r.heartT, r.spiritT, r.whyT].some((t) => t?.includes('@' + l.label))))
  .sort((a, b) => b.date.localeCompare(a.date));

// 기간 안의 모든 일정 (생일 자동 포함)
export function agenda(from, to) {
  const out = [], y0 = +from.slice(0, 4), y1 = +to.slice(0, 4);
  const names = Object.fromEntries(V.all('member').map((m) => [m.id, m.name]));
  const onYear = (y, m, d) => { const s = ymd(y, m, d); return validDate(s) ? s : iso(new Date(y, m, 0)); };
  for (const m of members()) if (m.bm && m.bd) for (let y = y0; y <= y1; y++) {
    const date = onYear(y, m.bm, m.bd);
    if (date >= from && date <= to) out.push({ date, type: 'birth', title: `${m.name} 생일`, mid: m.id, auto: true });
  }
  for (const e of V.all('event')) {
    const len = e.end && e.end > e.date ? Math.min(60, Math.round((parse(e.end) - parse(e.date)) / 864e5)) : 0;
    const base = { type: e.type, title: e.title || [names[e.mid], EVENT[e.type]].filter(Boolean).join(' '), mid: e.mid, who: names[e.mid], id: e.id, time: e.time, memo: e.memo, done: e.done, end: e.yearly ? '' : e.end };
    const starts = e.yearly ? [] : [e.date];
    if (e.yearly) for (let y = Math.max(y0 - 1, +e.date.slice(0, 4)); y <= y1; y++) starts.push(onYear(y, +e.date.slice(5, 7), +e.date.slice(8)));
    for (const s of starts) for (let i = 0; i <= len; i++) { const date = addDays(s, i); if (date >= from && date <= to) out.push({ ...base, date }); }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || '') || a.title.localeCompare(b.title, 'ko'));
}

export function purgeMember(mid) {
  V.remove(mid, ...withPics(...['week', 'prog', 'event', 'memo', 'care'].flatMap((c) => V.all(c)).filter((r) => r.mid === mid).map((r) => r.id)));
}

// 사진: 설교, 글, 일정에 붙는다. of: 붙은 기록
export const pics = (of) => V.all('pic').filter((p) => p.of === of).sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
export const withPics = (...ids) => ids.flatMap((id) => [id, ...pics(id).map((p) => p.id)]);

// 휴지통: 함께 지운 기록은 한 줄로 묶는다
export function trash() {
  const g = new Map();
  for (const r of V.trashed()) g.set(r.del, [...(g.get(r.del) || []), r]);
  return [...g].sort((a, b) => b[0] - a[0]).map(([at, l]) => {
    const r = l.find((x) => x.c === 'member') || l.find((x) => x.c === 'training') || l.find((x) => x.c !== 'pic') || l[0], up = r.c === 'pic' && V.peek(r.of), who = V.peek(r.mid)?.name || '';
    const [kind, name] = { member: ['사랑방원', r.name], training: ['훈련', r.name], note: [r.c === 'note' && kindOf(r), r.c === 'note' && noteName(r)], memo: [`${who} 메모`, r.text], care: [`${who} 연락 기록`, r.text || HOW[r.how]], event: ['일정', r.title || [who, EVENT[r.type]].filter(Boolean).join(' ')], pic: ['사진', up?.c === 'note' ? noteName(up) : up?.title || [V.peek(up?.mid)?.name, EVENT[up?.type]].filter(Boolean).join(' ')] }[r.c] || ['기록', who];
    return { at, r, kind, name, n: l.length, ids: l.map((x) => x.id), left: Math.max(0, Math.ceil((at + V.KEEP_DAYS * 864e5 - Date.now()) / 864e5)) };
  });
}
// 사람이나 훈련이 없으면 되돌려도 보이지 않는 기록인지
export const orphan = (t) => (t.r.c === 'pic' && !V.get(t.r.of)) || ['memo', 'week', 'prog', 'care'].includes(t.r.c) && !V.get(t.r.mid);

// 백업: 마지막 날짜와 알림 미루기는 기기끼리 함께 쓴다
export const BACKUP_DAYS = 30;
export const backup = () => { const r = V.get('x-backup'), at = r?.at || ''; return { at, days: at ? Math.max(0, daysBetween(at, today())) : null, due: members().length > 0 && (!at || daysBetween(at, today()) >= BACKUP_DAYS) && !(r?.later > today()) }; };
export const setBackup = (p) => V.patch('x-backup', { c: 'set' }, p);

export const ui = { week: sundayOf(today()), month: today().slice(0, 7), day: today(), evFilter: '', prayCat: 'all', prayMid: '', prayView: 'week', prayNew: false, logF: 'all', q: '', qs: '', sKind: '', sView: 'list', sTag: '', parts: {}, moreWeeks: false, prepPast: false, prepTab: { d: '', v: '' }, qb: '', qbBack: '', bibPart: 'all', bibMore: 1, bs: { k: '', l: [] }, bgo: 0, boff: '', bf: null, prepOpen: null, leadAll: {}, todoOpen: localStorage.todo !== '0' };
