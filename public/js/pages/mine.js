import { h, icon, blobURL, toast, confirmDialog } from '../ui.js';
import { all, get, clearAll } from '../db.js';
import { go, refresh } from '../nav.js';
import { loadConfig, saveConfig, PROVIDERS } from '../api.js';

export async function render() {
  const [profile, garments, generations] = await Promise.all([
    get('profile', 'main'),
    all('garments'),
    all('generations')
  ]);
  const cfg = loadConfig();
  const provider = PROVIDERS[cfg.provider] || PROVIDERS.mock;

  const screen = h('div', { class: 'screen' });
  const body = h('div', { class: 'screen-body' });

  body.append(
    h('div', { class: 'topbar' }, h('h1', { text: '我的' })),
    h(
      'div',
      { class: 'card row' },
      profile?.photo
        ? h('img', { class: 'avatar', src: blobURL(profile.photo), alt: '基准自拍' })
        : h('div', { class: 'avatar-wrap' }, icon('user', 24)),
      h(
        'div',
        { style: { flex: '1' } },
        h('div', { class: 'title', text: '我的衣橱' }),
        h('div', { class: 'tiny', text: `${garments.length} 件单品 · ${generations.length} 次生成` })
      ),
      h('span', { class: 'pill ' + (profile?.photo ? 'ok' : 'warn'), text: profile?.photo ? '已设置人物' : '待设置人物' })
    ),
    h('div', { class: 'section-label', text: '管理' }),
    h(
      'div',
      { class: 'menu' },
      menuItem('camera', '人物档案', '基准自拍与参数', () => go('#/profile')),
      menuItem('hanger', '衣橱管理', `${garments.length} 件`, () => go('#/wardrobe')),
      menuItem('clock', '生成记录', `${generations.length} 条`, () => go('#/history')),
      menuItem('shield', '隐私与数据', '存储与删除', () => go('#/data')),
      menuItem('settings', '模型设置', cfg.provider === 'mock' ? '模拟生成' : provider.short, () => go('#/settings')),
      menuItem('phone', '手机扫码打开', '添加到桌面', () => go('#/phone'))
    ),
    h('div', { class: 'section-label', text: '关于' }),
    h(
      'div',
      { class: 'menu' },
      menuItem('info', '关于与免责', 'v0.2', () => go('#/about')),
      menuItem('database', '数据说明', '全部存在本机', () => go('#/privacy'))
    ),
    h('p', { class: 'tiny', style: { textAlign: 'center', marginTop: '26px' }, text: '久子的穿搭风 · 本地优先' })
  );

  screen.append(body);
  return { el: screen, tab: 'mine' };
}

function menuItem(ico, label, value, onclick) {
  return h(
    'button',
    { onclick },
    h('span', { class: 'm-ico' }, icon(ico, 16)),
    h('span', { class: 'm-label', text: label }),
    h('span', { class: 'm-value', text: value || '' }),
    icon('right', 16)
  );
}

function page(title, backTo = '#/mine') {
  return h(
    'div',
    { class: 'screen no-nav' },
    h(
      'div',
      { class: 'topbar' },
      h('button', { class: 'back', onclick: () => go(backTo) }, icon('left', 22)),
      h('h1', { text: title })
    )
  );
}

