/* Small DOM + platform helpers. No framework. */

import { isNative, nativeTakePhoto, nativePickPhoto } from './native.js';

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (value == null || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key === 'text') el.textContent = value;
    else if (key === 'html') el.innerHTML = value;
    else if (key === 'dataset') Object.assign(el.dataset, value);
    else if (key === 'style' && typeof value === 'object') Object.assign(el.style, value);
    else if (key.startsWith('on') && typeof value === 'function') {
      el.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (key === 'disabled') el.disabled = Boolean(value);
    else el.setAttribute(key, value);
  }
  for (const child of children.flat(Infinity)) {
    if (child == null || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

const ICONS = {
  home: '<path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>',
  hanger: '<path d="M12 7a2 2 0 1 1 2 2c-.9.4-1.4 1-1.4 1.9V12"/><path d="M12 12 3.6 17.2a1 1 0 0 0 .5 1.9h15.8a1 1 0 0 0 .5-1.9z"/>',
  sparkle: '<path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z"/><path d="M18.5 16.5l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  user: '<circle cx="12" cy="8.5" r="3.6"/><path d="M4.8 20c.6-3.6 3.5-5.6 7.2-5.6s6.6 2 7.2 5.6"/>',
  camera: '<path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.1l1.2-2h6.4l1.2 2h2.1A1.5 1.5 0 0 1 20 8.5v9A1.5 1.5 0 0 1 18.5 19h-13A1.5 1.5 0 0 1 4 17.5z"/><circle cx="12" cy="12.6" r="3.4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  right: '<path d="M9.5 6 15.5 12l-6 6"/>',
  left: '<path d="M14.5 6 8.5 12l6 6"/>',
  star: '<path d="M12 4.5l2.3 4.9 5.2.7-3.8 3.7.9 5.3-4.6-2.5-4.6 2.5.9-5.3L4.5 10l5.2-.7z"/>',
  trash: '<path d="M5 7h14M9.5 7V5h5v2M7 7l.8 12.2A1 1 0 0 0 8.8 20h6.4a1 1 0 0 0 1-.8L17 7"/>',
  download: '<path d="M12 4v10M8 10.5l4 4 4-4"/><path d="M5 19h14"/>',
  share: '<circle cx="6" cy="12" r="2.4"/><circle cx="17.5" cy="6.5" r="2.4"/><circle cx="17.5" cy="17.5" r="2.4"/><path d="m8.2 10.9 7-3.3M8.2 13.1l7 3.3"/>',
  refresh: '<path d="M19.5 12a7.5 7.5 0 1 1-2.3-5.4"/><path d="M20 4.5V9h-4.4"/>',
  compare: '<rect x="3.5" y="5" width="7" height="14" rx="1.3"/><rect x="13.5" y="5" width="7" height="14" rx="1.3"/>',
  heart: '<path d="M12 19.5s-7.3-4.4-7.3-9.3A4 4 0 0 1 12 7.4a4 4 0 0 1 7.3 2.8c0 4.9-7.3 9.3-7.3 9.3z"/>',
  lock: '<rect x="5.5" y="10.5" width="13" height="9.5" rx="2"/><path d="M8.6 10.5V8a3.4 3.4 0 0 1 6.8 0v2.5"/>',
  image: '<rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="10" r="1.4"/><path d="m5 17 4.4-4.2 3 2.7 3-3.1L20 17"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3.6v2.2M12 18.2v2.2M4.9 7.6l1.9 1.1M17.2 15.3l1.9 1.1M4.9 16.4l1.9-1.1M17.2 8.7l1.9-1.1"/>',
  shield: '<path d="M12 3.5 19 6v6c0 4.4-3 7.4-7 8.5-4-1.1-7-4.1-7-8.5V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.4"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  more: '<circle cx="6" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="18" cy="12" r="1.3"/>',
  database: '<ellipse cx="12" cy="6" rx="7" ry="2.6"/><path d="M5 6v12c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6V6"/><path d="M5 12c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.2"/><path d="M10.5 18.5h3"/>'
};

export function icon(name, size = 20) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', size);
  svg.setAttribute('height', size);
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.6');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.innerHTML = ICONS[name] || ICONS.info;
  return svg;
}

/* ---------- object urls (cached per blob) ---------- */

const urls = new WeakMap();

export function blobURL(blob) {
  if (!blob) return '';
  let url = urls.get(blob);
  if (!url) {
    url = URL.createObjectURL(blob);
    urls.set(blob, url);
  }
  return url;
}

/* ---------- toast ---------- */

let toastTimer = null;

export function toast(message, ms = 2200) {
  document.querySelector('.toast')?.remove();
  const t = h('div', { class: 'toast', text: message });
  document.body.append(t);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.remove(), ms);
}

/* ---------- overlays ---------- */

function lockScroll(on) {
  document.body.style.overflow = on ? 'hidden' : '';
}

function overlay(content, { center = false } = {}) {
  const back = h('div', { class: 'backdrop' + (center ? ' center' : '') });
  const close = () => {
    back.remove();
    lockScroll(false);
  };
  back.addEventListener('click', (e) => {
    if (e.target === back) close();
  });
  back.append(content);
  document.body.append(back);
  lockScroll(true);
  return close;
}

