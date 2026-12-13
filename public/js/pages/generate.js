import {
  h,
  icon,
  blobURL,
  toast,
  sheet,
  blobToDataURL,
  dataURLToBlob
} from '../ui.js';
import { all, get, put, uid } from '../db.js';
import { go } from '../nav.js';
import { generateImage, loadConfig, usingMock } from '../api.js';
import { mockCompose } from '../mock.js';
import { consume } from '../draft.js';

const SCENES = ['纯色背景', '居家', '街道', '咖啡馆', '自定义背景'];
const POSES = ['站立', '侧身', '转身', '坐姿', '走路'];
const LIGHTS = ['自然光', '暖光', '柔光'];

const state = {
  selected: new Set(),
  scene: '居家',
  pose: '站立',
  light: '自然光',
  ratio: '3:4',
  lockFace: true,
  lockClothes: true,
  keepSkin: true,
  keepHair: true,
  promptEdited: false,
  prompt: '',
  ready: false
};

export async function render() {
  const [profile, garments] = await Promise.all([get('profile', 'main'), all('garments')]);

  const draft = consume();
  if (draft) {
    state.selected = new Set(draft.garmentIds);
    if (draft.scene) state.scene = draft.scene;
    if (draft.pose) state.pose = draft.pose;
    if (draft.light) state.light = draft.light;
    if (draft.ratio) state.ratio = draft.ratio;
  }

  const byId = new Map(garments.map((g) => [g.id, g]));
  for (const id of [...state.selected]) if (!byId.has(id)) state.selected.delete(id);

  const screen = h('div', { class: 'screen' });
  const body = h('div', { class: 'screen-body' });

  const personRow = h('div', { class: 'card row', style: { marginTop: '6px' } });
  if (profile?.photo) {
    personRow.append(
      h('img', { class: 'avatar', src: blobURL(profile.photo), style: { width: '48px', height: '48px' } }),
      h('div', { style: { flex: '1' } }, h('div', { class: 'title', style: { fontSize: '14px' }, text: '基准自拍' }), h('div', { class: 'tiny', text: '这张照片决定脸和身材' })),
      h('button', { class: 'btn btn-ghost btn-sm', onclick: () => go('#/profile') }, '更换')
    );
  } else {
    personRow.append(
      h('div', { class: 'avatar-wrap' }, icon('user', 20)),
      h('div', { style: { flex: '1' } }, h('div', { class: 'title', style: { fontSize: '14px' }, text: '还没有基准自拍' }), h('div', { class: 'tiny', text: '生成前需要一张正面照' })),
      h('button', { class: 'btn btn-soft btn-sm', onclick: () => go('#/profile') }, '去拍摄')
    );
  }

  const selRow = h('div', { class: 'sel-row' });
  const paintSel = () => {
    const items = [...state.selected].map((id) => byId.get(id)).filter(Boolean);
    selRow.replaceChildren(
      ...items.map((g) =>
        h(
          'div',
          { class: 'sel-item' },
          h('img', { src: blobURL(g.image), alt: g.name }),
          h(
            'button',
            {
              'aria-label': '移除',
              onclick: () => {
                state.selected.delete(g.id);
                paintSel();
                updateSummary();
              }
            },
            '×'
          )
        )
      ),
      h(
        'button',
        { class: 'sel-add', onclick: () => openPicker(garments, () => { paintSel(); updateSummary(); }) },
        icon('plus', 16),
        '添加'
      )
    );
  };
  paintSel();

  const summary = h('div', { class: 'tiny', style: { marginTop: '8px' } });
  const updateSummary = () => {
    const items = [...state.selected].map((id) => byId.get(id)).filter(Boolean);
    summary.textContent = items.length
      ? items.map((g) => g.name).join(' + ')
      : '至少选一件服装才能生成';
    summary.style.color = items.length ? 'var(--ink-3)' : '#a0714a';
    generateBtn.disabled = !items.length;
    generateBtn.style.opacity = items.length ? '1' : '0.5';
  };

  const promptBox = h('textarea', { class: 'textarea', rows: '6' });
  promptBox.addEventListener('input', () => {
    state.promptEdited = true;
    state.prompt = promptBox.value;
  });

  const buildPrompt = () => {
    const items = [...state.selected].map((id) => byId.get(id)).filter(Boolean);
    const garmentLines = items
      .map((g, i) => {
        const bits = [g.name, g.color, g.fabric].filter(Boolean).join('，');
        return `参考图${i + 2}：一件${bits || '服装'}（${g.category}）`;
      })
      .join('\n');
    const lines = [
      '用参考图1中的人物，生成一张真实的试穿照片。',
      garmentLines,
      '',
      `场景：${state.scene}；姿态：${state.pose}；光线：${state.light}。`,
      state.lockFace ? '保持人物面部特征、五官比例和发型不变，肤色自然。' : '',
      state.lockClothes ? '保持服装的款式、版型、颜色、材质和细节，不要随意改款。' : '',
      state.keepSkin ? '保留真实皮肤质感和自然纹理，不要过度磨皮。' : '',
      state.keepHair ? '发型与妆容保持一致。' : '',
      '画面像手机拍摄的生活照，背景与场景一致，不要文字、水印或多余人物。'
    ];
    return lines.filter((l) => l !== '').join('\n');
  };

  const refreshPrompt = () => {
    if (state.promptEdited) return;
    state.prompt = buildPrompt();
    promptBox.value = state.prompt;
  };

  const chipRow = (options, current, onPick) =>
    h(
      'div',
      { class: 'chip-row', style: { flexWrap: 'wrap', overflow: 'visible' } },
      ...options.map((opt) =>
        h(
          'button',
          {
            class: 'chip' + (opt === current() ? ' active' : ''),
            onclick: () => {
              onPick(opt);
              refreshPrompt();
              renderChips();
            }
          },
          opt
        )
      )
    );

  let chipsRoot = h('div', {});
  const renderChips = () => {
    chipsRoot.replaceChildren(
      section('场景', chipRow(SCENES, () => state.scene, (v) => (state.scene = v))),
      section('姿态', chipRow(POSES, () => state.pose, (v) => (state.pose = v))),
      section('光线', chipRow(LIGHTS, () => state.light, (v) => (state.light = v)))
    );
  };
  renderChips();

  const ratioSeg = h(
    'div',
    { class: 'seg' },
    ...['9:16', '3:4', '1:1'].map((r) =>
      h(
        'button',
        {
          class: r === state.ratio ? 'active' : '',
          onclick: (e) => {
            state.ratio = r;
            [...e.currentTarget.parentElement.children].forEach((b) => b.classList.toggle('active', b === e.currentTarget));
            refreshPrompt();
          }
        },
        r
      )
    )
  );

  const outputSeg = h(
    'div',
    { class: 'seg' },
    h('button', { class: 'active', type: 'button' }, '静态图'),
    h('button', {
      type: 'button',
      onclick: () => toast('动图放第二版：需要视频模型，慢且贵，脸和衣服细节会飘'),
      style: { opacity: '0.55' }
    }, '动图 · 第二版')
  );

  const advanced = h(
    'details',
    { class: 'card', style: { marginTop: '16px' } },
    h('summary', { style: { cursor: 'pointer', fontWeight: '600', fontSize: '14px' }, text: '高级设置' }),
    h('div', { style: { marginTop: '10px' } },
      toggle('锁定人脸', '尽量不改脸，但不能保证完全一致', state.lockFace, (v) => { state.lockFace = v; refreshPrompt(); }),
      toggle('锁定服装细节', '尽量保持版型和颜色', state.lockClothes, (v) => { state.lockClothes = v; refreshPrompt(); }),
      toggle('保留皮肤质感', '少磨皮，保留真实皮肤', state.keepSkin, (v) => { state.keepSkin = v; refreshPrompt(); }),
      toggle('保留发型 / 妆容', '沿用基准照的头发和妆面', state.keepHair, (v) => { state.keepHair = v; refreshPrompt(); })
    ),
    h('div', { class: 'divider' }),
    h('div', { class: 'row-between', style: { marginBottom: '6px' } },
      h('span', { class: 'sub', text: '提示词' }),
      h('button', { class: 'btn btn-ghost btn-sm', onclick: () => { state.promptEdited = false; refreshPrompt(); } }, '恢复默认')
    ),
    promptBox,
    h('div', { class: 'tiny', style: { marginTop: '6px' } }, '提示词会原样发给模型；改提示词就等于改生成逻辑。')
  );

  const generateBtn = h(
    'button',
    { class: 'btn btn-accent btn-block', onclick: () => runGenerate(profile, [...state.selected].map((id) => byId.get(id)).filter(Boolean), buildPrompt()) },
    '生成图片'
  );

  refreshPrompt();
  updateSummary();

  const banner = usingMock()
    ? h(
        'div',
        { class: 'hint-box', style: { marginTop: '14px' } },
        '当前是「模拟生成」：不会调用模型，而是本地拼一张搭配板。要出真图，去「我的 → 模型设置」里填 API Key 并切换服务。'
      )
    : null;

  body.append(
    h('div', { class: 'topbar' }, h('h1', { text: '生成' })),
    personRow,
    banner,
    section('服装', h('div', {}, selRow, summary), true),
    chipsRoot,
    section('输出', h('div', { class: 'stack-sm' }, outputSeg, ratioSeg)),
    advanced,
    h('div', { style: { height: '140px' } })
  );

  screen.append(body);
  screen.append(h('div', { class: 'sticky-action', style: { bottom: 'var(--nav-h)' } }, generateBtn));

  return { el: screen, tab: 'generate' };
}

