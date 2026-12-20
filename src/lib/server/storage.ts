import { env } from 'cloudflare:workers';

/**
 * Lưu ảnh. Hiện dùng binding R2.
 * Chuyển VPS: vẫn giữ R2 (rẻ, băng thông ra miễn phí) và gọi qua API S3,
 * hoặc đổi sang lưu đĩa. Chỉ cần sửa file này.
 *
 * Chốt dung lượng: R2 miễn phí 10 GB/tháng, Cloudflare không có trần cứng → tự chặn ở 9,5 GB.
 * Tổng byte đã lưu nằm ở bảng settings (key MEDIA_BYTES_KEY): put cộng vào, delete trừ ra.
 */
export const MEDIA_LIMIT_BYTES = 9.5 * 1024 ** 3;
const MEDIA_BYTES_KEY = 'media_bytes';

export class StorageFullError extends Error {
  constructor() {
    super('Kho ảnh đã gần đầy (giới hạn 9,5 GB). Xoá bớt truyện/ảnh cũ hoặc liên hệ kỹ thuật để nâng gói.');
  }
}

/** Giữ chỗ `bytes` (âm = trả lại). Trả về false nếu vượt giới hạn. Một câu UPDATE nên upload song song không vượt được. */
async function reserve(bytes: number): Promise<boolean> {
  await env.DB.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES (?, '0')").bind(MEDIA_BYTES_KEY).run();
  const r = await env.DB.prepare(
    // D1 truyền số JS dạng REAL → ép về INTEGER để giá trị lưu không thành "123.0"
    `UPDATE settings SET value = CAST(MAX(0, CAST(value AS INTEGER) + CAST(?1 AS INTEGER)) AS TEXT)
     WHERE key = ?2 AND (?1 <= 0 OR CAST(value AS INTEGER) + CAST(?1 AS INTEGER) <= ?3)`,
  )
    .bind(bytes, MEDIA_BYTES_KEY, MEDIA_LIMIT_BYTES)
    .run();
  return r.meta.changes > 0;
}

/** Tổng dung lượng ảnh đã lưu (byte). */
export async function mediaUsage(): Promise<number> {
  try {
    const row = await env.DB.prepare('SELECT value FROM settings WHERE key = ?').bind(MEDIA_BYTES_KEY).first<{ value: string }>();
    return Number(row?.value ?? 0);
  } catch {
    return 0;
  }
}

export const storage = {
  /** Ném StorageFullError nếu ảnh này làm vượt MEDIA_LIMIT_BYTES. */
  async put(key: string, body: ArrayBuffer, contentType = 'image/webp') {
    const size = body.byteLength;
    if (!(await reserve(size))) throw new StorageFullError();
    try {
      await env.MEDIA.put(key, body, {
        httpMetadata: { contentType, cacheControl: 'public, max-age=31536000, immutable' },
      });
    } catch (e) {
      await reserve(-size);
      throw e;
    }
    return key;
  },
  get(key: string) {
    return env.MEDIA.get(key);
  },
  async delete(key: string) {
    const obj = await env.MEDIA.head(key);
    await env.MEDIA.delete(key);
    if (obj) await reserve(-obj.size);
  },
};

/**
 * Key bản JPEG dùng khi chia sẻ link (og:image) của một ảnh bìa: `covers/.../abc.webp` -> `covers/.../abc.webp.og.jpg`.
 * Bìa upload trước khi có tính năng này không có bản JPEG: route /media tự trả ảnh bìa gốc.
 */
export const SHARE_SUFFIX = '.og.jpg';
export const shareImageKey = (coverKey: string) => coverKey + SHARE_SUFFIX;

/** URL công khai của ảnh (được phục vụ qua route /media/[...key]). */
export function mediaUrl(key: string | null | undefined) {
  return key ? `/media/${key}` : '/placeholder-cover.svg';
}
