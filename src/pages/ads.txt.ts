import type { APIRoute } from 'astro';
import { getSettings } from '../lib/server/settings';

/**
 * ads.txt: khai báo Google được phép bán quảng cáo trên web này (AdSense yêu cầu, thiếu thì bị cảnh báo "doanh thu có rủi ro").
 * Tự sinh từ AdSense client ID ở Admin → Cài đặt. Chưa có ID thì trả 404.
 */
export const GET: APIRoute = async () => {
  const { adsense_client } = await getSettings();
  const pub = adsense_client?.replace(/^ca-/, '');
  if (!pub) return new Response('Not found', { status: 404 });
  return new Response(`google.com, ${pub}, DIRECT, f08c47fec0942fa0\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  });
};
