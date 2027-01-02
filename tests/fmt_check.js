// 글 꾸미기 시험: 브라우저에서 (await import('/tests/fmt_check.js')).run()
import { read, write, strip } from '../js/fmt.js';
import * as R from '../js/rt.js';
const R_ = (k) => Math.floor(Math.random() * k), look = (l) => l.map((x) => x.ch + (x.ch.trim() ? [x.c || 0, x.b ? 1 : 0, x.u ? 1 : 0].join('') : '')).join('|');
// 1) 저장 모양으로 썼다가 읽으면 글자와 모양이 그대로인지, 글칸에 그렸다가 읽어도 그대로인지
function save(n) {
  const bad = [], box = document.createElement('div');
  for (let i = 0; i < n && bad.length < 5; i++) {
    let st = {}; const cs = Array.from({ length: R_(16) }, () => { if (!R_(3)) st = { b: !R_(2), u: !R_(2), c: ['', '빨강', '파랑'][R_(3)] }; return { ch: '가나다 *_{}\\|빨강'[R_(12)], ...st }; });
    const t = write(cs), back = read(t), p = cs.map((x) => x.ch).join('');
    if (look(back) !== look(cs) || strip(t) !== p) { bad.push(['저장', p, t, look(cs), look(back)]); continue; }
    const two = t + '\n' + (R_(2) ? '' : t); box.innerHTML = R.html(two); if (R.value(box) !== two) bad.push(['글칸', two, R.value(box), box.innerHTML]);
  }
  return bad;
}
// 2) 실제 글칸에서 아무 곳이나 골라 꾸미고 줄을 바꾸고 지워도 글이 맞는지
function edit(n) {
  const bad = [], t = document.createElement('div'); t.className = 'rt'; t.contentEditable = 'true'; document.body.append(t);
  for (let i = 0; i < n && bad.length < 5; i++) {
    t.innerHTML = R.html(Array.from({ length: R_(14) }, () => '가나다 \n_*'[R_(7)]).join('')); t.focus(); const log = [];
    for (let j = 0; j < 8; j++) {
      const p = R.plain(t), a = R_(p.length + 1), b = a + R_(p.length + 1 - a), k = ['b', 'u', 'c', 'x', 'type', 'enter', 'del', 'paste', 'undo'][R_(9)]; R.setSel(t, a, b);
      const x = R.sel(t); if (x.s !== a || x.e !== b) { bad.push(['자리', p, a, b, x.s, x.e, t.innerHTML]); break; }
      let want = p; log.push([k, a, b]);
      if (k.length === 1) R.decorate(t, k, '빨강'); else if (k === 'type') { R.insert(t, '하'); want = p.slice(0, a) + '하' + p.slice(b); } else if (k === 'enter') { document.execCommand('insertParagraph'); want = p.slice(0, a) + '\n' + p.slice(b); }
      else if (k === 'paste') { const w = ['첫\n\n끝', '첫\n끝', '\n끝', '첫\n\n', '\n', '  첫  둘\n 끝 '][R_(6)]; log.push(w); R.insert(t, w); want = p.slice(0, a) + w + p.slice(b); } else if (k === 'undo') { document.execCommand('undo'); want = null; } else if (a < b) { document.execCommand('delete'); want = p.slice(0, a) + p.slice(b); }
      const got = R.plain(t); if (want !== null && got !== want) { bad.push([k, p, a, b, got, t.innerHTML, JSON.stringify(log)]); break; }
      const v = R.value(t), box = document.createElement('div'); box.innerHTML = R.html(v); if (R.value(box) !== v) { bad.push(['다시 그리기', v, R.value(box)]); break; }
      if (k === 'b' && a < b && p.slice(a, b).trim()) { const on = []; let q = 0; for (const l of v.split('\n')) { for (const c of read(l)) { if (q >= a && q < b && c.ch.trim()) on.push(!!c.b); q++; } q++; } if (new Set(on).size > 1) { bad.push(['굵게가 고르지 않음', p, a, b, v]); break; } }
    }
  }
  t.remove(); return bad;
}
export const run = (n = 20000, m = 400) => ({ save: save(n), edit: edit(m) });
