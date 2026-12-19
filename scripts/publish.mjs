import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';
import matter from 'gray-matter';

const ROOT = path.resolve(import.meta.dirname, '..');
const POSTS_DIR = path.join(ROOT, 'src/content/posts');
const STATIC_IMG_DIR = path.join(ROOT, 'public/images/static');

const IGNORE_DIRS = new Set(['node_modules', '.git', '.astro', 'dist', '.obsidian']);

function walkMarkdown(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...walkMarkdown(full));
    else if (entry.name.endsWith('.md') || entry.name.endsWith('.mdx')) results.push(full);
  }
  return results.sort();
}

function extractImages(markdown) {
  const local = [];
  const external = [];
  const regex = /!\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  let match;
  while ((match = regex.exec(markdown)) !== null) {
    const url = match[1];
    if (/^https?:\/\//i.test(url)) external.push(url);
    else if (!url.startsWith('data:')) local.push(url);
  }
  return { local, external };
}

function scanDirectory(targetDir) {
  const absTarget = path.resolve(targetDir);
  if (!fs.existsSync(absTarget)) {
    throw new Error(`Directory not found: ${absTarget}`);
  }
  const files = walkMarkdown(absTarget);
  const items = files.map((filePath) => {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = matter(raw);
    const body = parsed.content.trim();
    const headings = body
      .split('\n')
      .filter((l) => /^#{1,3}\s+/.test(l))
      .map((l) => l.trim());
    const images = extractImages(body);

    return {
      sourcePath: filePath,
      relativePath: path.relative(absTarget, filePath),
      fileName: path.basename(filePath),
      existingFrontmatter: parsed.data,
      charCount: body.length,
      lineCount: body ? body.split('\n').length : 0,
      headings: headings.slice(0, 12),
      localImages: images.local,
      externalImages: images.external,
      preview: body.replace(/\s+/g, ' ').slice(0, 220),
    };
  });

  const report = {
    scannedDir: absTarget,
    totalFiles: items.length,
    existingCategories: ['AI', 'Foundations', 'Alt Chains', 'Bitcoin'],
    items,
  };
  console.log(JSON.stringify(report, null, 2));
}

async function localizeImage(imgRef, sourceFileDir, slugPrefix) {
  fs.mkdirSync(STATIC_IMG_DIR, { recursive: true });
  const hash = crypto.createHash('md5').update(imgRef).digest('hex').slice(0, 6);

  if (/^https?:\/\//i.test(imgRef)) {
    const extMatch = new URL(imgRef).pathname.match(/\.(png|jpe?g|gif|webp|svg)$/i);
    const ext = extMatch ? extMatch[0].toLowerCase() : '.png';
    const destName = `${slugPrefix}-${hash}${ext}`;
    const destPath = path.join(STATIC_IMG_DIR, destName);
    try {
      const res = await fetch(imgRef);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      fs.writeFileSync(destPath, buf);
      return `/images/static/${destName}`;
    } catch (err) {
      console.warn(`Warning: failed to download ${imgRef} (${err.message}), keeping original URL.`);
      return imgRef;
    }
  }

  // Local relative or root-relative image
  const cleanRef = decodeURIComponent(imgRef);
  const candidate = path.isAbsolute(cleanRef)
    ? cleanRef
    : path.resolve(sourceFileDir, cleanRef);
  if (!fs.existsSync(candidate)) {
    console.warn(`Warning: local image not found: ${candidate}`);
    return imgRef;
  }
  const ext = path.extname(candidate) || '.png';
  const destName = `${slugPrefix}-${hash}${ext.toLowerCase()}`;
  const destPath = path.join(STATIC_IMG_DIR, destName);
  fs.copyFileSync(candidate, destPath);
  return `/images/static/${destName}`;
}

async function applyPlan(planPath, options) {
  const plan = JSON.parse(fs.readFileSync(path.resolve(planPath), 'utf8'));
  const items = Array.isArray(plan.items) ? plan.items : [];
  const published = [];

  for (const item of items) {
    if (item.action === 'skip') continue;

    const srcFile = path.resolve(item.sourcePath);
    const raw = fs.readFileSync(srcFile, 'utf8');
    const parsed = matter(raw);
    let body = parsed.content.trim();

    const dateObj = item.date ? new Date(item.date) : new Date();
    const yyyy = dateObj.getFullYear();
    const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
    const dd = String(dateObj.getDate()).padStart(2, '0');

    const category = item.category || 'AI';
    const catSlug = category.toLowerCase().replace(/\s+/g, '-');
    const postSlug = item.slug.replace(/^\/+|\/+$/g, '');
    const permalink = item.permalink || `${yyyy}/${mm}/${dd}/${catSlug}/${postSlug}`;

    // Localize images unless disabled
    if (item.localizeImages !== false) {
      const { local, external } = extractImages(body);
      const allImgs = [...new Set([...local, ...external])];
      for (const imgUrl of allImgs) {
        if (imgUrl.startsWith('/images/static/')) continue;
        const localized = await localizeImage(imgUrl, path.dirname(srcFile), postSlug);
        body = body.split(imgUrl).join(localized);
      }
    }

    const frontmatter = {
      title: item.title || parsed.data.title || path.basename(srcFile, path.extname(srcFile)),
      description: item.description || parsed.data.description || '',
      date: dateObj.toISOString(),
      categories: [category],
      tags: [],
      permalink,
      draft: false,
    };

    const destPath = path.join(POSTS_DIR, catSlug, `${postSlug}.md`);
    if (options.dryRun) {
      console.log(`[DRY-RUN] Would write ${path.relative(ROOT, destPath)} -> /blog/${permalink}/`);
    } else {
      fs.mkdirSync(path.dirname(destPath), { recursive: true });
      fs.writeFileSync(destPath, matter.stringify(`\n${body}\n`, frontmatter), 'utf8');
      console.log(`Published: ${path.relative(ROOT, destPath)} -> /blog/${permalink}/`);
    }
    published.push({ title: frontmatter.title, destPath, permalink });
  }

  if (options.dryRun || published.length === 0) return;

  console.log('\nRunning build verification...');
  execSync('npm run build', { cwd: ROOT, stdio: 'inherit' });

  if (options.push) {
    console.log('\nCommitting and pushing to origin main...');
    execSync('git add .', { cwd: ROOT, stdio: 'inherit' });
    execSync(
      `git commit -m "docs: publish ${published.length} article(s)"`,
      { cwd: ROOT, stdio: 'inherit' }
    );
    execSync('git push origin main', { cwd: ROOT, stdio: 'inherit' });
  }
}

async function main() {
  const args = process.argv.slice(2);
  const scanIdx = args.indexOf('--scan');
  const applyIdx = args.indexOf('--apply');

  if (scanIdx !== -1 && args[scanIdx + 1]) {
    scanDirectory(args[scanIdx + 1]);
  } else if (applyIdx !== -1 && args[applyIdx + 1]) {
    await applyPlan(args[applyIdx + 1], {
      dryRun: args.includes('--dry-run'),
      push: args.includes('--push'),
    });
  } else {
    console.log('Usage:');
    console.log('  node scripts/publish.mjs --scan <source-dir>');
    console.log('  node scripts/publish.mjs --apply <plan.json> [--dry-run] [--push]');
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
