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

export function getCategoryStyle(category: string): string {
  switch (category) {
    case 'AI':
      return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300';
    case 'Alt Chains':
      return 'border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-300';
    case 'Bitcoin':
      return 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-300';
    case 'Foundations':
    default:
      return 'border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-300';
  }
}