export function sheet(content, opts) {
  const wrap = h('div', { class: 'sheet' + (opts?.center ? ' center' : '') });
  if (!opts?.center) wrap.append(h('div', { class: 'grabber' }));
  wrap.append(content);
  const close = overlay(wrap, opts);
  return { close, root: wrap };
}

export function confirmDialog({ title, body, okText = '确定', cancelText = '取消', danger = false }) {
  return new Promise((resolve) => {
    const close = sheet(
      h(
        'div',
        {},
        h('h3', { text: title }),
        body ? h('p', { class: 'sub', style: { marginTop: '6px' }, text: body }) : null,
        h(
          'div',
          { class: 'row', style: { marginTop: '20px', justifyContent: 'flex-end' } },
          h('button', { class: 'btn btn-ghost', onclick: () => { close(); resolve(false); } }, cancelText),
          h(
            'button',
            {
              class: 'btn ' + (danger ? 'btn-danger' : 'btn-primary'),
              onclick: () => { close(); resolve(true); }
            },
            okText
          )
        )
      ),
      { center: true }
    );
  });
}

/* ---------- files / camera ---------- */

export function pickFile(accept = 'image/*') {
  return new Promise((resolve) => {
    const input = h('input', { type: 'file', accept, style: { display: 'none' } });
    input.addEventListener('change', () => {
      resolve(input.files?.[0] || null);
      input.remove();
    });
    document.body.append(input);
    input.click();
  });
}

export async function openCamera() {
  if (isNative()) return nativeTakePhoto();
  if (!window.isSecureContext) {
    toast('http 局域网下浏览器不允许开摄像头，请用「相册选择」；需要拍照得用 HTTPS 打开');
    return null;
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    toast('当前环境不支持摄像头，请改用相册选择');
    return null;
  }

  return new Promise((resolve) => {
    let stream = null;
    let settled = false;
    const finish = (blob) => {
      if (settled) return;
      settled = true;
      stream?.getTracks().forEach((t) => t.stop());
      close();
      resolve(blob);
    };

    const video = h('video', { autoplay: true, playsinline: true, muted: true });
    const close = sheet(
      h(
        'div',
        {},
        h(
          'div',
          { class: 'sheet-head' },
          h('h3', { text: '拍摄基准照' }),
          h('button', { class: 'icon-btn', onclick: () => finish(null) }, icon('close'))
        ),
        h('div', { class: 'camera-box' }, video, h('div', { class: 'camera-hint', text: '正面、光线均匀、面部无遮挡' })),
        h(
          'div',
          { class: 'camera-actions' },
          h('button', {
            class: 'shutter',
            onclick: () => {
              const canvas = document.createElement('canvas');
              const w = video.videoWidth || 720;
              const hgt = video.videoHeight || 960;
              canvas.width = w;
              canvas.height = hgt;
              canvas.getContext('2d').drawImage(video, 0, 0, w, hgt);
              canvas.toBlob((b) => finish(b), 'image/jpeg', 0.9);
            }
          })
        )
      ),
      {}
    );

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 1706 } }, audio: false })
      .then((s) => {
        stream = s;
        video.srcObject = s;
      })
      .catch((err) => {
        console.warn(err);
        toast('打不开摄像头，请改用相册选择');
        finish(null);
      });
  });
}

export async function pickImage() {
  if (isNative()) {
    const blob = await nativePickPhoto();
    if (blob) return blob;
  }
  return pickFile();
}

async function loadBitmap(blob) {
  try {
    return await createImageBitmap(blob);
  } catch {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = URL.createObjectURL(blob);
    });
  }
}

export async function compressImage(blob, maxSide = 1600, quality = 0.9) {
  const img = await loadBitmap(blob);
  const iw = img.width || img.naturalWidth;
  const ih = img.height || img.naturalHeight;
  const scale = Math.min(1, maxSide / Math.max(iw, ih));
  if (scale === 1 && blob.type === 'image/jpeg' && blob.size < 900_000) return blob;

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(iw * scale));
  canvas.height = Math.max(1, Math.round(ih * scale));
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  const out = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
  return out || blob;
}

export function download(blob, filename) {
  const a = h('a', { href: blobURL(blob), download: filename });
  document.body.append(a);
  a.click();
  a.remove();
}

export function blobToDataURL(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

export function dataURLToBlob(dataUrl) {
  const [head, b64] = String(dataUrl).split(',');
  const mime = /data:([^;]+)/.exec(head)?.[1] || 'image/png';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

/* ---------- time ---------- */

export function fmtTime(ts) {
  const d = new Date(ts);
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function fmtDay(ts) {
  const d = new Date(ts);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  const yest = new Date(now);
  yest.setDate(now.getDate() - 1);
  if (sameDay) return '今天';
  if (d.toDateString() === yest.toDateString()) return '昨天';
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

export function groupByDay(items) {
  const groups = new Map();
  for (const item of items) {
    const key = new Date(item.createdAt).toDateString();
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  return [...groups.entries()];
}
