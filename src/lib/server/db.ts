import { env } from 'cloudflare:workers';
import { drizzle } from 'drizzle-orm/d1';
import * as schema from '../../db/schema';

/**
 * Điểm DUY NHẤT gắn với Cloudflare D1.
 * Chuyển VPS: thay bằng drizzle-orm/better-sqlite3 (hoặc libsql), các query giữ nguyên.
 */
export function getDb() {
  return drizzle(env.DB, { schema });
}

export type Db = ReturnType<typeof getDb>;
