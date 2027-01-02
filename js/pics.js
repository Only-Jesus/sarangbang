// 사진: 줄이고, 화면에 그리고, 잠글 때 지운다. 암호화와 저장은 vault.js 가 맡는다.
import * as V from './vault.js';
export const MAX = 10;
const SIDE = 1600, GOAL = 450e3, urls = new Map();
const jpeg = (c, q) => new Promise((ok) => c.toBlob(ok, 'image/jpeg', q));

// 긴 쪽 1600px 이하의 JPEG 로 줄인다. 다시 그리므로 촬영 위치 같은 숨은 정보는 빠진다
export async function shrink(file) {
  const u = URL.createObjectURL(file), im = new Image();
  try {
    im.src = u; try { await im.decode(); } catch { throw new V.VaultError('BADPIC'); }
    let k = Math.min(1, SIDE / Math.max(im.naturalWidth, im.naturalHeight)), b, c;
    for (let n = 0; n < 4; n++, k *= 0.75) {
      c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(im.naturalWidth * k)), height: Math.max(1, Math.round(im.naturalHeight * k)) });
      const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
      for (const q of [0.82, 0.7, 0.58]) { b = await jpeg(c, q); if (!b) throw new V.VaultError('BADPIC'); if (b.size <= GOAL) return { blob: b, w: c.width, h: c.height }; }
    }
    return { blob: b, w: c.width, h: c.height };
  } finally { URL.revokeObjectURL(u); }
}
export const put = async (id, blob) => { await V.savePic(id, new Uint8Array(await blob.arrayBuffer())); urls.set(id, URL.createObjectURL(blob)); };
export const hold = (id, blob) => urls.set(id, URL.createObjectURL(blob)); // 저장하기 전 미리 보기
async function url(id) {
  if (urls.has(id)) return urls.get(id);
  const b = await V.loadPic(id); if (!b || !V.isOpen()) return null;
  if (!urls.has(id)) urls.set(id, URL.createObjectURL(new Blob([b], { type: 'image/jpeg' }))); return urls.get(id);
}
// <img data-pic="번호"> 를 채운다
export function fill(root) {
  root.querySelectorAll('img[data-pic]:not([src])').forEach(async (e) => {
    let u = null; try { u = await url(e.dataset.pic); } catch { /* 아래에서 알린다 */ }
    if (u) e.src = u; else e.closest('.pic')?.classList.add('gone');
  });
}
export function clear() { for (const u of urls.values()) URL.revokeObjectURL(u); urls.clear(); }
