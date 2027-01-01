// 글 꾸미기 무작위 시험: 브라우저에서 (await import('/tests/fmt_check.js')).run()
import { apply, strip, parts, breakLine } from '../js/fmt.js';
const flat = (l, st = {}) => l.flatMap((x) => x.t != null ? [...x.t].map((c) => c + (c.trim() ? JSON.stringify([st.c || 0, st.b || 0, st.u || 0]) : '')) : flat(x.l, { ...st, [x.k]: x.v }));
const look = (t) => t.split('\n').map((l) => flat(parts(l)).join(''));
export function run(n = 20000) {
  const R = (k) => Math.floor(Math.random() * k), bad = []; let steps = 0;
  for (let i = 0; i < n && bad.length < 5; i++) {
    const plain = Array.from({ length: 1 + R(18) }, () => '가나다라 \n.'[R(7)]).join(''); let t = plain;
    for (let j = 0; j < 5; j++) {
      const a = R(t.length + 1), b = a + R(t.length + 1 - a), k = ['b', 'u', 'c', 'c', 'x'][R(5)], v = ['빨강', '파랑'][R(2)], r = apply(t, a, b, k, v); steps++;
      if (!r) continue;
      if (strip(r.text) !== plain) { bad.push(['글이 바뀜', plain, t, a, b, k, r.text]); break; }
      const again = apply(r.text, r.s, r.e, k, v);
      if (k !== 'x' && strip(again.text) !== plain) { bad.push(['되돌리기', t, r.text, again.text]); break; }
      const at = R(r.text.length + 1), br = breakLine(r.text, at);
      if (br && strip(br.text).replace(/\n/g, '') !== plain.replace(/\n/g, '')) { bad.push(['줄 바꿈', r.text, at, br.text]); break; }
      if (br && look(br.text).join('') !== look(r.text).join('')) { bad.push(['줄 바꿈 모양', r.text, at, br.text]); break; }
      t = r.text;
    }
  }
  return { steps, bad };
}
