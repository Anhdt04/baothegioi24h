import type { APIRoute } from 'astro';
import { getDb } from '../../lib/server/db';
import { subscribers } from '../../db/schema';

export const POST: APIRoute = async ({ request, redirect }) => {
  const wantsJson = request.headers.get('accept')?.includes('application/json');
  // Body không phải form (JSON, rỗng...) → formData() ném lỗi; trả 400 thay vì 500
  const form = await request.formData().catch(() => null);
  const email = String(form?.get('email') ?? '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return wantsJson ? Response.json({ ok: false }, { status: 400 }) : new Response('Invalid email', { status: 400 });
  }
  await getDb().insert(subscribers).values({ email }).onConflictDoNothing();
  return wantsJson ? Response.json({ ok: true }) : redirect('/?subscribed=1', 303);
};
