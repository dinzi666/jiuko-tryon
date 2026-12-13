import { openDB } from './db.js';
import { h, icon, toast } from './ui.js';
import { bindRerender } from './nav.js';
import * as welcome from './pages/welcome.js';
import * as privacy from './pages/privacy.js';
import * as home from './pages/home.js';
import * as profile from './pages/profile.js';
import * as wardrobe from './pages/wardrobe.js';
import * as generate from './pages/generate.js';
import * as result from './pages/result.js';
import * as history from './pages/history.js';
import * as mine from './pages/mine.js';
import * as phone from './pages/phone.js';
import { isNative } from './native.js';

const TABS = [
  { id: 'home', label: '首页', icon: 'home', hash: '#/' },
  { id: 'wardrobe', label: '衣橱', icon: 'hanger', hash: '#/wardrobe' },
  { id: 'generate', label: '生成', icon: 'sparkle', hash: '#/generate' },
  { id: 'history', label: '历史', icon: 'clock', hash: '#/history' },
  { id: 'mine', label: '我的', icon: 'user', hash: '#/mine' }
];

function navBar(active) {
  const nav = h('nav', { class: 'nav' });
  for (const tab of TABS) {
    nav.append(
      h(
        'button',
        {
          class: tab.id === active ? 'on' : '',
          onclick: () => {
            location.hash = tab.hash;
          }
        },
        icon(tab.icon, 22),
        h('span', { text: tab.label })
      )
    );
  }
  return nav;
}

function errorView(err) {
  return h(
    'div',
    { class: 'screen no-nav' },
    h(
      'div',
      { class: 'screen-body', style: { paddingTop: '60px' } },
      h('h2', { class: 'title', text: '这个页面没打开' }),
      h('p', { class: 'sub', style: { marginTop: '8px' }, text: String(err?.message || err) }),
      h('button', { class: 'btn btn-soft', style: { marginTop: '20px' }, onclick: () => (location.hash = '#/') }, '回首页')
    )
  );
}

async function resolve(parts) {
  const [head, id] = parts;
  switch (head) {
    case undefined:
      return home.render();
    case 'welcome':
      return welcome.render();
    case 'privacy':
      return privacy.render();
    case 'profile':
      return profile.render();
    case 'wardrobe':
      return id ? wardrobe.renderDetail(id) : wardrobe.render();
    case 'generate':
      return generate.render();
    case 'result':
      return result.render(id);
    case 'history':
      return history.render();
    case 'mine':
      return mine.render();
    case 'data':
      return mine.renderData();
    case 'about':
      return mine.renderAbout();
    case 'settings':
      return mine.renderSettings();
    case 'phone':
      return phone.render();
    default:
      return home.render();
  }
}

let token = 0;

async function render() {
  const my = ++token;
  const raw = location.hash.replace(/^#/, '') || '/';
  const parts = raw.split('/').filter(Boolean);

  if (!localStorage.getItem('jiuko.welcome') && !['welcome', 'privacy', 'phone'].includes(parts[0])) {
    location.hash = '#/welcome';
    return;
  }

  let view;
  try {
    view = await resolve(parts);
  } catch (err) {
    console.error(err);
    view = { el: errorView(err), nav: false };
  }
  if (my !== token) return;

  const app = document.getElementById('app');
  const nodes = [view.el];
  if (view.nav !== false) nodes.push(navBar(view.tab));
  app.replaceChildren(...nodes);
  window.scrollTo(0, 0);
}

bindRerender(render);

window.addEventListener('hashchange', render);
window.addEventListener('error', (event) => {
  console.error(event.error || event.message);
});

openDB()
  .then(() => {
    if (!location.hash) location.hash = '#/';
    render();
  })
  .catch((err) => {
    toast('本地数据库打不开：' + err.message, 5000);
    render();
  });

if (!isNative() && 'serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('/sw.js').catch(() => {
    /* 局域网 http 本来就不允许注册，忽略 */
  });
}
