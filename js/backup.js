import { unify } from './migration.js?v=130';
import { askConfirm, askPrompt, showAlert, choose, folderMenu } from './interaction.js?v=130';
import { stores, write } from './database.js?v=130';
const keys = ['daybox-calc-layout', 'daybox-list-layout'];
const req = r => new Promise((ok, no) => {
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
const done = t => new Promise((ok, no) => {
  t.oncomplete = ok;
  t.onabort = () => no(t.error || Error('Transaction aborted'));
  t.onerror = () => no(t.error);
});
export async function snapshot(db) {
  const t = db.transaction(stores),
    end = done(t);
  const rows = await Promise.all(stores.map(s => req(t.objectStore(s).getAll())));
  await end;
  return Object.fromEntries(stores.map((s, i) => [s, rows[i]]));
}
export async function encode(v) {
  if (v instanceof Blob) {
    const bytes = new Uint8Array(await v.arrayBuffer());
    let str = '';
    for (let i = 0; i < bytes.length; i += 16384) str += String.fromCharCode(...bytes.subarray(i, i + 16384));
    return {
      $dayboxBlob: btoa(str),
      type: v.type
    };
  }
  if (Array.isArray(v)) return Promise.all(v.map(encode));
  if (v && typeof v === 'object') return Object.fromEntries(await Promise.all(Object.entries(v).map(async ([k, x]) => [k, await encode(x)])));
  return v;
}
export function decode(v) {
  if (v && typeof v === 'object' && Object.hasOwn(v, '$dayboxBlob')) {
    if (typeof v.$dayboxBlob !== 'string' || typeof v.type !== 'string') throw Error('Invalid attachment');
    return new Blob([Uint8Array.from(atob(v.$dayboxBlob), c => c.charCodeAt(0))], {
      type: v.type
    });
  }
  if (Array.isArray(v)) return v.map(decode);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, decode(x)]));
  return v;
}
export async function makeBackup(db) {
  return {
    format: 'DAYBOX_FULL',
    version: 2,
    createdAt: new Date().toISOString(),
    data: await encode(await snapshot(db)),
    layouts: Object.fromEntries(keys.map(k => [k, localStorage.getItem(k)]))
  };
}
export function validate(b) {
  if (b?.format !== 'DAYBOX_FULL' || ![1, 2].includes(b.version) || !b.data || Object.keys(b.data).length !== stores.length) throw Error('Invalid DAYBOX backup');
  const data = decode(b.data);
  for (const s of stores) {
    if (!Array.isArray(data[s])) throw Error('Missing store: ' + s);
    const ids = new Set();
    for (const r of data[s]) {
      if (!r || typeof r.id !== 'string' || !r.id || ids.has(r.id)) throw Error('Invalid record: ' + s);
      ids.add(r.id);
    }
  }
  const p = data.settings.find(x => x.id === 'preferences');
  if (!p || !['ko', 'en', 'ja'].includes(p.language) || !['system', 'light', 'dark'].includes(p.theme) || !Array.isArray(p.widgets) || p.widgets.some(x => !['events', 'memos', 'lists', 'calculations', 'projects'].includes(x))) throw Error('Invalid preferences');
  for (const a of data.attachments) if (a.blob !== undefined && !(a.blob instanceof Blob)) throw Error('Invalid photo');
  const bases=new Map(data.lists.map(l=>[l.id,l.baseCurrency]));
  for(const item of data.listItems){
    const payment=item.payment;
    if(payment&&(bases.get(item.listId)!==payment.currency||typeof payment.amount!=='string'||typeof payment.date!=='string'||!/^-?\d+(?:\.\d+)?$/.test(payment.amount)||!/^\d{4}-\d{2}-\d{2}$/.test(payment.date)||!/^[A-Z]{3}$/.test(payment.currency)))throw Error('Invalid payment');
  }
  for(const t of data.settings.filter(s=>s.id.startsWith('template:'))){
    if(!Array.isArray(t.entries)||!t.options||!/^[A-Z]{3}$/.test(t.baseCurrency)||t.entries.some(entry=>typeof entry.name!=='string'))throw Error('Invalid template');
  }
  return data;
}
export async function restore(db, data) {
  data = unify(data);
  const t = db.transaction(stores, 'readwrite'),
    end = done(t);
  try {
    for (const s of stores) {
      const os = t.objectStore(s);
      os.clear();
      for (const r of data[s]) os.put(r);
    }
  } catch (e) {
    t.abort();
    await end.catch(() => {});
    throw e;
  }
  await end;
}
function download(b) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(b)], {
    type: 'application/json'
  }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'DAYBOX-backup-' + b.createdAt.replace(/[:.]/g, '-') + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
