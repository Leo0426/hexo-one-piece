'use strict';

const { readFileSync } = require('node:fs');
const { dirname, join, resolve } = require('node:path');
const Module = require('node:module');
const vm = require('node:vm');
const { url_for } = require('hexo-util');

const SCRIPTS_DIR = resolve(__dirname, '../../themes/onePiece/scripts');

/**
 * 按 Hexo 的方式加载一个主题脚本。
 *
 * Hexo 不把脚本当普通模块 require：它读源码，包进
 * `(function(exports, require, module, __filename, __dirname, hexo){...})`
 * 再 runInThisContext，`hexo` 是入参而非全局变量
 * （见 node_modules/hexo/dist/hexo/index.js 的 loadPlugin）。
 * 复刻这个契约，generaters/ 和 helpers/ 就无需为可测性改动生产代码。
 *
 * 与 Hexo 的唯一差异：这里的包装函数不是 async。脚本顶层没有 await，
 * 行为等价，但注册和异常都变成同步的，测试里可以直接断言。
 *
 * @param {string} relativePath 相对 themes/onePiece/scripts 的路径
 * @param {object} hexo 传给脚本的 hexo 实例，通常来自 createHexoStub
 * @param {object} moduleStubs 按 require 字符串替换依赖，用于隔离 hexo-fs 等 I/O
 * @returns {object} 脚本的 module.exports
 */
function loadThemeScript(relativePath, hexo, moduleStubs = {}) {
  const filename = join(SCRIPTS_DIR, relativePath);
  const source = readFileSync(filename, 'utf8');
  const scriptModule = new Module(filename);

  scriptModule.filename = filename;
  scriptModule.paths = Module._nodeModulePaths(filename);

  const req = request => (
    Object.prototype.hasOwnProperty.call(moduleStubs, request)
      ? moduleStubs[request]
      : scriptModule.require(request)
  );
  req.resolve = request => Module._resolveFilename(request, scriptModule);
  req.cache = Module._cache;
  req.extensions = Module._extensions;

  const wrapped = `(function(exports, require, module, __filename, __dirname, hexo){${source}\n});`;
  vm.runInThisContext(wrapped, { filename })(
    scriptModule.exports,
    req,
    scriptModule,
    filename,
    dirname(filename),
    hexo
  );

  return scriptModule.exports;
}

/**
 * 构造一个够用的 hexo 实例，并记录脚本注册了什么。
 *
 * 只实现主题脚本实际用到的表面：extend 的三个 register、config、
 * theme.config、locals、render、model。注册结果放在 `registry` 上供断言。
 */
function createHexoStub(options = {}) {
  const {
    config = {},
    themeConfig = {},
    i18n = null,
    locals = {},
    baseDir = '/repo',
    model = null,
    renderSync = ({ text }) => text
  } = options;

  const registry = {
    helpers: new Map(),
    filters: new Map(),
    generators: new Map()
  };

  const hexo = {
    base_dir: baseDir,
    config: Object.assign({
      url: 'https://heyonepiece.com',
      root: '/'
    }, config),
    theme: {
      config: themeConfig,
      i18n
    },
    locals: {
      get: key => locals[key]
    },
    render: {
      renderSync
    },
    model,
    extend: {
      helper: {
        register(name, fn) {
          registry.helpers.set(name, fn);
        }
      },
      filter: {
        register(name, fn, priority) {
          const registered = registry.filters.get(name) || [];
          registered.push({ fn, priority });
          registry.filters.set(name, registered);
        }
      },
      generator: {
        register(name, fn) {
          registry.generators.set(name, fn);
        }
      }
    },
    registry
  };

  return hexo;
}

/**
 * 构造模板渲染上下文，即 helper 被调用时的 `this`。
 *
 * Hexo 把所有 helper 挂在同一个 locals 对象上，所以 helper 之间能互相调用
 * （`_cover` 调 `this._image_url`，`canonical` 调 `this._permapath`）。
 * 这里保持同样的形状，否则测不出 helper 间的协作。
 */
function createRenderContext(hexo, extras = {}) {
  const context = {
    config: hexo.config,
    theme: hexo.theme.config,
    page: {},
    site: {},
    languages: []
  };

  for (const [name, fn] of hexo.registry.helpers) {
    context[name] = fn.bind(context);
  }

  context.url_for = path => url_for.call(context, path);

  return Object.assign(context, extras);
}

module.exports = {
  SCRIPTS_DIR,
  loadThemeScript,
  createHexoStub,
  createRenderContext
};
