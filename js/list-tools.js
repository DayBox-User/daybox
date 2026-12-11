import {tr,node,action,today,uid,sheet,rows,commitRows,newList} from './workspace.js?v=131';
import {askConfirm,askPrompt,choose,toast,showAlert} from './interaction.js?v=131';
import {dec,decimal,mul,rateFor} from './money.js?v=131';

export async function saveTemplate(db,list,items){
  const name=await askPrompt(tr('템플릿 이름','Template name','テンプレート名'),list.name);
  if(!name?.trim())return;
  const entries=items.map(({name,quantity,unitPrice,currency,priority,group})=>({name,quantity,unitPrice,currency,priority,group}));
  const {quantityEnabled,calculationEnabled,type,baseCurrency}=list;
  const template={id:'template:'+uid(),name:name.trim(),entries,baseCurrency,options:{quantityEnabled,calculationEnabled,type}};
  await commitRows(db,[['settings',template]]);
  toast(tr('템플릿 저장 완료','Template saved','テンプレートを保存しました'));
}
export async function useTemplate(db,folder,open){
  const templates=(await rows(db,'settings')).filter(x=>x.id.startsWith('template:'));
  if(!templates.length)return showAlert(tr('리스트 더보기에서 템플릿을 저장해 주세요.','Save a template from a list’s More menu first.','リストのその他からテンプレートを保存してください。'));
  const key=await choose(tr('템플릿 선택','Choose template','テンプレート選択'),templates.map(t=>[t.id,t.name]));
  if(key==null)return;
  const t=templates.find(x=>x.id===key);
  const mode=await choose(t.name,[['keep',tr('단가 유지','Keep prices','単価を保持')],['reset',tr('단가 초기화','Clear prices','単価をクリア')],['delete',tr('템플릿 삭제','Delete template','テンプレートを削除')]]);
  if(!mode)return;
  if(mode==='delete'){
    if(await askConfirm(tr('템플릿을 삭제할까요?','Delete this template?','テンプレートを削除しますか？')))await commitRows(db,[['settings',t.id,true]]);
    return;
  }
  const name=await askPrompt(tr('새 리스트 이름','New list name','新規リスト名'),t.name);
  if(!name?.trim())return;
  const entries=t.entries.map(({name,quantity,unitPrice,currency,priority,group})=>({
    name,quantity,unitPrice:mode==='reset'?'':unitPrice,currency,priority,group
  }));
  const {type,calculationEnabled,quantityEnabled}=t.options;
  const ops=newList(name.trim(),t.baseCurrency,entries,{type,calculationEnabled,quantityEnabled,folderId:folder||null});
  await commitRows(db,ops);await open(ops[0][1].id);
}

