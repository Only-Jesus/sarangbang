// 말씀 구절 찾기. 본문: 성경전서 개역한글판(대한성서공회). 글자를 바꾸지 않고 출처를 함께 적는다.
// bible/01.json ~ 66.json = [1장 [1절, 2절, …], 2장 […], …]. 쓰는 책만 그때 읽는다. 0 은 앞 절에 함께 적힌 절이다.
const B = '창세기 창,출애굽기 출,레위기 레,민수기 민,신명기 신,여호수아 수,사사기 삿,룻기 룻,사무엘상 삼상,사무엘하 삼하,열왕기상 왕상,열왕기하 왕하,역대상 대상,역대하 대하,에스라 스,느헤미야 느,에스더 에,욥기 욥,시편 시,잠언 잠,전도서 전,아가 아,이사야 사,예레미야 렘,예레미야애가 애,에스겔 겔,다니엘 단,호세아 호,요엘 욜,아모스 암,오바댜 옵,요나 욘,미가 미,나훔 나,하박국 합,스바냐 습,학개 학,스가랴 슥,말라기 말,마태복음 마,마가복음 막,누가복음 눅,요한복음 요,사도행전 행,로마서 롬,고린도전서 고전,고린도후서 고후,갈라디아서 갈,에베소서 엡,빌립보서 빌,골로새서 골,데살로니가전서 살전,데살로니가후서 살후,디모데전서 딤전,디모데후서 딤후,디도서 딛,빌레몬서 몬,히브리서 히,야고보서 약,베드로전서 벧전,베드로후서 벧후,요한일서 요일,요한이서 요이,요한삼서 요삼,유다서 유,요한계시록 계'.split(',').map((x) => x.split(' '));
const NO = new Map(B.flatMap(([n, a], i) => [[n, i], [a, i]])); for (const [n, i] of [['룻', 7], ['시편', 18], ['요한1서', 61], ['요한2서', 62], ['요한3서', 63], ['계시록', 65], ['애가', 24]]) NO.set(n, i);
const got = new Map();

// '창세기 1:1', '창 1:1-3', '시편 23편', '요 3장 16절' → { b, c, v, w }
export function parse(s) {
  const m = s.trim().match(/^([가-힣]+[123]?[가-힣]*)\s*(\d{1,3})\s*(?:[장편:]\s*(?:(\d{1,3})\s*절?\s*(?:[-~–]\s*(\d{1,3})\s*절?)?)?)?$/), b = m && NO.get(m[1]); if (b == null) return null;
  const v = +m[3] || 0, w = +m[4] || v; return +m[2] && w >= v ? { b, c: +m[2], v, w } : null;
}
const load = (b) => { if (!got.has(b)) got.set(b, fetch(`bible/${String(b + 1).padStart(2, '0')}.json`).then((r) => { if (!r.ok) throw r.status; return r.json(); }).catch((e) => { got.delete(b); throw e; })); return got.get(b); };
// 구절을 읽는다. 없는 장절이면 null, 본문을 읽지 못하면 오류
export async function find(r) {
  const ch = (await load(r.b))[r.c - 1]; if (!ch || r.v > ch.length) return null;
  let v = r.v || 1, w = r.v ? Math.min(r.w, ch.length) : ch.length; while (ch[v - 1] === 0) v--; while (ch[w] === 0) w++;
  const list = []; for (let i = v; i <= w; i++) if (ch[i - 1] === 0) list.at(-1)[2] = i; else list.push([i, ch[i - 1], i]);
  const name = B[r.b][0], psalm = r.b === 18;
  return { label: !r.v ? `${name} ${r.c}${psalm ? '편' : '장'}` : `${name} ${r.c}:${v}${w > v ? `-${w}` : ''}`, list: list.map(([a, t, b]) => [b > a ? `${a}-${b}` : a, t]) };
}
export const label = (r) => `${B[r.b][0]} ${r.c}${r.v ? `:${r.v}${r.w > r.v ? `-${r.w}` : ''}` : r.b === 18 ? '편' : '장'}`;
export const text = (x) => x.list.length === 1 ? `${x.list[0][1]} (${x.label}, 개역한글)` : `${x.label} (개역한글)\n${x.list.map(([n, t]) => `${n} ${t}`).join('\n')}\n`;
