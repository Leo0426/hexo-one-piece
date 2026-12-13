# ADR-0002：用 Hexo 的脚本加载契约测 generaters 与 helpers

- 日期：2026-08-06
- 状态：已接受

## 背景

`themes/onePiece/scripts/` 下四层里，只有 `builders/`（291 行）有单元测试；
`generaters/`、`helpers/`、`filters/` 约 900 行零覆盖。

零覆盖有过实际代价：`generaters/images.js` 是一段每次构建都空转、从未产出任何
文件的死代码，直到 2026-08-06 的项目审计才被发现。同一轮
里改 `parseImage`、删新浪图床分支，也只能靠比对构建产物和手动开浏览器兜底。

补测试的障碍是这些脚本看起来「不可测」：它们在模块顶层就调用
`hexo.extend.helper.register(...)`，而 `hexo` 是个凭空出现的标识符。
`CONTEXT.md` 因此把 `builders/` 记为「唯一可测层」。

## 决策

**不为可测性重构 `generaters/` 与 `helpers/`，而是在测试侧复刻 Hexo 的加载契约。**

前提被推翻了：`hexo` 不是全局变量。Hexo 的 `loadPlugin`
（`node_modules/hexo/dist/hexo/index.js`）读取脚本源码后把它包进

```js
(async function(exports, require, module, __filename, __dirname, hexo){ ... })
```

再 `vm.runInThisContext` 执行——`hexo` 是**函数入参**。也就是说依赖注入本来就
存在，只是由 Hexo 而不是由 `require` 提供。

`tests/support/theme_script.js` 复刻这个包装：

- `loadThemeScript(path, hexo, moduleStubs)` —— 按同样的方式加载脚本，把测试
  构造的 hexo 传进去；`moduleStubs` 按 `require` 字符串替换 `hexo-fs` 等 I/O 依赖
- `createHexoStub()` —— 记录脚本注册了哪些 helper / filter / generator
- `createRenderContext()` —— 还原模板渲染时的 `this`，让 helper 之间的互相调用
  （`_cover` → `this._image_url`）能被测到

`tests/support/warehouse.js` 提供 Warehouse Query 的最小替身。

与 Hexo 的唯一差异：包装函数不是 `async`。主题脚本顶层没有 `await`，行为等价，
但注册和异常变成同步的，测试可以直接断言。

## 理由

考虑过的替代方案是把纯逻辑抽到 `builders/`，让 `generaters/` 只剩注册。否决原因：

1. **顺序错了。** 那是一次覆盖率为零的重构，风险恰恰是这次要消除的东西。
   先有测试，再谈重构。
2. **测不到真正出问题的地方。** 死代码、模块拼接顺序、注册与否，都是「脚本被
   Hexo 加载时做了什么」，抽走纯函数后这部分依然没人看着。
3. **契约是稳定的。** loadPlugin 的包装形状是 Hexo 的插件加载约定，不是内部实现
   细节；主题脚本本来就依赖它才能运行。

## 后果

- `builders/` 不再是唯一可测层。`CONTEXT.md` 已同步。
- 新增业务判断**仍然优先放 `builders/`**——纯函数比脚手架好测。这条决策只是
  让「已经在 generaters/helpers 里的代码」不再无法验证，不是鼓励往那里写逻辑。
- 测试依赖 Hexo 的 loadPlugin 包装形状。升级 Hexo 大版本时，若
  `tests/support/theme_script.js` 整体失败，先去核对 loadPlugin 是否改了包装。
- `filters/` 仍未用这套脚手架覆盖：`filters/post.js` 的纯逻辑已经导出并有测试，
  `filters/locals.js` 尚无覆盖。

## 2026-12-13 补充

`filters/locals.js` 已通过同一加载契约覆盖语言回退、归档月份和分类标题。
