'use strict';

function buildStyleConfig(options) {
  const {
    baseDir,
    existsSync,
    resolvePath,
    styleNames = ['iconfont', 'colors', 'custom']
  } = options;

  return styleNames.reduce((styleConfig, styleName) => {
    const relativePath = `source/_data/${styleName}.styl`;
    if (existsSync(relativePath)) {
      styleConfig[styleName] = resolvePath(baseDir, relativePath);
    }
    return styleConfig;
  }, {});
}

// 站点作者的 source/_data/banner_images.yml 优先；缺失或为空时回落到
// 主题内置的 themes/onePiece/_banner_images.yml。
function buildBannerImageList(options) {
  const {
    dataBannerImages,
    fallbackPath,
    loadYaml
  } = options;

  if (Array.isArray(dataBannerImages) && dataBannerImages.length > 0) {
    return dataBannerImages;
  }

  return loadYaml(fallbackPath);
}

function normalizeThemeConfig(options) {
  const {
    themeConfig,
    themeConfigOverride,
    merge,
    styleConfig,
    bannerImages
  } = options;

  const mergedThemeConfig = themeConfigOverride
    ? merge(themeConfig, themeConfigOverride)
    : merge({}, themeConfig);

  return merge(mergedThemeConfig, {
    style: styleConfig,
    banner_images: bannerImages
  });
}

module.exports = {
  buildStyleConfig,
  buildBannerImageList,
  normalizeThemeConfig
};
