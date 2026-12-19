# 0x-wen Blog（重构版）

> “纵横千里独行客，何惧前路雨潇潇。”

基于 **Astro 5 + Tailwind CSS v4** 重构的现代个人技术博客。原仓库 [blog](file:///Users/jw/AI/blog/blog) 与 [blog-source](file:///Users/jw/AI/blog/blog-source) 完整保留未动，所有新代码与迁移内容均位于 `blog-next/`。

---

## 快速开始

```bash
cd blog-next
npm install
npm run dev       # 本地开发：http://localhost:4321/blog/
npm run build     # 类型检查 + 静态构建（输出到 dist/）
npm run preview   # 本地预览构建产物
```

重新运行历史数据迁移脚本（如需再次从 `../blog` 与 `../blog-source` 同步）：

```bash
npm run migrate
```

---

## 技术栈与设计决策

| 维度 | 选型 | 理由 |
| --- | --- | --- |
| **框架** | Astro 5（静态输出） | 零运行时 JS 默认开销、原生 Content Collections + Zod 校验、构建速度极快 |
| **样式** | Tailwind CSS v4 + 自定义 CSS 变量 | 极简维护成本，支持暖纸（`#FAF9F6`）与深邃曜石（`#0C0D10`）双主题无闪烁切换 |
| **代码高亮** | Shiki（`vitesse-light` / `vitesse-dark`） | 构建期静态高亮，零客户端高亮 JS，支持语言标注与一键复制 |
| **图表** | Mermaid（按需动态加载） | 兼容原文章中的 `mermaid` 架构图，并随深浅色切换自动重绘 |
| **搜索** | 构建期 `/blog/search-index.json` + `⌘K` 弹窗 | 无需后端服务，支持标题、分类、标签与正文摘要即时检索 |
| **部署** | GitHub Actions（`.github/workflows/deploy.yml`） | 推送即自动构建部署，彻底取代本地手动 `hexo g -d` |

### 视觉与排版风格
- **克制的独立杂志感**：摒弃传统 Hexo 大图首屏与杂乱侧边栏，首页聚焦座右铭、3 个知识专题（`Foundations` / `Alt Chains` / `Bitcoin`）与等宽日期文章列表。
- **阅读优先**：正文限制 `720px` 最佳阅读行宽，桌面端右侧配备吸顶随动目录（TOC），移动端自动折叠为顶部目录。

---

## 相比原 Hexo 项目的改动

1. **修复源码与线上不同步的历史遗漏**：原 `blog-source` 停留在 `2025-06-27`（35 篇），而 `blog` 在 `2025-12-15` 更新过（37 篇）。本次已从 `blog` HTML 中完整抢救并还原了缺失的 2 篇文章（`network-environment-analysis` 与 `learning-roadmap`），以及最新的分类体系。
2. **保留全部历史 URL**：所有文章继续沿用 `https://0x-wen.github.io/blog/:year/:month/:day/:slug/` 路径，以及 `/blog/archives/`、`/blog/categories/`、`/blog/tags/`、`/blog/about/`、`/blog/404.html`。
3. **补全工程化能力**：补齐 `title` / `description` / `author` / OpenGraph SEO 元数据、`/blog/rss.xml`、`/blog/sitemap-index.xml` 与 GitHub Actions 自动部署流水线。

---

## 数据迁移核对结果

核对脚本已对比原站点 `blog/search.json` 与新构建产物 `blog-next/dist/`：

- **文章精简与核对**：原站点共 37 篇（35 篇来自 `blog-source/source/_posts/`，2 篇从 `blog/` 2025-12-15 HTML 还原），后经内容盘点移除了 6 篇零散或过时笔记（`bits-bytes-encoding`、`rlt-practice`、`docker-basics`、`wasmvm-intro`、`learning-roadmap`、`stress-testing-plan`），当前保留 **31 篇**高质量技术文章与连载教程，详见 [migration-report.json](file:///Users/jw/AI/blog/blog-next/migration-report.json)。
- **核心页面**：首页（含个人介绍、Capabilities、Selected Cases）、教程（`/blog/tutorials/`）、分类（`/blog/categories/`）、归档（`/blog/archives/`）、404、RSS、Sitemap（`/blog/sitemap.xml`）、Search Index。
- **静态资源**：`blog/images/` 下全部图片、SVG 图标、微信二维码、附件（含 `static/proto.zip`）及原 `bitcoin/btc-address-rules.md` 中的 3 张外链图床图片已全部本地化至 `public/images/`，本地资源断链数为 **0**。
- **类型与构建**：`astro check` **0 errors / 0 warnings / 0 hints**；`astro build` 正常通过。

---

## 预览截图

- 桌面端首页：[screenshots/home-desktop.png](file:///Users/jw/AI/blog/blog-next/screenshots/home-desktop.png)
- 桌面端文章详情页：[screenshots/post-desktop.png](file:///Users/jw/AI/blog/blog-next/screenshots/post-desktop.png)
- 移动端首页：[screenshots/home-mobile.png](file:///Users/jw/AI/blog/blog-next/screenshots/home-mobile.png)

---

## 开启评论系统（Giscus）

已在 [site.config.ts](file:///Users/jw/AI/blog/blog-next/src/site.config.ts) 与文章页模板中内置 Giscus 挂载点，默认关闭；只需 3 步即可开启：

1. 打开 `https://github.com/0x-wen/blog/settings`，在 **Features** 中勾选启用 **Discussions**。
2. 打开 [giscus.app/zh-CN](https://giscus.app/zh-CN)，输入仓库 `0x-wen/blog`，选择分类（如 `Announcements`），复制页面生成的 `data-repo-id` 和 `data-category-id`。
3. 在 [site.config.ts](file:///Users/jw/AI/blog/blog-next/src/site.config.ts) 的 `comments` 中填入这两个 ID 并把 `enabled` 改为 `true`，推送后即自动生效。
