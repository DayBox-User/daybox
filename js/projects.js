import {projectTemplate,summary,action,today} from './workspace.js?v=131';
import { askConfirm, askPrompt, showAlert, choose, folderMenu } from './interaction.js?v=131';
import { touchRecent } from './database.js?v=131';
import { write } from './database.js?v=131';
const all = (db, s) => new Promise((ok, no) => {
  const r = db.transaction(s).objectStore(s).getAll();
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
const remove = (db, s, id) => new Promise((ok, no) => {
  const t = db.transaction(s, 'readwrite');
  t.objectStore(s).delete(id);
  t.oncomplete = ok;
  t.onerror = () => no(t.error);
});
const el = (tag, text, cls) => {
  const e = document.createElement(tag);
  if (text != null) e.textContent = text;
  if (cls) e.className = cls;
  return e;
};
const button = (text, fn) => {
  const b = el('button', text);
  b.onclick = () => Promise.resolve().then(fn).catch(e => showAlert(e.message));
  return b;
};
const types = ['events', 'memos', 'lists'];
const labels = {
  ko: ['새 프로젝트', '프로젝트 이름', '연결할 자료', '연결', '연결 해제', '이름 변경', '삭제', '뒤로', '연결된 자료 없음', '일정', '메모', '리스트', '계산', '검색', '삭제하시겠습니까? 원본 자료는 유지됩니다.', '프로젝트 없음'],
  en: ['New project', 'Project name', 'Link an item', 'Link', 'Unlink', 'Rename', 'Delete', 'Back', 'No linked items', 'Events', 'Notes', 'Lists', 'Calculations', 'Search', 'Delete project? Original items are kept.', 'No projects'],
  ja: ['新規プロジェクト', 'プロジェクト名', '関連資料', 'リンク', '解除', '名前変更', '削除', '戻る', '関連資料なし', '予定', 'メモ', 'リスト', '計算', '検索', '削除しますか？元の資料は保持されます。', 'プロジェクトなし']
};
export async function projectScreen(root, db, prefs, open, targetId = null) {
  const L = labels[prefs.language] || labels.ko;
  let current = targetId,
    category = 0, managing=false;
  const draw = async () => {
    const [projects, relations, ...data] = await Promise.all(['projects', 'relations', ...types].map(s => all(db, s)));
    if (!root.isConnected) return;
    root.replaceChildren();
    const p = projects.find(x => x.id === current && !x.deletedAt);
    const records = data.flatMap((a, i) => a.filter(x => !x.deletedAt).map(x => ({
      type: types[i],
      id: x.id,
      name: x.title || x.name || x.content?.slice(0, 60) || '—',
      label: L[9 + i],
      createdAt: x.createdAt || ''
    })));
    if (!p) {
      root.append(button('+ ' + L[0], async () => {
        const name = await askPrompt(L[1]);
        if (!name?.trim()) return;
        const id = crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
        await write(db, 'projects', {
          id,
          name: name.trim(),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          deletedAt: null
        });
        open('projects',id);
      }));
      root.append(action(tr(prefs,'템플릿으로 시작','Start from template','テンプレートから作成'),()=>projectTemplate(db,prefs,open),'project-template'));
      for (const x of projects.filter(x => !x.deletedAt)) {
        const c = el('section', null, 'card');
        c.append(button(x.name, () => {
          touchRecent(db, "projects", x.id);
          return open('projects',x.id);
        }));
        root.append(c);
      }
      if (!projects.some(x => !x.deletedAt)) root.append(el('p', L[15]));
      const trash = el('details', null, 'card');
      trash.append(el('summary', tr(prefs, '프로젝트 휴지통', 'Project trash', 'プロジェクトのごみ箱')));
      for (const x of projects.filter(x => x.deletedAt)) {
        const row = el('div', null, 'memo-row');
        row.append(el('span', x.name), button(tr(prefs, '복원', 'Restore', '復元'), async () => {
          await write(db, 'projects', {
            ...x,
            deletedAt: null,
            updatedAt: new Date().toISOString()
          });
          await remove(db, 'trash', x.id);
          await draw();
        }));
        trash.append(row);
      }
      root.append(trash);
      return;
    }
    const nav = el('div', null, 'memo-row');
    nav.append(button(L[7], () => {
      open('projects');
    }), button(L[5], async () => {
      const name = await askPrompt(L[1], p.name);
      if (name?.trim()) {
        await write(db, 'projects', {
          ...p,
          name: name.trim(),
          updatedAt: new Date().toISOString()
        });
        await draw();
      }
    }), button(L[6], async () => {
      if (await askConfirm(L[14])) {
        const deletedAt = new Date().toISOString();
        await write(db, 'projects', {
          ...p,
          deletedAt
        });
        await write(db, 'trash', {
          id: p.id,
          targetId: p.id,
          type: 'projects',
          deletedAt
        });
        open('projects');
      }
    }));
    root.append(nav, el('h2', p.name));
    const overview=el('section',null,'card project-overview');
    root.append(overview);
    await summary(db,p,overview);
    if(!root.isConnected)return;
    const links = relations.filter(r => r.sourceId === p.id && r.sourceType === 'projects');
    const linked = el('section', null, 'card');
    let count = 0;
    const manage=el('details',null,'manage-links');
    manage.open=managing;
    manage.ontoggle=()=>{if(manage.isConnected)managing=manage.open};
    manage.append(el('summary',tr(prefs,'연결 관리','Manage links','リンク管理')));
    let lastType;
    for (const r of links.sort((a,b)=>types.indexOf(a.targetType)-types.indexOf(b.targetType))) {
      const x = records.find(x => x.id === r.targetId && x.type === r.targetType);
      if (!x) continue;
      count++;
      const row = el('div', null, 'memo-row');
      if(lastType!==x.type)linked.append(el('h3',x.label));
      lastType=x.type;
      linked.append(button(x.label + ' · ' + x.name, () => open(x.type, x.id)));
      row.append(el('span',x.name),button(L[4], async () => {
        await remove(db, 'relations', r.id);
        await draw();
      }));
      manage.append(row);
    }
    if (!count) linked.append(el('p', L[8]));
    root.append(linked);
    const c = el('section', null, 'card'),
      select = el('select');
    for (const x of records.filter(x => x.type === types[category] && !links.some(r => r.targetId === x.id && r.targetType === x.type)).sort((a, b) => b.createdAt.localeCompare(a.createdAt))) {
      const o = el('option', x.label + ' · ' + x.name);
      o.value = JSON.stringify([x.type, x.id]);
      select.append(o);
    }
    const add = button(L[3], async () => {
      if (!select.value) return;
      const [targetType, targetId] = JSON.parse(select.value);
      await write(db, 'relations', {
        id: p.id + ':' + targetType + ':' + targetId,
        sourceId: p.id,
        sourceType: 'projects',
        targetId,
        targetType,
        updatedAt: new Date().toISOString()
      });
      await draw();
    });
    add.disabled = !select.options.length;
    const tabs = el('div', null, 'project-tabs');
    types.forEach((t, i) => {
      const b = button(L[9 + i], () => {
        category = i;
        return draw();
      });
      b.setAttribute('aria-pressed', String(i === category));
      tabs.append(b);
    });
    c.append(el('h3', L[2]), tabs, select, add);
    manage.append(c);root.append(manage);
  };
  await draw();
}
export async function globalSearch(root, db, prefs, open) {
  const L = labels[prefs.language] || labels.ko;
  const input = el('input');
  input.type = 'search';
  input.placeholder = L[13];
  const results = el('div');
  const filter=el('select');
  const projectLabel=tr(prefs,'프로젝트','Projects','プロジェクト');
  const categories=[L[9],L[10],L[11],projectLabel];
  const options=[tr(prefs,'전체','All','すべて'),...categories,tr(prefs,'미완료','Open','未完了'),tr(prefs,'기한 지남','Overdue','期限超過'),tr(prefs,'사진','Photos','写真'),tr(prefs,'링크','Links','リンク'),tr(prefs,'중요','Important','重要')];
  options.forEach((name,i)=>filter.append(new Option(name,String(i))));
  filter.setAttribute('aria-label',tr(prefs,'검색 필터','Filter','絞り込み'));
  filter.value=history.state?.filter||'0';
  root.append(input,filter,results);
  const kinds=[...types,'projects'];
  const [events,memos,lists,projects,items,photos]=await Promise.all([...kinds,'listItems','attachments'].map(s=>all(db,s)));
  const withPhoto=new Set(photos.map(p=>p.ownerId));
  const children=new Map();
  for(const item of items.filter(i=>!i.deletedAt)){
    if(!children.has(item.listId))children.set(item.listId,[]);
    children.get(item.listId).push(item);
  }
  const records=[events,memos,lists,projects];
  const caption=(x)=>x.title||x.name||x.content?.slice(0,60)||'—';
  const draw=()=>{
    results.replaceChildren();
    const q=input.value.trim().toLocaleLowerCase(),f=Number(filter.value);
    if(!q&&!f)return;
    function matches(x,task=false){
      if(f===5&&(!task||x.completed))return false;
      if(f===6&&(!task||x.completed||!x.dueDate||x.dueDate>=today()))return false;
      if(f===7&&!withPhoto.has(x.id))return false;
      if(f===8&&!x.link&&!x.links?.length)return false;
      if(f===9&&x.priority!=='high'&&!x.pinned)return false;
      return !q||[x.title,x.name,x.content,x.note,x.description,x.location,x.group,x.link,...(x.links||[])].some(v=>typeof v==='string'&&v.toLocaleLowerCase().includes(q));
    }
    for(const [i,group] of records.entries())for(const x of group){
      if(x.deletedAt||(f>=1&&f<=4&&i!==f-1))continue;
      const hits=i===2?(children.get(x.id)||[]).filter(item=>matches(item,true)):[];
      if(!matches(x,i===0)&&!hits.length)continue;
      const card=el('section',null,'card search-result');
      card.append(button(categories[i]+' · '+caption(x),()=>open(kinds[i],x.id)));
      if(hits.length){
        card.append(el('small',tr(prefs,'일치','Matches','一致')+' · '+hits.length));
        for(const item of hits){
          const link=button(item.name,()=>open('lists',x.id+'/'+encodeURIComponent(item.id)));
          link.className='search-item';card.append(link);
        }
      }
      results.append(card);
    }
    if(!results.childElementCount)results.append(el('p',tr(prefs,'검색 결과가 없습니다.','No results found.','検索結果がありません。')));
  };
  input.value=history.state?.searchTerm||'';
  input.oninput=filter.onchange=()=>{
    history.replaceState({...history.state,searchTerm:input.value,filter:filter.value},'');draw()
  };
  draw();
  input.focus();
}
const tr = (p, k, e, j) => ({
  ko: k,
  en: e,
  ja: j
})[p.language] || k;
export async function linkProject(db, prefs, type, id) {
  const projects = (await all(db, 'projects')).filter(x => !x.deletedAt).sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  const links = await all(db, 'relations');
  const dialog = el('dialog', null, 'project-dialog');
  dialog.append(el('h3', tr(prefs, '프로젝트 연결', 'Link project', 'プロジェクトにリンク')));
  for (const p of projects) {
    const linked = links.some(r => r.sourceId === p.id && r.targetType === type && r.targetId === id);
    const b = button(p.name + (linked ? ' ✓' : ''), async () => {
      await write(db, 'relations', {
        id: p.id + ':' + type + ':' + id,
        sourceId: p.id,
        sourceType: 'projects',
        targetId: id,
        targetType: type,
        updatedAt: new Date().toISOString()
      });
      dialog.close();
    });
    b.disabled = linked;
    dialog.append(b);
  }
  if (!projects.length) dialog.append(el('p', tr(prefs, '먼저 프로젝트를 생성하세요.', 'Create a project first.', '先にプロジェクトを作成してください。')));
  dialog.append(button(tr(prefs, '닫기', 'Close', '閉じる'), () => dialog.close()));
  document.body.append(dialog);
  dialog.onclose = () => dialog.remove();
  dialog.showModal();
}
