import type { APIRoute } from 'astro';
import { adminListCoverKeys } from '../../../lib/server/admin';

/** Danh sách ảnh bìa hiện có, dùng cho nút "Tạo lại ảnh chia sẻ" ở /admin (backfill bìa cũ). */
export const GET: APIRoute = async () => {
  const rows = await adminListCoverKeys();
  return Response.json(rows);
};
