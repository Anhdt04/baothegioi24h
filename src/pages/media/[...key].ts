import type { APIRoute } from 'astro';
import { SHARE_SUFFIX, storage } from '../../lib/server/storage';

/**
 * Phục vụ ảnh từ R2. Cache 1 năm ở CDN + trình duyệt (key ảnh là duy nhất, không ghi đè).
 * Khi có traffic lớn có thể gắn custom domain cho bucket R2 (vd: img.baothegioi24h.com)
 * để ảnh không đi qua Worker, tiết kiệm request.
 */
export const GET: APIRoute = async ({ params }) => {
  const key = params.key!;
  let obj = await storage.get(key);
  // Ảnh chia sẻ (og:image) chưa có bản JPEG (bìa cũ) -> trả ảnh bìa gốc.
  if (!obj && key.endsWith(SHARE_SUFFIX)) obj = await storage.get(key.slice(0, -SHARE_SUFFIX.length));
  if (!obj) return new Response('Not found', { status: 404 });
  return new Response(obj.body, {
    headers: {
      'Content-Type': obj.httpMetadata?.contentType ?? 'image/webp',
      'Cache-Control': 'public, max-age=31536000, immutable',
      ETag: obj.httpEtag,
    },
  });
};
