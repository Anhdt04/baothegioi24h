import type { APIRoute } from 'astro';
import { storage } from '../../lib/server/storage';

/**
 * Phục vụ ảnh từ R2. Cache 1 năm ở CDN + trình duyệt (key ảnh là duy nhất, không ghi đè).
 * Khi có traffic lớn có thể gắn custom domain cho bucket R2 (vd: img.baothegioi24h.com)
 * để ảnh không đi qua Worker, tiết kiệm request.
 */
export const GET: APIRoute = async ({ params }) => {
  const obj = await storage.get(params.key!);
  if (!obj) return new Response('Not found', { status: 404 });
  return new Response(obj.body, {
    headers: {
      'Content-Type': obj.httpMetadata?.contentType ?? 'image/webp',
      'Cache-Control': 'public, max-age=31536000, immutable',
      ETag: obj.httpEtag,
    },
  });
};
