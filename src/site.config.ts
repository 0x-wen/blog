export const SITE = {
  title: '0x-wen',
  subtitle: '纵横千里独行客，何惧前路雨潇潇。',
  description:
    'Web3 基础设施、钱包密码学、区块链安全审计与 AI 工程化实践。',
  author: '0x-wen',
  url: 'https://0x-wen.github.io',
  base: '/blog',
  github: 'https://github.com/0x-wen',
  wechatQr: '/blog/images/wx-qrcode.jpg',
  avatar: '/blog/images/logo.svg',
  motto: '纵横千里独行客，何惧前路雨潇潇。',
  nav: [
    { label: '文章', href: '/blog/' },
    { label: '教程', href: '/blog/tutorials/' },
    { label: '分类', href: '/blog/categories/' },
    { label: '归档', href: '/blog/archives/' },
  ],
  comments: {
    enabled: true,
    repo: '0x-wen/blog',
    repoId: 'R_kgDOLrOIdg',
    category: 'Announcements',
    categoryId: 'DIC_kwDOLrOIds4DN2ir',
  },
} as const;

export function withBase(path: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  if (clean === SITE.base || clean.startsWith(`${SITE.base}/`)) return clean;
  return `${SITE.base}${clean}`;
}
