// 엑셀에서 복사한 표를 사랑방원 정보로 바꾼다. 모든 처리는 브라우저 안에서만 한다.
import { validDate, ymd } from './util.js';

export const FIELDS = { name: '이름', birth: '생일', by: '태어난 해', phone: '연락처', job: '학교 · 직장', home: '사는 곳', joined: '사랑방 등록일', faith: '신앙 배경', attend: '예배 · 출석 상황', interest: '관심사', trait: '특징 · 성향', extra: '특징에 덧붙이기', skip: '넣지 않음' };
const ALIAS = [
  ['skip', /^(no\.?|번호|순번|연번|순서|#|나이|연령)$/i],
  ['name', /^(이름|성명|성함|사랑방원|방원|name)$/i],
  ['by', /^(출생년도|출생연도|생년|년생|태어난해|또래)$/],
  ['birth', /생일|생년월일|birth/i],
  ['phone', /연락처|전화|휴대폰|핸드폰|폰번호|phone|mobile|^hp$/i],
  ['job', /학교|직장|직업|회사|전공|소속|학과/],
  ['home', /주소|사는곳|거주|지역|동네/],
  ['joined', /등록일|등록날짜|가입일/],
  ['faith', /신앙|세례|이전교회|출석교회/],
  ['attend', /예배|출석/],
  ['interest', /관심|취미|기대|바라는/],
  ['trait', /특징|성향|비고|메모|특이사항|참고/],
];

// 탭으로 나뉜 표. 칸 안에 줄바꿈이 있으면 엑셀이 따옴표로 감싼다.
export function readTable(text) {
  const t = text.replace(/\r\n?/g, '\n'), sep = t.includes('\t') ? '\t' : ',', rows = [[]];
  let cell = '', quoted = false, start = true;
  const end = () => { rows.at(-1).push(cell.trim()); cell = ''; start = true; };
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (quoted) { if (c !== '"') cell += c; else if (t[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"' && start) { quoted = true; start = false; }
    else if (c === sep) end();
    else if (c === '\n') { end(); rows.push([]); }
    else { cell += c; start = false; }
  }
  end();
  const full = rows.filter((r) => r.some(Boolean)), w = Math.max(0, ...full.map((r) => r.length));
  return full.map((r) => Array.from({ length: w }, (_, i) => r[i] || ''));
}

const year2 = (y) => y >= 100 ? y : y > new Date().getFullYear() % 100 ? 1900 + y : 2000 + y;
const made = (y, m, d) => validDate(ymd(y || 2000, m, d)) && (!y || (y >= 1900 && y <= new Date().getFullYear())) ? { ...(y ? { by: y } : {}), bm: m, bd: d } : null;
export function readBirth(s) {
  s = s.trim(); if (!s || /음/.test(s)) return null;
  const n = (s.match(/\d+/g) || []).map(Number), only = s.replace(/\D/g, '');
  if (n.length >= 3) {
    const t = s.match(/\d+/g), monthFirst = t[2].length === 4 || (t[0].length === 1 && t[2].length === 2);   // 3/5/2001, 3/5/01
    return monthFirst ? made(year2(n[2]), n[0], n[1]) : made(year2(n[0]), n[1], n[2]);                       // 2001.3.5, 01.03.05
  }
  if (n.length === 2) return n[0] > 31 ? null : made(0, n[0], n[1]);
  if (n.length !== 1) return null;
  if (only.length === 8) return made(+only.slice(0, 4), +only.slice(4, 6), +only.slice(6));
  if (only.length === 6) return made(year2(+only.slice(0, 2)), +only.slice(2, 4), +only.slice(4));
  if (only.length === 4) return made(0, +only.slice(0, 2), +only.slice(2)) || readYear(s);
  return readYear(s);
}
export function readYear(s) {
  const m = s.match(/^\s*(\d{4}|\d{2})\s*(년생|년|또래)?\s*$/); if (!m) return null;
  const y = year2(+m[1]); return y >= 1900 && y <= new Date().getFullYear() ? { by: y } : null;
}
export function readPhone(s) {
  let d = s.replace(/\D/g, '');
  if (/^8210\d{8}$/.test(d)) d = '0' + d.slice(2);
  if (/^10\d{8}$/.test(d)) d = '0' + d;                    // 엑셀이 맨 앞 0을 지운 경우
  return /^010\d{8}$/.test(d) ? `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}` : s.trim();
}
export function readJoined(s) {
  const n = (s.match(/\d+/g) || []).map(Number);
  if (n.length === 1 && /^\d{8}$/.test(s.trim())) n.splice(0, 1, +s.slice(0, 4), +s.slice(4, 6), +s.slice(6, 8));
  if (n.length < 3) return '';
  const d = ymd(year2(n[0]), n[1], n[2]); return validDate(d) ? d : '';
}

// 제목 줄을 찾고 각 열이 무엇인지 짐작한다
export function analyze(rows) {
  const key = (c) => c.replace(/\s/g, ''), isName = (c) => ALIAS[1][1].test(key(c));
  const hi = rows.slice(0, 10).findIndex((r) => r.some(isName));
  const head = hi < 0 ? null : rows[hi], body = rows.slice(hi + 1), w = rows[0]?.length || 0, used = new Set();
  const map = Array.from({ length: w }, (_, i) => {
    const vals = body.map((r) => r[i]).filter(Boolean), most = (f) => vals.length && vals.filter(f).length >= vals.length * 0.6;
    let f;
    if (!vals.length) return 'skip';
    if (head) f = head[i] ? ALIAS.find(([, re]) => re.test(key(head[i])))?.[0] || 'extra' : 'skip';
    else f = most((v) => /^\+?[\d\s().-]{9,}$/.test(v) && /^(0|10|82)/.test(v.replace(/\D/g, '')) && v.replace(/\D/g, '').length >= 9) ? 'phone' : most((v) => /^[가-힣]{2,4}$/.test(v)) && !used.has('name') ? 'name' : most((v) => !/^\d{1,3}$/.test(v) && readBirth(v)) ? 'birth' : most((v) => /^\d{1,3}$/.test(v)) ? 'skip' : 'extra';
    if (f !== 'extra' && f !== 'skip' && used.has(f)) f = 'extra';
    used.add(f); return f;
  });
  return { head, body, map, cols: Array.from({ length: w }, (_, i) => ({ title: head?.[i] || `${i + 1}번째 열`, sample: body.map((r) => r[i]).find(Boolean) || '' })) };
}

// 표 + 열 지정 → 사람 목록. 읽지 못한 값은 버리지 않고 특징에 남긴다.
export function people({ body, map, cols }) {
  return body.map((r) => {
    const p = { name: '' }, more = [], warn = [];
    r.forEach((v, i) => {
      const f = map[i]; if (!v || f === 'skip') return;
      const keep = (why) => { more.push(`${cols[i].title}: ${v}`); if (why) warn.push(why); };
      if (f === 'name') p.name = v.replace(/\s+/g, ' ');
      else if (f === 'birth' || f === 'by') { const b = f === 'by' ? readYear(v) : readBirth(v); if (b) for (const k in b) p[k] ??= b[k]; else keep(/음/.test(v) ? '음력 생일은 특징에 적음' : `${cols[i].title} 확인 필요`); }
      else if (f === 'phone') p.phone = readPhone(v);
      else if (f === 'joined') { p.joined = readJoined(v); if (!p.joined) keep('등록일 확인 필요'); }
      else if (f === 'extra') keep();
      else p[f] = p[f] ? `${p[f]}\n${v}` : v;
    });
    if (more.length) p.trait = [p.trait, ...more].filter(Boolean).join('\n');
    return { p, warn };
  }).filter((x) => x.p.name);
}

// 이미 있는 사람(이름이 같고 전화번호가 다르지 않음)은 빈칸만 채운다
export function plan(list, members) {
  const digits = (s) => (s || '').replace(/\D/g, ''), pool = members.map((m) => ({ m }));
  return list.map(({ p, warn }) => {
    const hit = pool.find(({ m }) => m.name === p.name && (!digits(m.phone) || !digits(p.phone) || digits(m.phone) === digits(p.phone)));
    if (!hit) { pool.push({ m: p, fresh: true }); return { p, warn, kind: 'new' }; }
    if (hit.fresh) return { p, warn, kind: 'dup' };
    const add = {};
    for (const k in p) if (p[k] && !hit.m[k] && k !== 'name') add[k] = p[k];
    if (hit.m.bm || hit.m.bd) { delete add.bm; delete add.bd; }
    return { p, warn, id: hit.m.id, add, kind: Object.keys(add).length ? 'fill' : 'same' };
  });
}
