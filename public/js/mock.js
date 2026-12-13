/* 模拟生成：不调模型，只在本地画一张「搭配板」，让整条流程能跑通。 */

const SCENE_STYLE = {
  纯色背景: { a: '#f4ece3', b: '#e6d8c9', ink: '#3a2f27' },
  居家: { a: '#f7eee3', b: '#e4d2bd', ink: '#3a2f27' },
  街道: { a: '#e8e6e1', b: '#c9c6c0', ink: '#2f2b27' },
  咖啡馆: { a: '#efe0cf', b: '#cfa77f', ink: '#3b2a1d' },
  自定义背景: { a: '#ece7e2', b: '#cfc4b8', ink: '#332c26' }
};

async function loadImage(blob) {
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

function drawCover(ctx, img, x, y, w, hgt) {
  const iw = img.width || img.naturalWidth;
  const ih = img.height || img.naturalHeight;
  const scale = Math.max(w / iw, hgt / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (hgt - dh) / 2, dw, dh);
}

function roundRect(ctx, x, y, w, hgt, r) {
  const [tl, tr, br, bl] = Array.isArray(r) ? r : [r, r, r, r];
  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
  ctx.lineTo(x + w, y + hgt - br);
  ctx.quadraticCurveTo(x + w, y + hgt, x + w - br, y + hgt);
  ctx.lineTo(x + bl, y + hgt);
  ctx.quadraticCurveTo(x, y + hgt, x, y + hgt - bl);
  ctx.lineTo(x, y + tl);
  ctx.quadraticCurveTo(x, y, x + tl, y);
  ctx.closePath();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const chars = [...String(text)];
  let line = '';
  let row = 0;
  for (const ch of chars) {
    const test = line + ch;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + row * lineHeight);
      line = ch;
      row += 1;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, y + row * lineHeight);
  return row + 1;
}

function sizesFor(ratio) {
  if (ratio === '9:16') return [900, 1600];
  if (ratio === '1:1') return [1000, 1000];
  return [900, 1200];
}

export async function mockCompose({ photo, garments = [], scene, pose, light, ratio }) {
  const style = SCENE_STYLE[scene] || SCENE_STYLE['纯色背景'];
  const [W, H] = sizesFor(ratio);
  const out = [];

  const person = photo ? await loadImage(photo).catch(() => null) : null;
  const garmentImgs = [];
  for (const g of garments.slice(0, 4)) {
    if (!g.image) continue;
    const img = await loadImage(g.image).catch(() => null);
    if (img) garmentImgs.push(img);
  }

  for (let variant = 0; variant < 2; variant += 1) {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    // 背景
    const grad = ctx.createLinearGradient(0, 0, W * (variant ? 0.6 : 1), H);
    grad.addColorStop(0, style.a);
    grad.addColorStop(1, style.b);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // 光晕
    const glow = ctx.createRadialGradient(W * 0.5, H * 0.3, 20, W * 0.5, H * 0.3, H * 0.6);
    glow.addColorStop(0, 'rgba(255,255,255,0.55)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // 人物照片（拱形框）
    const pad = Math.round(W * 0.08);
    const frameW = W - pad * 2;
    const frameH = Math.round(H * 0.62);
    const frameY = Math.round(H * 0.14);
    ctx.save();
    roundRect(ctx, pad, frameY, frameW, frameH, [Math.round(frameW / 2.6), Math.round(frameW / 2.6), 36, 36]);
    ctx.clip();
    if (person) {
      drawCover(ctx, person, pad, frameY, frameW, frameH);
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(pad, frameY, frameW, frameH);
      ctx.fillStyle = 'rgba(60,45,35,0.55)';
      ctx.font = '500 34px "PingFang SC","Microsoft YaHei",sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('还没有基准自拍', W / 2, frameY + frameH / 2);
    }
    ctx.restore();

    // 拱形描边
    ctx.save();
    roundRect(ctx, pad, frameY, frameW, frameH, [Math.round(frameW / 2.6), Math.round(frameW / 2.6), 36, 36]);
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // 顶部小字
    ctx.fillStyle = style.ink;
    ctx.globalAlpha = 0.55;
    ctx.font = '500 26px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('久子的穿搭风 · 搭配板', pad, Math.round(H * 0.08));
    ctx.globalAlpha = 1;

    // 服装缩略（圆形）
    const cy = frameY + frameH + Math.round(H * 0.06);
    const r = Math.round(W * 0.075);
    const gap = Math.round(W * 0.045);
    const total = garmentImgs.length * (r * 2 + gap);
    let cx = Math.max(pad, (W - total + gap) / 2) + r;
    for (let i = 0; i < garmentImgs.length; i += 1) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();
      drawCover(ctx, garmentImgs[i], cx - r, cy - r, r * 2, r * 2);
      ctx.restore();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 3;
      ctx.stroke();
      cx += r * 2 + gap;
    }

    // 场景 / 姿态 / 光线
    const infoY = cy + r + Math.round(H * 0.06);
    ctx.textAlign = 'left';
    ctx.fillStyle = style.ink;
    ctx.font = '500 30px "PingFang SC","Microsoft YaHei",sans-serif';
    const line1 = [scene, pose, light].filter(Boolean).join(' · ');
    ctx.fillText(line1, pad, infoY);

    ctx.globalAlpha = 0.62;
    ctx.font = '400 24px "PingFang SC","Microsoft YaHei",sans-serif';
    const names = garments.map((g) => g.name || g.category).filter(Boolean).join(' / ');
    if (names) wrapText(ctx, names, pad, infoY + 44, W - pad * 2, 34);
    ctx.globalAlpha = 1;

    // 角标：演示
    ctx.fillStyle = 'rgba(40,32,25,0.5)';
    ctx.font = '500 20px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('模拟生成 · 仅演示排版', W - pad, H - Math.round(H * 0.03));

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
    out.push(blob);
  }

  return out;
}
