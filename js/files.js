// 파일에서 글과 표를 꺼낸다. 파일은 기기 밖으로 나가지 않는다.
// 확장자가 아니라 내용으로 종류를 알아낸다. 결과: { rows } 표, { text } 글, { ask } Claude 에게 맡길 사진·PDF
import { analyze, readTable } from './importer.js';

export class FileError extends Error {}
const no = (m) => { throw new FileError(m); };
const MAX = 30e6, MAXOUT = 120e6;

async function inflate(u8, limit = MAXOUT) {
  const r = new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = []; let n = 0;
  for (;;) {
    let c; try { c = await r.read(); } catch (e) { if (n) break; throw e; }   // 한글 파일은 끝에 여분 바이트가 붙기도 한다
    if (c.done) break; n += c.value.length; if (n > limit) { r.cancel(); no('파일이 너무 큽니다. 필요한 부분만 나눠서 넣어 주세요.'); } parts.push(c.value);
  }
  const out = new Uint8Array(n); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out;
}

// ---------- ZIP (xlsx, docx, pptx, hwpx) ----------
function unzip(u8) {
  const v = new DataView(u8.buffer, u8.byteOffset, u8.length); let e = u8.length - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) no('파일이 손상되어 읽을 수 없습니다.');
  const files = new Map(); let p = v.getUint32(e + 16, true);
  for (let i = v.getUint16(e + 10, true); i > 0 && p + 46 <= u8.length && v.getUint32(p, true) === 0x02014b50; i--) {
    const nl = v.getUint16(p + 28, true), name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl));
    files.set(name, { enc: v.getUint16(p + 8, true) & 1, m: v.getUint16(p + 10, true), size: v.getUint32(p + 20, true), at: v.getUint32(p + 42, true) });
    p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  const read = async (name) => {
    const f = files.get(name); if (!f) return null; if (f.enc) no('암호가 걸린 파일입니다. 암호를 풀고 다시 저장해 주세요.');
    const s = f.at + 30 + v.getUint16(f.at + 26, true) + v.getUint16(f.at + 28, true), d = u8.subarray(s, s + f.size);
    return f.m ? inflate(d) : d;
  };
  return { names: [...files.keys()], xml: async (name) => { const d = await read(name); return d && new DOMParser().parseFromString(new TextDecoder().decode(d), 'application/xml'); } };
}
const byName = (a, b) => (+a.match(/(\d+)\.xml$/)?.[1] || 0) - (+b.match(/(\d+)\.xml$/)?.[1] || 0);
const tags = (n, t) => [...n.getElementsByTagNameNS('*', t)];
const kids = (n, t) => [...n.children].filter((c) => c.localName === t);

// ---------- 엑셀 ----------
const DATEID = (id) => (id >= 14 && id <= 17) || id === 22 || (id >= 27 && id <= 36) || (id >= 50 && id <= 58);
async function xlsx(z) {
  const wb = await z.xml('xl/workbook.xml'), rels = await z.xml('xl/_rels/workbook.xml.rels'), ss = await z.xml('xl/sharedStrings.xml'), st = await z.xml('xl/styles.xml');
  const textOf = (n) => tags(n, 't').filter((t) => t.parentNode.localName !== 'rPh').map((t) => t.textContent).join('');
  const strings = ss ? tags(ss, 'si').map(textOf) : [], target = Object.fromEntries(tags(rels, 'Relationship').map((r) => [r.getAttribute('Id'), r.getAttribute('Target')]));
  const fmt = {}; if (st) for (const f of tags(st, 'numFmt')) fmt[f.getAttribute('numFmtId')] = f.getAttribute('formatCode').replace(/"[^"]*"|\[[^\]]*\]|\\./g, '');
  const xfs = st ? kids(tags(st, 'cellXfs')[0] || st.documentElement, 'xf').map((x) => { const id = +x.getAttribute('numFmtId'), c = fmt[id]; return c ? /[yd]/i.test(c) || /m/i.test(c) && !/[hs]/i.test(c) : DATEID(id); }) : [];
  const base = ['1', 'true'].includes(tags(wb, 'workbookPr')[0]?.getAttribute('date1904')) ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30);
  const sheets = [];
  for (const s of tags(wb, 'sheet')) {
    if (/hidden/i.test(s.getAttribute('state') || '')) continue;
    const t = target[[...s.attributes].find((a) => a.localName === 'id' && a.prefix)?.value] || '', x = await z.xml(t[0] === '/' ? t.slice(1) : 'xl/' + t); if (!x) continue;
    const rows = [];
    for (const r of tags(x, 'row')) {
      const row = []; for (const c of kids(r, 'c')) {
        const ref = (c.getAttribute('r') || '').match(/^[A-Z]+/)?.[0], i = ref ? [...ref].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1 : row.length; if (i > 200) continue;
        const k = c.getAttribute('t'), raw = kids(c, 'v')[0]?.textContent ?? ''; let v = raw;
        if (k === 's') v = strings[+raw] ?? ''; else if (k === 'inlineStr') v = textOf(c); else if (k === 'e' || k === 'b') v = '';
        else if (!k || k === 'n') { const n = Number(raw); v = raw === '' ? '' : xfs[+c.getAttribute('s')] && n >= 1 ? new Date(base + Math.floor(n) * 864e5).toISOString().slice(0, 10) : String(n); }
        else if (k === 'd') v = raw.slice(0, 10);
        row[i] = v.trim();
      }
      rows.push(row);
    }
    const w = Math.max(0, ...rows.map((r) => r.length)), full = rows.map((r) => Array.from({ length: w }, (_, i) => r[i] || '')).filter((r) => r.some(Boolean));
    if (full.length) sheets.push({ name: s.getAttribute('name'), rows: full });
  }
  return sheets;
}

