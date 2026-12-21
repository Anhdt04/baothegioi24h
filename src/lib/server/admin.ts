import { and, asc, count, desc, eq, isNotNull, ne, or, sql, type SQL } from 'drizzle-orm';
import { adSlots, categories, sections, stories, storyTags, tags } from '../../db/schema';
import { slugify } from '../slug';
import { getDb } from './db';
import { shareImageKey, storage } from './storage';

/** Truy vấn + ghi dữ liệu cho trang quản trị. Chỉ gọi từ /admin/* và /api/admin/* (đã qua middleware). */

// ---------- Truyện ----------

export async function adminListStories(opts: { q?: string; status?: string; sectionId?: number; page?: number; pageSize?: number }) {
  const { q, status, sectionId, page = 1, pageSize = 20 } = opts;
  const conds: SQL[] = [];
  // instr thay vì LIKE: D1 giới hạn mẫu LIKE 50 byte
  if (q) conds.push(or(sql`instr(lower(${stories.title}), ${q.toLowerCase()}) > 0`, sql`instr(lower(${stories.slug}), ${q.toLowerCase()}) > 0`)!);
  if (status === 'draft' || status === 'published') conds.push(eq(stories.status, status));
  if (sectionId === -1) conds.push(sql`${stories.sectionId} IS NULL`);
  else if (sectionId) conds.push(eq(stories.sectionId, sectionId));
  const where = conds.length ? and(...conds) : undefined;
  const db = getDb();
  const [items, [{ total }]] = await Promise.all([
    db
      .select({
        id: stories.id, slug: stories.slug, title: stories.title, coverKey: stories.coverKey, videoUrl: stories.videoUrl,
        status: stories.status, views: stories.views, isFeatured: stories.isFeatured, inSlider: stories.inSlider,
        updatedAt: stories.updatedAt, catName: categories.name, catSlug: categories.slug, secName: sections.name,
      })
      .from(stories)
      .leftJoin(categories, eq(stories.categoryId, categories.id))
      .leftJoin(sections, eq(stories.sectionId, sections.id))
      .where(where)
      .orderBy(desc(stories.updatedAt), desc(stories.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db.select({ total: count() }).from(stories).where(where),
  ]);
  return { items, total, pages: Math.max(1, Math.ceil(total / pageSize)) };
}

/** Truyện có ảnh bìa, để tạo lại ảnh chia sẻ (og:image) hàng loạt — xem /admin, nút "Tạo lại ảnh chia sẻ". */
export async function adminListCoverKeys() {
  const db = getDb();
  return db
    .select({ id: stories.id, title: stories.title, coverKey: stories.coverKey })
    .from(stories)
    .where(isNotNull(stories.coverKey));
}

export async function adminStats() {
  const db = getDb();
  const [[s], [sub], [ads]] = await Promise.all([
    db.select({ n: count(), views: sql<number>`coalesce(sum(${stories.views}), 0)`, drafts: sql<number>`sum(${stories.status} = 'draft')` }).from(stories),
    db.select({ n: sql<number>`count(*)` }).from(sql`subscribers`),
    db.select({ on: sql<number>`sum(${adSlots.enabled})`, n: count() }).from(adSlots),
  ]);
  return { stories: s.n, views: Number(s.views), drafts: Number(s.drafts ?? 0), subscribers: Number(sub.n), adsOn: Number(ads.on ?? 0), adsTotal: ads.n };
}

export async function getStoryForEdit(id: number) {
  const db = getDb();
  const [story] = await db.select().from(stories).where(eq(stories.id, id)).limit(1);
  if (!story) return null;
  const tagRows = await db.select({ name: tags.name }).from(storyTags).innerJoin(tags, eq(storyTags.tagId, tags.id)).where(eq(storyTags.storyId, id));
  return { ...story, tagNames: tagRows.map((t) => t.name) };
}

export interface StoryInput {
  title: string;
  slug: string;
  excerpt: string | null;
  contentHtml: string;
  coverKey: string | null;
  categoryId: number | null;
  sectionId: number | null;
  tagNames: string[];
  videoUrl: string | null;
  durationSec: number | null;
  status: 'draft' | 'published';
  isFeatured: boolean;
  inSlider: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
}

/** Đọc form sửa truyện. Trả về lỗi để hiện lại form nếu thiếu dữ liệu bắt buộc. */
export function parseStoryForm(form: FormData): { data: StoryInput; errors: string[] } {
  const str = (k: string) => String(form.get(k) ?? '').trim();
  const opt = (k: string) => str(k) || null;
  const title = str('title');
  const errors: string[] = [];
  if (!title) errors.push('Chưa nhập tên truyện.');
  if (str('status') === 'published' && !Number(str('sectionId'))) errors.push('Chọn Mục (ngôn ngữ) trước khi đăng.');
  const dur = str('duration');
  let durationSec: number | null = null;
  if (dur) {
    // Nhận "12:40" hoặc số giây.
    const m = dur.match(/^(\d+):(\d{1,2})$/);
    durationSec = m ? Number(m[1]) * 60 + Number(m[2]) : Number(dur) || null;
  }
  const videoUrl = opt('videoUrl');
  if (videoUrl && !/^https?:\/\//i.test(videoUrl)) errors.push('Link video phải bắt đầu bằng http:// hoặc https://');
  const coverKey = opt('coverKey');
  return {
    errors,
    data: {
      title,
      slug: slugify(str('slug') || title),
      excerpt: opt('excerpt'),
      contentHtml: str('contentHtml'),
      coverKey: coverKey && /^[\w\-/.]+$/.test(coverKey) ? coverKey : null,
      categoryId: Number(str('categoryId')) || null,
      sectionId: Number(str('sectionId')) || null,
      tagNames: [...new Set(str('tags').split(',').map((t) => t.trim()).filter(Boolean))].slice(0, 20),
      videoUrl,
      durationSec,
      status: str('status') === 'published' ? 'published' : 'draft',
      isFeatured: form.get('isFeatured') === 'on',
      inSlider: form.get('inSlider') === 'on',
      seoTitle: opt('seoTitle'),
      seoDescription: opt('seoDescription'),
    },
  };
}

/** Slug trùng với truyện khác thì thêm -2, -3... */
async function uniqueSlug(base: string, exceptId: number | null) {
  const db = getDb();
  const root = base || 'story';
  for (let i = 1; ; i++) {
    const slug = i === 1 ? root : `${root}-${i}`;
    const [hit] = await db.select({ id: stories.id }).from(stories).where(exceptId ? and(eq(stories.slug, slug), ne(stories.id, exceptId)) : eq(stories.slug, slug)).limit(1);
    if (!hit) return slug;
  }
}

/** Key R2 của các ảnh chèn trong nội dung (src="/media/<key>"). */
function contentMediaKeys(html: string | null | undefined) {
  const keys = new Set<string>();
  for (const m of (html ?? '').matchAll(/\/media\/([\w\-/.]+)/g)) keys.add(m[1]);
  return keys;
}

/** Xoá ảnh trong R2 nếu không còn truyện nào dùng (làm ảnh bìa hoặc chèn trong nội dung). Gọi SAU khi đã ghi DB. */
async function deleteMediaIfUnused(keys: Iterable<string | null>) {
  const db = getDb();
  for (const key of new Set(keys)) {
    if (!key) continue;
    const [used] = await db
      .select({ id: stories.id })
      .from(stories)
      // instr thay vì LIKE: D1 giới hạn mẫu LIKE 50 byte, key ảnh dài hơn
      .where(or(eq(stories.coverKey, key), sql`instr(${stories.contentHtml}, ${`/media/${key}`}) > 0`))
      .limit(1);
    if (!used) {
      await storage.delete(key);
      if (key.startsWith('covers/')) await storage.delete(shareImageKey(key)); // bản JPEG chia sẻ (nếu có)
    }
  }
}

async function setStoryTags(storyId: number, names: string[]) {
  const db = getDb();
  await db.delete(storyTags).where(eq(storyTags.storyId, storyId));
  for (const name of names) {
    const slug = slugify(name);
    if (!slug) continue;
    await db.insert(tags).values({ slug, name }).onConflictDoNothing();
    const [t] = await db.select({ id: tags.id }).from(tags).where(eq(tags.slug, slug)).limit(1);
    await db.insert(storyTags).values({ storyId, tagId: t.id }).onConflictDoNothing();
  }
}

/** Tạo (id = null) hoặc cập nhật truyện. Trả về id + slug. */
export async function saveStory(id: number | null, input: StoryInput) {
  const db = getDb();
  const { tagNames, ...fields } = input;
  const slug = await uniqueSlug(fields.slug, id);
  const now = new Date();
  let storyId: number;
  if (id) {
    const [old] = await db.select({ coverKey: stories.coverKey, contentHtml: stories.contentHtml, publishedAt: stories.publishedAt }).from(stories).where(eq(stories.id, id)).limit(1);
    if (!old) throw new Error('Story not found');
    await db
      .update(stories)
      .set({ ...fields, slug, updatedAt: now, publishedAt: old.publishedAt ?? (fields.status === 'published' ? now : null) })
      .where(eq(stories.id, id));
    // Ảnh bị bỏ khỏi bài (ảnh bìa cũ, ảnh nội dung đã xoá) → dọn khỏi R2 nếu truyện khác không dùng
    const kept = contentMediaKeys(fields.contentHtml);
    if (fields.coverKey) kept.add(fields.coverKey);
    const dropped = [old.coverKey, ...contentMediaKeys(old.contentHtml)].filter((k) => k && !kept.has(k));
    await deleteMediaIfUnused(dropped);
    storyId = id;
  } else {
    const [row] = await db
      .insert(stories)
      .values({ ...fields, slug, publishedAt: fields.status === 'published' ? now : null })
      .returning({ id: stories.id });
    storyId = row.id;
  }
  await setStoryTags(storyId, tagNames);
  await deleteUnusedTags();
  return { id: storyId, slug };
}

export async function deleteStory(id: number) {
  const db = getDb();
  const [row] = await db.delete(stories).where(eq(stories.id, id)).returning({ title: stories.title, coverKey: stories.coverKey, contentHtml: stories.contentHtml });
  if (!row) return null;
  await deleteMediaIfUnused([row.coverKey, ...contentMediaKeys(row.contentHtml)]);
  await deleteUnusedTags();
  return row.title;
}

export async function toggleStoryFlag(id: number, flag: 'isFeatured' | 'inSlider' | 'status') {
  const db = getDb();
  const [s] = await db.select({ isFeatured: stories.isFeatured, inSlider: stories.inSlider, status: stories.status, publishedAt: stories.publishedAt }).from(stories).where(eq(stories.id, id)).limit(1);
  if (!s) return;
  if (flag === 'status') {
    const status = s.status === 'published' ? 'draft' : 'published';
    await db.update(stories).set({ status, publishedAt: s.publishedAt ?? (status === 'published' ? new Date() : null), updatedAt: new Date() }).where(eq(stories.id, id));
  } else {
    await db.update(stories).set({ [flag]: !s[flag] }).where(eq(stories.id, id));
  }
}

// ---------- Danh mục ----------

export async function adminListCategories() {
  const db = getDb();
  return db
    .select({ id: categories.id, slug: categories.slug, name: categories.name, icon: categories.icon, sortOrder: categories.sortOrder, n: sql<number>`(SELECT count(*) FROM stories s WHERE s.category_id = ${categories.id})` })
    .from(categories)
    .orderBy(asc(categories.sortOrder), asc(categories.name));
}

export async function saveCategory(id: number | null, input: { name: string; slug: string; icon: string | null; sortOrder: number }) {
  const db = getDb();
  const slug = slugify(input.slug || input.name);
  if (!input.name || !slug) return 'Chưa nhập tên danh mục.';
  const [dup] = await db.select({ id: categories.id }).from(categories).where(id ? and(eq(categories.slug, slug), ne(categories.id, id)) : eq(categories.slug, slug)).limit(1);
  if (dup) return `Đường dẫn "${slug}" đã có danh mục khác dùng.`;
  if (id) await db.update(categories).set({ ...input, slug, updatedAt: new Date() }).where(eq(categories.id, id));
  else await db.insert(categories).values({ ...input, slug });
  return null;
}

/** Xoá danh mục: truyện trong danh mục giữ nguyên, chỉ bị bỏ trống danh mục. */
export async function deleteCategory(id: number) {
  await getDb().delete(categories).where(eq(categories.id, id));
}

// ---------- Mục theo ngôn ngữ (menu chính) ----------

/** Đường dẫn đã có trang riêng, không đặt làm slug mục được (mục nằm ở /<slug>). */
const RESERVED = ['admin', 'api', 'story', 'category', 'categories', 'tag', 'search', 'media', 'zhihu-stories', 'short-drama', 'trending', 'about', 'contact', 'privacy-policy', 'terms', 'sitemap-xml', 'robots-txt', 'ads-txt', '404', 'favicon-ico', 'favicon-svg', '_astro'];

export const SECTION_LANGS = [
  { code: 'en', label: 'English' }, { code: 'de', label: 'Deutsch' }, { code: 'fr', label: 'Français' }, { code: 'es', label: 'Español' },
  { code: 'ja', label: '日本語' }, { code: 'zh-Hant', label: '繁體中文' }, { code: 'vi', label: 'Tiếng Việt' },
];

export async function adminListSections() {
  return getDb()
    .select({ id: sections.id, slug: sections.slug, name: sections.name, lang: sections.lang, sortOrder: sections.sortOrder, n: sql<number>`(SELECT count(*) FROM stories s WHERE s.section_id = ${sections.id})` })
    .from(sections)
    .orderBy(asc(sections.sortOrder), asc(sections.name));
}

export async function saveSection(id: number | null, input: { name: string; slug: string; lang: string; sortOrder: number }) {
  const db = getDb();
  const slug = slugify(input.slug || input.name);
  if (!input.name) return 'Chưa nhập tên mục.';
  if (!slug) return 'Tên mục không có chữ Latin: hãy tự điền đường dẫn (vd: shinjirarenai-monogatari).';
  if (RESERVED.includes(slug)) return `Đường dẫn "/${slug}" đã dùng cho trang khác, chọn tên khác.`;
  const lang = SECTION_LANGS.some((l) => l.code === input.lang) ? input.lang : 'en';
  const [dup] = await db.select({ id: sections.id }).from(sections).where(id ? and(eq(sections.slug, slug), ne(sections.id, id)) : eq(sections.slug, slug)).limit(1);
  if (dup) return `Đường dẫn "/${slug}" đã có mục khác dùng.`;
  if (id) await db.update(sections).set({ ...input, slug, lang, updatedAt: new Date() }).where(eq(sections.id, id));
  else await db.insert(sections).values({ ...input, slug, lang });
  return null;
}

/** Xoá mục: truyện trong mục giữ nguyên, chỉ bị bỏ trống mục. */
export async function deleteSection(id: number) {
  await getDb().delete(sections).where(eq(sections.id, id));
}

// ---------- Tag / Hot Trends ----------

export async function adminListTags() {
  return getDb()
    .select({ id: tags.id, slug: tags.slug, name: tags.name, isHotTrend: tags.isHotTrend, n: sql<number>`(SELECT count(*) FROM story_tags st WHERE st.tag_id = ${tags.id})` })
    .from(tags)
    .orderBy(desc(tags.isHotTrend), asc(tags.name));
}

/** Số tag tối đa trên thanh Hot Trends (header chỉ đủ chỗ cho chừng này). */
export const HOT_TREND_MAX = 8;

/** Bật/tắt Hot Trends. Trả về thông báo lỗi nếu đã đủ HOT_TREND_MAX tag. */
export async function toggleHotTrend(id: number): Promise<string | null> {
  const db = getDb();
  const [t] = await db.select({ hot: tags.isHotTrend }).from(tags).where(eq(tags.id, id)).limit(1);
  if (!t) return 'Không tìm thấy tag.';
  if (!t.hot) {
    const [{ n }] = await db.select({ n: count() }).from(tags).where(eq(tags.isHotTrend, true));
    if (n >= HOT_TREND_MAX) return `Hot Trends đã đủ ${HOT_TREND_MAX} tag. Tắt bớt một tag trước khi bật tag mới.`;
  }
  await db.update(tags).set({ isHotTrend: !t.hot }).where(eq(tags.id, id));
  return null;
}

/** Gỡ tag không còn truyện nào dùng (trừ tag đang bật Hot Trends). */
async function deleteUnusedTags() {
  await getDb().run(sql`DELETE FROM tags WHERE is_hot_trend = 0 AND id NOT IN (SELECT tag_id FROM story_tags)`);
}

// ---------- Quảng cáo ----------

export async function adminListAds() {
  return getDb().select().from(adSlots);
}

export async function saveAds(rows: { key: string; enabled: boolean; code: string }[]) {
  const db = getDb();
  const keys = (await db.select({ key: adSlots.key }).from(adSlots)).map((r) => r.key);
  for (const r of rows) {
    if (!keys.includes(r.key)) continue;
    await db.update(adSlots).set({ enabled: r.enabled, code: r.code }).where(eq(adSlots.key, r.key));
  }
}

