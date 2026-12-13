import { h, icon, blobURL, toast, openCamera, pickImage, compressImage, confirmDialog, sheet } from '../ui.js';
import { all, get, put, del, uid } from '../db.js';
import { go, refresh } from '../nav.js';
import { pushGarments } from '../draft.js';

const CATEGORIES = ['全部', '上衣', '下装', '连衣裙', '外套', '鞋', '包', '配饰'];
const TYPES = CATEGORIES.slice(1);

let filter = '全部';
let query = '';

function matches(g) {
  if (filter !== '全部' && g.category !== filter) return false;
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [g.name, g.color, g.style, g.occasion, g.season, g.fabric]
    .filter(Boolean)
    .some((v) => String(v).toLowerCase().includes(q));
}

export async function render() {
  const garments = await all('garments');
  const list = garments
    .filter(matches)
    .sort((a, b) => (b.favorite ? 1 : 0) - (a.favorite ? 1 : 0) || b.createdAt - a.createdAt);

  const grid = h('div', { class: 'grid-2', style: { marginTop: '4px' } });
  const fillGrid = (items) => {
    grid.replaceChildren(
      ...items.map(garmentCard),
      h(
        'button',
        { class: 'add-tile', onclick: () => openEditor(null) },
        icon('plus', 22),
        h('span', { text: '添加单品' })
      )
    );
  };
  fillGrid(list);

  const search = h('input', { placeholder: '按名称、颜色、风格、场合搜' });
  search.addEventListener('input', () => {
    query = search.value;
    fillGrid(garments.filter(matches).sort((a, b) => (b.favorite ? 1 : 0) - (a.favorite ? 1 : 0) || b.createdAt - a.createdAt));
  });

  const chips = h(
    'div',
    { class: 'chip-row' },
    ...CATEGORIES.map((cat) =>
      h(
        'button',
        {
          class: 'chip' + (cat === filter ? ' active' : ''),
          onclick: () => {
            filter = cat;
            refresh();
          }
        },
        cat
      )
    )
  );

  const screen = h('div', { class: 'screen' });
  screen.append(
    h(
      'div',
      { class: 'topbar' },
      h('h1', { text: '衣橱' }),
      h('span', { class: 'pill', text: garments.length + ' 件' })
    ),
    h(
      'div',
      { class: 'screen-body' },
      h('div', { class: 'filters' }, chips, h('div', { class: 'search' }, icon('image', 16), search)),
      garments.length ? grid : emptyState(),
      h('p', { class: 'tiny', style: { textAlign: 'center', marginTop: '22px' }, text: '单品照片只保存在本机' })
    ),
    h('button', { class: 'fab', onclick: () => openEditor(null), 'aria-label': '添加单品' }, '+')
  );

  return { el: screen, tab: 'wardrobe' };
}

function garmentCard(g) {
  const star = h('button', { class: 'star' + (g.favorite ? ' on' : ''), 'aria-label': '收藏' }, icon('star', 17));
  if (g.favorite) star.querySelector('svg').setAttribute('fill', 'currentColor');
  star.addEventListener('click', async (e) => {
    e.stopPropagation();
    await put('garments', { ...g, favorite: !g.favorite });
    refresh();
  });

  return h(
    'div',
    { class: 'garment', onclick: () => go('#/wardrobe/' + g.id) },
    h('img', { src: blobURL(g.image), alt: g.name }),
    star,
    h('div', { class: 'g-meta' }, h('div', { class: 'g-name', text: g.name }), h('div', { class: 'g-color', text: [g.category, g.color].filter(Boolean).join(' · ') }))
  );
}

function emptyState() {
  return h(
    'div',
    { class: 'empty' },
    h('div', { class: 'e-ico' }, icon('hanger', 24)),
    h('p', { text: '衣橱还是空的' }),
    h('div', { class: 'tiny', text: '拍下或上传衣服照片，标好颜色和场合，之后就能拿来试穿。' }),
    h('button', { class: 'btn btn-accent btn-sm', style: { marginTop: '16px' }, onclick: () => openEditor(null) }, '添加第一件')
  );
}