// ---------- 워드 · 파워포인트 · 한글(hwpx): 문단 p, 글 t, 표 tbl/tr/tc 가 모두 같은 이름이다 ----------
function blocks(root) {
  const out = [];
  const para = (p) => {
    let s = ''; const later = [];
    (function walk(n) { for (const c of n.children) {
      const k = c.localName;
      if (k === 'tbl') later.push(c); else if (k === 'p') { const t = para(c); s += (s && t ? '\n' : '') + t; }
      else if (k === 't') s += c.children.length ? [...c.childNodes].map((x) => x.nodeType === 3 ? x.data : /^(tab|fwSpace|nbSpace)$/.test(x.localName) ? ' ' : x.localName === 'lineBreak' ? '\n' : '').join('') : c.textContent;
      else if (k === 'tab') s += ' '; else if (k === 'br' || k === 'lineBreak') s += '\n'; else if (!/^(Fallback|delText|instrText|secPr|ctrl|pPr|rPr)$/.test(k)) walk(c);
    } })(p);
    if (s.trim()) out.push({ text: s.trim() }); later.forEach(table); return '';
  };
  const cell = (c) => { const keep = out.splice(0); each(c); const s = out.map((b) => b.text || b.rows.map((r) => r.join(' ')).join('\n')).join('\n'); out.splice(0, out.length, ...keep); return s; };
  const table = (t) => { const rows = kids(t, 'tr').map((r) => kids(r, 'tc').map(cell)); if (rows.length) out.push({ rows }); };
  const each = (n) => { for (const c of n.children) c.localName === 'p' ? para(c) : c.localName === 'tbl' ? table(c) : /^(Fallback|sectPr)$/.test(c.localName) || each(c); };
  each(root); return out;
}

