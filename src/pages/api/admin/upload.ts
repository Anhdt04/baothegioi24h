import type { APIRoute } from 'astro';
import { storage, mediaUrl, shareImageKey, StorageFullError } from '../../../lib/server/storage';

/**
 * Upload ảnh (đã nén WebP trên trình duyệt). Trả về { key, url }.
 * folder: covers (ảnh bìa) | content (ảnh trong bài).
 */
const MAX_BYTES = 5 * 1024 * 1024;
const TYPES: Record<string, string> = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif' };

export const POST: APIRoute = async ({ request }) => {
  const form = await request.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File)) return Response.json({ error: 'Không có file.' }, { status: 400 });
  const ext = TYPES[file.type];
  if (!ext) return Response.json({ error: 'Chỉ nhận ảnh WebP, JPEG, PNG hoặc GIF.' }, { status: 415 });
  if (file.size > MAX_BYTES) return Response.json({ error: 'Ảnh quá 5 MB.' }, { status: 413 });

  // shareOf = key ảnh bìa: lưu bản JPEG dùng khi chia sẻ link, cạnh ảnh bìa (xem shareImageKey).
  const shareOf = form!.get('shareOf');
  let key: string;
  if (typeof shareOf === 'string' && shareOf) {
    if (!/^covers\/\d{4}\/\d{2}\/[\w-]+\.(webp|jpg|png|gif)$/.test(shareOf) || file.type !== 'image/jpeg') {
      return Response.json({ error: 'Ảnh chia sẻ không hợp lệ.' }, { status: 400 });
    }
    key = shareImageKey(shareOf);
  } else {
    const folder = form!.get('folder') === 'content' ? 'content' : 'covers';
    const d = new Date();
    key = `${folder}/${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${crypto.randomUUID()}.${ext}`;
  }
  try {
    await storage.put(key, await file.arrayBuffer(), file.type);
  } catch (e) {
    if (e instanceof StorageFullError) return Response.json({ error: e.message }, { status: 507 });
    throw e;
  }
  return Response.json({ key, url: mediaUrl(key) });
};
