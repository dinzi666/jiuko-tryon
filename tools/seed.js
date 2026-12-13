(async () => {
  localStorage.setItem('jiuko.welcome', '1');

  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open('jiuko-db');
    req.onupgradeneeded = () => {
      const d = req.result;
      for (const n of ['profile', 'garments', 'generations']) {
        if (!d.objectStoreNames.contains(n)) d.createObjectStore(n, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

  const write = (store, value) =>
    new Promise((resolve, reject) => {
      const t = db.transaction(store, 'readwrite');
      t.objectStore(store).put(value);
      t.oncomplete = resolve;
      t.onerror = () => reject(t.error);
    });

  const canvasBlob = (w, hgt, draw) =>
    new Promise((resolve) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = hgt;
      draw(c.getContext('2d'), w, hgt);
      c.toBlob(resolve, 'image/jpeg', 0.9);
    });

  const portrait = await canvasBlob(640, 860, (ctx, w, hgt) => {
    const g = ctx.createLinearGradient(0, 0, w, hgt);
    g.addColorStop(0, '#f3e7d9');
    g.addColorStop(1, '#e0cbb6');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, hgt);
    ctx.fillStyle = '#c9a488';
    ctx.beginPath();
    ctx.arc(w / 2, hgt * 0.36, w * 0.17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a2f27';
    ctx.beginPath();
    ctx.ellipse(w / 2, hgt * 0.3, w * 0.19, w * 0.14, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6f5b4a';
    ctx.beginPath();
    ctx.moveTo(w * 0.2, hgt);
    ctx.quadraticCurveTo(w * 0.5, hgt * 0.56, w * 0.8, hgt);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.font = '500 22px sans-serif';
    ctx.fillText('示例基准照', 18, 34);
  });

  await write('profile', {
    id: 'main',
    photo: portrait,
    height: 163,
    weight: 48,
    shoulder: 38,
    waist: 66,
    keepHair: true,
    keepMakeup: true,
    updatedAt: Date.now()
  });

  const garment = async (id, name, category, color, style, occasion, hue) => {
    const img = await canvasBlob(500, 640, (ctx, w, hgt) => {
      ctx.fillStyle = '#f7f1e9';
      ctx.fillRect(0, 0, w, hgt);
      ctx.fillStyle = hue;
      ctx.beginPath();
      ctx.moveTo(w * 0.28, hgt * 0.28);
      ctx.lineTo(w * 0.4, hgt * 0.22);
      ctx.quadraticCurveTo(w * 0.5, hgt * 0.26, w * 0.6, hgt * 0.22);
      ctx.lineTo(w * 0.72, hgt * 0.28);
      ctx.lineTo(w * 0.66, hgt * 0.8);
      ctx.lineTo(w * 0.34, hgt * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      ctx.font = '500 24px sans-serif';
      ctx.fillText(name, 24, hgt - 26);
    });
    await write('garments', {
      id,
      name,
      category,
      color,
      fabric: '棉',
      style,
      season: '春秋',
      occasion,
      favorite: false,
      createdAt: Date.now() - Math.random() * 86400000,
      image: img
    });
  };

  await garment('g1', '燕麦色针织开衫', '上衣', '燕麦', '通勤', '上班', '#d9bfa5');
  await garment('g2', '黑色阔腿长裤', '下装', '黑', '通勤', '上班', '#2e2a27');
  await garment('g3', '米白缎面连衣裙', '连衣裙', '米白', '约会', '聚会', '#e8ddcf');

  const resultCanvas = (label, a, b) =>
    canvasBlob(900, 1200, (ctx, w, hgt) => {
      const g = ctx.createLinearGradient(0, 0, w, hgt);
      g.addColorStop(0, a);
      g.addColorStop(1, b);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, hgt);
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      ctx.font = '600 40px sans-serif';
      ctx.fillText(label, 60, 100);
      ctx.fillStyle = 'rgba(40,30,20,.5)';
      ctx.font = '400 26px sans-serif';
      ctx.fillText('模拟生成 · 演示数据', 60, hgt - 60);
    });

  const r1 = await resultCanvas('居家 · 站立 · 自然光', '#f2e6d8', '#c8aa8c');
  const r2 = await resultCanvas('咖啡馆 · 侧身 · 暖光', '#efe0cf', '#c99668');

  await write('generations', {
    id: 'gen-1',
    createdAt: Date.now() - 3600 * 1000,
    scene: '居家',
    pose: '站立',
    light: '自然光',
    ratio: '3:4',
    prompt: '示例提示词',
    garmentIds: ['g1', 'g2'],
    garmentNames: ['燕麦色针织开衫', '黑色阔腿长裤'],
    provider: 'mock',
    model: '',
    mock: true,
    favorite: true,
    results: [r1, r2]
  });

  return 'seeded';
})()
