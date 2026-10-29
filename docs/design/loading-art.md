# Loading 远航插画（已弃用设计）

正式 loading 已改用 [字标与路飞方案](loading-wordmark.md)，此文仅保留旧插画来源，以下展示参数不再生效。

使用内置 `image_gen` 生成，原图保留于生成工具的输出目录；项目资源以 JPEG 84 质量导出，尺寸不变。

- 使用位置：loading 全屏背景。
- 项目资源：`themes/onePiece/source/images/loading/sunny-voyage.jpg`。
- 页面标题、加载状态和按钮均由 HTML 渲染，不在图片内。
- 主视觉加载后默认展示至少 3200ms，淡出 650ms；内容就绪后可以点击「进入日志」。`loader.duration` 可调整停留。
- 图片请求迟迟未完成时，内容就绪后最多等待 8 秒；图片失败仍可进入正文。减少动态效果模式直接进入正文。
- 手机使用较浅的图片区域并向页面底色渐隐，以保留船首和船帆。

## 生成提示词

Create a premium cinematic anime background illustration for a One Piece fan blog's full-screen loading experience. Landscape 16:9 composition, high resolution. A beautifully detailed Thousand Sunny ship from One Piece sailing toward the viewer in a three-quarter view, recognizable lion sun figurehead, warm wood hull, large ivory white sails with Straw Hat pirate insignia, red and gold accents, small green trees on deck. The ship occupies the center-right of the composition around 60 percent horizontal, from 20 to 70 percent vertical; the entire vessel and sails must be visible and also fit within a central portrait crop. Sweeping blue ocean, finely painted turquoise swells, intricate soft white sea foam, sunlight sparkling on water, rich deep blue water in the lower third. Distant islands and towering soft white clouds, expansive sky, warm afternoon sunlight from upper left, uplifting feeling of freedom and adventure. Sophisticated hand-painted anime film background quality, precise elegant linework and beautifully shaded volumes, luminous but restrained color grading, believable scale and water, not toy-like, not chibi, not plastic 3D, no neon. Keep bottom 30 percent mostly open dark blue ocean with calm detail so website title text can later be overlaid in HTML; keep upper left relatively airy. A real illustrated scene, not a mockup, not a diagram, no border, no typography or captions, no watermarks, no interface elements.
