// 말씀 구절 찾기. 본문: 성경전서 개역한글판(대한성서공회). 글자를 바꾸지 않고 출처를 함께 적는다.
// bible/01.json ~ 66.json = [1장 [1절, 2절, …], 2장 […], …]. 쓰는 책만 그때 읽는다. 0 은 앞 절에 함께 적힌 절이다.
const B = '창세기 창,출애굽기 출,레위기 레,민수기 민,신명기 신,여호수아 수,사사기 삿,룻기 룻,사무엘상 삼상,사무엘하 삼하,열왕기상 왕상,열왕기하 왕하,역대상 대상,역대하 대하,에스라 스,느헤미야 느,에스더 에,욥기 욥,시편 시,잠언 잠,전도서 전,아가 아,이사야 사,예레미야 렘,예레미야애가 애,에스겔 겔,다니엘 단,호세아 호,요엘 욜,아모스 암,오바댜 옵,요나 욘,미가 미,나훔 나,하박국 합,스바냐 습,학개 학,스가랴 슥,말라기 말,마태복음 마,마가복음 막,누가복음 눅,요한복음 요,사도행전 행,로마서 롬,고린도전서 고전,고린도후서 고후,갈라디아서 갈,에베소서 엡,빌립보서 빌,골로새서 골,데살로니가전서 살전,데살로니가후서 살후,디모데전서 딤전,디모데후서 딤후,디도서 딛,빌레몬서 몬,히브리서 히,야고보서 약,베드로전서 벧전,베드로후서 벧후,요한일서 요일,요한이서 요이,요한삼서 요삼,유다서 유,요한계시록 계'.split(',').map((x) => x.split(' '));
const NO = new Map(B.flatMap(([n, a], i) => [[n, i], [a, i]])); for (const [n, i] of [['룻', 7], ['시편', 18], ['요한1서', 61], ['요한2서', 62], ['요한3서', 63], ['계시록', 65], ['애가', 24]]) NO.set(n, i);
const got = new Map();

// '창세기 1:1', '시편23편 1~6절', '시편 23편', '요 3장 16절', '창 1:1~2:3' → { b, c, v, d, w }: c장 v절부터 d장 w절까지
// v 가 0 이면 장 전체, w 가 END 이면 그 장 끝까지('1~' 까지만 쓴 동안)
const NAMES = [...NO.keys()].sort((x, y) => y.length - x.length), END = 999;
export function parse(s) {
  const t = s.trim().replace(/[∼〜～–—―-]/g, '~').replace(/(\d)\s+(?=\d)/g, '$1:').replace(/\s+/g, '').replace('부터', '~').replace(/까지$/, '').replace(/~+/g, '~');
  const n = NAMES.find((x) => t.startsWith(x) && /\d/.test(t[x.length] || '')); if (!n) return null;
  const m = t.slice(n.length).match(/^(\d{1,3})(?:[장편:](?:(\d{1,3})절?(?:(~)(?:(?:(\d{1,3})[장편:])?(\d{1,3})절?)?)?)?)?$/); if (!m) return null;
  const c = +m[1], v = +m[2] || 0, d = +m[4] || c, w = m[5] ? +m[5] : m[3] ? END : v;
  return c && (m[2] === undefined || v) && (m[5] === undefined || w) && (d > c || (d === c && w >= v)) ? { b: NO.get(n), c, v, d, w } : null;
}
const done = new Map();
export const load = (b) => { if (!got.has(b)) got.set(b, fetch(`bible/${String(b + 1).padStart(2, '0')}.json`).then((r) => { if (!r.ok) throw r.status; return r.json(); }).then((j) => { done.set(b, j); return j; }).catch((e) => { got.delete(b); throw e; })); return got.get(b); };
export const peek = (b) => done.get(b) || null;      // 이미 읽은 책
// 구절을 읽는다. 없는 장절이면 null, 본문을 읽지 못하면 오류
export async function find(r) {
  const bk = await load(r.b), psalm = r.b === 18, name = B[r.b][0], first = bk[r.c - 1], last = bk[r.d - 1];
  if (!first || !last || r.v > first.length) return null;
  let v = r.v || 1, w = r.v ? Math.min(r.w, last.length) : last.length; while (first[v - 1] === 0) v--; while (last[w] === 0) w++;
  const list = [], many = r.d > r.c;
  for (let c = r.c; c <= r.d; c++) {
    const ch = bk[c - 1], from = c === r.c ? v : 1, to = c === r.d ? w : ch.length, part = [];
    for (let i = from; i <= to; i++) if (ch[i - 1] === 0) part.at(-1)[2] = i; else part.push([i, ch[i - 1], i]);
    list.push(...part.map(([x, t, y]) => [`${many ? `${c}:` : ''}${y > x ? `${x}-${y}` : x}`, t]));
  }
  return { label: !r.v ? `${name} ${r.c}${psalm ? '편' : '장'}` : many ? `${name} ${r.c}:${v}-${r.d}:${w}` : `${name} ${r.c}:${v}${w > v ? `-${w}` : ''}`, list };
}
export const label = (r) => `${B[r.b][0]} ${r.c}${!r.v ? (r.b === 18 ? '편' : '장') : `:${r.v}${r.d > r.c ? `-${r.d}:${r.w}` : r.w === END ? '-' : r.w > r.v ? `-${r.w}` : ''}`}`;
export const text = (x) => x.list.length === 1 ? `${x.list[0][1]} (${x.label}, 개역한글)` : `${x.label} (개역한글)\n${x.list.map(([n, t]) => `${n} ${t}`).join('\n')}\n`;

