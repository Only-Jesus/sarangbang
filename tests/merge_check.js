// 브라우저에서 합치기 규칙을 무작위로 확인한다: (await import('/tests/merge_check.js')).run()
import { mergeRec } from '/js/vault.js';
const pick = (l) => l[Math.floor(Math.random() * l.length)];
const KEYS = ['prayer', 'memo', 'heart', 'worship', 'del', 'links'];
const link = () => ({ t: 'sermon', id: pick(['a', 'b', 'c']), label: pick(['가', '나']) });
function rec() {
  const u = 1 + Math.floor(Math.random() * 6), kind = Math.random();
  if (kind < .12) return { id: 'x', c: 'week', del: true, u };
  const r = { id: 'x', c: 'week', u }, f = {};
  for (const k of KEYS) if (Math.random() < .6) { r[k] = k === 'links' ? [...new Map(Array.from({ length: 2 }, link).map((l) => [l.id + l.label, l])).values()] : k === 'del' ? pick([0, 0, 0, 5]) : pick(['', '하나', '둘', '셋']); if (Math.random() < .7) f[k] = Math.floor(Math.random() * (u + 1)); }
  if (kind < .3) { delete r.del; return r; }                                     // 예전 버전이 만든 기록
  r._t = { u: kind < .4 ? u - 1 : u, b: Math.floor(Math.random() * (u + 1)), f };   // .4 미만: 예전 버전이 나중에 고친 기록
  if (r._t.u !== u) delete r.del;
  return r;
}
const KEY = (r) => { const live = r._t?.u === r.u; return JSON.stringify(Object.keys(r).filter((k) => k !== '_t').sort().map((k) => [k, r[k], k === 'id' || k === 'u' ? 0 : live ? r._t.f[k] ?? r._t.b : r.u])); };
const CONTENT = (r) => JSON.stringify(Object.keys(r).filter((k) => k !== '_t').sort().map((k) => [k, k === 'links' ? [...r[k]].map((l) => l.id + l.label).sort() : r[k]]));
export function run(n = 40000) {
  const bad = { order: 0, again: 0, three: 0, threeWiped: 0 }; let ex = null;
  for (let i = 0; i < n; i++) {
    const a = rec(), b = rec(), c = rec(), ab = mergeRec(a, b);
    if (KEY(ab) !== KEY(mergeRec(b, a))) { bad.order++; ex ||= ['order', a, b]; }
    if (KEY(mergeRec(ab, b)) !== KEY(ab) || KEY(mergeRec(a, ab)) !== KEY(ab)) { bad.again++; ex ||= ['again', a, b, ab]; }
    if (CONTENT(mergeRec(ab, c)) !== CONTENT(mergeRec(a, mergeRec(b, c)))) {
      // 완전히 지운 기록은 내용이 없어, 그 뒤에 고친 기록과 만나는 순서에 따라 남는 칸이 다를 수 있다 (서버가 하나라 기기끼리는 같아진다)
      if ([a, b, c].some((r) => r.del && r._t?.u !== r.u)) bad.threeWiped++; else { bad.three++; ex ||= ['three', a, b, c]; }
    }
  }
  return { n, bad, ex };
}