const types = ['events', 'memos', 'lists', 'listItems', 'calculations', 'calculationItems', 'projects'];
export async function trashAction(db, type, id, purge) {
  const t = db.transaction(stores, 'readwrite'),
    end = done(t);
  try {
    const rows = await Promise.all(stores.map(s => req(t.objectStore(s).getAll())));
    const d = Object.fromEntries(stores.map((s, i) => [s, rows[i]]));
    const r = d[type]?.find(x => x.id === id && x.deletedAt);
    if (r) {
      if (!purge) {
        t.objectStore(type).put({
          ...r,
          deletedAt: null
        });
        t.objectStore('trash').delete(id);
      } else {
        const targets = [[type, id]];
        if (type === 'lists') for (const x of d.listItems.filter(x => x.listId === id)) targets.push(['listItems', x.id]);
        if (type === 'calculations') for (const x of d.calculationItems.filter(x => x.calculationId === id)) targets.push(['calculationItems', x.id]);
        const ids = new Set(targets.map(x => x[1]));
        for (const [s, k] of targets) {
          t.objectStore(s).delete(k);
          t.objectStore('trash').delete(k);
        }
        for (const s of ['attachments', 'relations', 'favorites', 'recentItems', 'eventExceptions']) for (const x of d[s]) if ([x.ownerId, x.sourceId, x.targetId, x.eventId].some(k => ids.has(k))) t.objectStore(s).delete(x.id);
      }
    }
  } catch (e) {
    t.abort();
    await end.catch(() => {});
    throw e;
  }
  await end;
}
export async function cleanup(db) {
  const d = await snapshot(db);
  for (const s of types) for (const x of d[s]) if (x.deletedAt && Date.now() - Date.parse(x.deletedAt) >= 30 * 86400000) await trashAction(db, s, x.id, true);
}
export function backupScreen(root, db, prefs) {
  const tr = (k, e, j) => ({
    ko: k,
    en: e,
    ja: j
  })[prefs.language] || k;
  const el = (tag, text) => {
    const n = document.createElement(tag);
    if (text) n.textContent = text;
    return n;
  };
  const c = el('section');
  c.className = 'card';
  root.append(c);
  const msg = el('p');
  const btn = (label, fn) => {
    const b = el('button', label);
    b.onclick = async () => {
      for (const x of c.querySelectorAll('button,input')) x.disabled = true;
      try {
        await fn();
      } catch (e) {
        msg.textContent = tr('실패: ', 'Failed: ', '失敗: ') + e.message;
      } finally {
        for (const x of c.querySelectorAll('button,input')) x.disabled = false;
      }
    };
    return b;
  };
  const file = el('input');
  file.type = 'file';
  file.accept = '.json,application/json';
  const backup = async () => {
    const b = await makeBackup(db);
    download(b);
    await write(db, 'settings', {
      id: 'backupMeta',
      lastBackup: b.createdAt
    });
    msg.textContent = tr('백업 다운로드를 요청했습니다. 파일을 확인하세요.', 'Backup download requested. Check the file.', 'バックアップファイルを確認してください。');
  };
  const report=el('section');report.className='backup-report';
  file.onchange=()=>{report.replaceChildren();msg.textContent=''};
  async function inspect(){
    report.replaceChildren();
    if(!file.files[0])throw Error(tr('파일을 선택하세요','Choose a file','ファイルを選択'));
    const b=JSON.parse(await file.files[0].text());
    const data=unify(validate(b));
    const current=await snapshot(db);
    const labels={events:tr('일정','Events','予定'),memos:tr('메모','Notes','メモ'),lists:tr('리스트','Lists','リスト'),listItems:tr('항목','Items','項目'),projects:tr('프로젝트','Projects','プロジェクト'),attachments:tr('사진','Photos','写真'),trash:tr('휴지통','Trash','ゴミ箱')};
    const lines=Object.entries(labels).map(([key,name])=>name+'  '+current[key].length+' → '+data[key].length);
    const info=tr('현재 기기 → 백업 파일','Device → backup','端末 → バックアップ')+'\n'+lines.join('\n');
    const date=b.createdAt?new Date(b.createdAt).toLocaleString(prefs.language):'—';
    report.append(el('strong',tr('형식 확인 완료','Format verified','形式を確認しました')),el('small',date),el('p',info));
    msg.textContent='';
    return {b,data,info};
  }
  const verify=btn(tr('백업 파일 확인','Verify file','ファイル確認'),inspect);
  verify.className='verify-backup';
  c.append(el('h2', tr('전체 백업 및 복원', 'Full backup & restore', '全体バックアップと復元')), el('p', tr('사진을 포함한 모든 자료를 하나의 JSON 파일에 저장합니다. 암호화되지 않으므로 안전하게 보관하세요.', 'All data and photos in one unencrypted JSON file. Keep it safe.', '写真を含む全データを暗号化されていないJSONに保存します。安全に保管してください。')), btn(tr('전체 백업 다운로드', 'Download full backup', '全体バックアップ'), backup), el('h3', tr('다른 기기에서 가져오기', 'Restore from another device', '他の端末から復元')), file, verify,report,btn(tr('전체 복원','Restore all','全体復元'),async()=>{
    const {b,data,info}=await inspect();
    if(!await askConfirm(tr('현재 자료 전체를 교체할까요?','Replace all current data?','現在のデータを置き換えますか？')+'\n'+info))return;
    await restore(db, data);
    for (const k of keys) {
      try {
        if (typeof b.layouts?.[k] === 'string') localStorage.setItem(k, b.layouts[k]);else localStorage.removeItem(k);
      } catch {}
    }
    location.reload();
  }), msg);
  const info = el('p');
  c.append(info);
  navigator.storage?.estimate?.().then(x => {
    info.textContent = tr('브라우저 저장 공간 사용량', 'Browser storage usage', 'ブラウザ使用容量') + ': ' + ((x.usage || 0) / 1048576).toFixed(1) + ' MB / ' + ((x.quota || 0) / 1048576).toFixed(0) + ' MB';
  }).catch(() => {});
  const trash = el('section');
  trash.className = 'card';
  root.append(trash);
  const draw = async () => {
    trash.replaceChildren(el('h2', tr('통합 휴지통', 'Unified trash', '統合ゴミ箱')));
    const d = await snapshot(db);
    for (const s of types) for (const x of d[s].filter(x => x.deletedAt)) {
      const row = el('div');
      row.className = 'memo-row';
      row.append(el('span', s + ' · ' + (x.title || x.name || x.content?.slice(0, 40) || x.id)), btn(tr('복원', 'Restore', '復元'), async () => {
        await trashAction(db, s, x.id, false);
        await draw();
      }), btn(tr('영구 삭제', 'Delete forever', '完全削除'), async () => {
        if (await askConfirm(tr('영구 삭제하시겠습니까?', 'Delete permanently?', '完全に削除しますか？'))) {
          await trashAction(db, s, x.id, true);
          await draw();
        }
      }));
      trash.append(row);
    }
    if (trash.children.length === 1) trash.append(el('p', tr('휴지통이 비어 있습니다.', 'Trash is empty.', 'ゴミ箱は空です。')));
  };
  draw().catch(e => msg.textContent = e.message);
}
