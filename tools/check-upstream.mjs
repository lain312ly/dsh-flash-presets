#!/usr/bin/env node
// 检查上游 LarryE135/dsh-flash-presets 是否发布了新版本。
//
// 只读、无需网络权限以外的凭据：用 git ls-remote 拿上游 tag，和本地 package.json 的
// 基础版本比对（本地版形如 0.3.5-local.1，基础版本是 0.3.5）。
//
// 退出码：0 = 已是最新；1 = 上游有新版本；2 = 检查失败。
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const localBase = pkg.version.split('-')[0];

const upstream = (() => {
  try {
    return execFileSync('git', ['config', '--get', 'remote.upstream.url'], { cwd: root, encoding: 'utf8' }).trim()
      || 'https://github.com/LarryE135/dsh-flash-presets.git';
  } catch { return 'https://github.com/LarryE135/dsh-flash-presets.git'; }
})();

const cmp = (a, b) => {
  const pa = a.replace(/^v/, '').split('.').map(Number);
  const pb = b.replace(/^v/, '').split('.').map(Number);
  for (let i = 0; i < 3; i += 1) if (pa[i] !== pb[i]) return pa[i] - pb[i];
  return 0;
};

try {
  const raw = execFileSync('git', ['ls-remote', '--tags', upstream], { encoding: 'utf8' });
  const tags = [...new Set(raw.split('\n')
    .filter((l) => l.includes('refs/tags/') && !l.includes('^{}'))
    .map((l) => l.split('refs/tags/')[1])
    .filter((t) => /^v?\d+\.\d+\.\d+$/.test(t)))].sort(cmp);
  const latest = tags.at(-1) ?? null;
  const behind = latest ? cmp(latest, localBase) > 0 : false;
  console.log(JSON.stringify({
    upstream, localVersion: pkg.version, localBase, latestUpstreamTag: latest, upstreamNewer: behind,
    note: behind ? '上游有新版本：先 unshallow 再评估合并' : '已是最新',
  }, null, 1));
  process.exit(behind ? 1 : 0);
} catch (error) {
  console.error('检查失败：' + (error?.message ?? error));
  process.exit(2);
}
