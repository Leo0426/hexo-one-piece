'use strict';

const panels = new Set(['voice', 'news', 'downloads', 'plane', 'spanleaf', 'subflow', 'maoxuan', 'neural', 'account']);

function invalid(field) {
  throw new Error('Invalid service_portal.' + field);
}

function httpsUrl(value, field) {
  if (typeof value !== 'string' || !/^https:\/\//i.test(value) || /[\s\\]/.test(value)) invalid(field);
  let url;
  try {
    url = new URL(value);
  } catch {
    invalid(field);
  }
  if (url.username || url.password) invalid(field);
  return url;
}

function validatePortal(portal) {
  const server = httpsUrl(portal.server, 'server');
  if (server.search || server.hash) invalid('server');
  for (const field of ['realm', 'client_id']) {
    if (typeof portal[field] !== 'string' || !/^[\w-][\w.-]*$/.test(portal[field])) invalid(field);
  }
  if (!Array.isArray(portal.services) || !portal.services.length) invalid('services');
  const names = new Set();
  const links = new Set();
  portal.services.forEach((service, i) => {
    const key = 'services[' + i + ']';
    if (typeof service?.name !== 'string') invalid(key + '.name');
    const name = service.name.trim().toLowerCase();
    if (!name || names.has(name)) invalid(key + '.name');
    const link = httpsUrl(service.url, key + '.url').href;
    if (links.has(link)) invalid(key + '.url');
    if (!panels.has(service.panel)) invalid(key + '.panel');
    names.add(name);
    links.add(link);
  });
}

module.exports = { validatePortal };
