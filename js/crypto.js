// 암호화: 임의의 데이터 키(DEK)로 전체 기록을 잠근다.
// - 서버와 백업에는 긴 연결 코드로 감싼 DEK만 둔다.
// - 숫자 4자리는 쉽게 대입할 수 있으므로 이 기기 안에서만 쓰고, 꺼낼 수 없는 기기 키와 섞어 DEK를 감싼다.
const te = new TextEncoder(), td = new TextDecoder();
const ITER = 600000;
export const b64 = (buf) => {
  const a = new Uint8Array(buf); let s = '';
  for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode(...a.subarray(i, i + 0x8000));
  return btoa(s);
};
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const rnd = (n) => crypto.getRandomValues(new Uint8Array(n));

async function derive(secret, salt, iter) {
  const k = await crypto.subtle.importKey('raw', te.encode(secret), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, k, 256));
}
const aes = (rawKey) => crypto.subtle.importKey('raw', rawKey, 'AES-GCM', false, ['encrypt', 'decrypt']);
export async function seal(rawKey, bytes) {
  const iv = rnd(12);
  return { iv: b64(iv), ct: b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aes(rawKey), bytes)) };
}
export const unseal = async (rawKey, box) =>
  new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, await aes(rawKey), unb64(box.ct)));

const normCode = (s) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
export const showCode = (s) => (normCode(s).match(/.{1,5}/g) || []).join('-');
export const newDek = () => rnd(32);
export const sealJson = (dek, obj) => seal(dek, te.encode(JSON.stringify(obj)));
export const openJson = async (dek, box) => JSON.parse(td.decode(await unseal(dek, box)));

// 서버 로그인용 비밀. 연결 코드에서 만들며 암호화 키와는 다른 값이다.
export const authSecret = async (code, account) => b64(await derive(normCode(code), te.encode('sarangbang-auth|' + account), ITER));

export async function withCode(header, dek) {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const code = [...rnd(20)].map((x) => A[x % 32]).join('').match(/.{5}/g).join('-');
  const salt = rnd(16);
  return { code, header: { v: 2, at: Math.max(Date.now(), (header.at || 0) + 1), salt: b64(salt), iter: ITER, key: await seal(await derive(normCode(code), salt, ITER), dek) } };
}
export const dekByCode = async (hd, code) => unseal(await derive(normCode(code), unb64(hd.salt), hd.iter), hd.key);

export const newDeviceKey = () => crypto.subtle.generateKey({ name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
const pinKey = async (pin, salt, iter, dev) => new Uint8Array(await crypto.subtle.sign('HMAC', dev, await derive(pin, salt, iter)));
export async function pinSeal(dek, pin, dev) {
  const salt = rnd(16);
  return { salt: b64(salt), iter: ITER, key: await seal(await pinKey(pin, salt, ITER, dev), dek) };
}
export const pinOpen = async (box, pin, dev) => unseal(await pinKey(pin, unb64(box.salt), box.iter, dev), box.key);
