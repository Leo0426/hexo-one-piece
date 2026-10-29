# ADR-0001：兼容带 Referer 校验的外部图床

- 日期：2026-08-06
- 状态：已接受

## 背景

主题原先沿用新浪图床，并在多个模板里设置 `no-referrer`。当站点切换到要求
Referer 白名单的自建图床时，浏览器不发送 Referer 会导致图片返回 403。

## 决策

在 `head.njk` 中统一设置 `strict-origin-when-cross-origin`，删除正文模板中的
重复声明。跨域请求仅发送来源 origin，不发送文章路径。配图池不再把裸文件名
拼接到新浪图床；条目使用完整 URL 或站内绝对路径。

GitHub 分支的默认配图继续使用仓库内的 `source/images/onepiece/`，不依赖个人
图床。站点可以在 `source/_data/banner_images.yml` 中配置自己的图片地址，或用
`banner_image_server` 指定随机图 API；缺省时使用主题的 `_banner_images.yml`。

## 影响与验证

若接入带 Referer 校验的图床，应将实际访问的站点来源加入其白名单。不要仅以
地址栏直接打开图片作为校验依据，因为直接访问不带 Referer。应在站点页面中
检查图片请求的状态和 Referer，必要时用 `curl -e` 携带实际站点来源验证。

个人站点的存储桶地址、白名单和部署环境配置保留在 `origin/leo-personal-env`。
