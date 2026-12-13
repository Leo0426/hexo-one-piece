'use strict';

const { isExternalUrl } = require('../utils/url');

function transformPostContent(content, siteUrl) {
  return content
    .replace(/(<img\b(?![^>]*\bloading=)[^>]*) src=/img, '$1 loading="lazy" src=')
    .replace(/<a[^>]* href="([^"]+)"[^>]*>([^<]*)<\/a>/img, (match, href, html) => {
      if (!href) {
        return match;
      }

      if (!isExternalUrl(href, siteUrl)) {
        return match;
      }

      return `<a class="exturl" href="${href}" rel="noopener external nofollow noreferrer" target="_blank">${html}</a>`;
    });
}

if (typeof hexo !== 'undefined' && hexo.extend && hexo.extend.filter) {
  hexo.extend.filter.register('after_post_render', data => {
    const { config } = hexo;
    data.content = transformPostContent(data.content, config.url);
  }, 0);
}

module.exports = {
  transformPostContent
};
