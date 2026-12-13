import { h, icon, blobURL, toast, confirmDialog, download, sheet, fmtTime } from '../ui.js';
import { get, put, del } from '../db.js';
import { go, refresh } from '../nav.js';
import { pushGeneration } from '../draft.js';
import { isNative, saveImageToAlbum, shareFile } from '../native.js';

export async function render(id) {
  const gen = await get('generations', id);
  if (!gen) {
    return {
      el: h(
        'div',
        { class: 'empty', style: { paddingTop: '90px' } },
        h('p', { text: '这条记录不在了' }),
        h('button', { class: 'btn btn-soft', style: { marginTop: '14px' }, onclick: () => go('#/history') }, '回历史记录')
      ),
      nav: false
    };
  }

  const screen = h('div', { class: 'screen no-nav' });
  const body = h('div', { class: 'screen-body' });

  const swipe = h('div', { class: 'swipe' });
  gen.results.forEach((blob) => swipe.append(h('figure', {}, h('img', { src: blobURL(blob), alt: '生成结果' }))));

  const dots = h('div', { class: 'dots' });
  if (gen.results.length > 1) {
    gen.results.forEach((_, i) => dots.append(h('i', { class: i === 0 ? 'on' : '' })));
    swipe.addEventListener('scroll', () => {
      const index = Math.round(swipe.scrollLeft / swipe.clientWidth);
      [...dots.children].forEach((d, i) => d.classList.toggle('on', i === index));
    });
  }

  const favBtn = h('button', { class: 'icon-btn', 'aria-label': '收藏' });
  const paintFav = () => {
    favBtn.replaceChildren(icon('heart', 21));
    favBtn.querySelector('svg').setAttribute('fill', gen.favorite ? 'currentColor' : 'none');
    favBtn.style.color = gen.favorite ? 'var(--accent)' : '';
  };
  paintFav();
  favBtn.addEventListener('click', async () => {
    gen.favorite = !gen.favorite;
    await put('generations', gen);
    paintFav();
    toast(gen.favorite ? '已收藏' : '已取消收藏');
  });

  const actions = [
    ['download', isNative() ? '保存到相册' : '保存到本地', () => save(gen)],
    ['refresh', '重新生成', () => regenerate(gen)],
    ['compare', '对比原图', () => compare(gen)],
    ['share', '分享', () => share(gen)],
    ['heart', '收藏', async () => { gen.favorite = !gen.favorite; await put('generations', gen); paintFav(); toast(gen.favorite ? '已收藏' : '已取消收藏'); }],
    ['trash', '删除', () => remove(gen)]
  ];

  body.append(
    h(
      'div',
      { class: 'topbar' },
      h('button', { class: 'back', onclick: () => go('#/history') }, icon('left', 22)),
      h('h1', { text: '生成结果' }),
      favBtn
    ),
    h('div', { class: 'preview' }, swipe, gen.mock ? h('span', { class: 'badge', text: '模拟生成' }) : null),
    dots,
    h(
      'div',
      { class: 'row', style: { marginTop: '16px', gap: '6px', flexWrap: 'wrap' } },
      ...[[gen.scene, gen.pose, gen.light].filter(Boolean).join(' · '), gen.ratio, gen.mock ? '演示' : gen.model || '模型']
        .filter(Boolean)
        .map((t) => h('span', { class: 'pill', text: t }))
    ),
    h('div', { class: 'tiny', style: { marginTop: '8px' } }, `${fmtTime(gen.createdAt)} · ${(gen.garmentNames || []).join(' + ')}`),
    h('div', { class: 'section-label', text: '操作' }),
    h(
      'div',
      { class: 'actions-grid' },
      ...actions.map(([ico, label, fn]) =>
        h('button', { class: 'action', onclick: fn }, icon(ico, 19), h('span', { text: label }))
      )
    ),
    gen.mock
      ? h('div', { class: 'hint-box', style: { marginTop: '16px' } }, '这是模拟生成：用你的照片和服装照片在本地排版出的示意图，不是模型试穿。要在「我的 → 模型设置」里接入真实模型才会出真图。')
      : null,
    h('p', { class: 'tiny', style: { textAlign: 'center', margin: '22px 0 8px' }, text: 'AI 生成，仅供穿搭参考' })
  );

  screen.append(body);
  return { el: screen, nav: false };
}

async function save(gen) {
  if (isNative()) {
    let ok = 0;
    for (let i = 0; i < gen.results.length; i += 1) {
      const saved = await saveImageToAlbum(gen.results[i], `jiuko-${gen.id.slice(0, 6)}-${i + 1}.jpg`);
      if (saved) ok += 1;
    }
    toast(ok ? `已保存 ${ok} 张到相册` : '保存失败，可以试试分享');
    return;
  }
  gen.results.forEach((blob, i) => {
    const name = `jiuko-${gen.id.slice(0, 6)}-${i + 1}.jpg`;
    setTimeout(() => download(blob, name), i * 120);
  });
  toast('已保存到下载文件夹');
}

function regenerate(gen) {
  pushGeneration(gen);
  go('#/generate');
}

async function remove(gen) {
  const ok = await confirmDialog({
    title: '删除这条记录？',
    body: '生成图会一起删掉，删除后不可恢复。',
    okText: '删除',
    danger: true
  });
  if (!ok) return;
  await del('generations', gen.id);
  toast('已删除');
  go('#/history');
}

async function share(gen) {
  const blob = gen.results[0];
  if (isNative()) {
    const ok = await shareFile(blob, `jiuko-${gen.id.slice(0, 6)}.jpg`);
    if (ok) return;
  }
  const file = new File([blob], 'jiuko.jpg', { type: blob.type || 'image/jpeg' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: '久子的穿搭风' });
      return;
    } catch {
      /* fall through */
    }
  }
  download(blob, `jiuko-${gen.id.slice(0, 6)}.jpg`);
  toast('浏览器不支持直接分享，已经下载图片了');
}

async function compare(gen) {
  const profile = await get('profile', 'main');
  const content = h(
    'div',
    {},
    h('div', { class: 'sheet-head' }, h('h3', { text: '对比原图' })),
    h(
      'div',
      { class: 'grid-2', style: { gap: '10px' } },
      h('figure', { style: { margin: '0' } }, h('img', { src: profile?.photo ? blobURL(profile.photo) : '', alt: '原图', style: { width: '100%', borderRadius: '12px', display: 'block' } }), h('figcaption', { class: 'tiny', style: { textAlign: 'center', marginTop: '6px' }, text: '基准自拍' })),
      h('figure', { style: { margin: '0' } }, h('img', { src: blobURL(gen.results[0]), alt: '生成图', style: { width: '100%', borderRadius: '12px', display: 'block' } }), h('figcaption', { class: 'tiny', style: { textAlign: 'center', marginTop: '6px' }, text: '生成结果' }))
    ),
    h('p', { class: 'hint-box', style: { marginTop: '14px' } }, '并排看脸：如果五官、脸型明显不像，回「人物档案」换一张更正的正面照，再重新生成。')
  );
  sheet(content);
}
