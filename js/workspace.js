import {askPrompt,choose,showAlert} from './interaction.js?v=131';
import {dec,decimal,divide,fmt,plus,negate,totals} from './money.js?v=131';

export function tr(ko,en,ja){
  return {ko,en,ja}[document.documentElement.lang] || en;
}
export function node(tag,text,cls){
  const element=document.createElement(tag);
  if(text!=null)element.textContent=text;
  if(cls)element.className=cls;
  return element;
}
export function action(label,run,cls){
  const button=node('button',label,cls);
  button.type='button';
  button.onclick=async()=>{
    button.disabled=true;
    try{await run()}catch(error){await showAlert(error.message)}
    finally{button.disabled=false}
  };
  return button;
}
export function today(){
  const d=new Date();
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
export const uid=()=>crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
export function rows(db,store){
  return new Promise((resolve,reject)=>{
    const request=db.transaction(store).objectStore(store).getAll();
    request.onsuccess=()=>resolve(request.result.filter(x=>!x.deletedAt));
    request.onerror=()=>reject(request.error);
  });
}
export function commitRows(db,ops){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction([...new Set(ops.map(([store])=>store))],'readwrite');
    tx.oncomplete=resolve;
    tx.onabort=()=>reject(tx.error||Error('Transaction aborted'));
    try{
      for(const [store,record,remove] of ops){
        if(remove)tx.objectStore(store).delete(record);
        else tx.objectStore(store).put(record);
      }
    }catch(error){tx.abort();reject(error)}
  });
}
export function sheet(title){
  const modal=node('dialog',null,'day-dialog workspace-dialog');
  const close=action(tr('닫기','Close','閉じる'),()=>modal.close());
  const heading=node('div',null,'sheet-heading');
  heading.append(node('h2',title),close);
  modal.append(heading);
  modal.addEventListener('close',()=>modal.remove(),{once:true});
  document.body.append(modal);
  modal.showModal();
  return modal;
}