export async function renderData() {
  const screen = page('隐私与数据');
  const body = h('div', { class: 'screen-body' });

  let usage = null;
  try {
    if (navigator.storage?.estimate) usage = await navigator.storage.estimate();
  } catch {
    /* ignore */
  }

  body.append(
    h(
      'div',
      { class: 'card' },
      h('div', { class: 'row-between' }, h('div', { class: 'title', text: '云端同步' }), toggleOff()),
      h('p', { class: 'sub', style: { marginTop: '8px' }, text: '本版本没有账号和云端同步，所有数据只在本机。以后要做同步，也应该是可选的。' })
    ),
    h(
      'div',
      { class: 'card' },
      h('div', { class: 'title', text: '本机占用' }),
      h('p', { class: 'sub', style: { marginTop: '6px' }, text: usage && usage.usage ? `约 ${(usage.usage / 1024 / 1024).toFixed(1)} MB（浏览器给我的估算）` : '浏览器没有提供占用的估算值' })
    ),
    h(
      'div',
      { class: 'card' },
      h('div', { class: 'title', text: '删除数据' }),
      h('p', { class: 'sub', style: { marginTop: '6px' }, text: '清空人物照片、衣橱单品、生成结果和历史记录。删除后不可恢复。' }),
      h(
        'button',
        {
          class: 'btn btn-danger btn-block',
          style: { marginTop: '12px' },
          onclick: async () => {
            const ok = await confirmDialog({
              title: '删除全部照片和记录？',
              body: '人物照片、衣橱单品、生成结果、历史记录都会清空，无法恢复。',
              okText: '全部删除',
              danger: true
            });
            if (!ok) return;
            await clearAll();
            toast('已删除全部本机数据');
            go('#/');
          }
        },
        '一键删除全部照片'
      )
    ),
    h('div', { class: 'hint-box', style: { marginTop: '16px' } }, '清理浏览器数据、换浏览器或换电脑，都会让这些内容消失。要长期保存，请把生成图下载到本地。')
  );

  screen.append(body);
  return { el: screen, nav: false };
}

function toggleOff() {
  return h('button', { class: 'toggle', 'aria-pressed': 'false', onclick: () => toast('这个版本没有云端同步') });
}

export async function renderAbout() {
  const screen = page('关于与免责', '#/mine');
  const body = h('div', { class: 'screen-body' });

  body.append(
    h(
      'div',
      { class: 'card' },
      h('div', { class: 'title', text: '久子的穿搭风' }),
      h('p', { class: 'tiny', style: { marginTop: '4px' }, text: 'v0.3 · 本地优先的私人衣橱试穿' }),
      h('p', { class: 'sub', style: { marginTop: '10px' }, text: '用一张基准自拍和衣橱照片，生成穿搭效果图，先看搭配再决定怎么穿。' })
    ),
    h(
      'div',
      { class: 'card' },
      h('div', { class: 'title', text: '免责说明' }),
      h('p', { class: 'sub', style: { marginTop: '6px' }, text: '生成图由 AI 模型合成，仅供穿搭参考，可能与真实穿着效果有出入：版型、垂感、颜色、尺码都不会完全准确。' }),
      h('p', { class: 'sub', style: { marginTop: '6px' }, text: '不要用生成图作为商品宣传、身份证明或任何对外承诺。' })
    ),
    h(
      'div',
      { class: 'card' },
      h('div', { class: 'title', text: '第一版做了什么' }),
      h('ul', { class: 'req-list' }, ['隐私页', '人物档案', '衣橱', '生成', '结果', '历史记录'].map((t) => h('li', { text: t })))
    ),
    h(
      'div',
      { class: 'card' },
      h('div', { class: 'title', text: '还没做（第二版）' }),
      h('ul', { class: 'req-list' }, ['套装', '动图', '局部重绘', '天气推荐', '云端同步'].map((t) => h('li', { text: t })))
    ),
    h('button', { class: 'btn btn-soft btn-block', style: { marginTop: '8px' }, onclick: () => go('#/privacy') }, '查看隐私说明')
  );

  screen.append(body);
  return { el: screen, nav: false };
}

