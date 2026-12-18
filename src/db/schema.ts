import { sql } from 'drizzle-orm';
import { index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';

const timestamps = {
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull().default(sql`(unixepoch())`),
};

/** Danh mục: Romance, Drama, Fantasy, Historical, Comedy, Thriller... */
export const categories = sqliteTable('categories', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  icon: text('icon'), // tên icon hiển thị ở hàng danh mục
  sortOrder: integer('sort_order').notNull().default(0),
  ...timestamps,
});

/**
 * Mục theo ngôn ngữ / nước (menu chính): Untold Stories (English), Unerzählte Geschichten (German)...
 * Mỗi truyện thuộc 1 mục. `lang` là mã ngôn ngữ cho thẻ <html lang> (en, de, fr, es, ja, zh-Hant).
 */
export const sections = sqliteTable('sections', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  lang: text('lang').notNull().default('en'),
  sortOrder: integer('sort_order').notNull().default(0),
  ...timestamps,
});

/**
 * Truyện. Phân loại bằng mục ngôn ngữ (sectionId), thể loại (categoryId) và tag.
 * Có videoUrl thì trang đọc hiện ảnh bìa kèm nút ▶ mở video.
 */
export const stories = sqliteTable(
  'stories',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    excerpt: text('excerpt'), // mô tả ngắn trên thẻ truyện + meta description
    contentHtml: text('content_html').notNull().default(''),
    coverKey: text('cover_key'), // key ảnh trong R2 (vd: covers/2026/12/abc.webp)
    videoUrl: text('video_url'),
    durationSec: integer('duration_sec'),
    categoryId: integer('category_id').references(() => categories.id, { onDelete: 'set null' }),
    sectionId: integer('section_id').references(() => sections.id, { onDelete: 'set null' }),
    status: text('status', { enum: ['draft', 'published'] }).notNull().default('draft'),
    isFeatured: integer('is_featured', { mode: 'boolean' }).notNull().default(false),
    inSlider: integer('in_slider', { mode: 'boolean' }).notNull().default(false),
    views: integer('views').notNull().default(0),
    seoTitle: text('seo_title'),
    seoDescription: text('seo_description'),
    publishedAt: integer('published_at', { mode: 'timestamp' }),
    ...timestamps,
  },
  (t) => [
    index('stories_status_published_idx').on(t.status, t.publishedAt),
    index('stories_category_idx').on(t.categoryId),
    index('stories_section_idx').on(t.sectionId, t.status, t.publishedAt),
    index('stories_views_idx').on(t.views),
  ],
);

/** Tag / hashtag. `isHotTrend` = hiện trên thanh "Hot Trends" ở header. */
export const tags = sqliteTable('tags', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  isHotTrend: integer('is_hot_trend', { mode: 'boolean' }).notNull().default(false),
});

export const storyTags = sqliteTable(
  'story_tags',
  {
    storyId: integer('story_id').notNull().references(() => stories.id, { onDelete: 'cascade' }),
    tagId: integer('tag_id').notNull().references(() => tags.id, { onDelete: 'cascade' }),
  },
  (t) => [primaryKey({ columns: [t.storyId, t.tagId] })],
);

/** Vị trí quảng cáo AdSense, bật/tắt từ admin. */
export const adSlots = sqliteTable('ad_slots', {
  key: text('key').primaryKey(), // header | article_top | article_middle | article_bottom | sidebar
  label: text('label').notNull(),
  code: text('code').notNull().default(''), // đoạn <ins class="adsbygoogle"...>
  enabled: integer('enabled', { mode: 'boolean' }).notNull().default(false),
});

/** Cấu hình chung dạng key-value: tên site, AdSense client id, mạng xã hội... */
export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

/** Email đăng ký "Stay Updated". */
export const subscribers = sqliteTable('subscribers', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  email: text('email').notNull().unique(),
  createdAt: timestamps.createdAt,
});

/**
 * Tài khoản quản trị. Mọi tài khoản có quyền như nhau; không có trang tự đăng ký,
 * tài khoản được tạo trong /admin/users (tài khoản đầu tiên tạo ở trang login, cần mật khẩu khởi tạo).
 * - passwordHash: "pbkdf2$<số vòng>$<salt base64>$<hash base64>".
 * - sessionVersion: tăng lên khi đổi mật khẩu → mọi phiên đăng nhập cũ hết hiệu lực.
 * - failedLogins / lockedUntil: sai mật khẩu nhiều lần thì khoá tạm.
 */
export const users = sqliteTable('users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  username: text('username').notNull().unique(),
  name: text('name').notNull(),
  passwordHash: text('password_hash').notNull(),
  sessionVersion: integer('session_version').notNull().default(1),
  failedLogins: integer('failed_logins').notNull().default(0),
  lockedUntil: integer('locked_until', { mode: 'timestamp' }),
  lastLoginAt: integer('last_login_at', { mode: 'timestamp' }),
  ...timestamps,
});

export type User = typeof users.$inferSelect;
export type Story = typeof stories.$inferSelect;
export type NewStory = typeof stories.$inferInsert;
export type Category = typeof categories.$inferSelect;
export type Section = typeof sections.$inferSelect;
