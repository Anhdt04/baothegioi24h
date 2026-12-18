import type { APIRoute } from 'astro';
import { incrementViews } from '../../lib/server/stories';

/** Đếm lượt xem: trang truyện gửi beacon (body = id truyện). Trang được cache nên không đếm phía server được. */
export const POST: APIRoute = async ({ request }) => {
  const id = Number((await request.text()).trim());
  if (!Number.isInteger(id) || id <= 0) return new Response(null, { status: 400 });
  await incrementViews(id);
  return new Response(null, { status: 204 });
};
