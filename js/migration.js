// Operates on the records read by one upgrade or restore transaction.
export const migrationStores = ['lists', 'listItems', 'calculations', 'calculationItems', 'folders', 'favorites', 'recentItems', 'trash', 'relations', 'settings'];
const unifiedType = type => ({
  calculations: 'lists',
  calculationItems: 'listItems'
})[type] || type;
export function unify(data) {
  const prefs = data.settings.find(row => row.id === 'preferences');
  for (const [from, to] of [['calculations', 'lists'], ['calculationItems', 'listItems']]) {
    const ids = new Set(data[to].map(row => row.id));
    for (const row of data[from]) {
      if (ids.has(row.id)) throw Error('Duplicate ID in ' + to + ' / ' + from + ': ' + row.id);
      ids.add(row.id);
      data[to].push(from === 'calculations' ? {
        ...row,
        calculationEnabled: true
      } : {
        ...row,
        listId: row.calculationId
      });
    }
    data[from] = [];
  }
  for (const list of data.lists) {
    list.calculationEnabled ??= false;
    list.baseCurrency ||= prefs?.currency || 'KRW';
  }
  const orders = data.settings.find(row => row.id === 'folderOrder:calculation');
  if (!data.settings.some(row => row.id === 'unifiedFolderOrder') && (orders || data.folders.some(folder => folder.kind === 'calculation'))) {
    let target = data.settings.find(row => row.id === 'folderOrder:checklist');
    if (!target) data.settings.push(target = {
      id: 'folderOrder:checklist',
      ids: []
    });
    // Unfiled is shared. Keep each former library's order on both sides of it.
    const sequence = (kind, order = []) => {
      const ids = [null, ...data.folders.filter(f => f.kind === kind && !f.deletedAt).map(f => f.id)];
      return [...new Set([...order.filter(id => ids.includes(id)), ...ids])];
    };
    const left = sequence('checklist', target.ids),
      right = sequence('calculation', orders?.ids);
    const pivotA = left.indexOf(null),
      pivotB = right.indexOf(null);
    target.ids = [...left.slice(0, pivotA), ...right.slice(0, pivotB), null, ...left.slice(pivotA + 1), ...right.slice(pivotB + 1)];
    data.settings.push({
      id: 'unifiedFolderOrder',
      version: 1
    });
  }
  for (const folder of data.folders) if (folder.kind === 'calculation') folder.kind = 'checklist';
  for (const store of ['favorites', 'recentItems', 'trash', 'relations']) {
    for (const row of data[store]) {
      for (const key of ['type', 'sourceType', 'targetType']) if (key in row) row[key] = unifiedType(row[key]);
    }
  }
  if (prefs) {
    const prior = prefs.widgets;
    if (prior?.includes('calculations') && !data.settings.some(row => row.id === 'legacyHomeLayout')) {
      data.settings.push({
        id: 'legacyHomeLayout',
        widgets: [...prior],
        widgetTargets: {
          ...prefs.widgetTargets
        }
      });
    }
    if (prior) prefs.widgets = [...new Set(prior.map(unifiedType))];
    const targets = prefs.widgetTargets;
    if (targets && prior?.includes('calculations') && (!prior.includes('lists') || !targets.lists?.trim())) {
      targets.lists = targets.calculations || targets.lists;
    }
  }
  return data;
}
export function upgradeRecords(transaction, fail) {
  const data = {};
  let pending = migrationStores.length;
  for (const name of migrationStores) {
    const request = transaction.objectStore(name).getAll();
    request.onsuccess = () => {
      data[name] = request.result;
      if (--pending) return;
      try {
        unify(data);
        for (const store of migrationStores) {
          const table = transaction.objectStore(store);
          if (store === 'calculations' || store === 'calculationItems') table.clear();else for (const record of data[store]) table.put(record);
        }
      } catch (error) {
        fail(error);
        transaction.abort();
      }
    };
  }
}
