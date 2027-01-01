// 공용 도구: 안전한 HTML 조립, 날짜
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const val = (x) => {
  if (x === null || x === undefined || x === false || x === true) return '';
  if (x instanceof Raw) return x.s;
  if (Array.isArray(x)) return x.map(val).join('');
  return String(x).replace(/[&<>"']/g, (c) => ESC[c]);
};
// h`...` 안에 넣는 값은 모두 자동으로 이스케이프된다.
export const h = (st, ...v) => new Raw(v.reduce((o, x, i) => o + val(x) + st[i + 1], st[0]));
export const raw = (s) => new Raw(s);

const p2 = (n) => String(n).padStart(2, '0');
export const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const ymd = (y, m, d) => `${y}-${p2(m)}-${p2(d)}`;
export const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
// 연습용 화면(demo.html): 저장 공간이 따로이고 서버에 연결하지 않으며, 오늘을 정해진 날짜로 본다
export const DEMO = /\/demo(\.html)?$/.test(location.pathname);
export const today = () => DEMO ? '2027-02-28' : iso(new Date());
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
export const sundayOf = (s) => addDays(s, -parse(s).getDay());
export const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
const WD = '일월화수목금토';
export const md = (s) => { const d = parse(s); return `${d.getMonth() + 1}월 ${d.getDate()}일`; };
export const mdw = (s) => `${md(s)} (${WD[parse(s).getDay()]})`;
export const sd = (s) => { const d = parse(s); return `${d.getMonth() + 1}/${d.getDate()}`; };
export const weekNo = (s) => { const d = parse(s); return `${d.getMonth() + 1}월 ${Math.ceil(d.getDate() / 7)}주차`; };   // s 는 주일 날짜
export const full = (s) => `${parse(s).getFullYear()}년 ${mdw(s)}`;
export const validDate = (s) => /^\d{4}-\d\d-\d\d$/.test(s || '') && iso(parse(s)) === s;
export const uid = (p) => `${p}-${crypto.randomUUID()}`;
export const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
