import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';

const BASE_PATH = '/blog';

/**
 * Remark plugin to:
 * 1. Prefix root-relative `/images/...` URLs with `BASE_PATH` so historical Hexo assets resolve.
 * 2. Transform `mermaid` fenced code blocks into `<div class="mermaid">` for client-side rendering.
 */
function remarkBlogEnhancements() {
  return (tree) => {
    const visit = (node) => {
      if (!node || typeof node !== 'object') return;

      if ((node.type === 'image' || node.type === 'link') && typeof node.url === 'string') {
        if (node.url.startsWith('/images/')) {
          node.url = `${BASE_PATH}${node.url}`;
        }
      }

      if (node.type === 'code' && typeof node.lang === 'string') {
        node.lang = node.lang.toLowerCase();
      }

      if (node.type === 'code' && node.lang === 'mermaid') {
        const escaped = String(node.value || '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
        node.type = 'html';
        node.value = `<div class="mermaid">${escaped}</div>`;
        delete node.lang;
        delete node.meta;
        return;
      }

      if (Array.isArray(node.children)) {
        for (const child of node.children) {
          visit(child);
        }
      }
    };
    visit(tree);
  };
}

export default defineConfig({
  site: 'https://0x-wen.github.io',
  base: BASE_PATH,
  trailingSlash: 'always',
  integrations: [sitemap()],
  vite: {
    plugins: [tailwindcss()],
  },
  markdown: {
    remarkPlugins: [remarkBlogEnhancements],
    shikiConfig: {
      themes: {
        light: 'vitesse-light',
        dark: 'vitesse-dark',
      },
      defaultColor: false,
      wrap: false,
    },
  },
});