export async function renderSettings() {
  const cfg = loadConfig();
  const screen = page('模型设置', '#/mine');
  const body = h('div', { class: 'screen-body' });

  let provider = cfg.provider;
  let prevProvider = provider;

  const select = h(
    'select',
    { class: 'select' },
    ...Object.entries(PROVIDERS).map(([key, p]) => h('option', { value: key, selected: key === provider }, p.label))
  );

  const infoBadges = h('div', { class: 'row', style: { gap: '6px', marginTop: '10px', flexWrap: 'wrap' } });
  const hint = h('p', { class: 'sub', style: { marginTop: '10px' } });
  const keyInput = h('input', { class: 'input', type: 'password', value: cfg.apiKey || '', placeholder: 'sk-…' });
  const baseInput = h('input', { class: 'input', value: cfg.baseUrl || '', placeholder: '接口地址' });
  const modelInput = h('input', { class: 'input', value: cfg.model || '', list: 'model-options', placeholder: '模型名' });
  const modelList = h('datalist', { id: 'model-options' });
  const saveBtn = h('button', { class: 'btn btn-primary btn-block', style: { marginTop: '6px' } }, '保存设置');
  const keyField = h(
    'div',
    { class: 'field', style: { marginTop: '14px' } },
    h('label', { text: 'API Key' }),
    keyInput,
    h('div', { class: 'tiny', style: { marginTop: '6px' }, text: '只存在这个浏览器的 localStorage，经本机 127.0.0.1 转发。' })
  );

  const paint = () => {
    const p = PROVIDERS[provider];
    const isMock = provider === 'mock';

    infoBadges.replaceChildren(
      ...[
        h('span', { class: 'pill ' + (p.direct ? 'ok' : 'warn'), text: p.direct ? '国内可直连' : '通常需要中转' }),
        h('span', { class: 'pill', text: p.price }),
        isMock ? h('span', { class: 'pill', text: '不产生费用' }) : null
      ].filter(Boolean)
    );

    hint.textContent = p.hint;
    modelList.replaceChildren(...(p.models || []).map((m) => h('option', { value: m })));

    const prev = PROVIDERS[prevProvider] || p;
    if (!baseInput.value || baseInput.value === prev.defaultBase) baseInput.value = p.defaultBase;
    if (!modelInput.value || modelInput.value === prev.defaultModel) modelInput.value = p.defaultModel;
    prevProvider = provider;

    keyField.style.display = isMock ? 'none' : '';

    saveBtn.onclick = () => {
      if (!isMock && !keyInput.value.trim()) return toast('这个服务需要填 API Key');
      saveConfig({
        provider,
        baseUrl: baseInput.value.trim(),
        apiKey: keyInput.value.trim(),
        model: modelInput.value.trim()
      });
      toast(isMock ? '已切换为模拟生成' : '已保存，去生成页试一张');
      refresh();
    };
  };

  select.addEventListener('change', () => {
    provider = select.value;
    paint();
  });
  paint();

  body.append(
    h(
      'div',
      { class: 'card' },
      h('div', { class: 'field' }, h('label', { text: '服务' }), select),
      infoBadges,
      hint,
      keyField,
      h('div', { class: 'field' }, h('label', { text: '接口地址' }), baseInput),
      h('div', { class: 'field' }, h('label', { text: '模型名' }), modelInput, modelList),
      saveBtn
    ),
    h(
      'div',
      { class: 'hint-box', style: { marginTop: '14px' } },
      '第一次接好后，先只生成 1 张：确认人物像不像、衣服细节对不对、单张多少钱。真实生成按张计费，失败也会计费。'
    ),
    h(
      'div',
      { class: 'hint-box warn', style: { marginTop: '12px' } },
      'Key 毕竟存在浏览器里，公共电脑上别填；不放心可以先不接，模拟生成不联网。'
    ),
    h('div', { class: 'section-label', text: '各服务对照' }),
    h(
      'div',
      { class: 'card', style: { padding: '4px 0' } },
      ...Object.entries(PROVIDERS).map(([key, p]) =>
        h(
          'button',
          {
            class: 'provider-row' + (key === provider ? ' on' : ''),
            onclick: () => {
              select.value = key;
              provider = key;
              paint();
            }
          },
          h('span', { class: 'p-name', text: p.label }),
          h('span', { class: 'p-meta', text: [p.direct ? '直连' : '需中转', p.price].join(' · ') })
        )
      )
    ),
    h('p', { class: 'tiny', style: { marginTop: '16px' }, text: '模型名和价格以各家控制台为准；接口变了改 server.mjs 里的适配函数即可。' })
  );

  screen.append(body);
  return { el: screen, nav: false };
}
