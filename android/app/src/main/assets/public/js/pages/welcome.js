import { h, icon } from '../ui.js';
import { go } from '../nav.js';

export function render() {
  const screen = h('div', { class: 'screen no-nav welcome' });

  screen.append(
    h('div', { class: 'brand', text: '久子的穿搭风' }),
    h('h1', { class: 'display' }, '私人衣橱', h('br'), h('em', { text: '试穿' })),
    h('p', { class: 'lead', text: '用你自己的照片，试穿衣橱里的衣服。先看搭配，再决定怎么穿。' }),
    h('div', { class: 'hero-art' }),
    h(
      'div',
      { class: 'privacy-list' },
      privacyRow('shield', '照片默认只存在这台电脑上，不上传云端'),
      privacyRow('lock', '只有点击「生成」时，才会把当前照片发给所选的 AI 服务'),
      privacyRow('database', '随时可以一键删除全部照片和记录')
    ),
    h(
      'div',
      { class: 'actions' },
      h(
        'button',
        {
          class: 'btn btn-accent btn-block',
          onclick: () => {
            localStorage.setItem('jiuko.welcome', '1');
            go('#/');
          }
        },
        '开始使用'
      ),
      h('button', { class: 'btn btn-ghost btn-block', onclick: () => go('#/privacy') }, '查看隐私说明'),
      h('button', { class: 'btn btn-ghost btn-block', onclick: () => go('#/phone') }, '手机扫码打开')
    )
  );

  return { el: screen, nav: false };
}

function privacyRow(ico, text) {
  return h('div', { class: 'privacy-item' }, h('span', { class: 'p-ico' }, icon(ico, 15)), h('span', { text }));
}
