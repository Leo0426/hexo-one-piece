const test = require('node:test');
const assert = require('node:assert/strict');
const { resolve } = require('node:path');

const { loadThemeScript, createHexoStub } = require('../support/theme_script');

const SUPPORTED_LANGUAGES = ['en', 'ja', 'zh-CN', 'zh-HK', 'zh-TW'];

function createI18nStub(initial = {}) {
  const store = Object.assign({}, initial);

  return {
    store,
    get: ([lang]) => store[lang],
    set: (lang, value) => {
      store[lang] = value;
    }
  };
}

/**
 * 装载 generaters/config.js 并跑一遍它注册的 before_generate。
 * 返回构建后的 theme.config，也就是这个 generator 的实际产出。
 */
function runBeforeGenerate(options = {}) {
  const {
    data = {},
    themeConfig = {},
    themeConfigOverride,
    existingStyles = [],
    yamlFiles = {},
    i18n = createI18nStub()
  } = options;

  const readPaths = [];
  const hexo = createHexoStub({
    baseDir: '/repo',
    config: { theme_config: themeConfigOverride },
    themeConfig,
    i18n,
    locals: { data }
  });

  loadThemeScript('generaters/config.js', hexo, {
    'hexo-fs': {
      existsSync: filePath => existingStyles.includes(filePath),
      readFileSync: filePath => {
        readPaths.push(filePath);
        return yamlFiles[filePath] !== undefined
          ? yamlFiles[filePath]
          : Object.values(yamlFiles)[0];
      }
    }
  });

  const filters = hexo.registry.filters.get('before_generate');
  assert.equal(filters.length, 1, 'config.js 应当只注册一个 before_generate');
  filters[0].fn();

  return { hexo, themeConfig: hexo.theme.config, readPaths, i18n };
}

test('before_generate 把存在的 styl 解析成绝对路径，缺失的不进 style', () => {
  const { themeConfig } = runBeforeGenerate({
    existingStyles: ['source/_data/iconfont.styl', 'source/_data/colors.styl'],
    data: { banner_images: ['a.jpg'] }
  });

  assert.deepEqual(themeConfig.style, {
    iconfont: resolve('/repo', 'source/_data/iconfont.styl'),
    colors: resolve('/repo', 'source/_data/colors.styl')
  });
});

test('before_generate 优先用站点的 banner_images，不读主题兜底文件', () => {
  const { themeConfig, readPaths } = runBeforeGenerate({
    data: { banner_images: ['https://cos.example.com/a.jpg', 'https://cos.example.com/b.jpg'] }
  });

  assert.deepEqual(themeConfig.banner_images, [
    'https://cos.example.com/a.jpg',
    'https://cos.example.com/b.jpg'
  ]);
  assert.deepEqual(readPaths, [], '站点配图池非空时不应触碰主题兜底文件');
});

test('before_generate 在站点配图池缺失或为空时读主题内置的 _banner_images.yml', () => {
  const fallbackPath = resolve(__dirname, '../../themes/onePiece/_banner_images.yml');
  const yamlFiles = {
    [fallbackPath]: '- https://cos.example.com/fallback-a.jpg\n- https://cos.example.com/fallback-b.jpg\n'
  };

  for (const data of [{}, { banner_images: [] }]) {
    const { themeConfig, readPaths } = runBeforeGenerate({ data, yamlFiles });

    assert.deepEqual(themeConfig.banner_images, [
      'https://cos.example.com/fallback-a.jpg',
      'https://cos.example.com/fallback-b.jpg'
    ]);
    assert.deepEqual(readPaths, [fallbackPath]);
  }
});

test('before_generate 让站点 theme_config 覆盖主题默认值', () => {
  const { themeConfig } = runBeforeGenerate({
    themeConfig: { darkmode: false, statics: '/', quicklink: { timeout: 3000, priority: false } },
    themeConfigOverride: { darkmode: true, quicklink: { priority: true } },
    data: { banner_images: ['a.jpg'] }
  });

  assert.equal(themeConfig.darkmode, true);
  assert.equal(themeConfig.statics, '/');
  // 深合并：只被覆盖的键变化，同级其余键保留。
  assert.deepEqual(themeConfig.quicklink, { timeout: 3000, priority: true });
});

test('before_generate 只合并受支持语言的翻译覆盖', () => {
  const i18n = createI18nStub({
    'zh-CN': { name: '简体中文', title: '默认标题' },
    en: { name: 'English' },
    ko: { name: '한국어' }
  });

  runBeforeGenerate({
    data: {
      banner_images: ['a.jpg'],
      languages: {
        'zh-CN': { title: '站点标题' },
        ko: { title: '무시됨' }
      }
    },
    i18n
  });

  assert.deepEqual(i18n.store['zh-CN'], { name: '简体中文', title: '站点标题' });
  assert.deepEqual(i18n.store.en, { name: 'English' });
  assert.deepEqual(i18n.store.ko, { name: '한국어' }, 'ko 不在支持列表里，不应被覆盖');
  assert.deepEqual(
    SUPPORTED_LANGUAGES.filter(lang => lang in i18n.store),
    ['en', 'zh-CN'],
    '未提供翻译的语言不应被凭空创建'
  );
});

test('before_generate 在站点没有 languages 数据时不碰 i18n', () => {
  const i18n = createI18nStub({ en: { name: 'English' } });

  runBeforeGenerate({ data: { banner_images: ['a.jpg'] }, i18n });

  assert.deepEqual(i18n.store, { en: { name: 'English' } });
});
