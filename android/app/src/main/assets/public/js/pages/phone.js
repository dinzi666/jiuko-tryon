import qrcode from '../vendor/qrcode.mjs';
import { h, icon, toast } from '../ui.js';
import { go } from '../nav.js';

const LOCAL_HOSTS = ['127.0.0.1', 'localhost', '::1', '[::1]'];

function makeQR(text, size = 232) {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();

  const count = qr.getModuleCount();
  const margin = 2;
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const canvas = document.createElement('canvas');
  canvas.width = size * dpr;
  canvas.height = size * dpr;
  canvas.style.width = `${size}px`;
  canvas.style.height = `${size}px`;

  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#241f1b';
  const cell = size / (count + margin * 2);
  for (let row = 0; row < count; row += 1) {
    for (let col = 0; col < count; col += 1) {
      if (!qr.isDark(row, col)) continue;
      const x = (col + margin) * cell;
      const y = (row + margin) * cell;
      ctx.fillRect(Math.floor(x), Math.floor(y), Math.ceil(cell), Math.ceil(cell));
    }
  }
  return canvas;
}

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast('链接已复制');
  } catch {
    toast('复制失败，长按地址手动复制');
  }
}

export async function render() {
  const isLocal = LOCAL_HOSTS.includes(location.hostname);
  const screen = h('div', { class: 'screen no-nav' });
  const body = h('div', { class: 'screen-body' });

  body.append(
    h(
      'div',
      { class: 'topbar' },
      h('button', { class: 'back', onclick: () => go('#/mine') }, icon('left', 22)),
      h('h1', { text: isLocal ? '手机扫码打开' : '添加到桌面' })
    )
  );

  if (isLocal) {
    let urls = [];
    let url = location.origin + '/#/';
    try {
      const res = await fetch('/api/network');
      const data = await res.json();
      urls = data.urls || [];
      if (urls.length) url = urls[0];
    } catch {
      /* ignore */
    }

    const qrHost = h('div', { class: 'qr-wrap' });
    const urlText = h('div', { class: 'qr-url', text: url });

    const paint = (target) => {
      qrHost.replaceChildren(makeQR(target));
      urlText.textContent = target;
    };
    paint(url);

    const parts = [
      h(
        'div',
        { class: 'card', style: { textAlign: 'center' } },
        h('p', { class: 'sub', style: { marginBottom: '14px' }, text: '手机连同一个 Wi-Fi，用相机扫一下' }),
        qrHost,
        urlText,
        h(
          'div',
          { class: 'row', style: { justifyContent: 'center', gap: '8px', marginTop: '14px' } },
          h('button', { class: 'btn btn-soft btn-sm', onclick: () => copy(url) }, '复制链接'),
          h('button', { class: 'btn btn-ghost btn-sm', onclick: () => location.reload() }, '刷新')
        )
      ),
      urls.length > 1
        ? h(
            'div',
            { class: 'card', style: { marginTop: '12px' } },
            h('div', { class: 'title', style: { fontSize: '14px' }, text: '换了网络？试试其他地址' }),
            ...urls.map((u) => h('button', { class: 'link-row', onclick: () => paint(u), text: u }))
          )
        : null,
      h(
        'div',
        { class: 'card', style: { marginTop: '12px' } },
        h('div', { class: 'title', text: '添加到桌面' }),
        h(
          'ol',
          { class: 'steps' },
          h('li', {}, 'iPhone：用 Safari 打开，点底部「分享」→「添加到主屏幕」'),
          h('li', {}, 'Android：用 Chrome 打开，点右上角「⋮」→「添加到主屏幕 / 安装应用」'),
          h('li', {}, '之后从桌面图标进入，界面会全屏显示，和 App 一样')
        )
      ),
      h(
        'div',
        { class: 'hint-box warn', style: { marginTop: '12px' } },
        '局域网是 http，手机浏览器会禁止网页调用摄像头：手机上的「拍照」用不了，只能用「相册选择」。要在手机上真拍照，得用 HTTPS 域名打开（比如内网穿透），或者先用电脑拍好再传到手机。'
      ),
      h(
        'div',
        { class: 'hint-box', style: { marginTop: '12px' } },
        '打不开的话：① 确认手机和电脑同一个 Wi-Fi；② 第一次运行 Node 时 Windows 可能弹防火墙提示，要选「允许」；③ 公司/校园网络可能隔离设备。'
      ),
      h(
        'div',
        { class: 'hint-box', style: { marginTop: '12px' } },
        '手机上的数据是独立的：手机拍的照、加的衣橱只存在手机浏览器里，不会和电脑同步。'
      )
    ];
    body.append(...parts.filter(Boolean));
  } else {
    body.append(
      h(
        'div',
        { class: 'card', style: { textAlign: 'center', padding: '28px 20px' } },
        h('div', { class: 'avatar-wrap', style: { margin: '0 auto 14px', width: '56px', height: '56px' } }, icon('check', 26)),
        h('h2', { class: 'title', text: '已经在手机上打开了' }),
        h('p', { class: 'sub', style: { marginTop: '8px' }, text: '把它加到桌面，下次点图标就能全屏打开。' })
      ),
      h(
        'div',
        { class: 'card', style: { marginTop: '12px' } },
        h(
          'ol',
          { class: 'steps' },
          h('li', {}, 'iPhone：Safari 底部「分享」→「添加到主屏幕」→ 添加'),
          h('li', {}, 'Android：Chrome 右上角「⋮」→「添加到主屏幕」')
        )
      ),
      h('div', { class: 'hint-box warn', style: { marginTop: '12px' } }, '当前是 http 局域网地址，摄像头会被浏览器禁用，拍照请用「相册选择」。'),
      h('div', { class: 'hint-box', style: { marginTop: '12px' } }, '这个地址是电脑当前的内网 IP：电脑重启或换 Wi-Fi 后可能变，需要在电脑上重新扫码。')
    );
  }

  screen.append(body);
  return { el: screen, nav: false };
}
