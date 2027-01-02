// 글 꾸미기 저장 모양: **굵게**, __밑줄__, {빨강|글자색}. 한 줄 안에서만 이어진다.
// 글에 원래 있던 * _ { } 가 꾸밈으로 읽힐 수 있으면 앞에 \ 를 붙여 저장한다.
export const COLORS = { 빨강: 'red', 파랑: 'blue', 초록: 'green' };
const C = Object.keys(COLORS).join('|');
const RE = new RegExp(`\\*\\*(?!\\*)([^\\n]*?[^*\\n])\\*\\*(?!\\*)|__(?!_)([^\\n]*?[^_\\n])__(?!_)|\\{(${C})\\|([^{}\\n]+)\\}`);
const RISK = new RegExp(`\\*\\*|__|\\{(?:${C})\\||\\\\[*_{}\\\\]`);
const marked = (t) => /\*\*|__|\{|\\/.test(t);
const ESC = '*_{}\\', HOLD = '\ue000\ue001\ue002\ue003\ue004'; // 읽는 동안 \* 같은 글자를 잠시 바꿔 둔다
const unhold = (c) => { const k = HOLD.indexOf(c); return k < 0 ? c : ESC[k]; };

// 한 줄을 글자마다의 모양 { ch, b, u, c } 으로 푼다
export function read(line) {
  const out = [], plain = (t, st) => { for (let k = 0; k < t.length; k++) out.push({ ch: unhold(t[k]), ...st }); };
  const go = (s, st) => {
    while (s) {
      const m = RE.exec(s); if (!m) return plain(s, st);
      const inner = m[1] ?? m[2] ?? m[4];
      if (!inner.trim() || (!m[3] && m.index && s[m.index - 1] === s[m.index])) { plain(s.slice(0, m.index + 1), st); s = s.slice(m.index + 1); continue; }
      plain(s.slice(0, m.index), st);
      go(inner, { ...st, ...(m[1] != null ? { b: true } : m[2] != null ? { u: true } : { c: m[3] }) });
      s = s.slice(m.index + m[0].length);
    }
  };
  go(line.replace(/\\([*_{}\\])/g, (_, c) => HOLD[ESC.indexOf(c)]), {});
  return out;
}
// 이웃한 같은 모양끼리 묶는다: 색 > 굵게 > 밑줄. 빈칸뿐인 묶음은 꾸미지 않는다
function tree(cs, keys = ['c', 'b', 'u']) {
  const [k, ...rest] = keys; if (!k) return cs;
  const g = []; for (const x of cs) { const v = x[k] || ''; if (g.length && g[g.length - 1].v === v) g[g.length - 1].l.push(x); else g.push({ k, v, l: [x] }); }
  return g.map((x) => ({ k, v: x.l.some((y) => y.ch.trim()) ? x.v : '', l: tree(x.l, rest) }));
}
// 글자 목록을 다시 저장할 글로
export function write(cs) {
  const t = cs.map((x) => x.ch).join(''), esc = RISK.test(t) || (/[*_{}\\]/.test(t) && cs.some((x) => x.ch.trim() && (x.b || x.u || x.c)));
  const go = (l) => l.map((x) => {
    if (x.ch != null) return esc && ESC.includes(x.ch) ? '\\' + x.ch : x.ch;
    const s = go(x.l); return !x.v ? s : x.k === 'c' ? `{${x.v}|${s}}` : x.k === 'b' ? `**${s}**` : `__${s}__`;
  }).join('');
  return go(tree(cs));
}
export const strip = (t) => t && marked(t) ? t.split('\n').map((l) => read(l).map((x) => x.ch).join('')).join('\n') : t || '';
// 화면에 그릴 조각: 줄마다 { t: 글 } 또는 { k, v, l: 안쪽 조각 }
export const parts = (line) => {
  const go = (l) => l.length && l[0].ch != null ? [{ t: l.map((x) => x.ch).join('') }] : l.flatMap((x) => x.v ? [{ k: x.k, v: x.v, l: go(x.l) }] : go(x.l));
  return marked(line) ? go(tree(read(line))) : [{ t: line }];
};
