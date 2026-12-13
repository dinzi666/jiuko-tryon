import { h, icon, blobURL, toast, openCamera, pickImage, compressImage, confirmDialog } from '../ui.js';
import { get, put, del } from '../db.js';
import { go, refresh } from '../nav.js';

export async function render() {
  const profile = (await get('profile', 'main')) || { id: 'main' };
  let photo = profile.photo || null;

  const screen = h('div', { class: 'screen no-nav' });
  const body = h('div', { class: 'screen-body' });

  const preview = h('div', { style: { marginBottom: '14px' } });
  const renderPreview = () => {
    preview.replaceChildren(
      photo
        ? h('img', { class: 'avatar-lg', src: blobURL(photo), alt: '基准自拍' })
        : h(
            'div',
            { class: 'avatar-lg', style: { display: 'grid', placeItems: 'center', color: 'var(--ink-3)' } },
            h('div', { style: { textAlign: 'center' } }, icon('camera', 30), h('div', { class: 'tiny', style: { marginTop: '8px' }, text: '还没有照片' }))
          )
    );
  };
  renderPreview();

  const setPhoto = async (blob) => {
    if (!blob) return;
    const small = await compressImage(blob, 1600, 0.9);
    photo = small;
    renderPreview();
    toast('照片已更新，记得点保存');
  };

  const heightInput = numberField('身高', 'cm', profile.height);
  const weightInput = numberField('体重', 'kg', profile.weight);
  const shoulderInput = numberField('肩宽', 'cm', profile.shoulder);
  const waistInput = numberField('腰围', 'cm', profile.waist);

  let keepHair = profile.keepHair ?? true;
  let keepMakeup = profile.keepMakeup ?? true;

  const hairToggle = toggleRow('保留发型', '生成时尽量不改发型', keepHair, (v) => (keepHair = v));
  const makeupToggle = toggleRow('保留妆容', '生成时尽量不改妆面', keepMakeup, (v) => (keepMakeup = v));

  body.append(
    h(
      'div',
      { class: 'topbar' },
      h('button', { class: 'back', onclick: () => go('#/') }, icon('left', 22)),
      h('h1', { text: '人物档案' })
    ),
    h('div', { class: 'screen-body', style: { padding: '0' } }, preview),
    h(
      'div',
      { class: 'row', style: { gap: '8px', marginBottom: '18px' } },
      h('button', { class: 'btn btn-soft btn-sm', onclick: async () => setPhoto(await openCamera()) }, icon('camera', 16), '拍照'),
      h('button', { class: 'btn btn-soft btn-sm', onclick: async () => setPhoto(await pickImage()) }, icon('image', 16), '相册选择')
    ),
    h(
      'div',
      { class: 'card' },
      h('div', { class: 'title', text: '拍摄要求' }),
      h(
        'ul',
        { class: 'req-list' },
        ['正面、光线均匀', '面部无遮挡', '建议全身照或半身照', '背景尽量干净'].map((t) => h('li', { text: t }))
      )
    ),
    h('div', { class: 'section-label', text: '参数（可选）' }),
    h('div', { class: 'grid-2-fields' }, heightInput.field, weightInput.field),
    h('div', { class: 'grid-2-fields' }, shoulderInput.field, waistInput.field),
    h('div', { class: 'hint-box', style: { marginBottom: '16px' }, text: '这些参数只作为档案记录，对生成结果的影响有限——模型更依赖照片本身，别指望填了三围就更准。' }),
    h('div', { class: 'section-label', text: '生成偏好' }),
    h('div', { class: 'card', style: { paddingTop: '4px', paddingBottom: '4px' } }, hairToggle, makeupToggle),
    h(
      'button',
      {
        class: 'btn btn-accent btn-block',
        style: { marginTop: '20px' },
        onclick: async () => {
          await put('profile', {
            id: 'main',
            photo,
            height: heightInput.value(),
            weight: weightInput.value(),
            shoulder: shoulderInput.value(),
            waist: waistInput.value(),
            keepHair,
            keepMakeup,
            updatedAt: Date.now()
          });
          toast('档案已保存');
          refresh();
        }
      },
      '保存档案'
    ),
    photo
      ? h(
          'button',
          {
            class: 'btn btn-ghost btn-block',
            style: { marginTop: '10px', color: '#a03f2f' },
            onclick: async () => {
              const ok = await confirmDialog({
                title: '删除这张基准照？',
                body: '只删除人物照片，衣橱单品和历史记录会保留。',
                okText: '删除',
                danger: true
              });
              if (!ok) return;
              await del('profile', 'main');
              photo = null;
              renderPreview();
              toast('已删除');
              refresh();
            }
          },
          '删除照片'
        )
      : null,
    h('p', { class: 'tiny', style: { textAlign: 'center', marginTop: '24px' }, text: '照片只存在这台电脑的浏览器里' })
  );

  screen.append(body);
  return { el: screen, nav: false };
}

function numberField(label, unit, value) {
  const input = h('input', {
    class: 'input',
    type: 'number',
    inputmode: 'decimal',
    placeholder: unit,
    value: value ?? ''
  });
  const field = h(
    'div',
    { class: 'field' },
    h('label', { text: label + '（' + unit + '）' }),
    input
  );
  return { field, value: () => (input.value ? Number(input.value) : null) };
}

function toggleRow(label, hint, initial, onChange) {
  let on = initial;
  const btn = h('button', { class: 'toggle' + (on ? ' on' : ''), 'aria-pressed': String(on) });
  btn.addEventListener('click', () => {
    on = !on;
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-pressed', String(on));
    onChange(on);
  });
  return h(
    'div',
    { class: 'switch' },
    h('div', {}, h('div', { class: 's-label', text: label }), h('div', { class: 's-hint', text: hint })),
    btn
  );
}
