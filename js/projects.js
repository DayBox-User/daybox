import { askConfirm, askPrompt, showAlert, choose, folderMenu } from './interaction.js?v=123r1';
import { touchRecent } from './database.js?v=123r1';
import { write } from './database.js?v=123r1';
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
    category = 0;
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
    const links = relations.filter(r => r.sourceId === p.id && r.sourceType === 'projects');
    const linked = el('section', null, 'card');
    let count = 0;
    for (const r of links) {
      const x = records.find(x => x.id === r.targetId && x.type === r.targetType);
      if (!x) continue;
      count++;
      const row = el('div', null, 'memo-row');
      row.append(button(x.label + ' · ' + x.name, () => open(x.type, x.id)), button(L[4], async () => {
        await remove(db, 'relations', r.id);
        await draw();
      }));
      linked.append(row);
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
    root.append(c);
  };
  await draw();
}
export async function globalSearch(root, db, prefs, open) {
  const L = labels[prefs.language] || labels.ko;
  const input = el('input');
  input.type = 'search';
  input.placeholder = L[13];
  const results = el('div');
  root.append(input, results);
  const kinds=[...types,'projects'];
  const [events,memos,lists,projects,items]=await Promise.all([...kinds,'listItems'].map(s=>all(db,s)));
  const records=[events,memos,lists,projects];
  const caption=(x)=>x.title||x.name||x.content?.slice(0,60)||'—';
  const draw=()=>{
    results.replaceChildren();
    const q=input.value.trim().toLocaleLowerCase();
    if(!q)return;
    const matches=x=>[x.title,x.name,x.content,x.note,x.description,x.location].some(v=>typeof v==='string'&&v.toLocaleLowerCase().includes(q));
    for(const [i,group] of records.entries()) for(const x of group){
      if(x.deletedAt)continue;
      const child=i===2&&items.find(y=>y.listId===x.id&&!y.deletedAt&&matches(y));
      if(!matches(x)&&!child)continue;
      const c=el('section',null,'card');
      const category=i===3?tr(prefs,'프로젝트','Projects','プロジェクト'):L[9+i];
      c.append(button(category+' · '+caption(x),()=>open(kinds[i],x.id)));
      if(child)c.append(el('p',child.name));
      results.append(c);
    }
    if(!results.childElementCount)results.append(el('p',tr(prefs,'검색 결과가 없습니다.','No results found.','検索結果がありません。')));
  };
  input.value=history.state?.searchTerm||'';
  input.oninput=()=>{history.replaceState({...history.state,searchTerm:input.value},'');draw()};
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
