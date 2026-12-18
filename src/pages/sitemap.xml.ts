import type { APIRoute } from 'astro';
import { listAllForSitemap, listCategories, listSections } from '../lib/server/stories';

// Sitemap động: truyện mới đăng xuất hiện ngay, không cần build lại.
const STATIC_PAGES = ['/', '/trending', '/categories', '/about', '/contact', '/privacy-policy', '/terms'];

export const GET: APIRoute = async ({ site }) => {
  const [stories, categories, sections] = await Promise.all([listAllForSitemap(), listCategories(), listSections()]);
  const url = (path: string, lastmod?: Date) =>
    `<url><loc>${new URL(path, site)}</loc>${lastmod ? `<lastmod>${lastmod.toISOString()}</lastmod>` : ''}</url>`;

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...STATIC_PAGES.map((p) => url(p)), ...sections.map((s) => url(`/${s.slug}`)), ...categories.map((c) => url(`/category/${c.slug}`)), ...stories.map((s) => url(`/story/${s.slug}`, s.updatedAt))].join('\n')}
</urlset>`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, s-maxage=3600' },
  });
};
