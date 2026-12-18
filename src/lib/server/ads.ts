import { eq } from 'drizzle-orm';
import { adSlots } from '../../db/schema';
import { getDb } from './db';

export type AdSlotKey = 'header' | 'article_top' | 'article_middle' | 'article_bottom' | 'sidebar';

export async function getAdSlot(key: AdSlotKey) {
  const rows = await getDb().select().from(adSlots).where(eq(adSlots.key, key)).limit(1);
  return rows[0] ?? null;
}
