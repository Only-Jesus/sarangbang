// 사랑방 도메인: 기록 종류와 계산
import * as V from './vault.js';
import { iso, ymd, parse, today, addDays, sundayOf, validDate, sd, daysBetween } from './util.js';

export const HEART = ['힘듦', '지침', '보통', '좋음', '기쁨'];
export const SPIRIT = ['메마름', '약함', '보통', '회복', '충만'];
export const EVENT = { one: '원투원', birth: '생일', grad: '졸업', church: '행사', etc: '기타' };
export const NOTE = {
  pulpit: { name: '강단기도', title: '기도 주제문', body: '기도 내용 정리' },
  medit: { name: '개인 묵상', title: '제목', body: '묵상 내용' },
  thought: { name: '기도 중 생각', title: '제목', body: '사랑방을 위해 기도하며 든 생각' },
  sermon: { name: '주일 설교', title: '설교 제목', body: '말씀 정리' },
};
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

// 이번 주 할 일: 오늘부터 7일
export const prayedIn = (mid, week) => prayers(mid).filter((x) => x.k !== 'note' && sundayOf(x.date) === week);
export function todo() {
  const from = today(), to = addDays(from, 6), ms = members(), week = sundayOf(from);
  const calls = ms.map((m) => ({ m, log: cares(m.id)[0] })).filter((x) => x.log?.next && x.log.next <= to).sort((a, b) => a.log.next.localeCompare(b.log.next));
  const fresh = careList().filter((x) => !x.log && !calls.some((c) => c.m.id === x.m.id));
  const late = V.all('event').filter((e) => e.type === 'one' && !e.done && !e.yearly && e.date < from && e.date >= addDays(from, -14)).sort((a, b) => a.date.localeCompare(b.date));
  const plans = agenda(from, to).filter((e) => !e.done && (e.mid || e.type === 'one')).filter((e, i, l) => !e.id || l.findIndex((x) => x.id === e.id) === i);
  const pray = ms.filter((m) => !prayedIn(m.id, week).length);
  return { from, to, week, calls, fresh, late, plans, pray, n: calls.length + (fresh.length && 1) + late.length + plans.length + (pray.length && 1) };
}

export const trainings = () => V.all('training').sort((a, b) => a.order - b.order);
export const progId = (tid, mid) => `p-${tid}-${mid}`;
export const prog = (tid, mid) => V.get(progId(tid, mid));
export const progText = (t, p) => p?.s === 'done' ? '수료' : p?.s === 'on' ? (p.step ? `${p.step}${t.steps ? '/' + t.steps : ''}주` : '진행 중') : '';

export const notes = (types) => V.all('note').filter((n) => types.includes(n.type)).sort((a, b) => b.date.localeCompare(a.date) || b.u - a.u);
export const noteName = (n) => n.title?.trim() || `${sd(n.date)} ${NOTE[n.type].name}`;
export const mentions = (id) => [...V.all('note'), ...V.all('week')].filter((r) => r.links?.some((l) => l.id === id && [r.body, r.apply, r.prayer, r.memo, r.heartT, r.spiritT, r.whyT].some((t) => t?.includes('@' + l.label))))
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
  V.remove(mid, ...['week', 'prog', 'event', 'memo', 'care'].flatMap((c) => V.all(c)).filter((r) => r.mid === mid).map((r) => r.id));
}

// 휴지통: 함께 지운 기록은 한 줄로 묶는다
export function trash() {
  const g = new Map();
  for (const r of V.trashed()) g.set(r.del, [...(g.get(r.del) || []), r]);
  return [...g].sort((a, b) => b[0] - a[0]).map(([at, l]) => {
    const r = l.find((x) => x.c === 'member') || l.find((x) => x.c === 'training') || l[0], who = V.peek(r.mid)?.name || '';
    const [kind, name] = { member: ['사랑방원', r.name], training: ['훈련', r.name], note: [NOTE[r.type]?.name, r.c === 'note' && noteName(r)], memo: [`${who} 메모`, r.text], care: [`${who} 연락 기록`, r.text || HOW[r.how]], event: ['일정', r.title || [who, EVENT[r.type]].filter(Boolean).join(' ')] }[r.c] || ['기록', who];
    return { at, r, kind, name, n: l.length, ids: l.map((x) => x.id), left: Math.max(0, Math.ceil((at + V.KEEP_DAYS * 864e5 - Date.now()) / 864e5)) };
  });
}
// 사람이나 훈련이 없으면 되돌려도 보이지 않는 기록인지
export const orphan = (t) => ['memo', 'week', 'prog', 'care'].includes(t.r.c) && !V.get(t.r.mid);

// 백업: 마지막 날짜와 알림 미루기는 기기끼리 함께 쓴다
export const BACKUP_DAYS = 30;
export const backup = () => { const r = V.get('x-backup'), at = r?.at || ''; return { at, days: at ? Math.max(0, daysBetween(at, today())) : null, due: members().length > 0 && (!at || daysBetween(at, today()) >= BACKUP_DAYS) && !(r?.later > today()) }; };
export const setBackup = (p) => V.patch('x-backup', { c: 'set' }, p);

export const ui = { week: sundayOf(today()), month: today().slice(0, 7), day: today(), evFilter: '', prayCat: 'all', prayMid: '', prayView: 'week', prayNew: false, logF: 'all', q: '', qs: '', moreWeeks: false, todoOpen: localStorage.todo !== '0' };