export function newList(name,currency,items,options={}){
  const stamp=new Date().toISOString();
  const list={id:uid(),name,baseCurrency:currency,calculationEnabled:false,quantityEnabled:false,
    type:'general',folderId:null,collapse:true,createdAt:stamp,updatedAt:stamp,deletedAt:null,...options};
  const entries=items.map((item,manualOrder)=>['listItems',{
    id:uid(),listId:list.id,quantity:'1',unitPrice:'',currency,completed:false,paid:false,
    createdAt:stamp,updatedAt:stamp,deletedAt:null,manualOrder,...item
  }]);
  return [['lists',list],...entries];
}
export async function memoConversion(card,db,memo,prefs){
  const group=node('div',null,'linked-lists');
  const links=(await rows(db,'lists')).filter(l=>l.sourceMemo===memo.id);
  for(const list of links){
    const link=node('a','↗ '+list.name);
    link.href='#lists/'+list.id;group.append(link);
  }
  group.append(action(tr('리스트로 변환','Create list from note','リストに変換'),async()=>{
    const lines=String(memo.content||'').split(/\r?\n/).map(line=>line.trim().replace(/^(?:[-*•]|\d+\.)\s+/,'')).filter(Boolean);
    if(!lines.length)return showAlert(tr('본문을 입력해 주세요.','Add note text first.','本文を入力してください。'));
    const name=await askPrompt(tr('리스트 이름','List name','リスト名'),memo.title||lines[0].slice(0,40));
    if(!name?.trim())return;
    const ops=newList(name.trim(),prefs.currency,lines.map(name=>({name})),{sourceMemo:memo.id});
    await commitRows(db,ops);location.hash='lists/'+ops[0][1].id;
  },'convert-note'));
  card.append(group);
}
export async function projectTemplate(db,prefs,open){
  const templates=[
    [tr('여행','Travel','旅行'),tr('준비물','Packing','持ち物'),tr('여권|숙소 예약|교통편','Passport|Accommodation|Transport','パスポート|宿泊予約|交通手段'),tr('예약 정보','Reservations','予約情報')],
    [tr('업무','Work','仕事'),tr('할 일','Tasks','タスク'),tr('요구사항 정리|검토|제출','Requirements|Review|Submit','要件整理|確認|提出'),tr('회의 기록','Meeting notes','議事録')],
    [tr('행사','Event','イベント'),tr('행사 준비','Preparation','準備'),tr('장소 선정|초대|최종 확인','Venue|Invitations|Final check','会場選定|招待|最終確認'),tr('행사 계획','Event plan','企画書')]
  ];
  const key=await choose(tr('프로젝트 템플릿','Project template','プロジェクトテンプレート'),templates.map(([name],i)=>[i,name]));
  if(key===null)return;
  const [title,tasks,lines,note]=templates[key];
  const name=await askPrompt(tr('프로젝트 이름','Project name','プロジェクト名'),title);
  if(!name?.trim())return;
  const stamp=new Date().toISOString();
  const base={createdAt:stamp,updatedAt:stamp,deletedAt:null};
  const project={...base,id:uid(),name:name.trim()};
  const ops=[['projects',project]];
  const prefix=project.name+' · ';
  const resources=[newList(prefix+tasks,prefs.currency,lines.split('|').map(name=>({name}))),
    newList(prefix+tr('예산','Budget','予算'),prefs.currency,[],{calculationEnabled:true,quantityEnabled:true}),
    [['memos',{...base,id:uid(),title:prefix+note,content:'',links:[],pinned:false,folderId:null}]]];
  for(const resource of resources){
    const [type,record]=resource[0];
    ops.push(...resource,['relations',{id:project.id+':'+type+':'+record.id,sourceId:project.id,sourceType:'projects',targetType:type,targetId:record.id,updatedAt:stamp}]);
  }
  await commitRows(db,ops);
  open('projects',project.id);
}
export async function deadlines(db){
  const [lists,items]=await Promise.all([rows(db,'lists'),rows(db,'listItems')]);
  const parents=new Map(lists.map(l=>[l.id,l.name]));
  return items.filter(x=>parents.has(x.listId)&&x.dueDate&&!x.completed)
    .map(x=>({...x,parent:parents.get(x.listId)})).sort((a,b)=>a.dueDate.localeCompare(b.dueDate));
}
export function dueRow(db,x,refresh){
  const row=node('div',null,'due-line');
  const check=node('input');check.type='checkbox';check.setAttribute('aria-label',x.name);
  const hit=node('label',null,'check-hit');hit.append(check);
  const link=node('a',x.name);
  link.href='#lists/'+x.listId+'/'+encodeURIComponent(x.id);
  const late=!!x.dueDate&&x.dueDate<today();
  link.append(node('small',(late?tr('기한 지남','Overdue','期限超過')+' · ':'')+[x.dueDate,x.parent].filter(Boolean).join(' · '),late?'late':''));
  check.onchange=async()=>{
    check.disabled=true;
    try{
      await new Promise((ok,no)=>{
        const tx=db.transaction('listItems','readwrite');
        const store=tx.objectStore('listItems'),request=store.get(x.id);
        request.onsuccess=()=>{
          const item=request.result;
          if(item&&!item.deletedAt)store.put({...item,paid:item.paid??!!item.completed,completed:true,updatedAt:new Date().toISOString()});
        };
        tx.oncomplete=ok;tx.onabort=()=>no(tx.error);
      });
      await refresh();
    }catch(err){check.checked=false;check.disabled=false;showAlert(err.message)}
  };
  row.append(hit,link);return row;
}
export function spending(db,listIds=null){
  const modal=sheet(tr('월별 지출','Monthly spending','月別支出'));
  const month=node('input');month.type='month';month.value=today().slice(0,7);
  month.setAttribute('aria-label',tr('결제월','Payment month','支払月'));
  const body=node('section',null,'spending');modal.append(month,body);
  return Promise.all([rows(db,'lists'),rows(db,'listItems')]).then(([lists,items])=>{
    const parents=new Map(lists.filter(l=>!listIds||listIds.includes(l.id)).map(l=>[l.id,l.name]));
    const payments=items.filter(x=>parents.has(x.listId)&&x.payment);
    const draw=()=>{
      body.replaceChildren();
      const selected=payments.filter(x=>x.payment.date.slice(0,7)===month.value).sort((a,b)=>b.payment.date.localeCompare(a.payment.date));
      const sums=new Map();
      for(const {payment:p} of selected)sums.set(p.currency,plus(sums.get(p.currency)||dec(0),dec(p.amount)));
      for(const [code,value] of sums){
        body.append(node('h2',fmt(value,code)));
        const groups=new Map();
        for(const item of selected.filter(x=>x.payment.currency===code)){
          groups.set(item.listId,plus(groups.get(item.listId)||dec(0),dec(item.payment.amount)));
        }
        for(const [id,total] of groups){
          const caption=node('div',null,'ledger-line');
          caption.append(node('span',parents.get(id)),node('strong',fmt(total,code)));
          body.append(caption);
          if(total[0]>=0n&&value[0]>0n){
            const bar=node('progress');bar.max=100;
            bar.value=Math.min(100,Number(decimal(divide(total,value),5))*100);
            bar.setAttribute('aria-label',parents.get(id));body.append(bar);
          }
        }
      }
      if(selected.length)body.append(node('h3',tr('결제 내역','Payments','支払履歴')+' · '+selected.length));
      if(!selected.length)body.append(node('p',tr('이 달의 확정 지출이 없습니다.','No confirmed payments this month.','今月の確定支出はありません。')));
      for(const x of selected){
        const line=node('div',null,'ledger-line');
        const label=node('span',x.name);
        label.append(node('small',x.payment.date+' · '+parents.get(x.listId)));
        line.append(label,node('strong',fmt(dec(x.payment.amount),x.payment.currency)));body.append(line);
      }
      body.append(node('small',tr('결제일과 금액을 확정한 항목만 집계합니다.','Only dated, confirmed payments are counted.','支払日と金額が確定した項目のみ集計します。')));
    };
    month.oninput=draw;draw();
  });
}
export async function summary(db,project,host,compact=false){
  const [relations,lists,items,events,exceptions]=await Promise.all(['relations','lists','listItems','events','eventExceptions'].map(s=>rows(db,s)));
  const links=relations.filter(r=>r.sourceType==='projects'&&r.sourceId===project.id);
  const linked=type=>new Set(links.filter(r=>r.targetType===type).map(r=>r.targetId));
  const ids=linked('lists'),eventIds=linked('events');
  const active=lists.filter(l=>ids.has(l.id));
  const byList=new Map(active.map(l=>[l.id,[]]));
  const tasks=items.filter(x=>byList.has(x.listId));
  for(const task of tasks)byList.get(task.listId).push(task);
  const done=tasks.filter(x=>x.completed).length;
  const caption=tr('완료','Done','完了')+' '+done+' / '+tasks.length;
  const bar=node('progress');bar.max=tasks.length||1;bar.value=done;
  host.replaceChildren(node('strong',caption),bar);
  const {occurrences}=await import('./calendar.js?v=131');
  const next=occurrences(events.filter(x=>eventIds.has(x.id)),exceptions,today(),(Number(today().slice(0,4))+10)+'-12-31')
    .find(x=>!x.completed&&(x.endDate>today()||x.allDay||new Date(x.endDate+'T'+x.endTime)>=new Date()));
  if(next)host.append(node('p',tr('다음 일정','Next event','次の予定')+' · '+next.startDate+' '+next.title));
  const amounts=new Map();
  for(const l of active.filter(l=>l.calculationEnabled)){
    const code=l.baseCurrency;
    const total=totals(l,byList.get(l.id));
    const entry=amounts.get(code)||{sum:dec(0),paid:dec(0),budget:dec(0),full:true,missing:new Set()};
    entry.sum=plus(entry.sum,total.sum);entry.paid=plus(entry.paid,total.paid);
    entry.budget=plus(entry.budget,dec(l.budget||0));
    if(!l.budget)entry.full=false;
    for(const c of total.missing)entry.missing.add(c);
    amounts.set(code,entry);
  }
  for(const [code,a] of amounts){
    const gap=a.missing.size>0;
    const label=gap?tr('부분 합계','Subtotal','小計'):tr('예상 총액','Expected total','見込合計');
    host.append(node('p',label+' '+fmt(a.sum,code)));
    if(!compact){
      host.append(node('p',tr('결제','Paid','支払済み')+' '+fmt(a.paid,code)));
      host.append(node('p',tr('미결제','Unpaid','未払い')+' '+fmt(plus(a.sum,negate(a.paid)),code)));
      if(a.full)host.append(node('p',tr('예산','Budget','予算')+' '+fmt(a.budget,code)));
    }
    if(gap)host.append(node('small',tr('환율 필요','Missing rates','未設定レート')+' · '+[...a.missing].join(', ')));
    if(!gap&&a.full)host.append(node('p',tr('예산 잔액','Budget left','残り予算')+' '+fmt(plus(a.budget,negate(a.sum)),code)));
  }
  if(compact)return;
  const remaining=tasks.filter(x=>!x.completed);
  if(remaining.length){
    const detail=node('details');detail.append(node('summary',tr('남은 할 일','Open tasks','未完了')+' · '+remaining.length));
    for(const x of remaining){
      const parent=active.find(l=>l.id===x.listId).name;
      detail.append(dueRow(db,{...x,parent},async()=>{
        if(!host.isConnected)return;
        await summary(db,project,host);
        const next=host.querySelector('details');
        if(next)next.open=true;
      }));
    }
    host.append(detail);
  }
  host.append(action(tr('월별 지출','Monthly spending','月別支出'),()=>spending(db,[...ids]),'monthly'));
}