// ---------- 예전 형식 묶음(OLE): hwp ----------
function ole(u8) {
  const v = new DataView(u8.buffer, u8.byteOffset, u8.length), ss = 1 << v.getUint16(30, true), ms = 1 << v.getUint16(32, true), cut = v.getUint32(56, true), END = 0xfffffffa, pos = (s) => (s + 1) * ss;
  const u32 = (o) => o + 4 <= u8.length ? v.getUint32(o, true) : 0xffffffff, per = ss / 4, fs = [];
  for (let i = 0; i < 109; i++) { const s = u32(76 + i * 4); if (s < END) fs.push(s); }
  for (let d = u32(68), n = 0; d < END && n < 1000; n++) { for (let i = 0; i < per - 1; i++) { const s = u32(pos(d) + i * 4); if (s < END) fs.push(s); } d = u32(pos(d) + (per - 1) * 4); }
  const fat = (s) => u32(pos(fs[Math.floor(s / per)] ?? 1e9) + (s % per) * 4);
  const chain = (s) => { const out = []; for (let n = 0; s < END && n < 1e6 && pos(s) < u8.length; n++) { out.push(u8.subarray(pos(s), pos(s) + ss)); s = fat(s); } const r = new Uint8Array(out.reduce((a, b) => a + b.length, 0)); let at = 0; for (const b of out) { r.set(b, at); at += b.length; } return r; };
  const dir = chain(u32(48)), dv = new DataView(dir.buffer), mf = chain(u32(60)), mv = new DataView(mf.buffer), ent = [];
  for (let o = 0; o + 128 <= dir.length; o += 128) ent.push({ name: new TextDecoder('utf-16le').decode(dir.subarray(o, o + Math.max(0, dv.getUint16(o + 64, true) - 2))), type: dir[o + 66], l: dv.getUint32(o + 68, true), r: dv.getUint32(o + 72, true), c: dv.getUint32(o + 76, true), s: dv.getUint32(o + 116, true), size: dv.getUint32(o + 120, true) });
  const mini = chain(ent[0].s), files = new Map(), seen = new Set();
  (function walk(i, path) { const e = ent[i]; if (!e || seen.has(i)) return; seen.add(i); walk(e.l, path); walk(e.r, path); files.set(path + e.name, e); if (e.type !== 2) walk(e.c, path + e.name + '/'); })(ent[0].c, '');
  const read = (name) => { const e = files.get(name); if (!e) return null; if (e.size >= cut) return chain(e.s).subarray(0, e.size); const r = new Uint8Array(e.size); for (let s = e.s, at = 0; s < END && at < e.size; at += ms) { r.set(mini.subarray(s * ms, s * ms + Math.min(ms, e.size - at)), at); s = s * 4 + 4 <= mf.length ? mv.getUint32(s * 4, true) : END; } return r; };
  return { names: [...files.keys()], read };
}
async function hwp(o) {
  const flag = new DataView(o.read('FileHeader').slice().buffer).getUint32(36, true);
  if (flag & 2) no('암호가 걸린 한글 파일입니다. 암호를 풀고 다시 저장해 주세요.'); if (flag & 4) no('배포용으로 잠긴 한글 파일입니다. 한글에서 PDF로 저장해 넣어 주세요.');
  const out = [];
  for (const name of o.names.filter((n) => /^BodyText\/Section\d+$/.test(n)).sort((a, b) => a.match(/\d+$/)[0] - b.match(/\d+$/)[0])) {
    let d = o.read(name); if (flag & 1) d = await inflate(d); const v = new DataView(d.buffer, d.byteOffset, d.length); let tb = null;
    for (let p = 0; p + 4 <= d.length;) {
      const h = v.getUint32(p, true), tag = h & 1023, lv = (h >> 10) & 1023; let n = h >>> 20; p += 4; if (n === 4095) { n = v.getUint32(p, true); p += 4; } if (p + n > d.length) break;
      if (tb && lv < tb.lv) { out.push({ rows: tb.rows.filter(Boolean).map((r) => Array.from(r, (c) => (c || '').trim())) }); tb = null; }
      if (tag === 77 && !tb) tb = { lv, rows: [] };
      else if (tag === 72 && tb?.lv === lv && n >= 12) { tb.x = v.getUint16(p + 8, true); tb.y = v.getUint16(p + 10, true); (tb.rows[tb.y] ||= [])[tb.x] = ''; }
      else if (tag === 67) {
        let s = ''; for (let q = p; q + 1 < p + n;) { const c = v.getUint16(q, true); if (c >= 32) { s += String.fromCharCode(c); q += 2; } else if (c === 10 || c === 13) { s += '\n'; q += 2; } else if (c === 0 || c >= 24) { if (c >= 30) s += ' '; q += 2; } else { if (c === 9) s += ' '; q += 16; } }
        if (tb && tb.y !== undefined) tb.rows[tb.y][tb.x] += s; else if (s.trim()) out.push({ text: s.trim() });
      }
      p += n;
    }
    if (tb) out.push({ rows: tb.rows.filter(Boolean).map((r) => Array.from(r, (c) => (c || '').trim())) });
  }
  return out;
}