export async function renderDetail(id) {
  const g = await get('garments', id);
  if (!g) {
    return {
      el: h('div', { class: 'empty' }, h('p', { text: '这件单品不在了' }), h('button', { class: 'btn btn-soft', onclick: () => go('#/wardrobe') }, '回衣橱')),
      nav: false
    };
  }

  const fields = [
    ['颜色', g.color],
    ['面料', g.fabric],
    ['风格', g.style],
    ['季节', g.season],
    ['场合', g.occasion]
  ].filter(([, v]) => v);

  const star = h('button', { class: 'star' + (g.favorite ? ' on' : ''), style: { position: 'static', width: 'auto', height: 'auto', borderRadius: '999px', padding: '6px 12px', fontSize: '12px', display: 'inline-flex', gap: '5px', alignItems: 'center' } });
  const paintStar = () => {
    star.replaceChildren(icon('star', 14), g.favorite ? '已收藏' : '收藏');
    star.querySelector('svg').setAttribute('fill', g.favorite ? 'currentColor' : 'none');
    star.classList.toggle('on', Boolean(g.favorite));
  };
  paintStar();
  star.addEventListener('click', async () => {
    g.favorite = !g.favorite;
    await put('garments', g);
    paintStar();
  });

  const screen = h('div', { class: 'screen no-nav' });
  screen.append(
    h(
      'div',
      { class: 'topbar' },
      h('button', { class: 'back', onclick: () => go('#/wardrobe') }, icon('left', 22)),
      h('h1', { text: g.name }),
      star
    ),
    h(
      'div',
      { class: 'screen-body' },
      h('img', { src: blobURL(g.image), alt: g.name, style: { width: '100%', borderRadius: '18px', display: 'block', marginBottom: '16px' } }),
      h('span', { class: 'pill', text: g.category }),
      h(
        'div',
        { class: 'card', style: { marginTop: '14px' } },
        fields.length
          ? h(
              'div',
              { class: 'kv' },
              ...fields.map(([k, v]) => h('div', { class: 'kv-row' }, h('span', { class: 'muted', text: k }), h('span', { text: v })))
            )
          : h('p', { class: 'sub', text: '还没有补充细节' })
      ),
      h(
        'button',
        {
          class: 'btn btn-accent btn-block',
          style: { marginTop: '18px' },
          onclick: () => {
            pushGarments([g.id]);
            go('#/generate');
          }
        },
        '用这件生成'
      ),
      h(
        'div',
        { class: 'row', style: { marginTop: '10px', gap: '8px' } },
        h('button', { class: 'btn btn-soft btn-sm', onclick: () => openEditor(g) }, '编辑'),
        h('button', { class: 'btn btn-soft btn-sm', onclick: () => openEditor(g, true) }, '换个照片'),
        h(
          'button',
          {
            class: 'btn btn-ghost btn-sm',
            style: { marginLeft: 'auto', color: '#a03f2f' },
            onclick: async () => {
              const ok = await confirmDialog({
                title: '删除这件单品？',
                body: '删除后，引用它的历史记录会保留，但衣橱里不再显示。',
                okText: '删除',
                danger: true
              });
              if (!ok) return;
              await del('garments', g.id);
              toast('已删除');
              go('#/wardrobe');
            }
          },
          '删除'
        )
      )
    )
  );

  return { el: screen, nav: false };
}

