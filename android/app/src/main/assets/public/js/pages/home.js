import { h, icon, blobURL, toast } from '../ui.js';
import { go } from '../nav.js';
import { all, get } from '../db.js';

export async function render() {
  const [profile, garments, generations] = await Promise.all([
    get('profile', 'main'),
    all('garments'),
    all('generations')
  ]);
  const recent = [...generations].sort((a, b) => b.createdAt - a.createdAt).slice(0, 6);

  const screen = h('div', { class: 'screen' });
  const body = h('div', { class: 'screen-body' });

  body.append(
    h(
      'div',
      { style: { paddingTop: '10px' } },
      h('div', { class: 'brand', style: { marginBottom: '10px' }, text: '久子的穿搭风' }),
      h('h1', { class: 'display', style: { fontSize: '26px' }, text: greeting() }),
      h('p', { class: 'sub', style: { marginTop: '6px' }, text: '先看搭配，再决定今天穿什么。' })
    ),
    personCard(profile),
    h('div', { class: 'section-label', text: '快捷入口' }),
    quickGrid(garments.length),
    h(
      'div',
      { class: 'card row', style: { marginTop: '4px' } },
      statBlock(garments.length, '件单品'),
      h('div', { style: { width: '1px', height: '34px', background: 'var(--line)' } }),
      statBlock(generations.length, '次生成')
    ),
    recent.length
      ? h(
          'div',
          {},
          h('div', { class: 'row-between' }, h('div', { class: 'section-label', style: { margin: '26px 2px 12px' }, text: '最近的搭配' }), h('button', { class: 'btn btn-ghost btn-sm', onclick: () => go('#/history') }, '全部')),
          h(
            'div',
            { class: 'recent-row' },
            ...recent.map((g) =>
              h(
                'figure',
                { onclick: () => go('#/result/' + g.id) },
                h('img', { src: blobURL(g.results[0]), alt: '生成结果' }),
                h('figcaption', { class: 'tiny', text: g.scene + ' · ' + g.pose })
              )
            )
          )
        )
      : null,
    h('p', { class: 'tiny', style: { marginTop: '28px', textAlign: 'center' }, text: '所有照片只保存在这台电脑上' })
  );

  screen.append(body);
  return { el: screen, tab: 'home' };
}

function greeting() {
  const hour = new Date().getHours();
  if (hour < 6) return '夜深了';
  if (hour < 11) return '早上好';
  if (hour < 14) return '中午好';
  if (hour < 18) return '下午好';
  return '晚上好';
}

function personCard(profile) {
  if (!profile?.photo) {
    return h(
      'div',
      { class: 'card', style: { marginTop: '20px' } },
      h(
        'div',
        { class: 'row' },
        h('div', { class: 'avatar-wrap' }, icon('user', 26)),
        h(
          'div',
          { style: { flex: '1' } },
          h('div', { class: 'title', text: '我的基准自拍' }),
          h('div', { class: 'tiny', style: { marginTop: '2px' }, text: '还没有设置，先拍一张吧' })
        ),
        h('span', { class: 'pill warn', text: '待拍摄' })
      ),
      h(
        'button',
        { class: 'btn btn-accent btn-block', style: { marginTop: '16px' }, onclick: () => go('#/profile') },
        icon('camera', 18),
        '拍摄 / 选择照片'
      )
    );
  }

  const info = [profile.height && `身高 ${profile.height}`, profile.weight && `体重 ${profile.weight}`]
    .filter(Boolean)
    .join(' · ');

  return h(
    'div',
    { class: 'card', style: { marginTop: '20px' } },
    h(
      'div',
      { class: 'row' },
      h('img', { class: 'avatar', src: blobURL(profile.photo), alt: '基准自拍' }),
      h(
        'div',
        { style: { flex: '1' } },
        h('div', { class: 'title', text: '我的基准自拍' }),
        h('div', { class: 'tiny', style: { marginTop: '2px' }, text: info || '正面 · 光线均匀' })
      ),
      h('span', { class: 'pill ok', text: '已设置' })
    ),
    h(
      'div',
      { class: 'row', style: { marginTop: '14px', gap: '8px' } },
      h('button', { class: 'btn btn-soft btn-sm', onclick: () => go('#/profile') }, '更换照片'),
      h('button', { class: 'btn btn-soft btn-sm', onclick: () => go('#/profile') }, '重新拍摄'),
      h('button', { class: 'btn btn-ghost btn-sm', style: { marginLeft: 'auto' }, onclick: () => go('#/profile') }, '档案')
    )
  );
}

function quickGrid(garmentCount) {
  const item = (ico, name, hint, onclick, disabled) =>
    h(
      'button',
      { class: 'quick', disabled, onclick: disabled ? undefined : onclick },
      h('span', { class: 'q-ico' }, icon(ico, 18)),
      h('span', { class: 'q-name', text: name }),
      h('span', { class: 'q-hint', text: hint })
    );

  return h(
    'div',
    { class: 'quick-grid' },
    item('camera', '拍照试穿', '用基准照直接生成', () => go('#/generate')),
    item(
      'hanger',
      '从衣橱选套装',
      garmentCount ? '先选单品再生成' : '衣橱还是空的',
      () => go('#/wardrobe'),
      false
    ),
    item('sparkle', '生成动图', '第二版再做', null, true),
    item('clock', '历史记录', '回看以前的搭配', () => go('#/history'))
  );
}

function statBlock(value, label) {
  return h('div', { class: 'stat' }, h('b', { text: String(value) }), h('span', { text: label }));
}