// 명단 표가 있으면 표로, 아니면 글로. '이름 | 홍길동 | 생일 | 3.5' 같은 신상카드 표는 '이름: 홍길동' 으로 편다.
const LABEL = /^(이름|성명|성함|생일|생년월일|연락처|전화번호?|휴대폰|핸드폰|주소|사는\s?곳|거주지|직업|직장|학교|전공|하는\s?일|신앙\s?배경|신앙|세례|출석|예배|관심사?|취미|특징|성향|비고|메모|등록일|MBTI)$/i;
const line = (r) => { const c = r.map((x) => x.trim()), lab = isLabel; if (c.length % 2 === 0 && c.every((x, i) => i % 2 || !x || lab(x)) && c.some(lab)) return c.flatMap((x, i) => i % 2 || !c[i + 1] ? [] : [`${x.replace(/[:：]$/, '')}: ${c[i + 1].replace(/\n/g, ', ')}`]).join('\n'); return c.filter(Boolean).join(' / '); };
const isLabel = (x) => LABEL.test((x || '').trim().replace(/[:：]$/, ''));
// 명단이 아니라 한 사람의 신상카드인지: '이름' 칸 바로 아래에 또 항목 이름이 온다
function isCard(rows) {
  const { head, body } = analyze(rows); if (!head) return false; const i = head.findIndex((c) => /^(이름|성명|성함)[:：]?$/.test(c.replace(/\s/g, '')));
  const under = body.slice(0, 4).map((r) => r[i]).filter(Boolean); return under.length ? under.filter(isLabel).length * 2 >= under.length : !isLabel(head[i + 1]);
}
function pick(bs, sheet = false) {
  const same = (r) => { const w = Math.max(...r.map((x) => x.length)); return r.map((x) => Array.from({ length: w }, (_, i) => x[i] || '')).filter((x) => x.some(Boolean)); };
  const tables = bs.filter((b) => b.rows).map((b, i) => ({ name: b.name || `${i + 1}번째 표`, rows: same(b.rows) })).filter((t) => t.rows.length);
  const lists = tables.filter((t) => { const a = analyze(t.rows); return a.head && a.body.length && !isCard(t.rows); });
  if (lists.length) return { sheets: lists, rest: !sheet && bs.some((b) => b.text) };
  if (sheet && !tables.some((t) => isCard(t.rows))) return { sheets: tables };
  const text = bs.map((b) => b.text || b.rows.map(line).filter(Boolean).join('\n')).filter(Boolean).join('\n');
  return text.trim() ? { text } : no('파일에서 글을 찾지 못했습니다. 글이 사진으로 들어 있다면 화면을 사진으로 저장해 넣어 주세요.');
}

function decode(u8) {
  if (u8[0] === 0xff && u8[1] === 0xfe) return new TextDecoder('utf-16le').decode(u8); if (u8[0] === 0xfe && u8[1] === 0xff) return new TextDecoder('utf-16be').decode(u8);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(u8); } catch { return new TextDecoder('euc-kr').decode(u8); }
}
export async function readFile(f) {
  const u8 = new Uint8Array(await f.slice(0, 16).arrayBuffer()), is = (...b) => b.every((x, i) => u8[i] === x), ext = f.name.split('.').pop().toLowerCase();
  if (is(0x25, 0x50, 0x44, 0x46)) return { ask: 'pdf' };
  if (f.type.startsWith('image/') || /^(jpe?g|png|gif|webp|heic|heif|bmp)$/.test(ext)) return { ask: 'image' };
  if (!f.size) no('빈 파일입니다.'); if (f.size > MAX) no('파일이 너무 큽니다. 30MB보다 작은 파일로 나눠 주세요.');
  const all = new Uint8Array(await f.arrayBuffer());
  if (is(0x50, 0x4b)) {
    const z = unzip(all), has = (re) => z.names.filter((n) => re.test(n)).sort(byName), many = async (l) => (await Promise.all(l.map((n) => z.xml(n)))).flatMap((d) => blocks(d.documentElement));
    if (has(/^xl\/workbook\.xml$/).length) { const sheets = await xlsx(z); return sheets.length ? pick(sheets, true) : no('엑셀에 적힌 내용이 없습니다.'); }
    if (has(/^word\/document\.xml$/).length) return pick(await many(['word/document.xml']));
    if (has(/^Contents\/section\d+\.xml$/).length) return pick(await many(has(/^Contents\/section\d+\.xml$/)));
    if (has(/^ppt\/slides\/slide\d+\.xml$/).length) return pick(await many(has(/^ppt\/slides\/slide\d+\.xml$/)));
    no('읽을 수 없는 파일입니다. 엑셀, 워드, 한글, PDF, 사진, 텍스트 파일을 넣어 주세요.');
  }
  if (is(0xd0, 0xcf, 0x11, 0xe0)) {
    const o = ole(all); if (o.names.includes('FileHeader')) return pick(await hwp(o));
    if (o.names.includes('EncryptedPackage')) no('암호가 걸린 파일입니다. 암호를 풀고 다시 저장해 주세요.');
    if (o.names.some((n) => /^(Workbook|Book)$/.test(n))) no('예전 엑셀 형식(.xls)입니다. 엑셀에서 ‘다른 이름으로 저장’ → .xlsx로 저장해 넣어 주세요.');
    no('예전 형식의 파일입니다. 프로그램에서 .docx나 .pptx, PDF로 저장해 넣어 주세요.');
  }
  if (all.subarray(0, 4000).some((b, i, a) => b === 0 && !(a[0] >= 0xfe))) no('읽을 수 없는 파일입니다. 엑셀, 워드, 한글, PDF, 사진, 텍스트 파일을 넣어 주세요.');
  const text = decode(all).replace(/^\ufeff/, ''); return text.trim() ? ext === 'csv' ? { sheets: [{ name: f.name, rows: readTable(text) }] } : { text } : no('빈 파일입니다.');
}
