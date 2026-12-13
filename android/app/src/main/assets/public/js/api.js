const CONFIG_KEY = 'jiuko.config.v1';

import { callProvider } from './providers.js';
import { isNative } from './native.js';

export const PROVIDERS = {
  mock: {
    label: '模拟生成（本地演示）',
    short: '模拟',
    hint: '不调用任何模型，用本地排版合成一张示意图，用来看清流程和界面。',
    defaultBase: '',
    defaultModel: '',
    models: [],
    direct: true,
    price: '免费'
  },
  siliconflow: {
    label: '硅基流动 · Qwen-Image-Edit',
    short: '硅基流动',
    hint: '国内可直连，按张计费，多图编辑要用 2509 版；最多 3 张参考图。',
    defaultBase: 'https://api.siliconflow.cn/v1',
    defaultModel: 'Qwen/Qwen-Image-Edit-2509',
    models: ['Qwen/Qwen-Image-Edit-2509', 'Qwen/Qwen-Image-Edit'],
    direct: true,
    price: '约 ¥0.30 / 张'
  },
  dashscope: {
    label: '阿里云百炼 · Qwen-Image-Edit',
    short: '百炼',
    hint: '国内可直连，模型名以百炼控制台为准；多图输入按顺序作为参考图。',
    defaultBase: 'https://dashscope.aliyuncs.com/api/v1',
    defaultModel: 'qwen-image-edit',
    models: ['qwen-image-edit', 'qwen-image-edit-2509'],
    direct: true,
    price: '以控制台价目为准'
  },
  ark: {
    label: '火山方舟 · Seedream 4.0',
    short: '方舟',
    hint: '国内可直连，支持多图参考；按 2K 输出，带 AI 水印。',
    defaultBase: 'https://ark.cn-beijing.volces.com/api/v3',
    defaultModel: 'doubao-seedream-4-0-250828',
    models: ['doubao-seedream-4-0-250828', 'doubao-seedream-4-0-260415'],
    direct: true,
    price: '以控制台价目为准'
  },
  gemini: {
    label: 'Google Gemini 图像模型',
    short: 'Gemini',
    hint: '人物一致性较好；国内直连通常不通，需要中转地址。',
    defaultBase: 'https://generativelanguage.googleapis.com',
    defaultModel: 'gemini-2.5-flash-image',
    models: ['gemini-2.5-flash-image', 'gemini-2.5-flash-image-preview'],
    direct: false,
    price: '约 $0.04 / 张'
  },
  openai: {
    label: 'OpenAI 兼容接口（images/edits）',
    short: 'OpenAI',
    hint: 'gpt-image-1、FLUX Kontext 中转、或任何支持 /images/edits 多图参考的服务；国内直连通常不通。',
    defaultBase: 'https://api.openai.com/v1',
    defaultModel: 'gpt-image-1',
    models: ['gpt-image-1', 'flux-kontext-pro', 'flux-kontext-max'],
    direct: false,
    price: '约 $0.04–0.17 / 张'
  }
};

export function loadConfig() {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (raw) return { provider: 'mock', baseUrl: '', apiKey: '', model: '', ...JSON.parse(raw) };
  } catch {
    /* ignore */
  }
  const p = PROVIDERS.mock;
  return { provider: 'mock', baseUrl: p.defaultBase, apiKey: '', model: p.defaultModel };
}

export function saveConfig(cfg) {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg));
}

export function usingMock() {
  return loadConfig().provider === 'mock';
}

export async function generateImage({ prompt, images, ratio, signal }) {
  const cfg = loadConfig();
  if (cfg.provider === 'mock') return { mock: true, images: [] };
  if (!cfg.apiKey) throw new Error('还没有填写 API Key，请到「我的 → 模型设置」里配置');

  if (isNative()) {
    const out = await callProvider({
      provider: cfg.provider,
      baseUrl: cfg.baseUrl,
      apiKey: cfg.apiKey,
      model: cfg.model,
      prompt,
      images,
      ratio
    });
    return { mock: false, images: out };
  }

  let res;
  try {
    res = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        provider: cfg.provider,
        baseUrl: cfg.baseUrl,
        apiKey: cfg.apiKey,
        model: cfg.model,
        prompt,
        images,
        ratio
      }),
      signal
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new Error('连不上本地服务，请确认 server.mjs 还在运行');
  }

  let data = {};
  try {
    data = await res.json();
  } catch {
    /* ignore */
  }
  if (!res.ok || data.error) throw new Error(data.error || `生成失败（HTTP ${res.status}）`);
  if (!data.images?.length) throw new Error('模型没有返回图片');
  return { mock: false, images: data.images };
}