function section(label, content, first = false) {
  return h(
    'div',
    { class: 'section', style: { marginTop: first ? '18px' : '20px' } },
    h('div', { class: 'section-label', style: { margin: '0 2px 10px' }, text: label }),
    content
  );
}

function toggle(label, hint, initial, onChange) {
  let on = initial;
  const btn = h('button', { class: 'toggle' + (on ? ' on' : ''), type: 'button' });
  btn.addEventListener('click', () => {
    on = !on;
    btn.classList.toggle('on', on);
    onChange(on);
  });
  return h(
    'div',
    { class: 'switch' },
    h('div', {}, h('div', { class: 's-label', text: label }), h('div', { class: 's-hint', text: hint })),
    btn
  );
}

function openPicker(garments, onChange) {
  if (!garments.length) {
    toast('衣橱还是空的，先去添加单品');
    go('#/wardrobe');
    return;
  }

  const rows = garments.map((g) => {
    const btn = h(
      'button',
      {
        class: 'pick-row' + (state.selected.has(g.id) ? ' on' : ''),
        onclick: () => {
          if (state.selected.has(g.id)) state.selected.delete(g.id);
          else state.selected.add(g.id);
          btn.classList.toggle('on', state.selected.has(g.id));
          onChange();
        }
      },
      h('img', { src: blobURL(g.image), alt: g.name }),
      h('div', { style: { flex: '1', minWidth: '0' } }, h('div', { class: 'title', style: { fontSize: '14px' }, text: g.name }), h('div', { class: 'tiny', text: [g.category, g.color].filter(Boolean).join(' · ') })),
      h('span', { class: 'tick' }, icon('check', 14))
    );
    return btn;
  });

  const body = h('div', {}, h('div', { class: 'sheet-head' }, h('h3', { text: '选择服装' }), h('span', { class: 'tiny', text: '可多选' })), h('div', { class: 'pick-list' }, ...rows));
  const { close } = sheet(body);
  body.append(h('button', { class: 'btn btn-primary btn-block', style: { marginTop: '14px' }, onclick: () => close() }, '完成'));
}

