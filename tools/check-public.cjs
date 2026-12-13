'use strict';

const { execFileSync } = require('node:child_process');
const { existsSync } = require('node:fs');
const git = (...args) => execFileSync('git', args, {encoding: 'utf8', maxBuffer: 16 * 1024 * 1024});
const base = process.argv[2] || 'main';
if (!/^[\w./-]+$/.test(base) || base.startsWith('-')) throw Error('Invalid baseline');
const paths = git('diff', '--name-only', '--no-renames', '-z', base, '--').split('\0').filter(Boolean);
const privatePaths = /^(source\/|_config\.yml$|deploy[./]|\.deploy|\.env|\.gitlab-ci|tools\/(deploy-static|verify-site|release)\.|tests\/(unit\/release|smoke\/service-portal)\.|themes\/onePiece\/_banner_images\.yml)/;
const unexpected = paths.filter(file => privatePaths.test(file));
if (unexpected.length || existsSync('source/_data/service_portal.yml')) {
  throw Error('Unexpected site files in public changes: ' + unexpected.join(', '));
}
const patch = git('diff', '--no-renames', '--unified=0', base, '--');
const additions = patch.split('\n').filter(line => line.startsWith('+') && !line.startsWith('+++'));
if (additions.some(line => /https?:\/\/[^/\s]*(?:gitlab|ddnsto|\.myqcloud\.com)|DEPLOY_(?:HOST|SSH_KEY)=|-{5}BEGIN .*PRIVATE KEY-{5}/i.test(line))) {
  throw Error('Review private configuration in public additions');
}
const media = paths.filter(file => /\.(png|jpg|webp|svg|ico|avif)$/i.test(file));
console.log('Public changes checked:', paths.length, 'paths. Review artwork:', media);
