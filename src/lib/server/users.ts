import { asc, count, eq, sql } from 'drizzle-orm';
import { getDb } from './db';
import { users, type User } from '../../db/schema';
import { dummyVerify, hashPassword, parseSessionToken, verifyPassword } from './auth';

/** Tài khoản quản trị: tạo, đăng nhập, đổi mật khẩu, xoá. Mọi tài khoản có quyền như nhau. */

/** Thông tin tài khoản đang đăng nhập, gắn vào Astro.locals.user ở middleware. */
export type SessionUser = Pick<User, 'id' | 'username' | 'name' | 'sessionVersion'>;

const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;

export const USERNAME_RULE = 'Tên đăng nhập 3–32 ký tự: chữ thường không dấu, số, dấu chấm, gạch dưới, gạch ngang.';
export const PASSWORD_MIN = 8;

export function normalizeUsername(v: string) {
  return v.trim().toLowerCase();
}

/** Trả về thông báo lỗi, hoặc null nếu hợp lệ. */
export function validateUsername(username: string) {
  return /^[a-z0-9._-]{3,32}$/.test(username) ? null : USERNAME_RULE;
}

export function validateName(name: string) {
  if (!name) return 'Nhập tên hiển thị.';
  if (name.length > 60) return 'Tên hiển thị tối đa 60 ký tự.';
  return null;
}

export function validateNewPassword(password: string, confirm: string, username?: string) {
  if (password.length < PASSWORD_MIN) return `Mật khẩu phải có ít nhất ${PASSWORD_MIN} ký tự.`;
  if (password.length > 200) return 'Mật khẩu tối đa 200 ký tự.';
  if (username && password.toLowerCase() === username.toLowerCase()) return 'Mật khẩu không được trùng tên đăng nhập.';
  if (password !== confirm) return 'Hai lần nhập mật khẩu không khớp.';
  return null;
}

export async function countUsers() {
  const [r] = await getDb().select({ n: count() }).from(users);
  return r?.n ?? 0;
}

export async function listUsers() {
  return getDb()
    .select({ id: users.id, username: users.username, name: users.name, lastLoginAt: users.lastLoginAt, lockedUntil: users.lockedUntil, createdAt: users.createdAt })
    .from(users)
    .orderBy(asc(users.username));
}

export async function getUserByUsername(username: string) {
  const [u] = await getDb().select().from(users).where(eq(users.username, username)).limit(1);
  return u ?? null;
}

/** Tài khoản từ cookie phiên; null nếu cookie sai, hết hạn, tài khoản đã xoá hoặc đã đổi mật khẩu. */
export async function getSessionUser(token: string | undefined): Promise<SessionUser | null> {
  const s = await parseSessionToken(token);
  if (!s) return null;
  const [u] = await getDb()
    .select({ id: users.id, username: users.username, name: users.name, sessionVersion: users.sessionVersion })
    .from(users)
    .where(eq(users.id, s.userId))
    .limit(1);
  return u && u.sessionVersion === s.sessionVersion ? u : null;
}

/** Tạo tài khoản. Trả lỗi dạng chuỗi nếu tên đăng nhập đã có. */
export async function createUser(input: { username: string; name: string; password: string }) {
  if (await getUserByUsername(input.username)) return { error: 'Tên đăng nhập này đã có người dùng.' } as const;
  const [u] = await getDb()
    .insert(users)
    .values({ username: input.username, name: input.name, passwordHash: await hashPassword(input.password) })
    .returning();
  return { user: u } as const;
}

type LoginResult = { user: User; error?: undefined } | { user?: undefined; error: string };

/** Đăng nhập: sai 5 lần liên tiếp thì khoá tài khoản 15 phút. */
export async function authenticate(username: string, password: string): Promise<LoginResult> {
  const wrong = 'Sai tên đăng nhập hoặc mật khẩu.';
  const u = username ? await getUserByUsername(username) : null;
  if (!u) {
    await dummyVerify(password);
    return { error: wrong };
  }
  const now = new Date();
  if (u.lockedUntil && u.lockedUntil > now) {
    const mins = Math.ceil((u.lockedUntil.getTime() - now.getTime()) / 60_000);
    return { error: `Tài khoản tạm khoá do nhập sai mật khẩu nhiều lần. Thử lại sau ${mins} phút.` };
  }
  const db = getDb();
  if (!(await verifyPassword(password, u.passwordHash))) {
    const failed = u.failedLogins + 1;
    const lock = failed >= MAX_FAILED_LOGINS;
    await db
      .update(users)
      .set({ failedLogins: lock ? 0 : failed, lockedUntil: lock ? new Date(now.getTime() + LOCK_MINUTES * 60_000) : null })
      .where(eq(users.id, u.id));
    return { error: lock ? `Nhập sai ${MAX_FAILED_LOGINS} lần, tài khoản bị khoá ${LOCK_MINUTES} phút.` : wrong };
  }
  await db.update(users).set({ failedLogins: 0, lockedUntil: null, lastLoginAt: now }).where(eq(users.id, u.id));
  return { user: u };
}

/** Đặt mật khẩu mới và đăng xuất mọi phiên cũ của tài khoản đó. Trả về tài khoản sau khi đổi (để cấp cookie mới). */
export async function setPassword(userId: number, password: string) {
  const [u] = await getDb()
    .update(users)
    .set({
      passwordHash: await hashPassword(password),
      sessionVersion: sql`${users.sessionVersion} + 1`,
      failedLogins: 0,
      lockedUntil: null,
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId))
    .returning();
  return u ?? null;
}

export async function setName(userId: number, name: string) {
  await getDb().update(users).set({ name, updatedAt: new Date() }).where(eq(users.id, userId));
}

/** Xoá tài khoản; không cho xoá tài khoản cuối cùng (sẽ không ai vào được admin). */
export async function deleteUser(userId: number) {
  if ((await countUsers()) <= 1) return 'Không thể xoá tài khoản cuối cùng.';
  await getDb().delete(users).where(eq(users.id, userId));
  return null;
}
