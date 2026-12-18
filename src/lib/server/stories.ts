import { and, asc, count, desc, eq, getTableColumns, gt, lt, ne, or, sql, type SQL } from 'drizzle-orm';
import { categories, sections, stories, storyTags, tags } from '../../db/schema';
import { getDb } from './db';

/**
 * Các truy vấn đọc cho trang người đọc. Trang chỉ gọi hàm ở đây, không viết SQL trong .astro.
 * Danh sách không lấy cột content_html (nặng); chỉ trang đọc truyện mới lấy.
 */
const { contentHtml: _content, ...storyCols } = getTableColumns(stories);
const listCols = { ...storyCols, catName: categories.name, catSlug: categories.slug };

export type StoryListItem = Omit<typeof stories.$inferSelect, 'contentHtml'> & {
  catName: string | null;
  catSlug: string | null;
};

const published = eq(stories.status, 'published');

function selectList() {
  return getDb().select(listCols).from(stories).leftJoin(categories, eq(stories.categoryId, categories.id));
}

/** Xem nhiều nhất; truyền sectionId để chỉ lấy trong một mục ngôn ngữ. */
export async function listTrending(limit = 10, sectionId?: number | null): Promise<StoryListItem[]> {
  return selectList()
    .where(sectionId ? and(published, eq(stories.sectionId, sectionId)) : published)
    .orderBy(desc(stories.views))
    .limit(limit);
}

/** Truyện mới nhất của một mục (khối theo mục trên trang chủ). */
export async function listBySection(sectionId: number, limit = 4): Promise<StoryListItem[]> {
  return selectList().where(and(published, eq(stories.sectionId, sectionId))).orderBy(desc(stories.publishedAt)).limit(limit);
}

export async function listSlider(limit = 5): Promise<StoryListItem[]> {
  return selectList()
    .where(and(published, eq(stories.inSlider, true)))
    .orderBy(desc(stories.isFeatured), desc(stories.publishedAt))
    .limit(limit);
}

export async function getBySlug(slug: string) {
  const rows = await getDb()
    .select({ story: stories, category: categories, section: sections })
    .from(stories)
    .leftJoin(categories, eq(stories.categoryId, categories.id))
    .leftJoin(sections, eq(stories.sectionId, sections.id))
    .where(and(published, eq(stories.slug, slug)))
    .limit(1);
  return rows[0] ?? null;
}

/**
 * Truyện liên quan: cùng mục ngôn ngữ (người đọc tiếng Đức không bị gợi ý truyện tiếng Anh),
 * ưu tiên cùng thể loại rồi xem nhiều. Mục chưa đủ truyện thì lấy thêm truyện mới nhất.
 */
export async function listRelated(id: number, sectionId: number | null, categoryId: number | null, limit = 4): Promise<StoryListItem[]> {
  const same = sectionId
    ? await selectList()
        .where(and(published, ne(stories.id, id), eq(stories.sectionId, sectionId)))
        .orderBy(desc(sql`${stories.categoryId} IS ${categoryId ?? null}`), desc(stories.views))
        .limit(limit)
    : [];
  if (same.length >= limit) return same;
  const seen = new Set([id, ...same.map((s) => s.id)]);
  const more = await selectList().where(and(published, ne(stories.id, id))).orderBy(desc(stories.publishedAt)).limit(limit * 2);
  return [...same, ...more.filter((s) => !seen.has(s.id))].slice(0, limit);
}

/** Truyện liền trước / liền sau theo ngày đăng, trong cùng mục. */
export async function getAdjacent(publishedAt: Date | null, sectionId: number | null) {
  if (!publishedAt) return { prev: null, next: null };
  const pick = { slug: stories.slug, title: stories.title };
  const db = getDb();
  const inSection = sectionId ? eq(stories.sectionId, sectionId) : undefined;
  const [prev] = await db.select(pick).from(stories).where(and(published, inSection, lt(stories.publishedAt, publishedAt))).orderBy(desc(stories.publishedAt)).limit(1);
  const [next] = await db.select(pick).from(stories).where(and(published, inSection, gt(stories.publishedAt, publishedAt))).orderBy(asc(stories.publishedAt)).limit(1);
  return { prev: prev ?? null, next: next ?? null };
}

export interface ListFilter {
  categorySlug?: string;
  sectionId?: number;
  tagSlug?: string;
  q?: string;
  sort?: 'latest' | 'views';
}

/** Danh sách có phân trang cho trang danh mục / tìm kiếm / mục / Trending. */
export async function listPage(filter: ListFilter, page = 1, pageSize = 12) {
  const conds: SQL[] = [published];
  if (filter.categorySlug) conds.push(eq(categories.slug, filter.categorySlug));
  if (filter.sectionId) conds.push(eq(stories.sectionId, filter.sectionId));
  if (filter.tagSlug) {
    conds.push(sql`${stories.id} IN (SELECT st.story_id FROM story_tags st JOIN tags t ON t.id = st.tag_id WHERE t.slug = ${filter.tagSlug})`);
  }
  if (filter.q) {
    // instr thay vì LIKE: D1 giới hạn mẫu LIKE 50 byte (≈15 chữ có dấu) → gõ dài là lỗi 500.
    // lower() giống LIKE: không phân biệt hoa/thường với chữ không dấu.
    const q = filter.q.toLowerCase();
    conds.push(or(sql`instr(lower(${stories.title}), ${q}) > 0`, sql`instr(lower(${stories.excerpt}), ${q}) > 0`)!);
  }
  const where = and(...conds);
  const order = filter.sort === 'views' ? desc(stories.views) : desc(stories.publishedAt);

  const [items, [{ total }]] = await Promise.all([
    selectList().where(where).orderBy(order).limit(pageSize).offset((page - 1) * pageSize),
    getDb().select({ total: count() }).from(stories).leftJoin(categories, eq(stories.categoryId, categories.id)).where(where),
  ]);
  return { items: items as StoryListItem[], total, pages: Math.max(1, Math.ceil(total / pageSize)) };
}

export async function listCategories() {
  return getDb().select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.name));
}

export async function listSections() {
  return getDb().select().from(sections).orderBy(asc(sections.sortOrder), asc(sections.name));
}

export async function getSection(slug: string) {
  const [row] = await getDb().select().from(sections).where(eq(sections.slug, slug)).limit(1);
  return row ?? null;
}

export async function getCategory(slug: string) {
  const [row] = await getDb().select().from(categories).where(eq(categories.slug, slug)).limit(1);
  return row ?? null;
}

export async function getTag(slug: string) {
  const [row] = await getDb().select().from(tags).where(eq(tags.slug, slug)).limit(1);
  return row ?? null;
}

export async function listHotTags(limit = 8) {
  return getDb().select({ slug: tags.slug, name: tags.name }).from(tags).where(eq(tags.isHotTrend, true)).limit(limit);
}

export async function getStoryTags(storyId: number) {
  return getDb()
    .select({ slug: tags.slug, name: tags.name })
    .from(storyTags)
    .innerJoin(tags, eq(storyTags.tagId, tags.id))
    .where(eq(storyTags.storyId, storyId));
}

export async function incrementViews(id: number) {
  await getDb().update(stories).set({ views: sql`${stories.views} + 1` }).where(and(eq(stories.id, id), published));
}

export async function listAllForSitemap() {
  return getDb().select({ slug: stories.slug, updatedAt: stories.updatedAt }).from(stories).where(published);
}
