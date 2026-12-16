/* 模型适配层：浏览器、Capacitor App、Node 服务端共用同一份实现。
   不依赖 Node 专有 API，只用 fetch / FormData / Blob / atob / btoa。 */

const DEFAULT_BASES = {
  siliconflow: 'https://api.siliconflow.cn/v1',
  dashscope: 'https://dashscope.aliyuncs.com/api/v1',
  ark: 'https://ark.cn-beijing.volces.com/api/v3',
  gemini: 'https://generativelanguage.googleapis.com',
  openai: 'https://api.openai.com/v1'
};

function trimBase(url, provider) {
  return String(url || DEFAULT_BASES[provider] || '').replace(/\/+$/, '');
}

/**
 * AbortSignal.timeout 在较旧的 Android WebView（Chrome < 103）不存在，
 * App 里会直接报 "AbortSignal.timeout is not a function"。
 * 这里用 AbortController + setTimeout 做等价兜底。
 */
function timeoutSignal(ms) {
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    return AbortSignal.timeout(ms);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => {
    const err = new Error('请求超时');
    err.name = 'TimeoutError';
    controller.abort(err);
  }, ms);
  if (typeof timer.unref === 'function') timer.unref();
  return controller.signal;
}

function bytesToBase64(bytes) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(b64) {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function parseDataURL(url) {
  const m = /^data:([^;,]+)?(;base64)?,(.*)$/s.exec(String(url || ''));
  if (!m) throw new Error('参考图格式无法识别');
  const mime = m[1] || 'image/png';
  const bytes = m[2] ? base64ToBytes(m[3]) : new TextEncoder().encode(decodeURIComponent(m[3]));
  return { mime, bytes };
}

function extFor(mime) {
  if (mime.includes('jpeg') || mime.includes('jpg')) return 'jpg';
  if (mime.includes('webp')) return 'webp';
  return 'png';
}

export async function fetchAsDataURL(url, label = '结果图') {
  let res;
  try {
    res = await fetch(url, { signal: timeoutSignal(120000) });
  } catch (err) {
    throw new Error(`下载${label}失败：${err.message}`);
  }
  if (!res.ok) throw new Error(`下载${label}失败（HTTP ${res.status}）`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  return `data:${res.headers.get('content-type') || 'image/png'};base64,${bytesToBase64(bytes)}`;
}

/** 从各家五花八门的响应里挖图片（URL 或 base64） */
export function collectImages(payload) {
  const found = new Set();
  const add = (url) => {
    if (typeof url !== 'string' || !url) return;
    if (url.startsWith('data:image/') || /^https?:\/\//i.test(url)) found.add(url);
  };

  const walk = (value, depth = 0) => {
    if (!value || typeof value !== 'object' || depth > 6) return;
    if (Array.isArray(value)) {
      for (const item of value) walk(item, depth + 1);
      return;
    }
    const inline = value.inlineData || value.inline_data;
    if (inline?.data) add(`data:${inline.mimeType || inline.mime_type || 'image/png'};base64,${inline.data}`);
    for (const [key, v] of Object.entries(value)) {
      if (typeof v === 'string') {
        const k = key.toLowerCase();
        if (k === 'b64_json' && v.length > 64) add(`data:image/png;base64,${v}`);
        else if (k === 'url' || k === 'image' || k === 'image_url') add(v);
      } else {
        walk(v, depth + 1);
      }
    }
  };

  walk(payload);
  return [...found];
}

async function toDataURLs(list) {
  const out = [];
  for (const item of list) out.push(item.startsWith('data:') ? item : await fetchAsDataURL(item));
  return out;
}

/* ---------------- 各家实现 ---------------- */

async function openaiCompatible({ baseUrl, apiKey, model, prompt, images, ratio }) {
  const base = trimBase(baseUrl, 'openai');
  const size = ratio === '1:1' ? '1024x1024' : '1024x1536';
  const form = new FormData();
  form.append('model', model || 'gpt-image-1');
  form.append('prompt', prompt);
  form.append('n', '1');
  form.append('size', size);
  images.slice(0, 6).forEach((dataUrl, i) => {
    const { mime, bytes } = parseDataURL(dataUrl);
    form.append('image[]', new Blob([bytes], { type: mime }), `ref-${i}.${extFor(mime)}`);
  });

  const res = await fetch(`${base}/images/edits`, {
    method: 'POST',
    headers: { authorization: `Bearer ${apiKey}` },
    body: form,
    signal: timeoutSignal(300000)
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`模型服务返回 ${res.status}：${text.slice(0, 400)}`);

  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`模型服务返回的不是 JSON：${text.slice(0, 200)}`);
  }
  const out = await toDataURLs(collectImages(data));
  if (!out.length) throw new Error('模型没有返回图片，请检查模型名与账号权限');
  return out;
}

async function gemini({ baseUrl, apiKey, model, prompt, images, ratio }) {
  const base = trimBase(baseUrl, 'gemini');
  const name = model || 'gemini-2.5-flash-image';
  const parts = [{ text: `${prompt}\n\n输出画幅比例：${ratio}。` }];
  for (const dataUrl of images.slice(0, 6)) {
    const { mime, bytes } = parseDataURL(dataUrl);
    parts.push({ inline_data: { mime_type: mime, data: bytesToBase64(bytes) } });
  }

  const res = await fetch(`${base}/v1beta/models/${encodeURIComponent(name)}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      contents: [{ role: 'user', parts }],
      generationConfig: { responseModalities: ['IMAGE'] }
    }),
    signal: timeoutSignal(300000)
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Gemini 返回 ${res.status}：${text.slice(0, 400)}`);

  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`Gemini 返回的不是 JSON：${text.slice(0, 200)}`);
  }
  const out = await toDataURLs(collectImages(data));
  if (!out.length) {
    const reason = data.candidates?.[0]?.finishReason || data.error?.message || '没有图片返回';
    throw new Error(`Gemini 没有返回图片：${reason}`);
  }
  return out;
}

