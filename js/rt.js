// 쓰는 화면에서 바로 꾸민 모양이 보이는 글칸(.rt). 글자 입력과 줄 바꿈, 되돌리기는 브라우저에 맡기고,
// 저장할 때만 화면의 모양을 fmt.js 의 저장 모양으로 읽어 낸다.
import { h, raw } from './util.js';
import { read, write, parts, strip } from './fmt.js';
export const HEX = { 빨강: '#c9252f', 파랑: '#1f5fd6', 초록: '#1b7b4d' };
const NONE = '#000001', DARK = { 빨강: '#ff8a94', 파랑: '#86b4ff', 초록: '#4fd39a' }; // DARK: styles.css 의 어두운 화면 색
const rgb = (x) => `rgb(${[1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)).join(', ')})`;
const NAME = new Map([HEX, DARK].flatMap((o) => Object.entries(o).flatMap(([n, x]) => [[x, n], [rgb(x), n]])));
const BLOCK = /^(DIV|P|LI|UL|OL|BLOCKQUOTE|PRE|H[1-6]|SECTION|ARTICLE|TABLE|TR)$/;

const draw = (l) => l.map((x) => x.t != null ? h`${x.t}` : x.k === 'b' ? h`<b>${draw(x.l)}</b>` : x.k === 'u' ? h`<u>${draw(x.l)}</u>` : h`<font color="${HEX[x.v]}">${draw(x.l)}</font>`);
export const html = (text) => h`${(text || '').split('\n').map((l) => h`<div>${l ? draw(parts(l)) : raw('<br>')}</div>`)}`;

function style(e, st) {
  const o = { ...st }, s = e.style, t = e.tagName;
  if (t === 'B' || t === 'STRONG') o.b = true; if (t === 'U' || t === 'INS') o.u = true;
  if (t === 'FONT' && e.color) o.c = NAME.get(e.color.toLowerCase());
  if (s?.fontWeight) o.b = s.fontWeight === 'bold' || +s.fontWeight >= 600;
  if (/underline/.test(s?.textDecoration || '')) o.u = true;
  if (s?.color) o.c = NAME.get(s.color);
  return o;
}
// 화면을 줄과 글자로 읽는다. pts: [[node, offset]] 자리를 글자 수로 바꿔 at 에 담는다
function scan(root, pts = []) {
  const L = [[]], at = pts.map(() => null); let n = 0, open = false, closed = false, pend = 0;
  const line = () => { L.push([]); n++; }, pos = () => n + pend + (closed ? 1 : 0);
  const mark = (e, i) => pts.forEach(([pn, po], k) => { if (at[k] === null && pn === e && po === i) at[k] = pos(); });
  const start = () => { if (closed) { line(); closed = false; } if (pend) { line(); pend = 0; } open = true; };
  const walk = (e, st) => {
    if (e.nodeType === 3) {
      for (let i = 0; i < e.data.length; i++) {
        mark(e, i); const ch = e.data[i] === '\u00a0' ? ' ' : e.data[i]; if (ch === '\r' || ch === '\ufeff') continue;
        start(); if (ch === '\n') pend = 1; else { L[L.length - 1].push({ ch, b: st.b, u: st.u, c: st.c, node: e, o: i, p: n }); n++; }
      }
      return mark(e, e.data.length);
    }
    if (e.nodeType !== 1 || /^(STYLE|SCRIPT)$/.test(e.tagName)) return;
    if (e.tagName === 'BR') { start(); pend = 1; L[L.length - 1].br ??= e; return; }
    const block = e !== root && BLOCK.test(e.tagName), s = e === root ? {} : style(e, st);
    if (block) { pend = 0; if (open) line(); open = closed = false; }
    e.childNodes.forEach((c, i) => { mark(e, i); walk(c, s); });
    if (block || e === root) { pend = 0; mark(e, e.childNodes.length); if (block) closed = open; } else mark(e, e.childNodes.length);
  };
  walk(root, {}); return { L, at };
}
export const value = (root) => scan(root).L.map(write).join('\n');
const flat = (L) => L.map((l) => l.map((x) => x.ch).join('')).join('\n');
export const plain = (root) => flat(scan(root).L);

// 커서와 고른 곳: 보이는 글자 수로 센다
export function sel(root) {
  const g = getSelection(); if (!g.rangeCount) return null; const r = g.getRangeAt(0); if (!root.contains(r.startContainer) || !root.contains(r.endContainer)) return null;
  const { L, at } = scan(root, [[r.startContainer, r.startOffset], [r.endContainer, r.endOffset]]), len = flat(L).length;
  const s = Math.min(at[0] ?? len, len); return { s, e: Math.max(s, Math.min(at[1] ?? len, len)), L };
}
function range(root, s, e) {
  const { L } = scan(root), all = L.flat(), r = document.createRange();
  const put = (p) => {
    const c = all.find((x) => x.p === p), d = !c && all.find((x) => x.p === p - 1); if (c) return [c.node, c.o]; if (d) return [d.node, d.o + 1];
    let k = 0; for (const l of L) { if (k === p && l.br) return [l.br.parentNode, [...l.br.parentNode.childNodes].indexOf(l.br)]; k += l.length + 1; }
    return [root, root.childNodes.length];
  };
  r.setStart(...put(s)); r.setEnd(...put(e)); return r;
}
export function setSel(root, s, e = s) { const g = getSelection(); g.removeAllRanges(); g.addRange(range(root, s, e)); }
export const before = (root) => { const x = sel(root); return x ? flat(x.L).slice(0, x.s) : ''; };
// 커서 바로 앞 글자가 놓인 곳(메뉴를 띄울 자리)
export const caretRect = (root) => { const x = sel(root), s = x?.s || 0; return range(root, Math.max(0, s - 1), s).getBoundingClientRect(); };