// ---------- 성경 화면 ----------
export const BOOKS = B.map(([n]) => n), OLD = 39;
export const COUNT = [50,40,27,36,34,24,21,4,31,24,22,25,29,36,10,13,10,42,150,31,12,8,66,52,5,48,12,14,3,9,1,4,7,3,3,3,2,14,4,28,16,24,21,28,16,16,13,6,6,4,4,5,3,6,4,3,1,13,5,5,3,5,1,1,1,22];
export const chapter = (b, c) => `${BOOKS[b]} ${c}${b === 18 ? '편' : '장'}`;
// 한 장을 줄로: a절부터 z절까지가 한 줄(대개 a === z)
export function rows(ch) { const l = []; ch.forEach((t, i) => { if (t === 0) l.at(-1).z = i + 1; else l.push({ a: i + 1, z: i + 1, t }); }); return l; }
const span = (x) => x.z > x.a ? `${x.a}-${x.z}` : `${x.a}`;
// 고른 줄들의 이름과 글. 이어진 절은 묶는다: 시편 23:1-3, 5
export function picked(b, c, l) {
  const g = []; for (const x of l) if (g.length && g.at(-1).z + 1 === x.a) g.at(-1).z = x.z; else g.push({ a: x.a, z: x.z });
  const label = `${BOOKS[b]} ${c}:${g.map(span).join(', ')}`; return { label, text: text({ label, list: l.map((x) => [span(x), x.t]) }) };
}
// 글에 적힌 장절 찾기. loose: 본문 구절 칸처럼 줄인 이름도 알아본다
const alt = (l) => new RegExp(`(${l.join('|')})\\s*(\\d{1,3})\\s*[장편:]\\s*(?:(\\d{1,3})\\s*절?\\s*(?:[-~–]\\s*(?:(\\d{1,3})\\s*[장편:]\\s*)?(\\d{1,3}))?)?`, 'g');
const FULL = alt(NAMES.filter((n) => BOOKS.includes(n))), ANY = alt(NAMES);
export const scan = (t, loose) => [...(t || '').matchAll(loose ? ANY : FULL)].map((m) => { const c = +m[2], v = +m[3] || 0; return { b: NO.get(m[1]), c, v, d: +m[4] || c, w: +m[5] || v }; });
export const refs = (t) => { const r = t?.trim() && parse(t); return r ? [r] : scan(t, true); };
// 그 장에서 차지하는 절 [처음, 끝]. 그 장을 다루지 않으면 null
export const within = (r, b, c) => r.b !== b || c < r.c || c > r.d ? null : [c === r.c ? r.v || 1 : 1, c === r.d && r.v ? r.w : END];
// 낱말 찾기: 띄어 쓴 낱말이 모두 들어 있거나, 띄어쓰기를 무시했을 때 그대로 들어 있는 절
export async function search(q, step) {
  let n = 0; await Promise.all(BOOKS.map((_, b) => load(b).then(() => step?.(++n))));
  const ws = q.split(/\s+/).filter(Boolean), all = ws.join(''), out = [];
  for (let b = 0; b < 66; b++) peek(b).forEach((ch, i) => { for (const x of rows(ch)) if (ws.every((w) => x.t.includes(w)) || (ws.length > 1 && x.t.replace(/ /g, '').includes(all))) out.push({ b, c: i + 1, ...x }); });
  return out;
}
