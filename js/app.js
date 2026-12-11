import {tr as local,action,deadlines,dueRow,today,summary} from './workspace.js?v=131';
import { toast, choose } from './interaction.js?v=131';
import { backupScreen, cleanup } from './backup.js?v=131';
import { projectScreen, globalSearch } from './projects.js?v=131';
import { calendarScreen, upcomingEvents } from './calendar.js?v=131';
import { checklistScreen, listCount } from './checklist.js?v=131';
import { memoScreen, memoCount } from './memo.js?v=131';
import { openDB, read, write, defaults, stores } from './database.js?v=131';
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
}
function status(msg, error = false) {
  if (!error) {
    toast(msg);
    return;
  }
  $('#status').textContent = msg;
  $('#status').className = 'error';
}
function change(key, value, extra={}) {
  queue = queue.catch(() => {}).then(async () => {
    const next = {
      ...prefs,
      ...extra,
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
function getRows(store){
  return new Promise((resolve,reject)=>{
    const request=db.transaction(store).objectStore(store).getAll();
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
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
  const open = (type,id) => {
    if((r==='search'||r==='projects') && id && !(r==='projects'&&type==='projects')){
      history.replaceState({...history.state,returnScroll:window.scrollY},'');
      history.pushState({origin:r},'', '#'+type+'/'+id);
      render();
      window.scrollTo(0,0);
    }else go(type+(id?'/'+id:''));
  };
  main.replaceChildren();
  main.dataset.page = r;
  $('#nav').replaceChildren();
  tabs.forEach((k, i) => {
    const a = el('a');
    a.href = '#' + k;
    if(k==='events'&&r!==k)a.onclick=event=>{
      if(event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      event.preventDefault();
      history.pushState({calendarFromTab:true},'','#events');
      render();window.scrollTo(0,0);
    };
    if (r === k) a.setAttribute('aria-current', 'page');
    a.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[i]}"/></svg>`;
    a.append(document.createTextNode(t(k)));
    $('#nav').append(a);
  });
  main.append(el('h1', r === 'home' ? 'DAYBOX' : t(r)));
  if(targetId && ['projects','search'].includes(history.state?.origin)){
    const back=button('‹ '+t(history.state.origin),()=>history.back());
    back.className='origin-back';main.append(back);
  }
  if (r === 'home') {
    const intro = el('div', undefined, 'intro');
    const heading = main.querySelector('h1');
    intro.append(el('p', new Intl.DateTimeFormat(prefs.language, {
      dateStyle: 'full'
    }).format(new Date()), 'date-line'), heading, el('p', t('slogan'), 'slogan'));
    const quick=action('＋ '+local('빠른 작성','Quick add','すぐに追加'),async()=>{
      const kind=await choose(local('빠른 작성','Quick add','すぐに追加'),[
        ['events',t('events')],['memos',t('memos')],['lists',local('새 리스트','New list','新規リスト')],
        ['item',local('리스트에 항목 추가','Add a list item','項目を追加')]]);
      if(!kind)return;
      if(kind!=='item')return go(kind+'//new');
      const lists=(await getRows('lists')).filter(x=>!x.deletedAt);
      if(!lists.length)return go('lists//new');
      const target=await choose(t('lists'),lists.map(l=>[l.id,l.name]));
      if(!target)return;
      history.pushState({quick:true},'','#lists/'+target);render();
    },'primary home-create');
    intro.append(quick);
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
    for (const k of prefs.widgets) {
      const c = el(k==='events'?'section':'a', undefined, 'card home-widget ' + (k === 'events' ? 'hero wide' : 'count-widget'));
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
        const calendar=el('a',t('events')+' ↗');calendar.href='#events';arrow.replaceWith(calendar);
        title.textContent=local('오늘과 다가오는 일정','Today & upcoming','今日と今後の予定');
        const tasks=el('div',undefined,'home-tasks');c.append(tasks);
        const loadDue=async()=>{
          const due=(await deadlines(db)).filter(x=>x.dueDate<=today());
          tasks.replaceChildren();
          if(!due.length)return;
          tasks.append(el('strong',local('오늘까지 할 일','Due by today','今日までのタスク')+' · '+due.length));
          const more=el('details');more.append(el('summary',local('더 보기','More','もっと見る')+' · '+(due.length-3)));
          due.forEach((x,i)=>(i<3?tasks:more).append(dueRow(db,x,()=>{if(c.isConnected)render()})));
          if(due.length>3)tasks.append(more);
        };
        loadDue().catch(e=>status(e.message,true));
        upcomingEvents(db, prefs).then(items => {
          if (!items.length) return;
          rows.replaceChildren();
          for (const e of items) {
            const d = new Date(e.startDate + 'T00:00:00');
            const today = new Date();
            const delta = Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())) / 86400000);
            const row = el('a', undefined, 'upcoming-row'),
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
            row.href='#events/'+(e.seriesId||e.id)+'/'+(e.occurrence||e.startDate);
            row.append(date, detail);
            rows.append(row);
          }
        }).catch(e => status(e.message, true));
      } else {
        const value = el('div', '—', 'widget-count');
        c.append(value);
        const updateCard = async () => {
          const target = prefs.widgetTargets?.[k];
          const record = target && await read(db,k,target);
          if (!record || record.deletedAt) {
            value.textContent = String(await counts[k](db));
            return;
          }
          c.href = '#' + k + '/' + record.id;
          title.textContent = record.title || record.name || t(k);
          value.className = 'widget-preview';
          if (k === 'memos') value.textContent = record.content || '—';
          if (k === 'lists') {
            const items = (await getRows('listItems')).filter(i => i.listId === target && !i.deletedAt);
            value.textContent = ({ko:'완료',en:'Done',ja:'完了'})[prefs.language] + ' · ' + items.filter(i => i.completed).length + '/' + items.length;
          }
          if (k === 'projects') {
            value.className='compact-project';
            await summary(db,record,value,true);
          }
        };
        updateCard().catch(err=>status(err.message,true));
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
        a.href = '#settings/backup';
        grid.append(a);
      }
    });
    main.append(grid, el('p', 'DAYBOX · v1.3.1', 'small home-version'));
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
    (r === 'projects' ? projectScreen : globalSearch)(host, db, prefs, open, targetId).then(()=>{if(host.isConnected&&history.state?.returnScroll)window.scrollTo(0,history.state.returnScroll)}).catch(e => status(e.message, true));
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
    const tr=(ko,en,ja)=>({ko,en,ja})[prefs.language];
    const w=el('section',undefined,'card widget-settings');
    const keys=[...new Set([...(Array.isArray(prefs.widgetOrder)?prefs.widgetOrder:prefs.widgets),...defaults.widgets])].filter(k=>defaults.widgets.includes(k));
    for(const k of keys){
      const row=el('div',undefined,'widget-setting-row');
      row.dataset.kind=k;
      const toggle=el('input');
      toggle.type='checkbox';toggle.checked=prefs.widgets.includes(k);
      toggle.setAttribute('role','switch');
      toggle.onchange=()=>change('widgets',keys.filter(x=>x===k?toggle.checked:prefs.widgets.includes(x)),{widgetOrder:keys});
      row.append(setting(t(k),toggle));
      if(toggle.checked && k!=='events'){
        const allLabel={lists:tr('전체 리스트','All lists','すべてのリスト'),memos:tr('전체 메모','All notes','すべてのメモ'),projects:tr('전체 프로젝트','All projects','すべてのプロジェクト')}[k];
        const prefix=tr('연결 대상','Destination','リンク先');
        const id=prefs.widgetTargets?.[k]?.trim()||'';
        const name=x=>x.title||x.name||x.content?.slice(0,40)||x.id;
        const target=button('',async()=>{
          try{
            const [records,folders]=await Promise.all([getRows(k),getRows('folders')]);
            const folderNames=new Map(folders.map(f=>[f.id,f.name]));
            const options=[['',allLabel],...records.filter(x=>!x.deletedAt).map(x=>[x.id,name(x)+(k==='projects'?'':' · '+(folderNames.get(x.folderId)||tr('미분류','Unfiled','未分類')))])];
            const selection=await choose(t(k)+' · '+prefix,options.map(([key,label])=>[key,(key===id?'✓ ':'')+label]));
            if(selection!==null) change('widgetTargets',{...prefs.widgetTargets,[k]:selection});
          }catch(err){status(err.message,true)}
        });
        target.className='widget-target';
        const value=el('strong',allLabel);target.append(el('span',prefix),value,el('span','›'));
        row.append(target);
        if(id)read(db,k,id).then(x=>{
          if(x&&!x.deletedAt)value.textContent=name(x);
          else row.append(el('small',x?tr('연결한 자료가 휴지통에 있습니다.','The linked item is in Trash.','リンク先はゴミ箱にあります。'):tr('연결한 자료가 삭제되었습니다.','The linked item was deleted.','リンク先が削除されました。')));
        }).catch(err=>status(err.message,true));
      }
      w.append(row);
    }
    const group=(label,...children)=>{
      const section=el('details',undefined,'settings-section');
      section.append(el('summary',label),...children);main.append(section);return section;
    };
    
    const [languageRow,themeRow,limitRow,periodRow,backupRow]=[...c.children];
    c.remove();
    group(local('일반','General','一般'),languageRow).open=true;
    group(local('화면 및 테마','Appearance','外観'),themeRow);
    group(t('widgets'),limitRow,periodRow,w);
    const currency=select('currency',prefs.currencies.map(code=>[code,code]));
    group(local('통화 및 환율','Currency & rates','通貨とレート'),
      setting(local('새 리스트 기본 통화','Default currency','既定の通貨'),currency),
      el('p',local('계산 리스트의 환율 설정에서 은행 고시 단위로 입력합니다.','Set bank quotes in each calculation list.','各リストの為替設定で銀行公示単位のレートを入力します。')));
    const data=group(local('데이터 관리','Data management','データ管理'),backupRow);
    const backup=group(local('백업 및 복원','Backup & restore','バックアップと復元'));
    group(local('앱 정보','About','アプリ情報'), card(t('database'), db ? `DAYBOX_DB · v${db.version} · ${db.objectStoreNames.length}/${stores.length}` : 'Unavailable'), card(t('recent'), String(prefs.recentLimit)), card(t('version'), 'v1.3.1 · PREMIUM INTEGRATION'));
    backupScreen(backup, db, prefs);
    if(location.hash==='#settings/backup')backup.open=true;
    data.append(backup.lastElementChild);
  } else {
    main.append(card(t(r), r === 'search' ? t('searchHint') : r === 'projects' ? t('projectHint') : t('soon'), 'empty'), button(t('back'), () => go('home')));
  }
}
$('#search').onclick = () => go('search');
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