function openEditor(existing, skipPhoto = false) {
  let photo = existing?.image || null;

  const preview = h('div', {});
  const paint = () => {
    preview.replaceChildren(
      photo
        ? h('img', { src: blobURL(photo), style: { width: '96px', height: '124px', objectFit: 'cover', borderRadius: '12px', display: 'block' } })
        : h(
            'div',
            {
              style: {
                width: '96px',
                height: '124px',
                borderRadius: '12px',
                border: '1px dashed rgba(90,70,50,.3)',
                display: 'grid',
                placeItems: 'center',
                color: 'var(--ink-3)',
                textAlign: 'center',
                fontSize: '11px',
                lineHeight: '1.4'
              }
            },
            '还没有照片'
          )
    );
  };
  paint();

  const setPhoto = async (blob) => {
    if (!blob) return;
    photo = await compressImage(blob, 1400, 0.88);
    paint();
  };

  const name = h('input', { class: 'input', value: existing?.name || '', placeholder: '例如：米色针织开衫' });
  const category = h('select', { class: 'select' }, ...TYPES.map((t) => h('option', { value: t, selected: (existing?.category || '上衣') === t }, t)));
  const color = h('input', { class: 'input', value: existing?.color || '', placeholder: '例如：燕麦色' });
  const fabric = h('input', { class: 'input', value: existing?.fabric || '', placeholder: '棉 / 羊毛 / 缎面…' });
  const style = h('input', { class: 'input', value: existing?.style || '', placeholder: '通勤 / 休闲 / 约会…' });
  const season = h('input', { class: 'input', value: existing?.season || '', placeholder: '春 / 夏 / 秋冬…' });
  const occasion = h('input', { class: 'input', value: existing?.occasion || '', placeholder: '上班 / 咖啡 / 聚会…' });

  const content = h(
    'div',
    {},
    h('div', { class: 'sheet-head' }, h('h3', { text: existing ? '编辑单品' : '添加单品' })),
    h(
      'div',
      { class: 'row', style: { alignItems: 'flex-start', gap: '14px' } },
      preview,
      h(
        'div',
        { class: 'stack-sm', style: { flex: '1' } },
        h(
          'div',
          { class: 'row', style: { gap: '6px', flexWrap: 'wrap' } },
          h('button', { class: 'btn btn-soft btn-sm', onclick: async () => setPhoto(await openCamera()) }, icon('camera', 15), '拍照'),
          h('button', { class: 'btn btn-soft btn-sm', onclick: async () => setPhoto(await pickImage()) }, icon('image', 15), '相册')
        ),
        h('div', { class: 'tiny', text: '照片只存本机，用来生成时作参考。' })
      )
    ),
    h('div', { class: 'divider' }),
    h('div', { class: 'field' }, h('label', { text: '名称' }), name),
    h('div', { class: 'field' }, h('label', { text: '分类' }), category),
    h('div', { class: 'grid-2-fields' }, h('div', { class: 'field' }, h('label', { text: '主色' }), color), h('div', { class: 'field' }, h('label', { text: '面料' }), fabric)),
    h('div', { class: 'field' }, h('label', { text: '风格' }), style),
    h('div', { class: 'grid-2-fields' }, h('div', { class: 'field' }, h('label', { text: '季节' }), season), h('div', { class: 'field' }, h('label', { text: '场合' }), occasion)),
    h(
      'button',
      {
        class: 'btn btn-accent btn-block',
        onclick: async () => {
          if (!photo) return toast('先放一张衣服照片');
          if (!name.value.trim()) return toast('给它起个名字吧');
          const record = {
            id: existing?.id || uid(),
            name: name.value.trim(),
            category: category.value,
            color: color.value.trim(),
            fabric: fabric.value.trim(),
            style: style.value.trim(),
            season: season.value.trim(),
            occasion: occasion.value.trim(),
            favorite: existing?.favorite ?? false,
            createdAt: existing?.createdAt || Date.now(),
            image: photo
          };
          await put('garments', record);
          closeSheet();
          toast(existing ? '已更新' : '已加入衣橱');
          refresh();
        }
      },
      '保存'
    )
  );

  const { close } = sheet(content);
  function closeSheet() {
    close();
  }
}
