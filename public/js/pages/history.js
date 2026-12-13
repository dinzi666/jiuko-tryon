import { h, icon, blobURL, toast, confirmDialog, fmtTime, fmtDay, groupByDay } from '../ui.js';
import { all, del, clearStore } from '../db.js';
import { go, refresh } from '../nav.js';

export async function render() {
  const gens = (await all('generations')).sort((a, b) => b.createdAt - a.createdAt);

  const screen = h('div', { class: 'screen' });
  const body = h('div', { class: 'screen-body' });

  body.append(
    h(
      'div',
      { class: 'topbar' },
      h('h1', { text: '历史记录' }),
      gens.length
        ? h(
            'button',
            {
              class: 'btn btn-ghost btn-sm',
              onclick: async () => {
                const ok = await confirmDialog({ title: '清空全部历史？', body: '所有生成图和记录都会被删除，不可恢复。', okText: '清空', danger: true });
                if (!ok) return;
                await clearStore('generations');
                toast('历史已清空');
                refresh();
              }
            },
            '清空'
          )
        : null
    )
  );

  if (!gens.length) {
    body.append(
      h(
        'div',
        { class: 'empty', style: { paddingTop: '70px' } },
        h('div', { class: 'e-ico' }, icon('clock', 24)),
        h('p', { text: '还没有生成记录' }),
        h('div', { class: 'tiny', text: '去生成页选一套穿搭，结果会自动存在这里。' }),
        h('button', { class: 'btn btn-accent btn-sm', style: { marginTop: '16px' }, onclick: () => go('#/generate') }, '去生成')
      )
    );
  }

  for (const [dayKey, items] of groupByDay(gens)) {
    body.append(h('div', { class: 'day-label', text: fmtDay(items[0].createdAt) }));
    for (const gen of items) body.append(row(gen));
  }

  if (gens.length) {
    body.append(h('p', { class: 'tiny', style: { textAlign: 'center', marginTop: '18px' }, text: '记录只保存在这台电脑上' }));
  }

  screen.append(body);
  return { el: screen, tab: 'history' };
}

function row(gen) {
  return h(
    'div',
    { class: 'hist-row', onclick: () => go('#/result/' + gen.id) },
    h('img', { src: blobURL(gen.results[0]), alt: '缩略图' }),
    h(
      'div',
      { class: 'hist-meta' },
      h('div', { class: 'h-title', text: (gen.garmentNames || []).join(' + ') || [gen.scene, gen.pose].filter(Boolean).join(' · ') }),
      h('div', { class: 'h-sub', text: [fmtTime(gen.createdAt), gen.scene, gen.pose, gen.mock ? '模拟' : '模型'].filter(Boolean).join(' · ') })
    ),
    h(
      'button',
      {
        class: 'hist-del',
        'aria-label': '删除',
        onclick: async (e) => {
          e.stopPropagation();
          const ok = await confirmDialog({ title: '删除这条记录？', okText: '删除', danger: true });
          if (!ok) return;
          await del('generations', gen.id);
          toast('已删除');
          refresh();
        }
      },
      icon('trash', 17)
    )
  );
}
