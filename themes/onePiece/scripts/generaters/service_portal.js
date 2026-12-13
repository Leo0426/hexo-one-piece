'use strict';

const fs = require('hexo-fs');
const { dirname, resolve } = require('node:path');

hexo.extend.generator.register('service_portal', function(locals) {
  if (!locals.data.service_portal) return [];
  for (const service of locals.data.service_portal.services) {
    const url = new URL(service.url);
    if (url.protocol !== 'https:' || url.username || url.password) {
      throw new Error(`Invalid public HTTPS URL for service: ${service.name}`);
    }
  }

  const adapterDir = dirname(require.resolve('keycloak-js'));

  return [
    {
      path: 'services/index.html',
      layout: ['service_portal'],
      data: { comment: false, path: 'services/index.html', cover: 'images/loading/sunny-voyage.jpg' }
    },
    ...['keycloak.js', 'deprecations.js', 'keycloak-dpop.js'].map(file => ({
      path: `js/service-portal/${file}`,
      data: () => fs.createReadStream(resolve(adapterDir, file))
    })),
    {
      path: 'js/service-portal/LICENSE.keycloak-js.txt',
      data: () => fs.createReadStream(resolve(adapterDir, '../LICENSE.txt'))
    }
  ];
});
