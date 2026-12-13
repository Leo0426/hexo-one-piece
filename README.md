# Hexo One Piece 🏴‍☠️

一个基于 [hexo-theme-shoka](https://github.com/amehime/hexo-theme-shoka) 定制的海贼王主题 Hexo 博客模板。

[![Node Version](https://img.shields.io/badge/node-24-brightgreen)](https://nodejs.org/)
[![Hexo Version](https://img.shields.io/badge/hexo-7.3.0-blue)](https://hexo.io/)
[![License](https://img.shields.io/badge/license-MIT-green)](LICENSE)

## ✨ 特性

- 🎨 精美的海贼王主题设计
- 📱 响应式布局，完美支持移动端
- 🚀 快速构建和部署
- 🐳 Docker 支持，一键部署
- 📝 Markdown 增强支持
- 🔍 站内搜索功能
- 📊 文章字数统计和阅读时间
- 📡 RSS/Atom/JSON Feed 支持

---

## 📁 项目结构

```text
hexo-one-piece/
├── CONTEXT.md               # 领域词汇与模块边界（改代码前先读这个）
├── docs/adr/                # 架构决策记录
├── _config.yml              # Hexo 主配置文件
├── package.json             # 项目依赖和脚本
├── scaffolds/               # 文章模板
├── source/                  # 源文件目录
│   ├── _drafts/            # 草稿文章
│   ├── _data/              # 站点数据（banner 配图池、样式变量、多语言）
│   └── _posts/             # 发布文章
├── themes/                  # 主题目录
│   └── onePiece/           # One Piece 主题
├── tests/                   # unit（主题脚本）、support（测试脚手架）、smoke（Playwright）
├── public/                  # 生成的静态文件（构建后）
├── Dockerfile               # Docker 构建配置
├── nginx.conf               # Nginx 服务器配置
```

> 默认配图使用仓库内的本地图片；也可配置外部图床。修改模板的 referrer 策略前，请先读
> [ADR-0001](docs/adr/0001-self-hosted-cos-with-referer-whitelist.md)。
>
> 主题脚本（`generaters/`、`helpers/`）的单测靠 `tests/support/theme_script.js`
> 复刻 Hexo 的脚本加载契约，写这类测试前先读
> [ADR-0002](docs/adr/0002-test-theme-scripts-through-hexo-loader-contract.md)。


## 🚀 快速开始

### 环境要求

- Node.js 24（`.nvmrc` 与 CI 使用 24，也支持 22.13 及以上的 22.x）
- Yarn Classic 1.22.22

### 安装步骤

1. **克隆项目**
   ```bash
   git clone https://github.com/Leo0426/hexo-one-piece.git
   cd hexo-one-piece
   ```

2. **安装依赖**
   ```bash
   corepack enable
   yarn install --frozen-lockfile
   ```

3. **本地开发**
   ```bash
   yarn dev
   # 访问 http://localhost:4000
   ```

4. **构建生产版本**
   ```bash
   yarn build
   ```

5. **执行质量检查**
   ```bash
   yarn run check
   ```

6. **执行浏览器烟测**
   ```bash
   yarn run test:smoke
   ```

### 常用命令

```bash
yarn dev          # 启动开发服务器（带调试）
yarn build        # 清理并构建静态文件
yarn server       # 启动本地服务器
yarn preview      # 预览草稿文章
yarn new          # 创建新文章
yarn clean        # 清理缓存和生成的文件
yarn lint         # 检查主题脚本
yarn run check    # 检查源码、构建并检查最终 app.js
yarn run test:unit # 单测
yarn run audit:dependencies # 按锁文件复查 npm 公告，高危及以上会失败
yarn run test:smoke # 构建后执行浏览器烟测
yarn run test:smoke:built # 对已有 public 产物执行浏览器烟测
yarn run check:full # 执行 lint + build + unit + smoke，仅构建一次
```

## 🐳 Docker 部署

### 使用 Docker 构建和运行

```bash
# 构建镜像
docker build -t hexo-one-piece .

# 运行容器
docker run -d -p 80:80 hexo-one-piece

# 访问 http://localhost
```

### 使用 Docker Compose

```bash
docker compose up -d --build
docker compose ps
```

容器使用 Node 24 和两个本地渲染包构建，再由 Nginx 托管静态文件。健康检查通过后访问首页。如果配置了门户，同时检查 `/services/`。容器可用于独立托管和验证。

## 📦 插件说明

项目已集成以下 Hexo 插件： 

| 插件名称 | 功能描述 | 版本 |
|---------|---------|------|
| hexo-renderer-multi-markdown-it | Markdown 渲染器，本地维护 fork，兼容新版依赖链 | file:packages/hexo-renderer-multi-markdown-it |
| hexo-symbols-count-time | 文章字数统计和阅读时间，本地维护 fork | file:packages/hexo-symbols-count-time |
| hexo-feed | 生成 RSS/Atom/JSON Feed | ^1.1.2 |
| hexo-generator-* | 生成归档、分类、标签、索引页面 | ^2.0.0+ |
| postcss + autoprefixer | 构建后为生成的 CSS 添加浏览器前缀 | ^8 / ^10 |
| @playwright/test | 页面、导航和加载异常回归 | ^1.59.1 |

其中 `packages/` 目录保存了项目内维护的轻量 vendor 包，只对上游未修复的依赖安全问题和兼容性问题做最小修补。

### 依赖与质量门禁

- 本地渲染器预加载 Prism diff。Stylus 与 Mermaid 的传递依赖分别固定为 Glob 14.0.6、KaTeX 0.19.1，Yarn 会提示版本范围不一致。升级这两个上游时复测样式、公式和图表，再评估是否取消固定版本。
- `yarn run audit:dependencies` 仅向 npm 提交公共包名和版本，覆盖锁文件中的可选平台依赖。本地维护的渲染器和外部 CDN 脚本需单独复核。
- 浏览器测试首次运行会安装 Chromium。Linux 可先执行 `yarn playwright install --with-deps chromium`。默认独占 4173 端口，并行运行时设置不同的 `SMOKE_PORT`。
- 开场脚本独立计时，核心脚本、Mermaid 和 KaTeX 随静态站点分发。相册、Frappe 图表、评论与托管搜索仍可能按配置访问外部服务。

### 可选服务门户

站点维护者在 `source/_data/service_portal.yml` 定义公开入口，格式见 [示例](tests/fixtures/service_portal.yml)。省略文件时不生成菜单项或门户页面。名称和 HTTPS 链接须唯一，插图名称取自 [验证规则](themes/onePiece/scripts/builders/service_portal.js)。示例域名仅用于测试。

访客能浏览完整目录。登录使用公共客户端与 PKCE S256，认证中心需精确配置站点的 `/services/` 回调，应用自行校验权限。门户在支持 BroadcastChannel 的同源标签间同步退出信号。其他应用可能仍保有独立会话。

## 📝 写作指南

### 创建新文章

```bash
yarn new "文章标题"
# 或
yarn hexo new post "文章标题"
```

### 创建草稿

```bash
yarn hexo new draft "草稿标题"
```

### 发布草稿

```bash
yarn hexo publish draft "草稿标题"
```

---

## 🎨 主题配置

主题配置文件位于 `themes/onePiece/_config.yml`

主要配置项：
- 站点信息
- 社交链接
- 评论系统
- 统计分析
- Iconfont 图标：https://www.iconfont.cn/

详细配置请参考主题文档。

---

## 🔧 常见问题

### 修改文件后不生效？

建议先清除缓存：
```bash
yarn clean
yarn build
```

### UI 或样式改动后怎么回归？

建议至少执行：
```bash
yarn run check:full
```
该命令检查源文件和生成脚本，运行单测及 Chromium 回归测试。

### 如何部署到静态托管平台？

在 `_config.yml` 设置站点 URL，运行 `yarn run check:full` 后将本次通过检查的 `public/` 目录发布到静态托管平台。HTML 应重新验证缓存，带内容哈希的 `app.js` 和 `vendor.js` 可长期缓存。服务器应发送 `Referrer-Policy: strict-origin-when-cross-origin`。

公开仓库保留现有示例文章。提交主题和构建改动时，用 `node tools/check-public.cjs origin/main` 比较变更，并人工复核列出的新增图片。GitHub Actions 分别检查默认站点和临时启用的示例门户，仅执行验证。

---

## 🤝 贡献

欢迎通过仓库主页和站点联系方式反馈问题与改进建议。

### 开发流程

1. Fork 本仓库或创建你自己的分支
2. 创建特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 发起 Merge Request

---

## 📄 许可证

本项目采用 MIT 许可证 - 详见 [LICENSE](LICENSE) 文件

---

## 🙏 致谢

- 感谢 [@amehime](https://github.com/amehime) 提供的优秀主题 [hexo-theme-shoka](https://github.com/amehime/hexo-theme-shoka)
- 感谢 Hexo 社区的所有贡献者

---

## 📮 联系方式

- 作者：Leo Lu
- 网站：https://www.heyonepiece.com
