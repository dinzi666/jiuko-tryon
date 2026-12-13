#!/usr/bin/env node
/**
 * 用 GitHub REST API 上传项目并触发 Android 构建，不需要 git。
 *
 * 用法：
 *   GITHUB_TOKEN=github_pat_xxx node tools/upload-github.mjs <owner>/<repo>
 *   GITHUB_TOKEN=github_pat_xxx node tools/upload-github.mjs <owner>/<repo> --create
 *   node tools/upload-github.mjs --dry-run
 *
 * token 权限（细粒度，仅该仓库）：
 *   Contents: Read and write
 *   Actions:  Read and write
 *   Workflows: Read and write
 * 若要 --create 建仓库，再加 Administration: Read and write。
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const API = 'https://api.github.com';
const ROOT = path.resolve(import.meta.dirname, '..');
const SKIP = new Set(['node_modules', '.git', '.shots', '.gradle', 'build']);
const SKIP_FILES = [/\.zip$/, /\.apk$/, /\.aab$/];

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const create = args.includes('--create');
const repoArg = args.find((a) => a.includes('/') && !a.startsWith('--'));
const token = process.env.GITHUB_TOKEN;

if (!dryRun && (!token || !repoArg)) {
  console.error('用法：GITHUB_TOKEN=xxx node tools/upload-github.mjs <owner>/<repo> [--create]');
  process.exit(1);
}

function rel(p) {
  return path.relative(ROOT, p).split(path.sep).join('/');
}

async function collect(dir) {
  const out = [];
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (SKIP.has(entry.name)) continue;
      if (rel(full).startsWith('android/app/src/main/assets/public')) {
        // cap sync 会重新生成，但保留也无妨；跳过大文件副本以加快上传
      }
      out.push(...(await collect(full)));
    } else if (entry.isFile()) {
      if (SKIP_FILES.some((re) => re.test(entry.name))) continue;
      out.push(full);
    }
  }
  return out;
}

async function api(method, url, body) {
  const res = await fetch(url.startsWith('http') ? url : `${API}${url}`, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      accept: 'application/vnd.github+json',
      'content-type': 'application/json',
      'x-github-api-version': '2022-11-28',
      'user-agent': 'jiuko-tryon-deployer'
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const msg = typeof data === 'object' ? data.message : String(data).slice(0, 300);
    throw new Error(`${method} ${url} -> ${res.status} ${msg || ''}`);
  }
  return data;
}

async function pool(items, limit, fn) {
  let index = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (index < items.length) {
      const i = index;
      index += 1;
      await fn(items[i], i);
    }
  });
  await Promise.all(workers);
}

async function main() {
  const files = (await collect(ROOT)).sort();
  const totalBytes = (await Promise.all(files.map(async (f) => (await fs.stat(f)).size))).reduce((a, b) => a + b, 0);

  console.log(`文件 ${files.length} 个，共 ${(totalBytes / 1024 / 1024).toFixed(2)} MB`);
  if (dryRun) {
    for (const f of files.slice(0, 12)) console.log('  ' + rel(f));
    console.log('  …（其余省略）');
    return;
  }

  const [owner, name] = repoArg.split('/');
  const me = await api('GET', '/user');
  console.log(`已用 token 登录：${me.login}`);

  let repoExists = true;
  try {
    await api('GET', `/repos/${owner}/${name}`);
  } catch (err) {
    if (err.message.includes('404')) repoExists = false;
    else throw err;
  }

  if (!repoExists) {
    if (!create) {
      throw new Error(`仓库 ${owner}/${name} 不存在；加 --create 让我建（需要 Administration 权限）`);
    }
    await api('POST', owner === me.login ? '/user/repos' : `/orgs/${owner}/repos`, {
      name,
      private: true,
      auto_init: false,
      description: '久子的穿搭风 — 私人衣橱试穿'
    });
    console.log(`已创建仓库 ${owner}/${name}`);
  }

  console.log('上传中…');
  const blobs = new Array(files.length);
  await pool(files, 6, async (file, i) => {
    const content = await fs.readFile(file);
    const sha = await api('POST', `/repos/${owner}/${name}/git/blobs`, {
      content: content.toString('base64'),
      encoding: 'base64'
    });
    blobs[i] = { path: rel(file), mode: '100644', type: 'blob', sha: sha.sha };
    if ((i + 1) % 40 === 0) console.log(`  ${i + 1}/${files.length}`);
  });

  const tree = await api('POST', `/repos/${owner}/${name}/git/trees`, { tree: blobs });

  let parents = [];
  try {
    const head = await api('GET', `/repos/${owner}/${name}/git/ref/heads/main`);
    parents = [head.object.sha];
  } catch {
    /* 空仓库 */
  }

  const commit = await api('POST', `/repos/${owner}/${name}/git/commits`, {
    message: '久子的穿搭风 v0.3：Android 壳 + 原生相册保存',
    tree: tree.sha,
    parents
  });

  if (parents.length) {
    await api('PATCH', `/repos/${owner}/${name}/git/refs/heads/main`, { sha: commit.sha, force: true });
  } else {
    await api('POST', `/repos/${owner}/${name}/git/refs`, { ref: 'refs/heads/main', sha: commit.sha });
  }
  console.log(`已提交：${commit.sha.slice(0, 7)}`);

  await api('POST', `/repos/${owner}/${name}/actions/workflows/build-android.yml/dispatches`, { ref: 'main' });
  console.log('已触发构建，等待结果…');

  let run = null;
  for (let i = 0; i < 90; i += 1) {
    await new Promise((r) => setTimeout(r, 10000));
    const runs = await api('GET', `/repos/${owner}/${name}/actions/runs?per_page=5`);
    run = runs.workflow_runs?.find((r) => r.path.endsWith('build-android.yml'));
    if (run) {
      console.log(`  第 ${i + 1} 次检查：${run.status}${run.conclusion ? ' / ' + run.conclusion : ''}`);
      if (run.status === 'completed') break;
    }
  }

  if (!run) throw new Error('没找到构建运行');
  console.log(`运行地址：${run.html_url}`);
  if (run.conclusion !== 'success') {
    console.error(`构建失败：${run.conclusion}`);
    console.error('把日志发我，我改构建配置。');
    process.exit(2);
  }

  const artifacts = await api('GET', `/repos/${owner}/${name}/actions/runs/${run.id}/artifacts`);
  const apkArtifact = artifacts.artifacts?.find((a) => a.name.includes('apk'));
  if (!apkArtifact) throw new Error('构建成功但没找到 APK 产物');

  const dl = `https://api.github.com/repos/${owner}/${name}/actions/artifacts/${apkArtifact.id}/zip`;
  const res = await fetch(dl, {
    headers: {
      authorization: `Bearer ${token}`,
      'user-agent': 'jiuko-tryon-deployer'
    },
    redirect: 'manual'
  });
  const location = res.headers.get('location');
  if (!location) throw new Error(`下载产物失败：HTTP ${res.status}`);

  const zipRes = await fetch(location);
  const buf = Buffer.from(await zipRes.arrayBuffer());
  const outFile = path.join(ROOT, '..', 'jiuko-tryon-apk.zip');
  await fs.writeFile(outFile, buf);
  console.log(`APK 包已下载：${outFile}（${(buf.length / 1024 / 1024).toFixed(1)} MB）`);
  console.log('解压后得到 app-debug.apk，传到手机安装即可。');
}

main().catch((err) => {
  console.error('\n失败：', err.message);
  process.exit(1);
});
