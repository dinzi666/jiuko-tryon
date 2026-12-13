/* 用假上游验证 5 家服务的请求格式与响应解析（不需要真实 Key）。 */
import http from 'node:http';

const PNG_B64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const PNG = `data:image/png;base64,${PNG_B64}`;
const APP = 'http://127.0.0.1:8787';
const UP = 'http://127.0.0.1:9911';

const records = [];

const upstream = http.createServer((req, res) => {
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => {
    const body = Buffer.concat(chunks);
    records.push({ url: req.url, type: req.headers['content-type'] || '', body: body.toString('utf8') });

    if (req.url.startsWith('/img/')) {
      res.writeHead(200, { 'content-type': 'image/png' });
      res.end(Buffer.from(PNG_B64, 'base64'));
      return;
    }

    const send = (obj) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify(obj));
    };

    if (req.url === '/v1/images/generations') {
      send({ images: [{ url: `${UP}/img/sf.png` }] });
    } else if (req.url === '/api/v1/services/aigc/multimodal-generation/generation') {
      send({ output: { choices: [{ message: { content: [{ image: `${UP}/img/ds.png` }] } }] } });
    } else if (req.url === '/api/v3/images/generations') {
      send({ data: [{ b64_json: PNG_B64 }] });
    } else if (req.url === '/v1/images/edits') {
      send({ data: [{ b64_json: PNG_B64 }] });
    } else if (req.url.includes(':generateContent')) {
      send({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: PNG_B64 } }] } }] });
    } else {
      res.writeHead(404);
      res.end();
    }
  });
});

await new Promise((r) => upstream.listen(9911, '127.0.0.1', r));

const image = PNG;
const results = [];

async function call(provider, baseUrl, model) {
  const res = await fetch(`${APP}/api/generate`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      provider,
      baseUrl,
      apiKey: 'test-key',
      model,
      prompt: '把参考图1的人穿上参考图2的衣服，场景居家，竖构图',
      images: [image, image],
      ratio: '3:4'
    })
  });
  const data = await res.json();
  const last =
    [...records].reverse().find((r) => r.type.includes('json') || r.type.includes('multipart')) || records.at(-1);
  results.push({ provider, status: res.status, images: data.images?.length || 0, error: data.error, req: last });
}

await call('siliconflow', `${UP}/v1`, 'Qwen/Qwen-Image-Edit-2509');
await call('dashscope', `${UP}/api/v1`, 'qwen-image-edit');
await call('ark', `${UP}/api/v3`, 'doubao-seedream-4-0-250828');
await call('gemini', UP, 'gemini-2.5-flash-image');
await call('openai', `${UP}/v1`, 'gpt-image-1');

let fail = 0;
for (const r of results) {
  const checks = [];
  if (r.status !== 200) checks.push(`HTTP ${r.status}: ${r.error}`);
  if (!r.images) checks.push('没有返回图片');

  if (r.provider === 'siliconflow') {
    const body = JSON.parse(r.req.body);
    if (!body.image?.startsWith('data:image')) checks.push('image 不是 data URL');
    if (!body.image2) checks.push('没有 image2');
    if (body.model !== 'Qwen/Qwen-Image-Edit-2509') checks.push('model 不对');
  }
  if (r.provider === 'dashscope') {
    const body = JSON.parse(r.req.body);
    const content = body.input?.messages?.[0]?.content || [];
    if (!content.some((c) => c.image)) checks.push('content 里没有 image');
    if (!content.some((c) => c.text)) checks.push('content 里没有 text');
    if (!r.req.url.includes('/services/aigc/multimodal-generation/generation')) checks.push('路径不对');
  }
  if (r.provider === 'ark') {
    const body = JSON.parse(r.req.body);
    if (!Array.isArray(body.image)) checks.push('image 不是数组');
    if (body.response_format !== 'b64_json') checks.push('没有要 b64_json');
    if (body.size !== '1728x2304') checks.push('3:4 尺寸不对：' + body.size);
  }
  if (r.provider === 'gemini') {
    const body = JSON.parse(r.req.body);
    const parts = body.contents?.[0]?.parts || [];
    if (parts.filter((p) => p.inline_data).length !== 2) checks.push('参考图数量不对');
  }
  if (r.provider === 'openai') {
    if (!r.req.type.includes('multipart/form-data')) checks.push('不是 multipart');
    if (!r.req.body.includes('image[]')) checks.push('没有 image[] 字段');
  }

  const ok = checks.length === 0;
  if (!ok) fail += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${r.provider.padEnd(12)} ${r.req.url.padEnd(58)} 图片 ${r.images}`);
  for (const c of checks) console.log(`      - ${c}`);
}

upstream.close();
console.log(fail ? `\n${fail} 个服务失败` : '\n全部通过');
process.exit(fail ? 1 : 0);
