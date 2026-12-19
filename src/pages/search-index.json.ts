import { formatDate, getAllPosts, getPostUrl } from '../lib/posts';

export async function GET() {
  const posts = await getAllPosts();
  const payload = posts.map((post) => ({
    title: post.data.title,
    url: getPostUrl(post),
    date: formatDate(post.data.date),
    categories: post.data.categories,
    tags: post.data.tags,
    excerpt: (post.body || '')
      .replace(/```[\s\S]*?```/g, '')
      .replace(/[#>*`\[\]()]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 260),
  }));

  return new Response(JSON.stringify(payload), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}