export function batch(db,list,items,refresh,initial=''){
  const modal=sheet(tr('여러 줄 추가','Add multiple lines','複数行を追加'));
  modal.classList.add('batch-sheet');
  const useQty=list.quantityEnabled!==false, usePrice=!!list.calculationEnabled;
  const fields=[['name',tr('항목명','Item','項目名')]];
  if(useQty)fields.push(['quantity',tr('수량','Qty','数量')]);
  if(usePrice)fields.push(['unitPrice',tr('단가','Price','単価')+' · '+list.baseCurrency]);
  const group=node('input');
  group.placeholder=tr('그룹 이름 (선택)','Group (optional)','グループ名（任意）');
  group.setAttribute('aria-label',group.placeholder);
  const paste=node('details',null,'paste-block');
  const input=node('textarea');
  input.rows=3;
  input.placeholder=tr('한 줄에 한 항목씩 붙여넣으세요.','Paste one item per line.','1行に1項目ずつ貼り付けます。');
  input.setAttribute('aria-label',input.placeholder);
  paste.append(node('summary',tr('목록 붙여넣기','Paste a list','リストを貼り付け')),input);
  const grid=node('div',null,'batch-grid');
  grid.classList.toggle('has-quantity',useQty);
  grid.classList.toggle('has-price',usePrice);
  const header=node('div',null,'batch-row batch-header');
  for(const [,title] of fields)header.append(node('small',title));
  const body=node('div',null,'batch-body');
  const error=node('small',null,'field-feedback');
  error.setAttribute('role','alert');
  const entries=()=>[...body.children].filter(row=>
    [...row.children].some(field=>field.value.trim()!==''));
  function update(){
    const count=entries().length+input.value.split('\n').filter(s=>s.trim()).length;
    add.textContent=tr('추가','Add','追加')+' · '+count;
    add.disabled=!count;
    error.textContent='';
  }
  function line(values=[]){
    const row=node('div',null,'batch-row');
    for(const [i,[key,title]] of fields.entries()){
      const field=node('input');
      field.name=key;
      field.placeholder=key==='quantity'?'1':key==='name'?title:'0';
      field.value=values[i]??'';
      field.setAttribute('aria-label',title);
      if(key!=='name')field.inputMode='decimal';
      else field.onpaste=ev=>{
        const raw=ev.clipboardData?.getData('text/plain')||'';
        if(!raw.includes('\n')&&!raw.includes('\t'))return;
        ev.preventDefault();
        if(!field.value&&![...row.children].some(x=>x.value))row.remove();
        appendLines(raw);
      };
      field.oninput=()=>{field.removeAttribute('aria-invalid');update()};
      field.onkeydown=ev=>{
        if(ev.key!=='Enter'||ev.isComposing)return;
        ev.preventDefault();
        const next=field.nextElementSibling||row.nextElementSibling?.firstChild||line().firstChild;
        next.focus();
      };
      row.append(field);
    }
    body.append(row);return row;
  }
  function appendLines(text){
    for(const row of [...body.children]){
      if([...row.children].every(field=>!field.value.trim()))row.remove();
    }
    for(const textLine of text.split(/\r?\n/).filter(x=>x.trim())){
      const parts=textLine.split('\t');
      line(parts.length<=fields.length?parts:[textLine.replaceAll('\t',' ')]);
    }
    update();
  }
  function invalid(field){
    field.setAttribute('aria-invalid','true');field.focus();
    error.textContent=tr('항목명과 숫자를 확인해 주세요.','Check item names and numbers.','項目名と数値を確認してください。');
  }
  const add=action('',async()=>{
    if(input.value.trim())fillRows();
    add.disabled=true;
    const stamp=new Date().toISOString(),ops=[];
    for(const row of entries()){
      const name=row.querySelector('[name=name]');
      const qty=row.querySelector('[name=quantity]');
      const price=row.querySelector('[name=unitPrice]');
      const quantity=qty?.value.trim()||'1';
      const amount=price?.value.trim()||'';
      if(!name.value.trim())return invalid(name);
      if(!/^\d+(?:\.\d+)?$/.test(quantity))return invalid(qty);
      if(amount&&!/^-?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(amount))return invalid(price);
      ops.push(['listItems',{id:uid(),listId:list.id,name:name.value.trim(),group:group.value.trim(),
        currency:list.baseCurrency,unitPrice:amount.replaceAll(',',''),quantity,paid:false,completed:false,
        manualOrder:items.length+ops.length,createdAt:stamp,updatedAt:stamp,deletedAt:null}]);
    }
    if(!ops.length)return;
    const order=items.map((x,i)=>['listItems',{...x,manualOrder:i}]);
    await commitRows(db,[...order,...ops]);modal.close();await refresh();
  },'primary');
  const extra=action(tr('＋ 행 추가','＋ Add row','＋ 行を追加'),()=>line().firstChild.focus());
  const footer=node('div',null,'batch-footer');
  footer.append(extra,add);
  grid.append(header,body);
  modal.append(group,paste,grid,error,footer);
  function fillRows(){
    if(!input.value.trim())return;
    const text=input.value;input.value='';appendLines(text);paste.open=false;
  }
  const apply=action(tr('행에 반영','Fill rows','行に反映'),fillRows,'apply-paste');
  paste.append(apply);
  input.oninput=()=>{apply.disabled=!input.value.trim();update()};
  apply.disabled=true;
  if(initial)appendLines(initial);
  else for(let i=0;i<3;i++)line();
  update();body.firstChild?.firstChild.focus();
}
export function multi(db,list,items,refresh,trash){
  const modal=sheet(tr('여러 항목 선택','Select items','複数選択'));
  const all=node('input');all.type='checkbox';
  const heading=node('label',tr('전체 선택','Select all','すべて選択'));heading.prepend(all);
  const group=node('div',null,'multi-rows');
  const controls=node('div',null,'multi-actions');
  const checks=items.map(x=>{
    const check=node('input');check.type='checkbox';
    const label=node('label',x.name);label.prepend(check);group.append(label);return check;
  });
  const selected=()=>items.filter((_,i)=>checks[i].checked);
  function update(){
    const n=selected().length;
    all.checked=n===checks.length;all.indeterminate=n>0&&!all.checked;
    for(const b of controls.children)b.disabled=!n;
  }
  all.onchange=()=>{for(const check of checks)check.checked=all.checked;update()};
  group.onchange=update;
  async function run(type){
    const chosen=selected();
    let ops=[];
    if(type==='delete'){
      if(!await askConfirm(tr('휴지통으로 이동할까요?','Move to Trash?','ゴミ箱に移動しますか？')+' ('+chosen.length+')'))return;
      ops=chosen.flatMap(x=>trash('listItems',x));
    }else if(type==='group'){
      const name=await askPrompt(tr('그룹 이름 · 비우면 해제','Group name · blank to clear','グループ名・空欄で解除'));
      if(name==null)return;
      ops=chosen.map(x=>['listItems',{...x,group:name.trim(),updatedAt:new Date().toISOString()}]);
    }else{
      const targets=(await rows(db,'lists')).filter(l=>type==='copy'||l.id!==list.id);
      if(!targets.length)return showAlert(tr('다른 리스트를 먼저 만들어 주세요.','Create another list first.','別のリストを作成してください。'));
      const key=await choose(tr('대상 리스트','Destination','移動先'),targets.map(l=>[l.id,l.name+' · '+l.baseCurrency]));
      if(!key)return;
      const target=targets.find(l=>l.id===key);
      if(type==='move'&&chosen.some(x=>x.payment&&x.payment.currency!==target.baseCurrency))
        return showAlert(tr('결제 확정 항목은 같은 기준 통화로만 이동할 수 있습니다.','Confirmed payments require the same base currency.','確定済み項目は同じ基準通貨が必要です。'));
      const photos=type==='copy'?await rows(db,'attachments'):[];
      for(const item of chosen){
        const dest={...item,listId:key,updatedAt:new Date().toISOString()};
        delete dest.manualOrder;
        if(type==='copy'){
          dest.id=uid();dest.completed=false;dest.paid=false;delete dest.payment;dest.createdAt=dest.updatedAt;
          for(const p of photos.filter(p=>p.ownerId===item.id))ops.push(['attachments',{...p,id:uid(),ownerId:dest.id}]);
        }
        ops.push(['listItems',dest]);
      }
    }
    await commitRows(db,ops);modal.close();await refresh();
  }
  for(const [type,label] of [['group',tr('그룹','Group','グループ')],['move',tr('이동','Move','移動')],['copy',tr('복사','Copy','コピー')],['delete',tr('삭제','Delete','削除')]]){
    controls.append(action(label,()=>run(type)));
  }
  update();modal.append(heading,group,controls);
}

