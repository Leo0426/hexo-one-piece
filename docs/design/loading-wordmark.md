# Loading：Hey One Piece 与路飞

用户确认采用字标原型 C。正式主题使用素色昼夜背景、渐入字标、柔和掠光、细加载线，以及右侧小路飞。原型切换栏不进入正式页面。

- 路飞加载时按 3.2 秒周期自动扶帽、抬头、挥手，动作不延长加载停留；悬停或键盘焦点时抬头；点击、触屏、Enter / Space 触发挥手和「一起出发！」。
- `DOMContentLoaded` 触发页面初始化。首屏 loading 从主题运行时启动起至少展示 800ms（`loader.duration`），让字标与路飞有短暂的展示；初始化已超过该时长时直接退出。角色互动不延长等待，不设置「跳过」按钮。
- 路飞是装饰图，不参与页面就绪判断。图片慢加载或一直不返回均不阻塞阅读；失败时隐藏角色，迟到的图片不会重新打开 loading。正文图片继续按各自的加载策略显示。
- 放行时立即恢复正文交互，遮罩仅保留 350ms 淡出且不拦截点击。退场清理角色互动；减少动态效果模式直接隐藏遮罩。
- 切走或切回标签页不重播 loading，不重新禁用正文。`loader.switch` 已移除；`loader.start` 控制是否显示首屏 loading，减少动态效果模式跳过最短展示时间。
- PJAX 请求发出时显示加载线与状态提示，收到页面后由新正文替换，不复制交互角色，也不添加固定等待。
- 首屏初始化期间正文设为 inert，放行时恢复，防止键盘误入背景页面。

## 素材

原始透明三姿态 PNG 与生成提示词保留在 `themes/onePiece/prototypes/loading/assets/`。正式资源为 `themes/onePiece/source/images/loading/luffy-poses.png`，384×256，约 113 KiB，保留透明通道。按桌面 60×120px、手机 54×108px 显示，无新增运行时依赖。

导出命令（仅缩小尺寸）：

```bash
sips -Z 384 themes/onePiece/prototypes/loading/assets/luffy-poses.png --out themes/onePiece/source/images/loading/luffy-poses.png
```

原型保留供设计参考，不参与 Hexo 构建。旧远航插画不再由 loading 请求。
