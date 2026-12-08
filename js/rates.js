import { dec, mul, divide, decimal, bankUnit, bankDisplay, baseQuote } from './money.js?v=121';
export function rateFields(list, currencies, language) {
  const labels = {
    ko: ['은행 고시 단위에 해당하는 원화 금액을 입력해 주세요.', '기준 통화 환율을 먼저 입력해 주세요.', '기존 환율', '예시', '환율은 0보다 큰 소수로 입력해 주세요.'],
    en: ['Enter the KRW amount per quoted foreign currency unit.', 'Enter the base currency quote first.', 'Existing rate', 'Example', 'Enter a positive decimal rate.'],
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

  for (const code of new Set([list.baseCurrency, ...currencies, ...Object.keys(list.rates || {}), ...Object.keys(list.quotes || {}), ...Object.keys(list.bankRates || {})])) {
    if (code === 'KRW') continue;
    const unit = bankUnit(code);
    const label = add('label', unit+' '+code+' → KRW');
    label.className = 'memo-field';
    const input = document.createElement('input');
    input.type = 'text';
    input.inputMode = 'decimal';
    label.append(input);
    const initial = bankDisplay(list, code);
    input.value = initial;
    fields.set(code, {
      input,
      initial
    });
    if (!initial && list.rates?.[code]) add('small', labels[2] + ' · 1 ' + code + ' = ' + list.rates[code] + ' ' + list.baseCurrency, label);
    const preview = add('small', '', label);
    const update = () => {
      const value = input.value.trim();
      const valid = /^\d+(?:\.\d+)?$/.test(value) && dec(value)[0] > 0n;
      input.setCustomValidity(value && !valid ? labels[4] : '');
      preview.textContent = valid ? ['1', '10', '100'].map(scale => {
        const amount = decimal(divide(dec(Number(scale)*1000*unit),dec(value)),4).replace(/\.?0+$/,'') || '0';
        return Number(BigInt(scale) * 1000n).toLocaleString('en') + ' KRW = ' + amount + ' ' + code;
      }).join(' · ') : '';
      if(valid && code==='JPY') preview.textContent='1,000 JPY = '+decimal(mul(dec(value),dec('10')),Math.max(0,(value.split('.')[1]||'').length))+' KRW · '+preview.textContent;
    };
    input.oninput = update;
    update();
  }
  return {
    panel,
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
        initial
      }] of fields) {
        if (!input.reportValidity()) return null;
        const value = input.value.trim();
        if (value === initial) continue;
        if (code === list.baseCurrency) delete next.rates.KRW;else delete next.rates[code];
        delete next.quotes[code];
        if (value) next.bankRates[code] = value;else delete next.bankRates[code];
      }
      if ((Object.keys(next.quotes).length || Object.keys(next.bankRates).length) && !baseQuote(next)) throw Error(labels[1]);
      return next;
    }
  };
}
