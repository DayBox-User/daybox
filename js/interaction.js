const words={ko:['확인','취소','알림','계속하시겠습니까?','입력','선택','폴더 관리'],en:['OK','Cancel','Notice','Continue?','Input','Choose','Folder management'],ja:['確認','キャンセル','お知らせ','続行しますか？','入力','選択','フォルダ管理']};
const labels=()=>words[document.documentElement.lang]||words.ko;
let queue=Promise.resolve();
function dialog(kind,message,value='',options=[]){const run=()=>new Promise(resolve=>{const L=labels(),previous=document.activeElement,d=document.createElement('dialog');d.className='day-dialog'+(kind==='menu'?' day-sheet':'');const h=document.createElement('h2');h.id='day-dialog-title';h.textContent=kind==='prompt'||kind==='choice'||kind==='menu'?String(message):L[kind==='alert'?2:3];d.setAttribute('aria-labelledby',h.id);const brand=document.createElement('small');brand.className='day-dialog-brand';brand.textContent='DAYBOX';d.append(brand,h);let input; if(kind==='confirm'||kind==='alert'){const p=document.createElement('p');p.textContent=String(message);d.append(p)}if(kind==='prompt'){input=document.createElement('input');input.value=value;input.setAttribute('aria-label',String(message));d.append(input)}const actions=document.createElement('div');actions.className='day-dialog-actions';let result=kind==='confirm'?false:null;const finish=v=>{result=v;d.close()};const button=(text,fn,primary=false)=>{const b=document.createElement('button');b.type='button';b.textContent=text;if(primary)b.className='primary';b.onclick=fn;actions.append(b);return b};if(kind==='choice'||kind==='menu'){actions.classList.add('day-options');const choices=options.map(([v,text])=>button(text,()=>finish(v)));
if(options.length>7){const search=document.createElement('input');search.type='search';search.placeholder={ko:'검색',en:'Search',ja:'検索'}[document.documentElement.lang]||'Search';search.setAttribute('aria-label',search.placeholder);search.oninput=()=>choices.forEach(b=>b.hidden=!b.textContent.toLocaleLowerCase().includes(search.value.trim().toLocaleLowerCase()));d.append(search);}}if(kind!=='alert')button(L[1],()=>finish(kind==='confirm'?false:null));if(!['choice','menu'].includes(kind))button(L[0],()=>finish(kind==='prompt'?input.value:true),true);d.append(actions);d.addEventListener('cancel',e=>{e.preventDefault();finish(kind==='confirm'?false:null)});d.addEventListener('close',()=>{d.remove();if(previous?.isConnected)previous.focus({preventScroll:true});resolve(result)},{once:true});if(input)input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();finish(input.value)}});document.body.append(d);if(kind==='choice'){
  h.tabIndex=-1;h.autofocus=true;
}
d.showModal();
if(kind==='choice')h.focus({preventScroll:true});
else (input||actions.querySelector('button'))?.focus();});const p=queue.then(run);queue=p.catch(()=>{});return p}
export const askConfirm=message=>dialog('confirm',message);
export const askPrompt=(message,value='')=>dialog('prompt',message,value);
export const showAlert=message=>dialog('alert',message);
export const choose=(message,options)=>dialog('choice',message,'',options);
export async function folderMenu(menu){const buttons=[...menu.querySelectorAll('button')];const selected=await dialog('menu',labels()[6],'',buttons.map((b,i)=>[i,b.textContent]));if(selected!==null&&buttons[selected]?.isConnected)setTimeout(()=>{if(buttons[selected].isConnected)buttons[selected].click()},0)}
let timer;
export function toast(message,action){
  const node=document.getElementById('status');
  if(!node)return;
  clearTimeout(timer);
  node.textContent=message;
  node.className='day-toast';
  if(action){
    const button=document.createElement('button');
    button.textContent=action.label;
    button.onclick=async()=>{
      clearTimeout(timer);
      button.disabled=true;
      try{await action.run()}catch(err){showAlert(err.message)}
      if(button.isConnected){node.replaceChildren();node.className=''}
    };
    node.append(button);
  }
  timer=setTimeout(()=>{if(node.className==='day-toast'){node.replaceChildren();node.className=''}},action?8000:2600);
}
