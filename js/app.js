import { toast } from './interaction.js?v=121';
import { backupScreen, cleanup } from './backup.js?v=121';
import { projectScreen, globalSearch } from './projects.js?v=121';
import { calendarScreen, upcomingEvents } from './calendar.js?v=121';
import { checklistScreen, listCount } from './checklist.js?v=121';
import { memoScreen, memoCount } from './memo.js?v=121';
import { openDB, read, write, defaults, stores } from './database.js?v=121';
const $ = s => document.querySelector(s),
  main = $('#main'),
  media = matchMedia('(prefers-color-scheme: dark)');
let db,
  prefs = {
    ...defaults
  },
  dict = {},
  queue = Promise.resolve();
const tabs = ['home', 'events', 'memos', 'lists', 'projects', 'settings'];
const paths = ['M3 11 12 3 21 11V21H15V14H9V21H3Z', 'M4 5H20V21H4ZM4 10H20M8 3V7M16 3V7', 'M5 3H19V21H5ZM8 8H16M8 12H16M8 16H13', 'M3 6 5 8 8 4M11 6H21M3 13 5 15 8 11M11 13H21M3 20H8M11 20H21', 'M3 6H10L12 8H21V20H3Z', 'M4 6H20M4 12H20M4 18H20M9 4V8M15 10V14M9 16V20'];
const t = k => dict[k] || k;
const el = (tag, text, cls) => {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  if (cls) n.className = cls;
  return n;
};
function route() {
  const r = location.hash.slice(1).split('/')[0];
  if (r === 'calculations') return 'lists';
  return [...tabs, 'settings', 'search', 'projects'].includes(r) ? r : 'home';
}
function go(r) {
  location.hash = r;
}
function theme() {
  document.documentElement.dataset.theme = prefs.theme === 'system' ? media.matches ? 'dark' : 'light' : prefs.theme;
  document.querySelector('meta[name=theme-color]').content = document.documentElement.dataset.theme === 'dark' ? '#111111' : '#f5f5f5';
}
async function language() {
  const r = await fetch(`./locales/${prefs.language}.json`);
  if (!r.ok) throw Error('Language file unavailable');
  dict = await r.json();
  document.documentElement.lang = prefs.language;
  $('#search').setAttribute('aria-label', t('search'));
  $('#settings').setAttribute('aria-label', t('settings'));
}
function status(msg, error = false) {
  if (!error) {
    toast(msg);
    return;
  }
  $('#status').textContent = msg;
  $('#status').className = 'error';
}
function change(key, value) {
  queue = queue.catch(() => {}).then(async () => {
    const next = {
      ...prefs,
      [key]: value
    };
    await write(db, 'settings', next);
    prefs = next;
    theme();
    if (key === 'language') await language();
    render();
    status(t('ready'));
  }).catch(e => {
    status(t('saveError') + ': ' + e.message, true);
    render();
  });
}
function card(title, body, cls = '') {
  const c = el('section', undefined, 'card ' + cls);
  c.append(el('h2', title), el('p', body));
  return c;
}
function button(label, action) {
  const b = el('button', label);
  b.onclick = action;
  return b;
}
function setting(label, control) {
  const l = el('label', undefined, 'setting');
  l.append(el('span', label), control);
  return l;
}
function select(key, options) {
  const s = el('select');
  for (const [v, label] of options) {
    const o = el('option', label);
    o.value = v;
    s.append(o);
  }
  s.value = String(prefs[key]);
  s.onchange = () => change(key, typeof prefs[key] === 'number' ? Number(s.value) : s.value);
  return s;
}
async function showRecent(root) {
  const get = s => new Promise((ok, no) => {
    const r = db.transaction(s).objectStore(s).getAll();
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
  try {
    const recent = await get('recentItems');
    if (route() !== 'home' || !recent.length) return;
    const c = el('section', undefined, 'card recent-card');
    c.append(el('h2', t('recent')));
    for (const x of recent.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))).slice(0, prefs.recentLimit)) {
      if (!['memos', 'events', 'lists', 'calculations', 'projects'].includes(x.type)) continue;
      const v = await read(db, x.type, x.targetId);
      if (!v || v.deletedAt) continue;
      const a = el('a', v.title || v.name || v.content?.slice(0, 40) || t(x.type), 'recent-link');
      a.href = '#' + x.type + '/' + v.id;
      c.append(a);
    }
    if (route() === 'home' && c.children.length > 1) root.insertBefore(c, root.querySelector('.home-version'));
  } catch (e) {
    console.warn(e);
  }
}
function render() {
  const r = route(),
    targetId = location.hash.slice(1).split('/')[1] || null;
  const open = (type, id) => go(type + '/' + id);
  main.replaceChildren();
  main.dataset.page = r;
  $('#nav').replaceChildren();
  tabs.forEach((k, i) => {
    const a = el('a');
    a.href = '#' + k;
    if (r === k) a.setAttribute('aria-current', 'page');
    a.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[i]}"/></svg>`;
    a.append(document.createTextNode(t(k)));
    $('#nav').append(a);
  });
  main.append(el('h1', r === 'home' ? 'DAYBOX' : t(r)));
  if (r === 'home') {
    const intro = el('div', undefined, 'intro');
    const heading = main.querySelector('h1');
    intro.append(el('p', new Intl.DateTimeFormat(prefs.language, {
      dateStyle: 'full'
    }).format(new Date()), 'date-line'), heading, el('span', 'THE DAILY EDIT', 'eyebrow'), el('p', t('slogan'), 'slogan'));
    main.append(intro);
    const grid = el('div', undefined, 'grid');
    const counts = {
      memos: memoCount,
      lists: listCount,
      projects: db => new Promise((ok, no) => {
        const q = db.transaction('projects').objectStore('projects').getAll();
        q.onsuccess = () => ok(q.result.filter(x => !x.deletedAt).length);
        q.onerror = () => no(q.error);
      })
    };
    const english = {
      memos: 'MEMO',
      lists: 'LIST',
      calculations: 'CALCULATION',
      projects: 'PROJECT'
    };
    for (const k of prefs.widgets) {
      const c = el('a', undefined, 'card home-widget ' + (k === 'events' ? 'hero wide' : 'count-widget'));
      c.dataset.widget = k;
      c.href = '#' + k;
      const top = el('div', undefined, 'widget-top');
      const icon = el('span', undefined, 'widget-icon');
      icon.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[tabs.indexOf(k)] || 'M3 6H10L12 8H21V20H3Z'}"/></svg>`;
      const arrow = el('span', '↗', 'widget-arrow');
      arrow.setAttribute('aria-hidden', 'true');
      top.append(icon, arrow);
      const title = el('h2', k === 'events' ? t('upcoming') : t(k));
      c.append(top, title);
      if (k === 'events') {
        const rows = el('div', t('empty'), 'upcoming-rows');
        c.append(rows);
        upcomingEvents(db, prefs).then(items => {
          title.textContent = t('upcoming') + ' · ' + items.length;
          if (!items.length) return;
          rows.replaceChildren();
          for (const e of items) {
            const d = new Date(e.startDate + 'T00:00:00');
            const today = new Date();
            const delta = Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())) / 86400000);
            const row = el('div', undefined, 'upcoming-row'),
              date = el('div', undefined, 'upcoming-date'),
              detail = el('div', undefined, 'upcoming-detail');
            date.append(el('span', new Intl.DateTimeFormat(prefs.language, {
              month: 'short'
            }).format(d)), el('strong', String(d.getDate()).padStart(2, '0')));
            detail.append(el('strong', e.title), el('small', new Intl.DateTimeFormat(prefs.language, {
              weekday: 'long',
              year: 'numeric',
              month: 'short',
              day: 'numeric'
            }).format(d) + ' · ' + (delta === 0 ? 'D-DAY' : delta > 0 ? 'D-' + delta : 'D+' + Math.abs(delta))));
            row.append(date, detail);
            rows.append(row);
          }
        }).catch(e => status(e.message, true));
      } else {
        const value = el('p', '—', 'widget-count');
        c.append(value, el('span', english[k] || '', 'widget-label'));
        if (counts[k]) counts[k](db).then(n => value.textContent = String(n)).catch(e => status(e.message, true));
        if (prefs.widgetTargets?.[k]?.trim()) read(db, k, prefs.widgetTargets[k]).then(x => {
          if (x && !x.deletedAt) {
            c.href = '#' + k + '/' + x.id;
            title.textContent = x.title || x.name || x.content?.slice(0, 40) || t(k);
          }
        }).catch(e => status(e.message, true));
      }
      grid.append(c);
    }
    read(db, 'settings', 'backupMeta').then(m => {
      if (prefs.backupDays && (!m || Date.now() - Date.parse(m.lastBackup) >= prefs.backupDays * 86400000)) {
        const a = el('a', {
          ko: '전체 데이터 백업을 권장합니다',
          en: 'Full backup recommended',
          ja: '全体バックアップをおすすめします'
        }[prefs.language], 'card home-widget backup-widget');
        a.href = '#settings';
        grid.append(a);
      }
    });
    main.append(grid, el('p', 'DAYBOX · v1.2.1', 'small home-version'));
    showRecent(main);
  } else if (r === 'memos') {
    const host = el('div', undefined, 'module-host');
    main.append(host);
    memoScreen(host, db, prefs, r, '', targetId).catch(e => status(e.message, true));
  } else if (r === 'lists') {
    const host = el('div', undefined, 'module-host');
    main.append(host);
    checklistScreen(host, db, prefs, targetId).catch(e => status(e.message, true));
  } else if (r === 'events') {
    const host = el('div', undefined, 'module-host');
    main.append(host);
    calendarScreen(host, db, prefs, targetId).catch(e => status(e.message, true));
  } else if (r === 'projects' || r === 'search') {
    const host = el('div', undefined, 'module-host');
    main.append(host);
    (r === 'projects' ? projectScreen : globalSearch)(host, db, prefs, open, targetId).catch(e => status(e.message, true));
  } else if (r === 'settings') {
    const c = el('section', undefined, 'card');
    c.append(setting(t('language'), select('language', [['ko', '한국어'], ['en', 'English'], ['ja', '日本語']])), setting(t('theme'), select('theme', ['system', 'light', 'dark'].map(k => [k, t(k)]))), setting(t('count'), select('upcomingCount', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => [n, String(n)]))), setting({
      ko: '가까운 일정 조회 기간',
      en: 'Upcoming date range',
      ja: '直近予定の期間'
    }[prefs.language], select('upcomingDays', [7, 14, 30, 0].map(n => [n, n ? String(n) + {
      ko: '일',
      en: ' days',
      ja: '日'
    }[prefs.language] : {
      ko: '제한 없음',
      en: 'No limit',
      ja: '無制限'
    }[prefs.language]]))), setting(t('backup'), select('backupDays', [7, 14, 30, 0].map(n => [n, String(n)]))));
    main.append(c);
    const w = card(t('widgets'), '');
    for (const k of [...prefs.widgets, ...defaults.widgets.filter(k => !prefs.widgets.includes(k))]) {
      const check = el('input');
      check.type = 'checkbox';
      check.checked = prefs.widgets.includes(k);
      check.onchange = () => change('widgets', check.checked ? [...prefs.widgets, k] : prefs.widgets.filter(x => x !== k));
      const line = setting(t(k), check);
      if (check.checked) {
        for (const [delta, mark] of [[-1, '↑'], [1, '↓']]) {
          const b = button(mark, () => {
            const a = [...prefs.widgets],
              i = a.indexOf(k),
              j = i + delta;
            if (j >= 0 && j < a.length) {
              [a[i], a[j]] = [a[j], a[i]];
              change('widgets', a);
            }
          });
          line.append(b);
        }
      }
      w.append(line);
      if (k !== 'events') {
        const s = el('select');
        s.append(new Option('— ' + t(k), ' '));
        const r = db.transaction(k).objectStore(k).getAll();
        r.onsuccess = () => {
          for (const x of r.result.filter(x => !x.deletedAt)) s.append(new Option(x.title || x.name || x.content?.slice(0, 40) || x.id, x.id));
          s.value = prefs.widgetTargets?.[k] || ' ';
        };
        s.onchange = () => change('widgetTargets', {
          ...prefs.widgetTargets,
          [k]: s.value
        });
        w.append(s);
      }
    }
    main.append(w, card(t('database'), db ? `DAYBOX_DB · v${db.version} · ${db.objectStoreNames.length}/${stores.length}` : 'Unavailable'), card(t('recent'), String(prefs.recentLimit)), card(t('version'), 'v1.2.1 · UNIFIED EXPERIENCE'));
    backupScreen(main, db, prefs);
  } else {
    main.append(card(t(r), r === 'search' ? t('searchHint') : r === 'projects' ? t('projectHint') : t('soon'), 'empty'), button(t('back'), () => go('home')));
  }
}
$('#search').onclick = () => go('search');
$('#settings').onclick = () => go('settings');
window.addEventListener('hashchange', () => {
  render();
  window.scrollTo(0, 0);
});
media.addEventListener('change', theme);
try {
  db = await openDB();
  await cleanup(db).catch(e => console.warn('Trash cleanup failed', e));
  prefs = {
    ...defaults,
    ...(await read(db, 'settings', 'preferences'))
  };
  await write(db, 'settings', prefs);
  theme();
  await language();
  render();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./service-worker.js').then(() => navigator.serviceWorker.ready).then(() => status(t('offline'))).catch(e => status('Offline unavailable: ' + e.message, true));
  }
} catch (e) {
  main.replaceChildren(el('h1', 'DAYBOX'), el('p', 'Initialization failed: ' + e.message, 'error'));
}
