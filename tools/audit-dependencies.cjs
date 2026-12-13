'use strict';

const { readFileSync } = require('node:fs');
const { parse } = require('@yarnpkg/lockfile');
const { satisfies } = require('semver');

// Submit public registry coordinates only. Include optional platform packages.
const lock = parse(readFileSync('yarn.lock', 'utf8'));
if (lock.type !== 'success') throw Error('Invalid lockfile');
const packages = new Map();
for (const [pattern, entry] of Object.entries(lock.object)) {
  if (/^[^@]+@file:packages\//.test(pattern)) continue;
  const url = new URL(entry.resolved);
  if (!['registry.npmjs.org', 'registry.yarnpkg.com'].includes(url.hostname)) {
    throw Error('Review non-registry source before auditing');
  }
  const name = decodeURIComponent(url.pathname.split('/-/')[0].slice(1));
  if (!packages.has(name)) packages.set(name, new Set());
  packages.get(name).add(entry.version);
}

async function audit() {
  const response = await fetch('https://registry.npmjs.org/-/npm/v1/security/advisories/bulk', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(Object.fromEntries(packages), (_, value) => value instanceof Set ? [...value] : value),
    signal: AbortSignal.timeout(30000)
  });
  if (!response.ok) throw Error('npm advisory lookup failed: ' + response.status);
  const findings = new Set();
  for (const [name, advisories] of Object.entries(await response.json())) {
    for (const item of advisories) {
      for (const version of packages.get(name)) {
        if (satisfies(version, item.vulnerable_versions)) {
          findings.add(item.url);
          console.log(name, version, item.severity, item.url);
          if (['critical', 'high'].includes(item.severity)) process.exitCode = 1;
        }
      }
    }
  }
  console.log(packages.size, 'public packages checked,', findings.size, 'distinct advisories');
}
audit().catch(error => { console.error(error); process.exitCode = 1; });