async function runGenerate(profile, garments, prompt) {
  if (!profile?.photo) {
    toast('先拍一张基准自拍');
    go('#/profile');
    return;
  }
  if (!garments.length) {
    toast('至少选一件服装');
    return;
  }

  const cfg = loadConfig();
  const mock = cfg.provider === 'mock';
  if (!mock && !cfg.apiKey) {
    toast('还没有填 API Key，去「我的 → 模型设置」配置');
    go('#/settings');
    return;
  }

  const stages = mock
    ? ['读取基准自拍…', '整理服装参考…', '排版合成…', '收尾…']
    : ['压缩参考图…', '发送给模型…', '模型生成中（通常 10–40 秒）…', '下载结果…'];

  const controller = new AbortController();
  let stageIndex = 0;
  let cancelled = false;

  const stageText = h('div', { class: 'progress-stage', text: stages[0] });
  const bar = h('i');
  const elapsed = h('div', { class: 'tiny', text: '0 秒' });
  const cancelBtn = h('button', { class: 'btn btn-ghost btn-sm', onclick: () => { cancelled = true; controller.abort(); } }, '取消');
  const card = h(
    'div',
    { class: 'progress-card' },
    h('div', { class: 'spinner' }),
    h('h3', { text: mock ? '正在合成搭配板' : '正在生成' }),
    h('p', { class: 'sub', style: { margin: '4px 0 10px' }, text: mock ? '模拟模式，几秒就好' : '模型需要一点时间，请别关页面' }),
    stageText,
    h('div', { class: 'progress-bar' }, bar),
    elapsed,
    h('div', { style: { marginTop: '14px' } }, cancelBtn)
  );

  const { close } = sheet(card, { center: true });
  const started = Date.now();
  const timer = setInterval(() => {
    stageIndex = Math.min(stages.length - 1, Math.floor((Date.now() - started) / 2600));
    stageText.textContent = stages[stageIndex];
    const pct = Math.min(92, 8 + ((Date.now() - started) / 24000) * 84);
    bar.style.width = pct + '%';
    elapsed.textContent = Math.round((Date.now() - started) / 1000) + ' 秒';
  }, 400);

  try {
    let results;
    if (mock) {
      await new Promise((r) => setTimeout(r, 700));
      if (cancelled) throw new DOMException('cancelled', 'AbortError');
      results = await mockCompose({
        photo: profile.photo,
        garments,
        scene: state.scene,
        pose: state.pose,
        light: state.light,
        ratio: state.ratio
      });
    } else {
      const images = [await blobToDataURL(profile.photo)];
      for (const g of garments.slice(0, 4)) images.push(await blobToDataURL(g.image));
      const res = await generateImage({ prompt, images, ratio: state.ratio, signal: controller.signal });
      results = res.images.map(dataURLToBlob);
    }

    if (cancelled) throw new DOMException('cancelled', 'AbortError');

    const record = {
      id: uid(),
      createdAt: Date.now(),
      scene: state.scene,
      pose: state.pose,
      light: state.light,
      ratio: state.ratio,
      prompt,
      garmentIds: garments.map((g) => g.id),
      garmentNames: garments.map((g) => g.name),
      provider: cfg.provider,
      model: cfg.model || '',
      mock,
      favorite: false,
      results
    };
    await put('generations', record);

    clearInterval(timer);
    close();
    go('#/result/' + record.id);
  } catch (err) {
    clearInterval(timer);
    if (cancelled || err.name === 'AbortError') {
      close();
      toast('已取消');
      return;
    }
    card.replaceChildren(
      h('div', { style: { textAlign: 'center' } },
        h('div', { class: 'e-ico', style: { margin: '0 auto 10px' } }, icon('info', 22)),
        h('h3', { text: '生成没成功' }),
        h('p', { class: 'sub', style: { marginTop: '6px', wordBreak: 'break-word' }, text: String(err.message || err) }),
        h('div', { class: 'row', style: { marginTop: '16px', justifyContent: 'center' } },
          h('button', { class: 'btn btn-soft btn-sm', onclick: () => close() }, '关掉'),
          h('button', { class: 'btn btn-accent btn-sm', onclick: () => { close(); runGenerate(profile, garments, prompt); } }, '重试')
        )
      )
    );
  }
}
