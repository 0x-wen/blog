import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import * as cheerio from 'cheerio';
import TurndownService from 'turndown';
import { gfm } from 'turndown-plugin-gfm';

const ROOT = path.resolve(import.meta.dirname, '..');
const LEGACY_SITE = path.resolve(ROOT, '../blog');
const LEGACY_SOURCE = path.resolve(ROOT, '../blog-source');
const OUT_POSTS = path.resolve(ROOT, 'src/content/posts');
const OUT_IMAGES = path.resolve(ROOT, 'public/images');

function walkMd(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...walkMd(full));
    else if (entry.name.endsWith('.md')) results.push(full);
  }
  return results;
}

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

function stripBase(url) {
  return url.replace(/^\/blog\//, '').replace(/\/$/, '');
}

function extractDescription(markdown) {
  const clean = markdown
    .replace(/^---[\s\S]*?---\n/, '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#+\s+.*$/gm, '')
    .replace(/^>\s*/gm, '')
    .replace(/[*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return '';
  return clean.length > 140 ? `${clean.slice(0, 140).trim()}…` : clean;
}

function extractFromHtml(permalink) {
  const htmlPath = path.join(LEGACY_SITE, permalink, 'index.html');
  if (!fs.existsSync(htmlPath)) {
    throw new Error(`Missing HTML fallback at ${htmlPath}`);
  }
  const html = fs.readFileSync(htmlPath, 'utf8');
  const $ = cheerio.load(html);

  const title = $('h1.article-title-regular, .article-title h1, h1').first().text().trim();
  const dateStr = $('.post-create-date .datetime').first().text().trim();
  const updatedStr = $('.post-update-date .datetime').first().text().trim();

  const $content = $('.post-content.keep-markdown-body').first();
  $content.find('a.headerlink').remove();

  // Convert Hexo highlight figures into standard <pre><code> blocks before Turndown
  $content.find('figure.highlight').each((_, el) => {
    const $fig = $(el);
    const classes = ($fig.attr('class') || '').split(/\s+/);
    const lang = classes.find((c) => c && c !== 'highlight') || '';
    const lines = [];
    $fig.find('td.code .line').each((__, lineEl) => {
      lines.push($(lineEl).text());
    });
    const codeText = lines.length > 0 ? lines.join('\n') : $fig.find('td.code pre').text();
    const $pre = $('<pre></pre>');
    const $code = $('<code></code>');
    if (lang) $code.attr('class', `language-${lang}`);
    $code.text(codeText);
    $pre.append($code);
    $fig.replaceWith($pre);
  });

  // Rewrite /blog/images/ back to /images/ so all posts share consistent source paths
  $content.find('img').each((_, img) => {
    const src = $(img).attr('src');
    if (src && src.startsWith('/blog/images/')) {
      $(img).attr('src', src.replace(/^\/blog/, ''));
    }
  });
  $content.find('a').each((_, a) => {
    const href = $(a).attr('href');
    if (href && href.startsWith('/blog/images/')) {
      $(a).attr('href', href.replace(/^\/blog/, ''));
    }
  });

  const td = new TurndownService({
    headingStyle: 'atx',
    codeBlockStyle: 'fenced',
    bulletListMarker: '-',
  });
  td.use(gfm);

  // Preserve task list checkboxes cleanly
  td.addRule('taskCheckbox', {
    filter: (node) => node.nodeName === 'INPUT' && node.getAttribute('type') === 'checkbox',
    replacement: (_content, node) => (node.hasAttribute('checked') ? '[x] ' : '[ ] '),
  });

  const markdown = td.turndown($content.html() || '');
  return {
    title,
    date: dateStr || `${permalink.slice(0, 10).replace(/\//g, '-')} 00:00:00`,
    updated: updatedStr || undefined,
    body: markdown.trim(),
  };
}

function main() {
  // 1. Clean output directories
  fs.rmSync(OUT_POSTS, { recursive: true, force: true });
  fs.mkdirSync(OUT_POSTS, { recursive: true });

  // 2. Copy all images & static attachments
  const srcImages = path.join(LEGACY_SITE, 'images');
  copyDir(srcImages, OUT_IMAGES);

  // 3. Load canonical search.json (37 posts)
  const searchList = JSON.parse(
    fs.readFileSync(path.join(LEGACY_SITE, 'search.json'), 'utf8')
  );

  // 4. Index all 35 source markdown files
  const sourceFiles = walkMd(path.join(LEGACY_SOURCE, 'source/_posts'));
  const sourceByTitle = new Map();
  for (const filePath of sourceFiles) {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = matter(raw);
    const title = String(parsed.data.title || '').trim();
    sourceByTitle.set(title, { filePath, parsed });
  }

  // Known title/slug overrides if any title changed slightly between Jun and Dec 2025
  const titleAliases = new Map([
    ['分布式基础理论', '01-分布式系统基础理论'],
    ['分层架构解析', '09-L1与L2主流架构'],
  ]);

  const report = {
    totalCanonical: searchList.length,
    matchedFromSource: 0,
    recoveredFromHtml: 0,
    missing: [],
    posts: [],
  };

  for (const item of searchList) {
    const permalink = stripBase(item.url);
    const title = String(item.title || '').trim();
    const categories = Array.isArray(item.categories) ? item.categories : [];
    const tags = Array.isArray(item.tags) ? item.tags : [];

    let src = sourceByTitle.get(title);
    if (!src && titleAliases.has(title)) {
      src = sourceByTitle.get(titleAliases.get(title));
    }

    let frontmatter;
    let body;
    let origin;

    if (src) {
      report.matchedFromSource++;
      origin = path.relative(LEGACY_SOURCE, src.filePath);
      const d = src.parsed.data;
      body = src.parsed.content.trim();
      frontmatter = {
        title,
        description: d.description || extractDescription(body),
        date: d.date ? new Date(d.date).toISOString() : `${permalink.slice(0, 10).replace(/\//g, '-')}T00:00:00.000Z`,
        ...(d.updated ? { updated: new Date(d.updated).toISOString() } : {}),
        categories: categories.length > 0 ? categories : (Array.isArray(d.categories) ? d.categories : d.categories ? [d.categories] : []),
        tags: tags.length > 0 ? tags : (Array.isArray(d.tags) ? d.tags : d.tags ? [d.tags] : []),
        permalink,
        legacySource: origin,
        draft: Boolean(d.draft),
      };
    } else {
      const recovered = extractFromHtml(permalink);
      report.recoveredFromHtml++;
      origin = `recovered:${permalink}/index.html`;
      body = recovered.body;
      frontmatter = {
        title: title || recovered.title,
        description: extractDescription(body),
        date: new Date(recovered.date.replace(' ', 'T') + '+08:00').toISOString(),
        ...(recovered.updated ? { updated: new Date(recovered.updated.replace(' ', 'T') + '+08:00').toISOString() } : {}),
        categories,
        tags,
        permalink,
        legacySource: origin,
        draft: false,
      };
    }

    // Write to src/content/posts/<slug-path>.md
    const slugParts = permalink.split('/');
    const fileSlug = slugParts.slice(3).join('/') || slugParts.join('-');
    const outPath = path.join(OUT_POSTS, `${fileSlug}.md`);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });

    const yaml = matter.stringify(`\n${body}\n`, frontmatter);
    fs.writeFileSync(outPath, yaml, 'utf8');

    report.posts.push({
      title: frontmatter.title,
      permalink,
      outPath: path.relative(ROOT, outPath),
      origin,
      categories: frontmatter.categories,
      tags: frontmatter.tags,
    });
  }

  fs.writeFileSync(
    path.join(ROOT, 'migration-report.json'),
    JSON.stringify(report, null, 2),
    'utf8'
  );
  console.log(
    `Migration complete: ${report.totalCanonical} total (${report.matchedFromSource} from source, ${report.recoveredFromHtml} recovered from HTML)`
  );
}

main();
