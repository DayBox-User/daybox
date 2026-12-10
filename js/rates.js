import { dec, divide, decimal, bankUnit, bankDisplay, baseQuote } from './money.js?v=123r1';
export function rateFields(list, currencies, language, used = []) {
  const labels = {
    ko: ['은행 고시 단위에 해당하는 원화 금액을 입력해 주세요.', '기준 통화 환율을 먼저 입력해 주세요.', '기존 환율', '예시', '환율은 0보다 큰 소수로 입력해 주세요.'],
    en: ['Enter the KRW amount per bank quotation unit.', 'Enter the base currency quote first.', 'Existing rate', 'Example', 'Enter a positive decimal rate.'],
    ja: ['銀行の表示単位ごとに韓国ウォン額を入力してください。', '先に基準通貨のレートを入力してください。', '既存レート', '例', '正の小数を入力してください。']
  }[language];
  const panel = document.createElement('section'),
    fields = new Map();
  const add = (tag, text, parent = panel) => {
    const el = document.createElement(tag);
    el.textContent = text;
    parent.append(el);
    return el;
  };
  add('p', labels[0]);

  for (const code of new Set([list.baseCurrency, ...used.filter(Boolean), ...currencies, ...Object.keys(list.rates || {}), ...Object.keys(list.quotes || {}), ...Object.keys(list.bankRates || {})])) {
    if (code === 'KRW') continue;
    const unit = bankUnit(code);
    const label = add('label', unit+' '+code+' → KRW');
    label.className = 'memo-field';
    const input = document.createElement('input');
    input.type = 'text';
    input.inputMode = 'decimal';
    label.append(input);
    const initial = bankDisplay(list,code);
    if(!used.includes(code) && code!==list.baseCurrency && !initial && !list.rates?.[code])label.hidden=true;
    const state={input,initial,raw:initial};
    fields.set(code,state);
    const display=value=>decimal(dec(value),1).replace(/\.0$/,'');
    const preview = add('small','',label);
    preview.className='fx-preview';
    const error=add('small','',label);
    error.className='field-feedback';
    error.setAttribute('aria-live','polite');
    const update=()=>{
      const value=state.raw;
      const valid=/^\d+(?:\.\d+)?$/.test(value)&&dec(value)[0]>0n;
      error.textContent=value&&!valid?labels[4]:'';
      input.setCustomValidity(error.textContent);
      preview.textContent=valid?[1000,10000,100000].map(won=>{
        const converted=decimal(divide(dec(won*unit),dec(value)),1).replace(/\.0$/,'');
        return won.toLocaleString('en')+' KRW = '+converted+' '+code;
      }).join(' · '):'';
    };
    input.value=initial?display(initial):'';
    input.onfocus=()=>{input.value=state.raw};
    input.oninput=()=>{state.raw=input.value.trim();update()};
    input.onblur=()=>{if(state.raw&&input.validity.valid)input.value=display(state.raw)};
    if(!initial && list.rates?.[code])add('small',labels[2]+' · 1 '+code+' = '+display(list.rates[code])+' '+list.baseCurrency,label);
    update();
  }
  const hidden=[...fields].filter(([,v])=>v.input.parentElement.hidden);
  if(hidden.length){
    const picker=add('select','');
    const prompt=add('option', {ko:'통화 추가',en:'Add currency',ja:'通貨を追加'}[language],picker);
    prompt.value='';picker.setAttribute('aria-label',prompt.textContent);
    for(const [code] of hidden)add('option',code,picker).value=code;
    picker.onchange=()=>{
      if(!picker.value)return;
      const input=fields.get(picker.value).input;
      input.parentElement.hidden=false;picker.selectedOptions[0].remove();picker.value='';
      if(picker.options.length===1)picker.hidden=true;
      input.focus();
    };
  }
  return {
    panel,
    focus(code){fields.get(code)?.input.focus()},
    apply() {
      const next = {
        ...list,
        bankRates: {...list.bankRates},
        rates: {
          ...list.rates
        },
        quotes: {
          ...list.quotes
        }
      };
      for (const [code, {
        input,
        initial,raw
      }] of fields) {
        if (!input.reportValidity()) return null;
        const value = raw;
        if (value === initial) continue;
        if (code === list.baseCurrency) delete next.rates.KRW;else delete next.rates[code];
        delete next.quotes[code];
        if (value) next.bankRates[code] = value;else delete next.bankRates[code];
      }
      if ((Object.keys(next.quotes).length || Object.keys(next.bankRates).length) && !baseQuote(next)) {
        const base=fields.get(list.baseCurrency).input;
        base.parentElement.querySelector('.field-feedback').textContent=labels[1];
        base.focus();return null;
      }
      return next;
    }
  };
}
