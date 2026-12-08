import { trashAction } from './backup.js?v=121';
import { dec, mul, plus, negate, fmt, decimal, rateFor, totals, unpaid } from './money.js?v=121';
import { rateFields } from './rates.js?v=121';
import { askConfirm, askPrompt, showAlert, choose, folderMenu } from './interaction.js?v=121';
import { folderOrdering } from './folder-order.js?v=121';
import { touchRecent } from './database.js?v=121';
import { linkProject } from './projects.js?v=121';
const rawMoney = v => String(v ?? '').replaceAll(',', '');
const groupedMoney = v => rawMoney(v).replace(/^(-?)(\d+)(.*)$/, (_, sign, whole, rest) => sign + whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + rest);
function moneyInput(v = '') {
  const x = document.createElement('input');
  x.type = 'text';
  x.inputMode = 'decimal';
  x.value = groupedMoney(v);
  x.addEventListener('input', () => {
    const pos = x.selectionStart ?? x.value.length;
    const tail = rawMoney(x.value.slice(pos)).length;
    x.value = groupedMoney(x.value);
    let i = x.value.length;
    let n = tail;
    while (i > 0 && n > 0) {
      if (x.value[--i] !== ',') n--;
    }
    x.setSelectionRange(i, i);
  });
  return x;
}
const all = (db, s) => new Promise((ok, no) => {
  const r = db.transaction(s).objectStore(s).getAll();
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
const tx = (db, ops) => new Promise((ok, no) => {
  const t = db.transaction([...new Set(ops.map(x => x[0]))], 'readwrite');
  for (const [s, v, d] of ops) d ? t.objectStore(s).delete(v) : t.objectStore(s).put(v);
  t.oncomplete = ok;
  t.onabort = t.onerror = () => no(t.error);
});
const id = () => crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''),
  now = () => new Date().toISOString();
const words = {
  ko: '새 리스트|이름|유형|일반|할 일|장보기|위시리스트|여행|사용자 지정|새 항목|수량|단가|통화|메모|기한|우선순위|보통|높음|낮음|저장 및 완료|뒤로|삭제|복원|휴지통|즐겨찾기|복제|완료 상태 유지?|전체 체크 해제|완료 항목 접기|완료 항목 삭제|검색|사진|원본 저장|링크|추가|CSV 저장|텍스트 저장|복사|저장됨|저장 실패|영구 삭제|정말 진행하시겠습니까?|전체|완료|미완료|계산으로 복사|이름 변경',
  en: 'New list|Name|Type|General|To do|Groceries|Wishlist|Travel|Custom|New item|Quantity|Unit price|Currency|Note|Due date|Priority|Normal|High|Low|Save and finish|Back|Delete|Restore|Trash|Favorites|Duplicate|Keep completed status?|Uncheck all|Collapse completed|Delete completed|Search|Photo|Keep original|Link|Add|Export CSV|Export text|Copy|Saved|Save failed|Delete permanently|Continue?|All|Done|Open|Copy to calculation|Rename',
  ja: '新規リスト|名前|種類|一般|やること|買い物|欲しいもの|旅行|カスタム|新規項目|数量|単価|通貨|メモ|期限|優先度|普通|高|低|保存して完了|戻る|削除|復元|ゴミ箱|お気に入り|複製|完了状態を維持？|すべてのチェックを解除|完了項目を折りたたむ|完了項目を削除|検索|写真|原本保存|リンク|追加|CSV保存|テキスト保存|コピー|保存済み|保存失敗|完全削除|実行しますか？|すべて|完了|未完了|計算にコピー|名前変更'
};
export async function listCount(db) {
  return (await all(db, 'lists')).filter(x => !x.deletedAt).length;
}
export async function checklistScreen(root, db, prefs, targetId = null) {
  const L = (words[prefs.language] || words.ko).split('|');
  const e = (tag, text, cls) => {
    const x = document.createElement(tag);
    if (text !== undefined) x.textContent = text;
    if (cls) x.className = cls;
    return x;
  };
  const box = () => e('section', undefined, 'card');
  const row = () => e('div', undefined, 'memo-row');
  let busy = false;
  const b = (text, fn, cls) => {
    const x = e('button', text, cls);
    x.onclick = async () => {
      if (busy) return;
      busy = true;
      x.disabled = true;
      try {
        await fn();
      } catch (err) {
        showAlert(L[39] + ': ' + err.message);
      } finally {
        busy = false;
        x.disabled = false;
      }
    };
    return x;
  };
  const field = (label, x) => {
    const l = e('label', label, 'memo-field');
    l.append(x);
    return l;
  };
  const input = (v = '', type = 'text') => {
    const x = e('input');
    x.type = type;
    x.value = v ?? '';
    return x;
  };
  const select = (vals, v) => {
    const x = e('select');
    for (const [k, l] of vals) {
      const o = e('option', l);
      o.value = k;
      x.append(o);
    }
    x.value = v;
    return x;
  };
  const types = ['general', 'todo', 'grocery', 'wish', 'travel', 'custom'];
  const typeOptions = types.map((k, i) => [k, L[i + 3]]);
  const T = {
    ko: ['폴더별 보기', '전체 리스트', '새 폴더', '미분류', '폴더', '리스트 항목 작성', '더보기', '완료 상태 유지', '체크 해제 후 복제', '폴더 삭제 시 리스트는 미분류로 이동합니다.'],
    en: ['Folders', 'All lists', 'New folder', 'Unfiled', 'Folder', 'Add list items', 'More', 'Keep checks', 'Duplicate unchecked', 'Lists will move to Unfiled.'],
    ja: ['フォルダ別', '全リスト', '新規フォルダ', '未分類', 'フォルダ', '項目を作成', 'その他', 'チェックを維持', 'チェック解除して複製', 'リストは未分類に移動します。']
  }[prefs.language] || [];
  const C = {
    ko: ['기준 통화', '예산', '합계', '잔여 예산', '환율 설정', '환율 적용일', '미설정 환율', '금액 × 수량', '결제 완료', '예산 초과', '기준 통화 1단위가 아니라 외화 1단위당 기준 통화 금액을 입력하세요.'],
    en: ['Base currency', 'Budget', 'Total', 'Remaining budget', 'Exchange rates', 'Rate date', 'Missing rates', 'Amount × quantity', 'Paid', 'Over budget', 'Enter base currency per one foreign currency unit.'],
    ja: ['基準通貨', '予算', '合計', '残り予算', '為替設定', '適用日', '未設定レート', '金額 × 数量', '支払済み', '予算超過', '外貨1単位あたりの基準通貨額を入力してください。']
  }[prefs.language];
  const remainingLabel = {
    ko: '남은 합계',
    en: 'Remaining total',
    ja: '残り合計'
  }[prefs.language];
  const Q = {
    ko: ['수량 사용', '수량을 끄면 금액만 합산합니다. 기존 수량은 보존됩니다.', '미결제 금액'],
    en: ['Use quantity', 'When off, sum amounts only. Saved quantities are retained.', 'Unpaid'],
    ja: ['数量を使用', 'オフの場合は金額のみ合計します。保存済み数量は保持されます。', '未払い']
  }[prefs.language] || [];
  const quantityEnabled = l => l.quantityEnabled !== false;
  const qLabel = {
    ko: '수량 사용',
    en: 'Use quantity',
    ja: '数量を使用'
  }[prefs.language];
  const fo = await folderOrdering(db, "checklist", prefs.language);
  let cardEditing = false,
    detailEditing = false;
  const editLabel = {
    ko: '편집',
    en: 'Edit',
    ja: '編集'
  }[prefs.language];
  let filter = 'all',
    query = '',
    current = targetId,
    folder = undefined,
    layout = localStorage.getItem('daybox-list-layout') || localStorage.getItem('daybox-calc-layout') || 'all';
  let lists, items, photos, favs, folders;
  const load = async () => {
    [lists, items, photos, favs, folders] = await Promise.all(['lists', 'listItems', 'attachments', 'favorites', 'folders'].map(s => all(db, s)));
    folders = folders.filter(f => f.kind === 'checklist' && !f.deletedAt);
  };
  await load();
  const active = l => items.filter(x => x.listId === l.id && !x.deletedAt).sort(orderCompare);
  const fav = l => favs.find(f => f.type === 'lists' && f.targetId === l.id);
  const trash = (s, x) => [[s, {
    ...x,
    deletedAt: now()
  }], ['trash', {
    id: x.id,
    targetId: x.id,
    type: s,
    deletedAt: now()
  }]];
  const orderCompare = (a, b) => (Number.isFinite(a.manualOrder) ? a.manualOrder : Infinity) - (Number.isFinite(b.manualOrder) ? b.manualOrder : Infinity) || 0;
  const cardCompare = (a, b) => orderCompare(a, b) || String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
  const reorder = async (store, arr, from, to) => {
    if (from === to || to < 0 || to >= arr.length) return;
    const fresh = await all(db, store);
    const ordered = [...arr];
    ordered.splice(to, 0, ordered.splice(from, 1)[0]);
    const universe = store === 'listItems' ? fresh.filter(y => !y.deletedAt && y.listId === arr[0].listId).sort(orderCompare) : store === 'lists' ? fresh.filter(y => !y.deletedAt).sort(cardCompare) : arr;
    const selected = new Set(arr.map(y => y.id));
    let pos = 0;
    const merged = universe.map(y => selected.has(y.id) ? ordered[pos++] : y);
    const ops = merged.map((x, i) => {
      const record = fresh.find(y => y.id === x.id);
      if (!record) throw Error(L[39]);
      return [store, {
        ...record,
        manualOrder: i
      }];
    });
    await tx(db, ops);
    await refresh();
  };
  const orderControls = (store, arr, x, before = async () => {}) => {
    const i = arr.findIndex(y => y.id === x.id),
      r = e('div', undefined, 'order-controls');
    const labels = {
      ko: ['위로 이동', '아래로 이동'],
      en: ['Move up', 'Move down'],
      ja: ['上へ移動', '下へ移動']
    }[prefs.language];
    for (const [d, t, k] of [[-1, '↑', 0], [1, '↓', 1]]) {
      const btn = b(t, async () => {
        await before();
        await reorder(store, arr, i, i + d);
      });
      btn.disabled = i + d < 0 || i + d >= arr.length;
      btn.setAttribute('aria-label', labels[k] + ' ' + x.name);
      r.append(btn);
    }
    return r;
  };
  const refresh = async () => {
    await load();
    draw();
  };
  const download = (text, name, type) => {
    const u = URL.createObjectURL(new Blob([text], {
      type
    }));
    const a = e('a');
    a.href = u;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(u), 1000);
  };
  function draw() {
    if (!root.isConnected) return;
    root.replaceChildren();
    root.classList.remove("detail-view", "editor-view");
    if (current) {
      const l = lists.find(x => x.id === current && !x.deletedAt);
      if (l) {
        if (l.calculationEnabled) moneyDetail(l);else detail(l);
        return;
      }
      current = null;
    }
    const bar = row();
    bar.className = 'memo-row memo-top';
    bar.append(b(L[0], () => listEditor(null), 'primary'), b(T[2], async () => {
      const name = await askPrompt(T[2]);
      if (name?.trim()) {
        await tx(db, [['folders', {
          id: id(),
          kind: 'checklist',
          name: name.trim(),
          createdAt: now(),
          updatedAt: now()
        }]]);
        layout = 'folder';
        folder = undefined;
        filter = 'all';
        cardEditing = false;
        localStorage.setItem('daybox-list-layout', layout);
        await refresh();
      }
    }));
    const search = input(query, 'search');
    search.placeholder = L[30];
    root.append(bar, search);
    const modes = row();
    modes.className = 'memo-row memo-layout';
    for (const [k, i] of [['folder', 0], ['all', 1]]) {
      const x = b(T[i], () => {
        fo.editing = false;
        cardEditing = false;
        layout = k;
        folder = undefined;
        localStorage.setItem('daybox-list-layout', k);
        draw();
      }, layout === k ? 'primary' : '');
      x.setAttribute('aria-pressed', String(layout === k));
      modes.append(x);
    }
    root.append(modes);
    const filters = row();
    filters.className = 'memo-row';
    for (const [k, i] of [['all', 42], ['fav', 24], ['trash', 23]]) filters.append(b(L[i], () => {
      fo.editing = false;
      cardEditing = false;
      filter = k;
      folder = undefined;
      draw();
    }, filter === k ? 'primary' : ''));
    filters.classList.add("folder-filter-row");
    if (layout === 'folder' && filter === 'all' && folder === undefined && !query) filters.append(fo.toggle(draw));
    root.append(filters);
    if (filter === 'all' && !query && (layout === 'all' || folder !== undefined)) filters.append(b(cardEditing ? L[43] : editLabel, () => {
      cardEditing = !cardEditing;
      draw();
    }, 'folder-order-toggle'));
    const grid = e('div', undefined, 'memo-library');
    root.append(grid);
    const show = () => {
      grid.replaceChildren();
      const grouped = filter === 'all' && layout === 'folder' && !query;
      const fid = l => folders.some(f => f.id === l.folderId) ? l.folderId : null;
      if (grouped && folder === undefined) {
        const fs = fo.sort([{
          id: null,
          name: T[3]
        }, ...folders]);
        for (const f of fs) {
          const c = box();
          c.append(b('▱ ' + f.name + ' · ' + lists.filter(l => !l.deletedAt && fid(l) === f.id).length + '  ›', () => {
            fo.editing = false;
            folder = f.id;
            draw();
          }, 'folder-open'));
          if (fo.editing) {
            c.firstChild.disabled = true;
            c.append(fo.controls(fs, f, draw));
          }
          grid.append(c);
        }
        return;
      }
      if (grouped) grid.append(b('‹ ' + ({
        ko: '폴더 목록',
        en: 'Folders',
        ja: 'フォルダ一覧'
      }[prefs.language] || 'Folders'), () => {
        folder = undefined;
        cardEditing = false;
        draw();
      }, 'library-folder-back'));
      const group = box(),
        h = row();
      h.className = 'memo-row library-folder-heading';
      const f = folders.find(x => x.id === folder);
      h.append(e('h2', grouped ? f?.name || T[3] : T[1]));
      if (grouped && f) {
        const menu = e("div", undefined, "library-folder-menu");
        menu.hidden = true;
        const more = b({
          ko: "⋯ 더보기",
          en: "⋯ More",
          ja: "⋯ その他"
        }[prefs.language], () => folderMenu(menu));
        more.setAttribute("aria-expanded", "false");
        h.append(more);
        menu.append(b(L[46], async () => {
          const name = await askPrompt(L[46], f.name);
          if (name?.trim()) {
            await tx(db, [['folders', {
              ...f,
              name: name.trim(),
              updatedAt: now()
            }]]);
            await refresh();
          }
        }), b(L[21], async () => {
          if (await askConfirm(T[9])) {
            await tx(db, [['folders', f.id, true], ...lists.filter(l => l.folderId === f.id).map(l => ['lists', {
              ...l,
              folderId: null
            }])]);
            folder = undefined;
            cardEditing = false;
            await refresh();
          }
        }));
        h.append(menu);
      }
      if (grouped) {
        const header = box();
        header.classList.add("library-folder-header");
        header.append(h);
        grid.append(header);
      } else group.append(h);
      grid.append(group);
      for (const l of lists.filter(x => (filter === 'trash' ? x.deletedAt : !x.deletedAt) && (filter !== 'fav' || fav(x)) && (!grouped || fid(x) === folder) && [x.name, ...active(x).map(y => y.name)].join(' ').toLowerCase().includes(query.toLowerCase())).sort(cardCompare)) {
        const c = box(),
          a = active(l),
          n = a.filter(x => x.completed).length;
        if (filter === 'trash') {
          c.className = 'memo-item';
          c.append(e('h2', l.name), b(L[22], async () => {
            await tx(db, [['lists', {
              ...l,
              deletedAt: null
            }], ['trash', l.id, true]]);
            await refresh();
          }), b(L[40], async () => {
            if (!(await askConfirm(L[41]))) return;
            await trashAction(db, 'lists', l.id, true);
            await refresh();
          }));
        } else {
          const open = b((fav(l) ? '★ ' : '') + l.name, () => {
            cardEditing = false;
            detailEditing = false;
            current = l.id;
            draw();
            window.scrollTo(0, 0);
          }, 'memo-open');
          c.className = 'memo-item memo-tappable';
          c.append(open);
          if (!grouped) c.append(e('small', folders.find(f => f.id === l.folderId)?.name || T[3]));
          if (l.calculationEnabled) {
            const r = totals(l, a);
            c.append(e('p', fmt(r.sum, l.baseCurrency) + (r.missing.size ? ' · ' + C[6] : '')));
          }
          c.append(e('small', typeOptions.find(x => x[0] === l.type)?.[1] || L[3]));
          c.append(e('p', `${n}/${a.length} · ${a.length ? Math.round(n / a.length * 100) : 0}%`));
          const p = e('progress');
          p.max = a.length || 1;
          p.value = n;
          c.append(p, e('small', new Date(l.updatedAt).toLocaleString(prefs.language)));
          c.onclick = ev => {
            if (!cardEditing && !ev.target.closest('button,a')) open.click();
          };
          if (cardEditing && filter === 'all' && !query) {
            open.disabled = true;
            c.append(orderControls('lists', lists.filter(x => !x.deletedAt && (!grouped || fid(x) === folder)).sort(cardCompare), l));
          }
        }
        group.append(c);
      }
      if (filter === 'trash') for (const x of items.filter(x => x.deletedAt && !lists.find(l => l.id === x.listId)?.deletedAt)) {
        const c = box();
        c.append(e('h2', x.name), b(L[22], async () => {
          await tx(db, [['listItems', {
            ...x,
            deletedAt: null
          }], ['trash', x.id, true]]);
          await refresh();
        }), b(L[40], async () => {
          if (await askConfirm(L[41])) {
            await trashAction(db, 'listItems', x.id, true);
            await refresh();
          }
        }));
        group.append(c);
      }
    };
    search.oninput = () => {
      query = search.value;
      fo.editing = false;
      cardEditing = false;
      const toggle = filters.querySelector(".folder-order-toggle");
      if (toggle) toggle.hidden = !!query;
      if (!query) {
        draw();
        return;
      } else if (!query && layout === 'folder' && filter === 'all' && folder === undefined) filters.append(fo.toggle(draw));
      if (toggle) {
        toggle.textContent = fo.toggle(draw).textContent;
        toggle.classList.remove("primary");
        toggle.setAttribute("aria-pressed", "false");
      }
      show();
    };
    show();
  }
  const modeLabel = {
    ko: '계산 기능',
    en: 'Calculation',
    ja: '計算機能'
  }[prefs.language];
  function modeSwitch(enabled) {
    const control = input('', 'checkbox');
    control.checked = enabled;
    control.setAttribute('role', 'switch');
    const label = field(modeLabel, control);
    label.classList.add('quantity-setting');
    return {
      label,
      control
    };
  }
  function detailSwitch(head, list, flush = () => Promise.resolve()) {
    const {
      label,
      control
    } = modeSwitch(list.calculationEnabled);
    control.onchange = async () => {
      control.disabled = true;
      try {
        await flush();
        const saved = (await all(db, 'lists')).find(row => row.id === list.id);
        await tx(db, [['lists', {
          ...saved,
          calculationEnabled: control.checked,
          updatedAt: now()
        }]]);
        detailEditing = false;
        await refresh();
      } catch (error) {
        control.checked = list.calculationEnabled;
        showAlert(error.message);
      } finally {
        control.disabled = false;
      }
    };
    head.append(label);
  }
  function listEditor(l) {
    detailEditing = false;
    cardEditing = false;
    root.replaceChildren();
    root.classList.remove("detail-view");
    root.classList.add("editor-view");
    window.scrollTo(0, 0);
    const c = box(),
      name = input(l?.name),
      type = select(typeOptions, l?.type || 'general'),
      fs = select([['', T[3]], ...folders.map(f => [f.id, f.name])], l ? l.folderId || '' : folder || '');
    const useQty = input('', 'checkbox');
    useQty.checked = l ? quantityEnabled(l) : false;
    useQty.setAttribute('role', 'switch');
    const qfield = field(qLabel, useQty);
    qfield.classList.add('quantity-setting');
    const mode = modeSwitch(!!l?.calculationEnabled);
    const base = select(prefs.currencies.map(k => [k, k]), l?.baseCurrency || prefs.currency);
    const baseField = field(C[0], base);
    baseField.hidden = !mode.control.checked;
    mode.control.onchange = () => baseField.hidden = !mode.control.checked;
    c.append(field(L[1], name), field(L[2], type), mode.label, baseField, qfield, field(T[4], fs), b(L[20], draw), b(l ? L[19] : T[5], async () => {
      if (!name.value.trim()) {
        name.required = true;
        name.reportValidity();
        return;
      }
      if (l && mode.control.checked && base.value !== l.baseCurrency && !(await askConfirm({
        ko: '기준 통화를 변경하면 기존 환율이 초기화되며 예산 숫자는 유지됩니다. 계속할까요?',
        en: 'Changing the base currency resets exchange rates and keeps the budget number. Continue?',
        ja: '基準通貨を変更するとレートがリセットされ、予算の数値は維持されます。続けますか？'
      }[prefs.language]))) return;
      const changed = l && mode.control.checked && base.value !== l.baseCurrency;
      const x = {
        ...l,
        ...(changed ? {
          rates: {},
          quotes: {},
          bankRates: {},
          rateDate: ''
        } : {}),
        baseCurrency: mode.control.checked ? base.value : l?.baseCurrency || prefs.currency,
        calculationEnabled: mode.control.checked,
        id: l?.id || id(),
        name: name.value.trim(),
        type: type.value,
        quantityEnabled: useQty.checked,
        folderId: fs.value || null,
        collapse: l?.collapse ?? true,
        createdAt: l?.createdAt || now(),
        updatedAt: now(),
        deletedAt: null
      };
      await tx(db, [['lists', x]]);
      current = x.id;
      await refresh();
    }, 'primary'));
    root.append(c);
  }
  function moveFolder(l) {
    root.replaceChildren();
    root.classList.remove("detail-view", "editor-view");
    const M = {
      ko: ['폴더 이동', '현재 폴더', '이동할 폴더', '이동 및 완료', '이동할 폴더를 선택하세요.'],
      en: ['Move to folder', 'Current folder', 'Destination folder', 'Move and finish', 'Choose a destination folder.'],
      ja: ['フォルダ移動', '現在のフォルダ', '移動先', '移動して完了', '移動先を選択してください。']
    }[prefs.language] || ['Move to folder', 'Current folder', 'Destination folder', 'Move and finish', 'Choose a destination folder.'];
    const c = box(),
      existing = folders.find(f => f.id === l.folderId),
      fs = select([['', T[3]], ...folders.map(f => [f.id, f.name])], existing?.id || '');
    const choices = e('fieldset');
    choices.className = 'move-choices';
    choices.append(e('legend', M[2]));
    for (const o of fs.options) {
      const r = input(o.value, 'radio');
      r.name = 'move-folder';
      r.checked = o.value === fs.value;
      r.onchange = () => {
        fs.value = r.value;
      };
      const label = e('label');
      label.append(r, e('span', o.textContent));
      choices.append(label);
    }
    c.append(e('h2', M[0]), e('p', l.name), e('small', M[1] + ': ' + (existing?.name || T[3])), choices, b(M[3], async () => {
      const destination = fs.value || null;
      const freshFolders = await all(db, 'folders');
      if (destination && !freshFolders.some(f => f.id === destination && f.kind === 'checklist' && !f.deletedAt)) throw Error(M[4]);
      const fresh = (await all(db, 'lists')).find(x => x.id === l.id && !x.deletedAt);
      if (!fresh) throw Error(L[39]);
      await tx(db, [['lists', {
        ...fresh,
        folderId: destination,
        updatedAt: now()
      }]]);
      folder = destination;
      current = null;
      filter = 'all';
      query = '';
      layout = 'folder';
      localStorage.setItem('daybox-list-layout', layout);
      await refresh();
    }, 'primary'), b(L[20], draw));
    root.append(c);
  }
  function detail(l) {
    touchRecent(db, "lists", l.id);
    root.classList.add("detail-view");
    const a = active(l),
      n = a.filter(x => x.completed).length;
    const head = box(),
      bar = row();
    head.classList.add("detail-head");
    bar.classList.add("detail-nav");
    bar.append(b(L[20], () => {
      detailEditing = false;
      cardEditing = false;
      current = null;
      draw();
    }), b('⋯ ' + T[6], () => {
      tools.hidden = !tools.hidden;
    }, 'check-more'), b(L[24] + (fav(l) ? ' ★' : ''), async () => {
      const k = fav(l)?.id || 'lists:' + l.id;
      await tx(db, [fav(l) ? ['favorites', k, true] : ['favorites', {
        id: k,
        targetId: l.id,
        type: 'lists',
        updatedAt: now()
      }]]);
      await refresh();
    }));
    bar.firstChild.textContent = "‹ " + {
      ko: "리스트",
      en: "Lists",
      ja: "リスト"
    }[prefs.language];
    head.append(bar, e('h2', l.name), e('small', T[4] + ': ' + (folders.find(f => f.id === l.folderId)?.name || T[3])), e('p', `${n}/${a.length} · ${a.length ? Math.round(n / a.length * 100) : 0}%`));
    const p = e('progress');
    p.max = a.length || 1;
    p.value = n;
    const progressCard = box();
    progressCard.classList.add('reference-progress');
    const pr = row();
    pr.append(e('strong', (a.length ? Math.round(n / a.length * 100) : 0) + '%'), e('span', n + ' / ' + a.length));
    head.lastChild.remove();
    progressCard.append(e('small', {
      ko: '완료율',
      en: 'Progress',
      ja: '完了率'
    }[prefs.language]), pr, p);
    const toggle = input('', 'checkbox');
    toggle.checked = quantityEnabled(l);
    toggle.setAttribute('role', 'switch');
    const qrow = field(qLabel, toggle);
    qrow.classList.add('quantity-setting');
    toggle.onchange = async () => {
      toggle.disabled = true;
      try {
        const fresh = (await all(db, 'lists')).find(x => x.id === l.id);
        await tx(db, [['lists', {
          ...fresh,
          quantityEnabled: toggle.checked,
          updatedAt: now()
        }]]);
        await refresh();
      } catch (err) {
        toggle.checked = !toggle.checked;
        showAlert(err.message);
      } finally {
        toggle.disabled = false;
      }
    };
    head.append(qrow);
    detailSwitch(head, l);
    root.append(head, progressCard, b(detailEditing ? L[43] : editLabel, () => {
      detailEditing = !detailEditing;
      draw();
    }, 'edit-mode'));
    const quick = row(),
      name = input(),
      quickQty = input('1', 'number');
    quickQty.min = '0';
    quickQty.step = 'any';
    quickQty.className = 'quick-qty';
    quickQty.setAttribute('aria-label', L[10]);
    name.placeholder = L[9];
    const add = async () => {
      if (!name.value.trim() || !quickQty.reportValidity()) return;
      await tx(db, [['listItems', {
        id: id(),
        listId: l.id,
        name: name.value.trim(),
        quantity: quickQty.value || '1',
        unitPrice: '',
        currency: prefs.currency,
        completed: false,
        createdAt: now(),
        updatedAt: now(),
        deletedAt: null
      }]]);
      await refresh();
    };
    quick.append(name, ...(quantityEnabled(l) ? [quickQty] : []), b(L[34], add, 'primary'));
    name.onkeydown = ev => {
      if (ev.key === 'Enter') quick.lastChild.click();
    };
    const addPanel = row();
    addPanel.append(quick, b(L[9] + ' +', () => itemEditor(l, null)));
    addPanel.classList.add('reference-add');
    const group = (arr, host) => {
      for (const x of arr) {
        const c = box(),
          r = row(),
          check = input('', 'checkbox');
        c.classList.add("line-item");
        check.checked = !!x.completed;
        check.setAttribute('aria-label', x.name);
        check.onchange = async () => {
          check.disabled = true;
          try {
            await tx(db, [['listItems', {
              ...x,
              completed: check.checked,
              updatedAt: now()
            }]]);
            await refresh();
          } catch (err) {
            check.checked = !check.checked;
            showAlert(err.message);
          } finally {
            check.disabled = false;
          }
        };
        const open = b(x.name, () => itemEditor(l, x), 'check-item');
        const qty = input(x.quantity || '1', 'number');
        qty.min = '0';
        qty.step = 'any';
        qty.className = 'quick-qty';
        qty.setAttribute('aria-label', L[10]);
        qty.onchange = async () => {
          if (!qty.reportValidity()) return;
          try {
            const fresh = (await all(db, 'listItems')).find(y => y.id === x.id);
            if (fresh) {
              await tx(db, [['listItems', {
                ...fresh,
                quantity: qty.value || '1',
                updatedAt: now()
              }]]);
              x.quantity = qty.value || '1';
              qty.value = x.quantity;
            }
          } catch (err) {
            showAlert(err.message);
          }
        };
        r.append(check, open, ...(quantityEnabled(l) ? [qty] : []));
        c.append(r, e('small', [x.dueDate, x.priority === 'high' ? '!' : '', x.note].filter(Boolean).join(' · ')));
        if (detailEditing) c.append(orderControls('listItems', arr, x));
        host.append(c);
      }
    };
    const itemPanel = box();
    itemPanel.classList.add("item-panel");
    group(a.filter(x => !x.completed), itemPanel);
    const done = e('details');
    done.open = !l.collapse;
    done.append(e('summary', L[43] + ' · ' + n));
    done.ontoggle = async () => {
      if (!done.isConnected || done.open === !l.collapse) return;
      try {
        const fresh = (await all(db, 'lists')).find(x => x.id === l.id);
        if (fresh) await tx(db, [['lists', {
          ...fresh,
          collapse: !done.open
        }]]);
        l.collapse = !done.open;
      } catch (err) {
        showAlert(err.message);
      }
    };
    group(a.filter(x => x.completed), done);
    itemPanel.append(done);
    root.append(itemPanel, addPanel);
    const tools = box();
    tools.classList.add('check-tools');
    tools.hidden = true;
    bar.append(tools);
    tools.append(b({
      ko: '프로젝트 연결',
      en: 'Link project',
      ja: 'プロジェクトにリンク'
    }[prefs.language] || 'Link project', () => linkProject(db, prefs, 'lists', l.id)), b(L[46], () => listEditor(l)), b({
      ko: "폴더 이동",
      en: "Move to folder",
      ja: "フォルダ移動"
    }[prefs.language] || "Move to folder", () => moveFolder(l)), b(L[27], async () => {
      if (await askConfirm(L[41])) {
        if (a.length) await tx(db, a.map(x => ['listItems', {
          ...x,
          completed: false,
          updatedAt: now()
        }]));
        await refresh();
      }
    }), b(L[29], async () => {
      if (n && (await askConfirm(L[41]))) {
        await tx(db, a.filter(x => x.completed).flatMap(x => trash('listItems', x)));
        await refresh();
      }
    }), b(L[25], async () => {
      const choice = await choose(L[25], [['1', T[7]], ['2', T[8]]]);
      if (!['1', '2'].includes(choice)) return;
      const keep = choice === '1',
        copy = {
          ...l,
          id: id(),
          name: l.name + ' (copy)',
          createdAt: now(),
          updatedAt: now()
        };
      const ops = [['lists', copy]];
      for (const x of a) {
        const y = {
          ...x,
          id: id(),
          listId: copy.id,
          completed: keep && x.completed
        };
        ops.push(['listItems', y], ...photos.filter(p => p.ownerId === x.id).map(p => ['attachments', {
          ...p,
          id: id(),
          ownerId: y.id
        }]));
      }
      await tx(db, ops);
      detailEditing = false;
      cardEditing = false;
      current = copy.id;
      await refresh();
    }));
    const text = () => [l.name, ...a.map(x => `${x.completed ? '[x]' : '[ ]'} ${x.name} ${x.quantity || ''} ${x.unitPrice || ''} ${x.currency || ''} ${x.note || ''}`)].join('\n');
    const csv = v => '"' + String(v ?? '').replace(/^[=+@-]/, "'$&").replaceAll('"', '""') + '"';
    tools.append(b(L[35], () => download('\ufeff' + [[L[1], L[10], L[11], L[12], L[43], L[13], L[14]], ...a.map(x => [x.name, x.quantity, x.unitPrice, x.currency, x.completed, x.note, x.dueDate])].map(r => r.map(csv).join(',')).join('\r\n'), 'DAYBOX-list.csv', 'text/csv;charset=utf-8')), b(L[36], () => download(text(), 'DAYBOX-list.txt', 'text/plain;charset=utf-8')), b(L[37], () => navigator.clipboard.writeText(text())), b(L[21], async () => {
      if (await askConfirm(L[41])) {
        await tx(db, trash('lists', l));
        current = null;
        await refresh();
      }
    }));
    root.append(b(L[43], () => {
      detailEditing = false;
      cardEditing = false;
      current = null;
      draw();
    }, 'primary check-finish'));
  }
  function itemEditor(l, x) {
    detailEditing = false;
    cardEditing = false;
    root.replaceChildren();
    root.classList.remove("detail-view");
    root.classList.add("editor-view");
    window.scrollTo(0, 0);
    const c = box(),
      name = input(x?.name),
      qty = input(x?.quantity, 'number'),
      note = e('textarea'),
      due = input(x?.dueDate, 'date'),
      priority = select(['normal', 'high', 'low'].map((k, i) => [k, L[16 + i]]), x?.priority || 'normal'),
      link = input(x?.link),
      file = input('', 'file'),
      original = input('', 'checkbox');
    qty.min = '0';
    qty.step = 'any';
    note.value = x?.note || '';
    file.accept = 'image/*';
    file.multiple = true;
    let removed = new Set();
    const pair = e('div', undefined, 'pair-fields');
    pair.append(...(quantityEnabled(l) ? [field(L[10], qty)] : []));
    c.classList.add('reference-editor');
    c.append(e('h2', x ? x.name : L[9]), field(L[1], name), pair, field(L[14], due), field(L[15], priority), field(L[13], note), field(L[33], link));
    if (x?.link) {
      const a = e('a', x.link);
      a.href = x.link;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      c.append(a);
    }
    c.append(field(L[32], original), field(L[31], file));
    for (const p of photos.filter(p => p.ownerId === x?.id)) {
      const r = row(),
        img = e('img');
      img.className = 'memo-photo';
      const u = URL.createObjectURL(p.blob);
      img.onload = img.onerror = () => URL.revokeObjectURL(u);
      img.src = u;
      r.append(img, b(L[21], () => {
        removed.add(p.id);
        r.remove();
      }));
      c.append(r);
    }
    const save = async () => {
      if (!name.value.trim()) {
        name.required = true;
        name.reportValidity();
        return;
      }
      if (quantityEnabled(l) && !qty.checkValidity()) {
        qty.reportValidity();
        return;
      }
      let url = link.value.trim();
      if (url) {
        if (!/^[a-z][a-z0-9+.-]*:/i.test(url)) url = 'https://' + url;
        const u = new URL(url);
        if (!['http:', 'https:'].includes(u.protocol) || !u.hostname.includes('.') || u.username || u.password) throw Error(L[33]);
        url = u.href;
      }
      const y = {
        ...x,
        id: x?.id || id(),
        listId: l.id,
        name: name.value.trim(),
        quantity: quantityEnabled(l) ? qty.value : x?.quantity || '1',
        unitPrice: x?.unitPrice ?? '',
        currency: x?.currency || l.baseCurrency,
        note: note.value,
        dueDate: due.value,
        priority: priority.value,
        link: url,
        completed: x?.completed || false,
        createdAt: x?.createdAt || now(),
        updatedAt: now(),
        deletedAt: null
      };
      const ops = [['listItems', y], ...[...removed].map(k => ['attachments', k, true])];
      for (const f of file.files) {
        let blob = f;
        if (!original.checked) {
          const img = await createImageBitmap(f),
            scale = Math.min(1, 1600 / Math.max(img.width, img.height)),
            canvas = e('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          img.close();
          blob = await new Promise(ok => canvas.toBlob(ok, 'image/jpeg', .8));
          if (!blob) throw Error('Image conversion failed');
        }
        ops.push(['attachments', {
          id: id(),
          ownerId: y.id,
          blob,
          name: f.name,
          updatedAt: now()
        }]);
      }
      await tx(db, ops);
      await refresh();
    };
    c.append(b(L[20], draw), ...(x ? [b(L[21], async () => {
      if (await askConfirm(L[41])) {
        await tx(db, trash('listItems', x));
        await refresh();
      }
    })] : []), b(L[19], save, 'primary'));
    root.append(c);
  }
  function moneyDetail(l) {
    touchRecent(db, "lists", l.id);
    root.classList.add("detail-view");
    const a = active(l),
      n = a.filter(x => x.completed).length;
    let result = totals(l, a);
    const head = box(),
      bar = row();
    head.classList.add("detail-head");
    bar.classList.add("detail-nav");
    bar.append(b(L[20], () => {
      detailEditing = false;
      cardEditing = false;
      current = null;
      draw();
    }), b('⋯ ' + T[6], () => {
      tools.hidden = !tools.hidden;
    }, 'check-more'), b(L[24] + (fav(l) ? ' ★' : ''), async () => {
      const k = fav(l)?.id || 'lists:' + l.id;
      await tx(db, [fav(l) ? ['favorites', k, true] : ['favorites', {
        id: k,
        targetId: l.id,
        type: 'lists',
        updatedAt: now()
      }]]);
      await refresh();
    }));
    bar.firstChild.textContent = "‹ " + {
      ko: "리스트",
      en: "LIST",
      ja: "リスト"
    }[prefs.language];
    head.append(bar, e('h2', l.name), e('small', T[4] + ': ' + (folders.find(f => f.id === l.folderId)?.name || T[3])), e('p', `${n}/${a.length} · ${a.length ? Math.round(n / a.length * 100) : 0}%`));
    const p = e('progress');
    p.max = a.length || 1;
    p.value = n;
    head.lastChild.remove();
    const totalCard = e('section', undefined, 'calc-total');
    totalCard.append(e('small', remainingLabel + (result.missing.size ? ' · ' + C[6] : '')), e('div', fmt(unpaid(result), l.baseCurrency), 'calc-total-value'), e('p', C[8] + ': ' + fmt(result.paid, l.baseCurrency)), e('p', C[2] + ': ' + fmt(result.sum, l.baseCurrency)));
    head.append(totalCard);
    const toggle = input('', 'checkbox');
    toggle.checked = quantityEnabled(l);
    const qrow = field(Q[0], toggle);
    qrow.classList.add('quantity-setting');
    toggle.setAttribute('role', 'switch');
    toggle.setAttribute('aria-label', Q[0]);
    toggle.onchange = async () => {
      toggle.disabled = true;
      try {
        const enabled = toggle.checked;
        await pending;
        const fresh = (await all(db, 'lists')).find(x => x.id === l.id);
        if (!fresh) throw Error(L[39]);
        await tx(db, [['lists', {
          ...fresh,
          quantityEnabled: enabled,
          updatedAt: now()
        }]]);
        await refresh();
      } catch (err) {
        toggle.checked = !toggle.checked;
        showAlert(err.message);
      } finally {
        toggle.disabled = false;
      }
    };
    head.append(qrow);
    detailSwitch(head, l, () => pending);
    if (result.missing.size) head.append(e('p', C[6] + ': ' + [...result.missing].join(', '), 'error'));
    root.append(head);
    const panel = box();
    panel.classList.add('inline-panel');
    panel.classList.toggle('editing', detailEditing);
    const edit = b(detailEditing ? L[43] : {
      ko: '직접 편집',
      en: 'Edit amounts',
      ja: '直接編集'
    }[prefs.language], async () => {
      await pending;
      detailEditing = !detailEditing;
      panel.classList.toggle('editing', detailEditing);
      edit.textContent = detailEditing ? L[43] : {
        ko: '직접 편집',
        en: 'Edit amounts',
        ja: '直接編集'
      }[prefs.language];
    });
    edit.classList.add('edit-mode');
    root.append(edit, panel);
    const live = a;
    let pending = Promise.resolve();
    const persist = (store, value) => {
      pending = pending.catch(() => {}).then(() => tx(db, [[store, {
        ...value,
        updatedAt: now()
      }]])).catch(err => showAlert(err.message));
      return pending;
    };
    const recalc = () => {
      const r = totals(l, live);
      result = r;
      totalCard.children[0].textContent = remainingLabel + (r.missing.size ? ' · ' + C[6] : '');
      totalCard.children[1].textContent = fmt(unpaid(r), l.baseCurrency);
      totalCard.children[2].textContent = C[8] + ': ' + fmt(r.paid, l.baseCurrency);
      totalCard.children[3].textContent = C[2] + ': ' + fmt(r.sum, l.baseCurrency);
      bottom.lastChild.textContent = fmt(unpaid(r), l.baseCurrency);
      warning.textContent = r.missing.size ? C[6] + ': ' + [...r.missing].join(', ') : '';
      const rem = plus(dec(l.budget || '0'), negate(r.sum));
      remaining.textContent = l.budget && !r.missing.size ? (rem[0] < 0n ? C[9] : C[3]) + ': ' + fmt(rem, l.baseCurrency) : '—';
      const ratio = l.budget && !r.missing.size && Number(l.budget) > 0 ? Number(decimal(r.sum, 8)) / Number(l.budget) * 100 : 0;
      usage.textContent = ratio.toFixed(1) + '%';
      meter.value = Math.max(0, Math.min(100, ratio));
      for (const x of live) {
        const out = panel.querySelector('[data-output="' + CSS.escape(x.id) + '"]');
        if (out) {
          const c = x.currency || l.baseCurrency;
          const v = mul(dec(x.unitPrice || '0'), dec(quantityEnabled(l) ? x.quantity || '1' : '1'));
          out.textContent = fmt(v, c) + (c !== l.baseCurrency && rateFor(l, c) ? ' · ' + fmt(mul(v, rateFor(l, c)), l.baseCurrency) : '');
        }
      }
    };
    const budget = input(l.budget || '', 'number');
    budget.step = 'any';
    budget.min = '0';
    const budgetBox = box();
    budgetBox.classList.add('budget-panel');
    const usage = e('strong'),
      remaining = e('strong'),
      meter = e('progress'),
      warning = e('p', undefined, 'error');
    meter.max = 100;
    const stats = row();
    stats.classList.add('budget-stats');
    stats.append(usage, remaining);
    budgetBox.append(field(C[1] + ' (' + l.baseCurrency + ')', budget), stats, meter, warning);
    root.insertBefore(budgetBox, edit);
    budget.oninput = () => {
      if (!budget.value || /^\d+(?:\.\d+)?$/.test(budget.value)) {
        l.budget = budget.value;
        recalc();
        persist('lists', l);
      }
    };
    const fx = b(C[4], async () => {
      await pending;
      rateEditor(l);
    });
    fx.className = 'fx-panel';
    root.insertBefore(fx, edit);
    const columns = e('div', undefined, 'inline-columns');
    columns.append(e('span', ''), e('span', L[1]), e('span', L[11]), ...(quantityEnabled(l) ? [e('span', L[10])] : []), e('span', ''), e('span', ''));
    panel.classList.toggle('has-qty', quantityEnabled(l));
    panel.append(columns);
    for (const x of live) {
      const r = e('div', undefined, 'inline-row'),
        check = input('', 'checkbox'),
        name = input(x.name),
        amount = moneyInput(x.unitPrice),
        qty = input(x.quantity || '1', 'number');
      check.checked = !!x.completed;
      r.classList.toggle('completed', check.checked);
      amount.step = qty.step = 'any';
      qty.min = '0';
      const label = b(x.name, () => moneyItemEditor(l, x), 'read-name');
      name.ondblclick = () => moneyItemEditor(l, x);
      const out = e('span', undefined, 'read-amount');
      out.dataset.output = x.id;
      const remove = b('×', async () => {
        if (await askConfirm(L[41])) {
          await pending;
          await tx(db, trash('listItems', x));
          await refresh();
        }
      }, 'inline-delete');
      const update = () => {
        if (!name.value.trim() || !/^-?\d+(?:\.\d+)?$/.test(rawMoney(amount.value)) || !/^\d+(?:\.\d+)?$/.test(qty.value)) return;
        Object.assign(x, {
          name: name.value.trim(),
          unitPrice: rawMoney(amount.value),
          quantity: quantityEnabled(l) ? qty.value : x.quantity,
          completed: check.checked
        });
        label.textContent = x.name;
        recalc();
        persist('listItems', x);
      };
      for (const f of [name, amount, qty]) f.oninput = update;
      check.onchange = () => {
        x.completed = check.checked;
        r.classList.toggle('completed', check.checked);
        recalc();
        persist('listItems', x);
      };
      name.className = amount.className = qty.className = 'inline-input';
      name.setAttribute('aria-label', L[1]);
      amount.setAttribute('aria-label', L[11]);
      qty.setAttribute('aria-label', L[10]);
      const detailButton = b('⋯', () => moneyItemEditor(l, x), 'inline-detail');
      r.append(check, label, out, name, amount, ...(quantityEnabled(l) ? [qty] : []), remove, detailButton);
      panel.append(r, orderControls('listItems', live, x, () => pending));
    }
    const bottom = row();
    bottom.classList.add('bottom-total');
    bottom.append(e('strong', remainingLabel), e('strong'));
    const quick = e('div', undefined, 'calc-quick'),
      qn = input(),
      qa = moneyInput();
    qn.placeholder = L[1];
    qa.placeholder = L[11];
    qn.required = qa.required = true;
    qa.step = 'any';
    qn.setAttribute('aria-label', L[1]);
    qa.setAttribute('aria-label', L[11]);
    const addQuick = async () => {
      if (!qn.value.trim()) {
        qn.reportValidity();
        qn.focus();
        return;
      }
      if (!qa.reportValidity() || !/^-?\d+(?:\.\d+)?$/.test(rawMoney(qa.value))) return;
      await pending;
      await tx(db, [['listItems', {
        id: id(),
        listId: l.id,
        name: qn.value.trim(),
        unitPrice: rawMoney(qa.value),
        quantity: '1',
        currency: l.baseCurrency,
        completed: false,
        createdAt: now(),
        updatedAt: now(),
        deletedAt: null
      }]]);
      await refresh();
    };
    const qb = b(L[34], addQuick, 'primary');
    quick.append(qn, qa, qb);
    for (const f of [qn, qa]) f.onkeydown = ev => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        qb.click();
      }
    };
    panel.append(quick, b('+ ' + ({
      ko: '상세 항목',
      en: 'Detailed item',
      ja: '詳細項目'
    }[prefs.language] || L[9]), () => moneyItemEditor(l, null), 'inline-add'), bottom);
    recalc();
    const tools = box();
    tools.classList.add('check-tools');
    tools.hidden = true;
    bar.append(tools);
    tools.append(b({
      ko: '프로젝트 연결',
      en: 'Link project',
      ja: 'プロジェクトにリンク'
    }[prefs.language] || 'Link project', () => linkProject(db, prefs, 'lists', l.id)), b(C[4], () => rateEditor(l)), b(L[46], () => listEditor(l)), b({
      ko: "폴더 이동",
      en: "Move to folder",
      ja: "フォルダ移動"
    }[prefs.language] || "Move to folder", () => moveFolder(l)), b(L[27], async () => {
      if (await askConfirm(L[41])) {
        await pending;
        if (a.length) await tx(db, a.map(x => ['listItems', {
          ...x,
          completed: false,
          updatedAt: now()
        }]));
        await refresh();
      }
    }), b(L[29], async () => {
      if (a.some(x => x.completed) && (await askConfirm(L[41]))) {
        await tx(db, a.filter(x => x.completed).flatMap(x => trash('listItems', x)));
        await refresh();
      }
    }), b(L[25], async () => {
      const choice = await choose(L[25], [['1', T[7]], ['2', T[8]]]);
      if (!['1', '2'].includes(choice)) return;
      const keep = choice === '1',
        copy = {
          ...l,
          id: id(),
          name: l.name + ' (copy)',
          createdAt: now(),
          updatedAt: now()
        };
      const ops = [['lists', copy]];
      for (const x of a) {
        const y = {
          ...x,
          id: id(),
          listId: copy.id,
          completed: keep && x.completed
        };
        ops.push(['listItems', y], ...photos.filter(p => p.ownerId === x.id).map(p => ['attachments', {
          ...p,
          id: id(),
          ownerId: y.id
        }]));
      }
      await tx(db, ops);
      detailEditing = false;
      cardEditing = false;
      current = copy.id;
      await refresh();
    }));
    const text = () => [l.name, C[2] + ': ' + fmt(result.sum, l.baseCurrency), C[6] + ': ' + [...result.missing].join(', '), C[5] + ': ' + (l.rateDate || ''), ...a.map(x => `${x.completed ? '[x]' : '[ ]'} ${x.name} ${quantityEnabled(l) ? x.quantity || '1' : ''} ${x.unitPrice || ''} ${x.currency || ''} ${x.note || ''}`)].join('\n');
    const csv = v => '"' + String(v ?? '').replace(/^[=+@-]/, "'$&").replaceAll('"', '""') + '"';
    tools.append(b(L[35], () => download('\ufeff' + [[L[1], ...(quantityEnabled(l) ? [L[10]] : []), L[11], L[12], L[43], L[13], L[14], C[4], C[5], C[0]], ...a.map(x => [x.name, ...(quantityEnabled(l) ? [x.quantity || '1'] : []), x.unitPrice, x.currency, x.completed, x.note, x.dueDate, x.currency === l.baseCurrency ? '1' : rateFor(l, x.currency) ? decimal(rateFor(l, x.currency), 18) : '', l.rateDate || '', l.baseCurrency])].map(r => r.map(csv).join(',')).join('\r\n'), 'DAYBOX-calculation.csv', 'text/csv;charset=utf-8')), b(L[36], () => download(text(), 'DAYBOX-calculation.txt', 'text/plain;charset=utf-8')), b(L[37], () => navigator.clipboard.writeText(text())), b(L[21], async () => {
      if (await askConfirm(L[41])) {
        await tx(db, trash('lists', l));
        current = null;
        await refresh();
      }
    }));
    root.append(b(L[43], () => {
      detailEditing = false;
      cardEditing = false;
      current = null;
      draw();
    }, 'primary check-finish'));
  }
  function rateEditor(l) {
    root.replaceChildren();
    const card = box(),
      date = input(l.rateDate || now().slice(0, 10), 'date');
    const editor = rateFields(l, prefs.currencies, prefs.language);
    card.append(e('h2', C[4]), field(C[5], date), editor.panel, b(L[20], draw), b(L[19], async () => {
      const edited = editor.apply();
      if (!edited) return;
      if (!date.value) throw Error(C[5]);
      await tx(db, [['lists', {
        ...edited,
        rateDate: date.value,
        updatedAt: now()
      }]]);
      await refresh();
    }, 'primary'));
    root.append(card);
  }
  function moneyItemEditor(l, x) {
    detailEditing = false;
    cardEditing = false;
    root.replaceChildren();
    root.classList.remove("detail-view");
    root.classList.add("editor-view");
    window.scrollTo(0, 0);
    const c = box(),
      name = input(x?.name),
      qty = input(x?.quantity, 'number'),
      price = moneyInput(x?.unitPrice),
      currency = select(prefs.currencies.map(k => [k, k]), x?.currency || l.baseCurrency),
      note = e('textarea'),
      due = input(x?.dueDate, 'date'),
      priority = select(['normal', 'high', 'low'].map((k, i) => [k, L[16 + i]]), x?.priority || 'normal'),
      link = input(x?.link),
      file = input('', 'file'),
      original = input('', 'checkbox');
    qty.min = '0';
    price.required = true;
    qty.step = price.step = 'any';
    note.value = x?.note || '';
    file.accept = 'image/*';
    file.multiple = true;
    let removed = new Set();
    c.append(field(L[1], name), ...(quantityEnabled(l) ? [field(L[10], qty)] : []), field(L[11], price), field(L[12], currency), field(L[13], note), field({
      ko: '날짜',
      en: 'Date',
      ja: '日付'
    }[prefs.language], due), field(L[15], priority), field(L[33], link));
    if (x?.link) {
      const a = e('a', x.link);
      a.href = x.link;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      c.append(a);
    }
    c.append(field(L[32], original), field(L[31], file));
    for (const p of photos.filter(p => p.ownerId === x?.id)) {
      const r = row(),
        img = e('img');
      img.className = 'memo-photo';
      const u = URL.createObjectURL(p.blob);
      img.onload = img.onerror = () => URL.revokeObjectURL(u);
      img.src = u;
      r.append(img, b(L[21], () => {
        removed.add(p.id);
        r.remove();
      }));
      c.append(r);
    }
    const save = async () => {
      if (!name.value.trim()) {
        name.required = true;
        name.reportValidity();
        return;
      }
      if (!qty.checkValidity() || !price.checkValidity() || !/^-?\d+(?:\.\d+)?$/.test(rawMoney(price.value)) || qty.value && !/^\d+(?:\.\d+)?$/.test(qty.value)) {
        qty.reportValidity();
        price.reportValidity();
        return;
      }
      let url = link.value.trim();
      if (url) {
        if (!/^[a-z][a-z0-9+.-]*:/i.test(url)) url = 'https://' + url;
        const u = new URL(url);
        if (!['http:', 'https:'].includes(u.protocol) || !u.hostname.includes('.') || u.username || u.password) throw Error(L[33]);
        url = u.href;
      }
      const y = {
        ...x,
        id: x?.id || id(),
        listId: l.id,
        name: name.value.trim(),
        quantity: quantityEnabled(l) ? qty.value : x?.quantity || '',
        unitPrice: rawMoney(price.value),
        currency: currency.value,
        note: note.value,
        dueDate: due.value,
        priority: priority.value,
        link: url,
        completed: x?.completed || false,
        createdAt: x?.createdAt || now(),
        updatedAt: now(),
        deletedAt: null
      };
      const ops = [['listItems', y], ...[...removed].map(k => ['attachments', k, true])];
      for (const f of file.files) {
        let blob = f;
        if (!original.checked) {
          const img = await createImageBitmap(f),
            scale = Math.min(1, 1600 / Math.max(img.width, img.height)),
            canvas = e('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          img.close();
          blob = await new Promise(ok => canvas.toBlob(ok, 'image/jpeg', .8));
          if (!blob) throw Error('Image conversion failed');
        }
        ops.push(['attachments', {
          id: id(),
          ownerId: y.id,
          blob,
          name: f.name,
          updatedAt: now()
        }]);
      }
      await tx(db, ops);
      await refresh();
    };
    c.append(b(L[20], draw), ...(x ? [b(L[21], async () => {
      if (await askConfirm(L[41])) {
        await tx(db, trash('listItems', x));
        await refresh();
      }
    })] : []), b(L[19], save, 'primary'));
    root.append(c);
  }
  draw();
}
