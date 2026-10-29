# CONTEXT

Hexo 静态博客，主题 `onePiece`（基于 hexo-theme-shoka 定制）。本文件定义项目的
领域词汇和模块边界，是阅读代码前的入口。

## 后续开发重心

项目基座以稳定维护为主，后续功能开发、性能优化和视觉定制优先集中在
`themes/onePiece/`，沿用下文的分层约定。

- **主题**：承载通用的页面布局、样式、浏览器交互、内容展示规则和主题资源加载能力。
- **站点侧**：持续更新个人文章与站点资料；个人配置、配图池及样式覆盖通过
  `source/`、`source/_data/` 和站点配置输入主题。
- **基座**：维护内容渲染、构建、依赖管理和部署。出现明确缺陷、兼容性问题，
  或主题能力需要基座支持时再调整，并说明该改动与主题目标的关系。

新增需求先判断能否在主题内实现；通用能力沉淀到主题，个人内容和环境配置
保留在站点侧。基座改动的验证需覆盖受影响的内容渲染、构建或部署路径。

## 分支、远端与发布约定

默认在 `leo-personal-env` 分支开发，本地开发和实际部署均使用该分支。

| 远端 | 同步范围 | 目标分支 |
|---|---|---|
| `origin`（个人 GitLab） | 完整站点，包含主题、文章内容、配置和底层架构等所有内容 | `leo-personal-env` |
| `github`（GitHub） | UI 样式、主题相关代码及底层架构改进或修复 | `main` |

日常开发完成后，将 `leo-personal-env` 推送到 `origin`：

```bash
git push origin leo-personal-env
```

发版时，若涉及 UI 样式、主题变更或底层架构改进、修复，将相关变更同步到
`github` 的 `main` 分支。同步时只纳入上述范围的变更，个人文章内容和部署环境
专属配置保留在 `origin/leo-personal-env`；仅有内容更新时无需同步到 GitHub。

## 领域词汇

术语在代码、配置和文档中必须保持一致。同一概念不得有第二个名字。

| 术语 | 含义 | 代码中的标识符 |
|---|---|---|
| **文章 post** | `source/_posts/**/*.md`，带 front-matter | `locals.posts` |
| **封面 cover** | 单篇文章的题图，front-matter 的 `cover` 字段 | `_cover` helper |
| **配图池 banner images** | 文章未指定 cover 时随机抽取的背景图 URL 列表 | `banner_images` |
| **图床 image origin** | 实际存放图片字节的位置，可使用本地资源或外部服务 | 见 ADR-0001 |
| **静态资源目录 statics** | 主题自带的 favicon、头像、图标所在目录 | `theme.images` |
| **分类树 category tree** | 支持父子嵌套的分类，首页按顶级分类聚合 | `collectHomepageCategories` |

### 易混术语：`images`

`images` 一词只允许指**静态资源目录名**（`themes/onePiece/source/images/`）。

配图池一律称 `banner_images`，绝不简称为 `images`。两者曾经同名，导致过一次
线上排查误判，已于 2026-08-06 分离。

## 分层

```
Interface       themes/onePiece/layout/**.njk   模板
                themes/onePiece/source/js/_app/  浏览器端运行时
Application     themes/onePiece/scripts/generaters/  向 Hexo 注册构建产物
                themes/onePiece/scripts/filters/     介入 Hexo 渲染管线
Domain          themes/onePiece/scripts/builders/    纯函数，无 hexo 全局依赖
Infrastructure  hexo-fs / js-yaml / 本地静态资源或外部图床
```

**新增业务判断优先放 `builders/`。** 它不依赖 `hexo`，所有 I/O 通过参数注入
（`existsSync`、`loadYaml`、`createCoverEntry`），是最好测的一层；
`generaters/` 只负责把结果接到 Hexo 上。

`generaters/` 与 `helpers/` 也有单元测试。它们在模块顶层调用
`hexo.extend.*.register(...)`，但 `hexo` 不是全局变量——Hexo 加载脚本时把它作为
函数入参注入。`tests/support/theme_script.js` 复刻了这个加载契约，因此这两层
无需为可测性改造。理由与边界见 [ADR-0002](docs/adr/0002-test-theme-scripts-through-hexo-loader-contract.md)。

`filters/locals.js` 仍无覆盖，改动依赖 `yarn test:smoke`。

## 配图池的来源优先级

三条来源，从高到低，在 `builders/theme_config.js` 与 `helpers/engine.js` 中裁决：

1. `banner_image_server`（`themes/onePiece/_config.yml`）—— 随机图 API，设置后
   完全接管，忽略下面两项
2. `source/_data/banner_images.yml` —— 站点作者维护的 URL 列表，非空即生效
3. `themes/onePiece/_banner_images.yml` —— 主题内置兜底

配图池条目必须是完整 URL 或站内绝对路径。裸文件名按站内路径处理。

## 常用命令

```bash
yarn dev          # 本地开发，localhost:4000
yarn check        # lint + build
yarn test:unit    # 主题 builders、generaters 与 helpers 单测
yarn test:smoke:built # 对已有 public 产物执行浏览器烟测，不重新构建
yarn check:full   # check + unit + smoke
```

## 决策记录

架构决策记在 `docs/adr/`。涉及外部服务、跨层耦合或推翻主题原有设计的改动
必须留 ADR。