async function siliconflow({ baseUrl, apiKey, model, prompt, images, ratio }) {
  const base = trimBase(baseUrl, 'siliconflow');
  const name = model || 'Qwen/Qwen-Image-Edit-2509';
  const multi = /2509|edit-2|multi/i.test(name);

  let text = prompt;
  const body = { model: name, prompt: text, num_inference_steps: 20, seed: Math.floor(Math.random() * 1e6) };
  const refs = images.slice(0, multi ? 3 : 1);
  if (refs[0]) body.image = refs[0];
  if (refs[1]) body.image2 = refs[1];
  if (refs[2]) body.image3 = refs[2];
  if (!/qwen-image-edit/i.test(name)) {
    body.image_size = ratio === '1:1' ? '1024x1024' : ratio === '9:16' ? '720x1280' : '960x1280';
  } else {
    body.prompt = `${prompt}\n画面比例约 ${ratio}。`;
  }

  const res = await fetch(`${base}/images/generations`, {
    method: 'POST',
    headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: timeoutSignal(300000)
  });
  const resText = await res.text();
  if (!res.ok) throw new Error(`硅基流动返回 ${res.status}：${resText.slice(0, 400)}`);

  let data;
  try {
    data = JSON.parse(resText);
  } catch {
    throw new Error(`硅基流动返回的不是 JSON：${resText.slice(0, 200)}`);
  }
  const out = await toDataURLs(collectImages(data));
  if (!out.length) throw new Error('硅基流动没有返回图片，请确认模型支持图片编辑');
  return out;
}

async function dashscope({ baseUrl, apiKey, model, prompt, images, ratio }) {
  const base = trimBase(baseUrl, 'dashscope');
  const name = model || 'qwen-image-edit';
  const content = images.slice(0, 4).map((image) => ({ image }));
  content.push({ text: `${prompt}\n画面比例约 ${ratio}。` });

  const res = await fetch(`${base}/services/aigc/multimodal-generation/generation`, {
    method: 'POST',
    headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      model: name,
      input: { messages: [{ role: 'user', content }] },
      parameters: { prompt_extend: true, watermark: false }
    }),
    signal: timeoutSignal(300000)
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`百炼返回 ${res.status}：${text.slice(0, 400)}`);

  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`百炼返回的不是 JSON：${text.slice(0, 200)}`);
  }
  const out = await toDataURLs(collectImages(data));
  if (!out.length) {
    const reason = data.message || data.code || '没有图片返回';
    throw new Error(`百炼没有返回图片：${reason}`);
  }
  return out;
}

async function ark({ baseUrl, apiKey, model, prompt, images, ratio }) {
  const base = trimBase(baseUrl, 'ark');
  const name = model || 'doubao-seedream-4-0-250828';
  const size = ratio === '1:1' ? '2048x2048' : ratio === '9:16' ? '1440x2560' : '1728x2304';
  const refs = images.slice(0, 4);

  const res = await fetch(`${base}/images/generations`, {
    method: 'POST',
    headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      model: name,
      prompt,
      image: refs.length === 1 ? refs[0] : refs,
      size,
      response_format: 'b64_json',
      sequential_image_generation: 'disabled',
      watermark: true
    }),
    signal: timeoutSignal(300000)
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`火山方舟返回 ${res.status}：${text.slice(0, 400)}`);

  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`火山方舟返回的不是 JSON：${text.slice(0, 200)}`);
  }
  const out = await toDataURLs(collectImages(data));
  if (!out.length) {
    const reason = data.error?.message || '没有图片返回';
    throw new Error(`火山方舟没有返回图片：${reason}`);
  }
  return out;
}

const IMPL = {
  siliconflow,
  dashscope,
  ark,
  gemini,
  openai: openaiCompatible
};

export const PROVIDER_IDS = Object.keys(IMPL);

/** 统一入口：返回 data URL 数组 */
export async function callProvider({ provider, baseUrl, apiKey, model, prompt, images, ratio = '3:4' }) {
  const fn = IMPL[provider];
  if (!fn) throw new Error(`不认识的模型服务：${provider}`);
  if (!apiKey) throw new Error('还没有填写 API Key');
  if (!prompt) throw new Error('提示词是空的');
  if (!images?.length) throw new Error('没有参考图');
  return fn({ baseUrl, apiKey, model, prompt, images, ratio });
}
