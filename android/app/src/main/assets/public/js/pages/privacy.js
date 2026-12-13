import { h, icon } from '../ui.js';
import { go } from '../nav.js';
import { loadConfig, PROVIDERS } from '../api.js';

export function render() {
  const cfg = loadConfig();
  const provider = PROVIDERS[cfg.provider] || PROVIDERS.mock;

  const screen = h('div', { class: 'screen no-nav' });

  screen.append(
    h(
      'div',
      { class: 'topbar' },
      h('button', { class: 'back', onclick: () => go('#/') }, icon('left', 22)),
      h('h1', { text: '隐私说明' })
    ),
    h(
      'div',
      { class: 'screen-body' },
      h(
        'div',
        { class: 'stack' },
        block('数据存在哪', [
          '基准自拍、服装照片、生成结果和历史记录，全部保存在这台电脑的浏览器本地数据库（IndexedDB）里。',
          '应用不设账号，没有服务器数据库，所以换浏览器或清理浏览器数据后会丢失。'
        ]),
        block('什么时候会联网', [
          '只有你点击「生成图片」时，当前基准照和你选中的服装照片会发送给你在「模型设置」里选择的 AI 服务，用来生成这一张图。',
          '其余时间（浏览衣橱、看历史、改参数）完全不联网。',
          '本地代理只监听 127.0.0.1，不会把数据转发到别处。'
        ]),
        block('是否上传云端', [
          '默认关闭。当前模式：' + provider.label + '。',
          provider.hint
        ]),
        block('会不会用于训练模型', [
          '本应用自己不做任何训练，也不保存你的照片副本。',
          '你选择的 AI 服务商是否把请求数据用于训练，取决于对方的条款——这一点本应用无法替你保证，请在服务商控制台确认。'
        ]),
        block('怎么删除', [
          '「我的 → 隐私与数据 → 一键删除全部照片」会清空人物照片、衣橱单品、生成结果和历史记录。',
          '删除后不可恢复。'
        ]),
        h(
          'div',
          { class: 'hint-box warn' },
          '说明：接入真实模型时，照片必然要离开这台电脑。写「永不上传」是不诚实的，所以这里如实写清楚。'
        )
      ),
      h('button', { class: 'btn btn-soft btn-block', style: { marginTop: '18px' }, onclick: () => go('#/') }, '我知道了')
    )
  );

  return { el: screen, nav: false };
}

function block(title, lines) {
  return h(
    'div',
    { class: 'card' },
    h('h3', { class: 'title', style: { marginBottom: '8px' }, text: title }),
    ...lines.map((line) => h('p', { class: 'sub', style: { marginTop: '6px' }, text: line }))
  );
}
