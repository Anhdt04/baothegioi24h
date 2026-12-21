/**
 * Nén ảnh sang WebP ngay trên trình duyệt (canvas), rồi upload lên /api/admin/upload.
 * Workers không chạy được sharp, Cloudflare Images thì tính phí, nên nén ở đây.
 */
export interface Compressed {
  blob: Blob;
  width: number;
  height: number;
  before: number;
  after: number;
}

export async function compressToWebp(file: File, maxSide = 1600, quality = 0.82): Promise<Compressed> {
  // GIF động: giữ nguyên (canvas chỉ lấy khung đầu).
  if (file.type === 'image/gif') return { blob: file, width: 0, height: 0, before: file.size, after: file.size };
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  let blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', quality));
  // Trình duyệt cũ không xuất được WebP -> JPEG.
  if (!blob || blob.type !== 'image/webp') blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', quality));
  if (!blob) throw new Error('Không nén được ảnh');
  // Ảnh gốc đã nhỏ hơn bản nén thì giữ ảnh gốc.
  if (blob.size >= file.size && ['image/webp', 'image/jpeg', 'image/png'].includes(file.type) && scale === 1) blob = file;
  return { blob, width: canvas.width, height: canvas.height, before: file.size, after: blob.size };
}

export async function uploadImage(c: Compressed, folder: 'covers' | 'content') {
  const fd = new FormData();
  const ext = c.blob.type.split('/')[1] ?? 'webp';
  fd.append('file', new File([c.blob], `image.${ext}`, { type: c.blob.type }));
  fd.append('folder', folder);
  const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
  const json = (await res.json().catch(() => ({}))) as { key?: string; url?: string; error?: string };
  if (!res.ok || !json.key) throw new Error(json.error ?? `Upload lỗi (${res.status})`);
  return json as { key: string; url: string };
}

/** Kích thước chuẩn Open Graph (1.91:1) để link bài hiện ảnh xem trước trên Zalo / Messenger / Facebook. */
export const SHARE_IMG_W = 1200;
export const SHARE_IMG_H = 630;

/** Cắt ảnh về đúng 1200x630 kiểu "cover" (lấp đầy khung, cắt bớt phần thừa ở cạnh dài hơn), xuất JPEG. */
async function cropToShareJpeg(bmp: ImageBitmap): Promise<Blob> {
  const scale = Math.max(SHARE_IMG_W / bmp.width, SHARE_IMG_H / bmp.height);
  const sw = SHARE_IMG_W / scale;
  const sh = SHARE_IMG_H / scale;
  const canvas = document.createElement('canvas');
  canvas.width = SHARE_IMG_W;
  canvas.height = SHARE_IMG_H;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff'; // ảnh PNG trong suốt -> nền trắng thay vì đen
  ctx.fillRect(0, 0, SHARE_IMG_W, SHARE_IMG_H);
  ctx.drawImage(bmp, (bmp.width - sw) / 2, (bmp.height - sh) / 2, sw, sh, 0, 0, SHARE_IMG_W, SHARE_IMG_H);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.85));
  if (!blob) throw new Error('Không tạo được ảnh chia sẻ');
  return blob;
}

async function postShareImage(blob: Blob, coverKey: string) {
  const fd = new FormData();
  fd.append('file', new File([blob], 'share.jpg', { type: 'image/jpeg' }));
  fd.append('shareOf', coverKey);
  const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
  if (!res.ok) throw new Error(`Upload ảnh chia sẻ lỗi (${res.status})`);
}

/**
 * Bản JPEG 1200x630 của ảnh bìa, dùng làm ảnh xem trước khi chia sẻ link (og:image).
 * Zalo / Messenger không chắc đọc được WebP, nên lưu thêm một bản JPEG cạnh ảnh bìa.
 */
export async function uploadShareImage(file: File, coverKey: string) {
  const bmp = await createImageBitmap(file);
  const blob = await cropToShareJpeg(bmp);
  bmp.close();
  await postShareImage(blob, coverKey);
}

/** Tạo lại ảnh chia sẻ từ ảnh bìa đã có sẵn trên server. Dùng để backfill bìa cũ (upload trước khi có tính năng này). */
export async function regenerateShareImage(coverKey: string) {
  const res = await fetch(`/media/${coverKey}`);
  if (!res.ok) throw new Error(`Không tải được ảnh bìa (${res.status})`);
  const bmp = await createImageBitmap(await res.blob());
  const blob = await cropToShareJpeg(bmp);
  bmp.close();
  await postShareImage(blob, coverKey);
}

export const formatBytes = (n: number) => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');

export const describe = (c: Compressed) =>
  `Đã nén: ${formatBytes(c.before)} → ${formatBytes(c.after)}${c.width ? ` (${c.width}×${c.height}px)` : ''}`;
