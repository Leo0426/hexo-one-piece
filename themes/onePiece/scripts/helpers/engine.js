'use strict';

const { htmlTag, url_for } = require('hexo-util');
const crypto = require('crypto');
const { isExternalUrl } = require('../utils/url');

const randomBG = function(count = 1, banner_image_server = null, banner_images = []) {
  if (banner_image_server) {
    if(count && count > 1) {
      var arr = new Array(count);
      for(var serverIndex = 0; serverIndex < arr.length; serverIndex++){
        arr[serverIndex] = banner_image_server + '?' + Math.floor(Math.random() * 999999)
      }

      return arr;
    }

    return banner_image_server + '?' + Math.floor(Math.random() * 999999)
  }

  // 配图池条目要么是完整 URL，要么是站内绝对路径。裸文件名按站内路径处理。
  var parseImage = function(img) {
    return img.startsWith('/') || img.startsWith('//') || img.startsWith('http')
      ? img
      : '/' + img
  }

  if(count && count > 1) {
    var shuffled = banner_images.slice(0), cursor = banner_images.length, min = cursor - count, temp, index;
    while (cursor-- > min) {
      index = Math.floor((cursor + 1) * Math.random());
      temp = shuffled[index];
      shuffled[index] = shuffled[cursor];
      shuffled[cursor] = temp;
    }

    return shuffled.slice(min).map(parseImage);
  }

  return parseImage(banner_images[Math.floor(Math.random() * banner_images.length)])
}

hexo.extend.helper.register('_url', function(path, text, options = {}) {
  if(!path)
    return

  const { config } = this;
  const isExternal = isExternalUrl(path, config.url);

  const theme = hexo.theme.config;
  let exturl = '';
  let tag = 'a';
  let attrs = { href: url_for.call(this, path) };

  // If `exturl` enabled, set spanned links only on external links.
  if (theme.exturl && isExternal) {
    tag = 'span';
    exturl = 'exturl';
    const encoded = Buffer.from(path).toString('base64');
    attrs = {
      class     : exturl,
      'data-url': encoded
    };
  }

  for (let key in options) {

    /**
     * If option have `class` attribute, add it to
     * 'exturl' class if `exturl` option enabled.
     */
    if (exturl !== '' && key === 'class') {
      attrs[key] += ' ' + options[key];
    } else {
      attrs[key] = options[key];
    }
  }

  if (attrs.class && Array.isArray(attrs.class)) {
    attrs.class = attrs.class.join(' ');
  }

  // If it's external link, rewrite attributes.
  if (isExternal) {
    attrs.external = null;

    if (!theme.exturl) {
      // Only for simple link need to rewrite/add attributes.
      attrs.rel = 'noopener';
      attrs.target = '_blank';
    } else {
      // Remove rel attributes for `exturl` in main menu.
      attrs.rel = null;
    }
  }

  return htmlTag(tag, attrs, decodeURI(text), false);
});

hexo.extend.helper.register('_image_url', function(img, path = '') {
  const { statics } = hexo.theme.config;
  const { post_asset_folder } = hexo.config;

  if (img.startsWith('//') || img.startsWith('http')) {
    return img
  } else {
    return url_for.call(this, statics + (post_asset_folder ? path : '') + img)
  }
})

hexo.extend.helper.register('_cover', function(item, num) {
  const { banner_image_server, banner_images } = hexo.theme.config;

  if(item.cover) {
    return this._image_url(item.cover, item.path)
  } else if (item.photos && item.photos.length > 0) {
    return this._image_url(item.photos[0], item.path)
  } else {
    return randomBG(num || 1, banner_image_server, banner_images);
  }

})

hexo.extend.helper.register('_md5', function(path) {
  let str = url_for.call(this, path);
  str.replace('index.html', '');
  return crypto.createHash('md5').update(str).digest('hex');
});

hexo.extend.helper.register('_permapath', function(str) {
  // https://support.google.com/webmasters/answer/139066
  const { permalink } = hexo.config;
  let url = str.replace(/index\.html$/, '');
  if (!permalink.endsWith('.html')) {
    url = url.replace(/\.html$/, '');
  }
  return url;
});

hexo.extend.helper.register('canonical', function() {
  return `<link rel="canonical" href="${this._permapath(this.url)}">`;
});

/**
 * Get page path given a certain language tag
 */
hexo.extend.helper.register('i18n_path', function(language) {
  const { path, lang } = this.page;
  const base = path.startsWith(lang) ? path.slice(lang.length + 1) : path;
  return url_for.call(this, `${this.languages.indexOf(language) === 0 ? '' : '/' + language}/${base}`);
});

/**
 * Get the language name
 */
hexo.extend.helper.register('language_name', function(language) {
  const name = hexo.theme.i18n.__(language)('name');
  return name === 'name' ? language : name;
});
