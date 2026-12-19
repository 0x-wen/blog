import { getCollection, type CollectionEntry } from 'astro:content';
import { withBase } from '../site.config';

export type PostEntry = CollectionEntry<'posts'>;

export async function getAllPosts(): Promise<PostEntry[]> {
  const posts = await getCollection('posts', ({ data }) => !data.draft);
  return posts.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

export function getPostUrl(post: PostEntry): string {
  const clean = post.data.permalink.replace(/^\/+|\/+$/g, '');
  return withBase(`/${clean}/`);
}

export function formatDate(date: Date, style: 'full' | 'short' = 'full'): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return style === 'full' ? `${y}-${m}-${d}` : `${m}-${d}`;
}

export function estimateReadingTime(body: string | undefined): number {
  if (!body) return 1;
  const text = body.replace(/```[\s\S]*?```/g, '').replace(/\s+/g, ' ');
  const cjkCount = (text.match(/[\u4e00-\u9fff]/g) || []).length;
  const latinWords = text
    .replace(/[\u4e00-\u9fff]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  const minutes = Math.ceil((cjkCount / 380) + (latinWords / 220));
  return Math.max(1, minutes);
}

export function slugifyTerm(term: string): string {
  return term.trim();
}
