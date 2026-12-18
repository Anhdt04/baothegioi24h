import type { APIRoute } from 'astro';
import { getDb } from '../../lib/server/db';
import { subscribers } from '../../db/schema';

export const POST: APIRoute = async ({ request, redirect }) => {
  const form = await request.formData();
  const email = String(form.get('email') ?? '').trim().toLowerCase();
  const wantsJson = request.headers.get('accept')?.includes('application/json');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return wantsJson ? Response.json({ ok: false }, { status: 400 }) : new Response('Invalid email', { status: 400 });
  }
  await getDb().insert(subscribers).values({ email }).onConflictDoNothing();
  return wantsJson ? Response.json({ ok: true }) : redirect('/?subscribed=1', 303);
};
