import { getAllPosts, getPostUrl } from '../lib/posts';
import { SITE, withBase } from '../site.config';

export async function GET() {
  const posts = await getAllPosts();
  const staticRoutes = [
    withBase('/'),
    withBase('/tutorials/'),
    withBase('/categories/'),
    withBase('/archives/'),
  ];

  const categories = new Set<string>();
  for (const post of posts) {
    for (const cat of post.data.categories) categories.add(cat);
  }
  for (const cat of categories) {
    staticRoutes.push(withBase(`/categories/${encodeURIComponent(cat)}/`));
  }

  const urls = [
    ...staticRoutes.map((r) => ({
      loc: new URL(r, SITE.url).toString(),
      lastmod: undefined as string | undefined,
    })),
    ...posts.map((post) => ({
      loc: new URL(getPostUrl(post), SITE.url).toString(),
      lastmod: (post.data.updated ?? post.data.date).toISOString(),
    })),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${u.loc}</loc>${u.lastmod ? `\n    <lastmod>${u.lastmod}</lastmod>` : ''}
  </url>`
  )
  .join('\n')}
</urlset>`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
}