export function paymentFields(list,item,price,qty,currency){
  const section=node('section',null,'payment-box');
  const enabled=node('input');enabled.type='checkbox';enabled.checked=!!item?.payment;
  const label=node('label',tr('실제 결제액 확정','Confirm actual payment','支払額を確定'));label.prepend(enabled);
  const date=node('input');date.type='date';date.value=item?.payment?.date||today();
  const amount=node('input');amount.inputMode='decimal';amount.value=item?.payment?.amount||'';
  const amountLabel=node('label',tr('결제액','Paid amount','支払額')+' · '+list.baseCurrency);
  const dateLabel=node('label',tr('결제일','Payment date','支払日'));
  amountLabel.append(amount);dateLabel.append(date);
  const fields=node('div',null,'payment-fields');
  fields.append(amountLabel,dateLabel);
  const legacy=!item?.payment&&(item?.paid??item?.completed);
  const release=node('input');release.type='checkbox';
  if(legacy){
    const old=node('label',tr('기존 결제 표시 해제','Remove old paid status','以前の支払済みを解除'));
    old.prepend(release);section.append(old);
  }
  function toggle(){
    fields.hidden=!enabled.checked;
    release.disabled=enabled.checked;
    if(enabled.checked&&!amount.value){
      const rate=rateFor(list,currency.value);
      const cost=price.value.replaceAll(',',''),units=list.quantityEnabled===false?'1':qty.value;
      if(rate&&/^-?\d+(\.\d+)?$/.test(cost)&&/^\d+(\.\d+)?$/.test(units)){
        const digits=new Intl.NumberFormat('en',{style:'currency',currency:list.baseCurrency}).resolvedOptions().maximumFractionDigits;
        amount.value=decimal(mul(mul(dec(cost),dec(units)),rate),digits);
      }
    }
  }
  enabled.onchange=toggle;toggle();section.append(label,fields);
  if(item?.payment){
    const paid=item.payment;
    fields.append(node('small',tr('결제 당시','At confirmation','確定時')+' · '+paid.originalCurrency+' '+paid.unitPrice+' × '+paid.quantity+(paid.rateDate?' · '+paid.rateDate:'')));
  }
  return {section,async apply(record){
    if(!enabled.checked){
      if(item?.payment&&!await askConfirm(tr('확정 결제액을 해제할까요?','Remove confirmed payment?','確定した支払いを解除しますか？')))return false;
      record.paid=!!legacy&&!release.checked;delete record.payment;return true;
    }
    if(!date.value||!date.validity.valid||!/^-?\d+(\.\d+)?$/.test(amount.value.trim())){
      await showAlert(tr('결제액과 날짜를 확인하세요.','Check payment and date.','支払額と日付を確認してください。'));return false;
    }
    record.paid=true;
    if(item?.payment?.amount===amount.value.trim()&&item.payment.date===date.value)return true;
    const rate=rateFor(list,currency.value);
    record.payment={date:date.value,amount:amount.value.trim(),currency:list.baseCurrency,
      originalCurrency:currency.value,unitPrice:record.unitPrice,quantity:list.quantityEnabled===false?'1':record.quantity,
      rate:rate?decimal(rate,18):null,rateDate:list.rateDate||null};
    return true;
  }};
}
