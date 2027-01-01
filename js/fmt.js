// 글 꾸미기: **굵게**, __밑줄__, {빨강|글자색}. 글 안에 짧은 표시로 저장해 한 줄 안에서만 이어진다.
export const COLORS = { 빨강: 'red', 파랑: 'blue', 초록: 'green' };
const RE = new RegExp(`\\*\\*([^\\n]+?)\\*\\*|__([^\\n]+?)__|\\{(${Object.keys(COLORS).join('|')})\\|([^{}\\n]+)\\}`);
const marked = (t) => /\*\*|__|\{/.test(t);

// 한 줄을 글자마다의 모양으로 푼다. i: 원래 글에서의 자리
function read(s, at = 0, st = {}, out = []) {
  while (s) {
    const m = RE.exec(s), plain = (t) => { for (let k = 0; k < t.length; k++) out.push({ ch: t[k], i: at + k, ...st }); at += t.length; };
    if (!m) { plain(s); break; }
    plain(s.slice(0, m.index));
    const inner = m[1] ?? m[2] ?? m[4], head = m[3] ? m[3].length + 2 : 2;
    if (!inner.trim()) plain(m[0]);
    else { read(inner, at + head, { ...st, ...(m[1] != null ? { b: true } : m[2] != null ? { u: true } : { c: m[3] }) }, out); at += m[0].length; }
    s = s.slice(m.index + m[0].length);
  }
  return out;
}
// 이웃한 같은 모양끼리 묶는다: 색 > 굵게 > 밑줄. 빈칸뿐인 묶음은 꾸미지 않는다
function tree(cs, keys = ['c', 'b', 'u']) {
  const [k, ...rest] = keys; if (!k) return cs;
  const g = []; for (const x of cs) { const v = x[k] || ''; if (g.length && g[g.length - 1].v === v) g[g.length - 1].l.push(x); else g.push({ k, v, l: [x] }); }
  return g.map((x) => ({ k, v: x.l.some((y) => y.ch.trim()) ? x.v : '', l: tree(x.l, rest) }));
}
// 다시 글로. pos 에는 글자마다 새 자리를 적는다
function write(cs, pos = []) {
  let s = '';
  const go = (l) => { for (const x of l) {
    if (x.ch != null) { pos.push(s.length); s += x.ch; continue; }
    const [a, z] = !x.v ? ['', ''] : x.k === 'c' ? [`{${x.v}|`, '}'] : x.k === 'b' ? ['**', '**'] : ['__', '__'];
    s += a; go(x.l); s += z;
  } };
  go(tree(cs)); return s;
}
export const strip = (t) => t && marked(t) ? t.split('\n').map((l) => read(l).map((x) => x.ch).join('')).join('\n') : t || '';
// 화면에 그릴 조각: 줄마다 { t: 글 } 또는 { k, v, l: 안쪽 조각 }
export const parts = (line) => {
  const go = (l) => l.length && l[0].ch != null ? [{ t: l.map((x) => x.ch).join('') }] : l.flatMap((x) => x.v ? [{ k: x.k, v: x.v, l: go(x.l) }] : go(x.l));
  return marked(line) ? go(tree(read(line))) : [{ t: line }];
};

// 고른 곳(s~e)의 모양을 바꾼다. 이미 모두 그 모양이면 되돌린다. kind: b, u, c, x(모두 지우기)
export function apply(text, s, e, kind, v, labels = []) {
  if (s === e) { // 고른 곳이 없으면 커서가 놓인 낱말
    const word = /[^\s*{}|]/; while (s > 0 && word.test(text[s - 1])) s--; while (e < text.length && word.test(text[e])) e++;
  }
  while (s < e && !text[s].trim()) s++; while (e > s && !text[e - 1].trim()) e--; // 앞뒤 빈칸은 빼고 꾸민다
  const a = text.lastIndexOf('\n', s - 1) + 1, z = text.indexOf('\n', e) < 0 ? text.length : text.indexOf('\n', e);
  let at = a; const ls = text.slice(a, z).split('\n').map((l) => { const cs = read(l, at); at += l.length + 1; return cs; });
  for (const cs of ls) {
    for (const x of cs) x.on = x.i >= s && x.i < e;
    // '@설교 제목'은 나뉘지 않게 통째로 고른다
    const t = cs.map((x) => x.ch).join('');
    for (const n of labels) for (let k = t.indexOf('@' + n); k >= 0; k = t.indexOf('@' + n, k + 1)) { const r = cs.slice(k, k + n.length + 1); if (r.some((x) => x.on)) r.forEach((x) => { x.on = true; }); }
  }
  const on = ls.flat().filter((x) => x.on), ink = on.filter((x) => x.ch.trim()); if (!ink.length) return null;
  const off = ink.every((x) => kind === 'c' ? x.c === v : x[kind]);
  for (const x of on) if (kind === 'x') { delete x.b; delete x.u; delete x.c; } else if (kind === 'c') x.c = off ? '' : v; else x[kind] = !off;
  let out = '', from = -1, to = -1;
  ls.forEach((cs, n) => {
    if (n) out += '\n';
    const pos = [], base = a + out.length; out += write(cs, pos);
    cs.forEach((x, k) => { if (x.on) { if (from < 0) from = base + pos[k]; to = base + pos[k] + 1; } });
  });
  return { text: text.slice(0, a) + out + text.slice(z), s: from, e: to };
}
// 꾸민 글 한가운데서 줄을 바꾸면 앞뒤를 따로 닫는다. 그럴 필요가 없으면 null
export function breakLine(text, at) {
  const a = text.lastIndexOf('\n', at - 1) + 1, z = text.indexOf('\n', at) < 0 ? text.length : text.indexOf('\n', at), line = text.slice(a, z); if (!marked(line)) return null;
  const cs = read(line, a), l = write(cs.filter((x) => x.i < at)), r = write(cs.filter((x) => x.i >= at));
  if (l + r === line && a + l.length === at) return null;
  const s = a + l.length + 1; return { text: text.slice(0, a) + l + '\n' + r + text.slice(z), s, e: s };
}