const cmd = (c, v) => { document.execCommand('styleWithCSS', false, false); return document.execCommand(c, false, v); };
// 고른 곳을 새 줄들로 바꾼 결과
function splice({ L, s, e }, add) {
  const out = [[]], put = (l, i) => { if (i) out.push([]); out[out.length - 1].push(...l); }; let k = 0, done = false;
  L.forEach((l, i) => {
    const z = k + l.length; if (i && (k - 1 < s || k - 1 >= e)) out.push([]);
    if (!done && s <= z) { put(l.slice(0, s - k), 0); add.forEach(put); done = true; put(l.slice(Math.min(l.length, Math.max(0, e - k))), 0); } else if (s > z) put(l, 0); else put(l.slice(Math.min(l.length, Math.max(0, e - k))), 0);
    k = z + 1;
  });
  return out;
}
// 여러 줄을 넣는 동안에는 줄마다 저장하지 않고 다 넣은 뒤에 한 번만 알린다
let quiet = false;
addEventListener('input', (e) => { if (quiet) e.stopImmediatePropagation(); }, true);
// 저장 모양의 글이나 보통 글을 커서 자리에 넣는다
export function insert(root, text, decorated) {
  root.focus({ preventScroll: true });
  const t = text.replace(/\r\n?/g, '\n'), ls = t.split('\n');
  if (ls.length === 1 && !decorated) return cmd('insertText', t);
  // 줄마다 엔터와 글자로 넣는다. <br>로 이어 넣으면 한 칸에 여러 줄이 들어가, 나중에 그 줄을 골라 바꿀 때 브라우저가 윗줄과 붙여 버린다
  const was = sel(root), list = decorated ? ls : ls.map((l) => write([...l].flatMap((c) => c.split('')).map((ch) => ({ ch })))), want = was && splice(was, list.map(read));
  const plainLine = !decorated || ls.every((l) => strip(l) === l);   // 꾸민 곳이 없으면 글자로 넣어 한 번에 되돌릴 수 있게
  const stop = () => { const x = sel(root); if (x) { getSelection().removeAllRanges(); setSel(root, x.s, x.e); } };   // 앞뒤로 친 글과 따로 되돌려지게
  quiet = true; stop();
  try { if (ls.length > 300) cmd('insertHTML', list.map((l) => String(h`${draw(parts(l))}`)).join('<br>')); else ls.forEach((l, i) => { if (i) cmd('insertParagraph'); if (l) plainLine ? cmd('insertText', l) : cmd('insertHTML', String(h`${draw(parts(l))}`)); }); } finally { quiet = false; }
  // 브라우저가 줄을 잘못 이은 드문 경우에는 맞는 글로 다시 그린다
  if (want && plain(root) !== flat(want)) { root.innerHTML = html(want.map(write).join('\n')); setSel(root, was.s + flat(list.map(read)).length); }
  stop(); root.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
}
export const nowColor = () => NAME.get(document.queryCommandValue('foreColor')) || '';
export const state = () => ({ b: document.queryCommandState('bold'), u: document.queryCommandState('underline'), c: nowColor() });
// kind: b, u, c, x(지우기). 고른 곳이 없으면 이제부터 쓸 글자에 적용된다
export function decorate(root, kind, v, labels = []) {
  let x = sel(root); if (!x) return;
  const t = flat(x.L), all = x.L.flat(); let { s, e } = x;
  if (s < e) { // '@설교 제목'은 나뉘지 않게 통째로 고른다
    for (const n of labels) for (let k = t.indexOf('@' + n); k >= 0; k = t.indexOf('@' + n, k + 1)) { const z = k + n.length + 1; if (k < e && z > s) { s = Math.min(s, k); e = Math.max(e, z); } }
    if (s !== x.s || e !== x.e) setSel(root, s, e);
  }
  const on = all.filter((c) => c.p >= s && c.p < e && c.ch.trim()), cur = state();
  if (kind === 'b') cmd('bold'); else if (kind === 'u') cmd('underline');
  else if (kind === 'c') cmd('foreColor', (s < e ? on.length && on.every((c) => c.c === v) : cur.c === v) ? NONE : HEX[v]);
  else if (s < e) { cmd('removeFormat'); if (scan(root).L.flat().some((c) => c.p >= s && c.p < e && c.c)) cmd('foreColor', NONE); }
  else { if (cur.b) cmd('bold'); if (cur.u) cmd('underline'); if (cur.c) cmd('foreColor', NONE); }
}
// 고른 글을 복사할 모양으로
export function picked(root) {
  const x = sel(root); if (!x || x.s === x.e) return null; let k = 0; const out = [];
  for (const l of x.L) { const a = k, z = k + l.length; if (z >= x.s && a <= x.e) out.push(l.filter((c) => c.p >= x.s && c.p < x.e)); k = z + 1; }
  const marked = out.map(write).join('\n'); return { marked, plain: flat(out), html: String(html(marked)) };
}
