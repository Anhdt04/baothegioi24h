import { env } from 'cloudflare:workers';

/**
 * Mật khẩu + phiên đăng nhập admin. Dùng Web Crypto nên chạy được cả trên Workers lẫn Node (VPS).
 * - Mật khẩu tài khoản: PBKDF2-SHA256, lưu "pbkdf2$<số vòng>$<salt>$<hash>" trong bảng users.
 * - Phiên đăng nhập: cookie "<userId>.<sessionVersion>.<hết hạn>.<chữ ký HMAC>" ký bằng SESSION_SECRET.
 *   Đổi mật khẩu thì sessionVersion tăng, cookie cũ ở máy khác hết hiệu lực.
 * - ADMIN_PASSWORD_HASH (secret): chỉ là "mật khẩu khởi tạo", dùng để tạo tài khoản đầu tiên khi DB chưa có ai.
 */
export const SESSION_COOKIE = 'admin_session';
const SESSION_TTL_SEC = 60 * 60 * 24 * 7;

/**
 * Số vòng PBKDF2. Gói free của Workers chỉ cho ~10ms CPU mỗi request; 50.000 vòng ≈ 10ms.
 * Lên gói trả phí có thể tăng (100.000+). Số vòng lưu trong từng hash nên hash cũ vẫn kiểm tra được.
 */
const PBKDF2_ITERATIONS = 50_000;

const enc = new TextEncoder();
const toHex = (buf: ArrayBuffer) =>
  [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const toB64 = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

/** So sánh chuỗi không lộ thời gian (chống đoán dần từng ký tự). */
function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function pbkdf2(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
}

export async function hashPassword(password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await pbkdf2(password, salt, PBKDF2_ITERATIONS);
  return `pbkdf2$${PBKDF2_ITERATIONS}$${toB64(salt)}$${toB64(hash)}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [algo, iter, salt, hash] = stored.split('$');
  const iterations = Number(iter);
  if (algo !== 'pbkdf2' || !Number.isInteger(iterations) || iterations <= 0 || !salt || !hash) return false;
  const actual = toB64(await pbkdf2(password, fromB64(salt), iterations));
  return safeEqual(actual, hash);
}

/** Chạy một lần hash giả khi không có tài khoản, để thời gian trả lời không lộ username nào tồn tại. */
export async function dummyVerify(password: string) {
  await pbkdf2(password, new Uint8Array(16), PBKDF2_ITERATIONS);
}

/** Mật khẩu khởi tạo (secret ADMIN_PASSWORD_HASH = SHA-256 hex), chỉ dùng để tạo tài khoản đầu tiên. */
export async function verifySetupPassword(password: string) {
  const expected = String(env.ADMIN_PASSWORD_HASH ?? '').toLowerCase();
  if (!expected) return false;
  const hash = toHex(await crypto.subtle.digest('SHA-256', enc.encode(password)));
  return safeEqual(hash, expected);
}

async function hmac(data: string) {
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(env.SESSION_SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return toHex(await crypto.subtle.sign('HMAC', key, enc.encode(data)));
}

export async function createSessionToken(user: { id: number; sessionVersion: number }) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SEC;
  const payload = `${user.id}.${user.sessionVersion}.${exp}`;
  return `${payload}.${await hmac(payload)}`;
}

/** Kiểm tra chữ ký + hạn của cookie. Còn phải đối chiếu userId/sessionVersion với DB (xem users.ts). */
export async function parseSessionToken(token: string | undefined) {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 4) return null;
  const [id, ver, exp, sig] = parts;
  if (!/^\d+$/.test(id) || !/^\d+$/.test(ver) || !/^\d+$/.test(exp)) return null;
  if (Number(exp) < Date.now() / 1000) return null;
  if (!safeEqual(sig, await hmac(`${id}.${ver}.${exp}`))) return null;
  return { userId: Number(id), sessionVersion: Number(ver) };
}

export const sessionCookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: 'lax' as const,
  path: '/',
  maxAge: SESSION_TTL_SEC,
};
