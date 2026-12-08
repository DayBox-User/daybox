import { dec, mul, decimal, displayedQuote, baseQuote } from './money.js?v=120';
export function rateFields(list, currencies, language) {
  const labels = {
    ko: ['한화 1,000원에 해당하는 외화 금액을 입력해 주세요.', '기준 통화 환율을 먼저 입력해 주세요.', '기존 환율', '예시', '환율은 0보다 큰 소수로 입력해 주세요.'],
    en: ['Enter the foreign currency amount equivalent to KRW 1,000.', 'Enter the base currency quote first.', 'Existing rate', 'Example', 'Enter a positive decimal rate.'],
    ja: ['1,000ウォンに相当する外貨額を入力してください。', '先に基準通貨のレートを入力してください。', '既存レート', '例', '正の小数を入力してください。']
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
  add('small', labels[3] + ' · 1,000 KRW = 105 JPY / 0.70 USD / 0.65 EUR');
  for (const code of new Set([list.baseCurrency, ...currencies, ...Object.keys(list.rates || {}), ...Object.keys(list.quotes || {})])) {
    if (code === 'KRW') continue;
    const label = add('label', '1,000 KRW = ' + code);
    label.className = 'memo-field';
    const input = document.createElement('input');
    input.type = 'text';
    input.inputMode = 'decimal';
    label.append(input);
    const initial = displayedQuote(list, code);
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
        const amount = decimal(mul(dec(value), dec(scale)), (value.split('.')[1] || '').length);
        return Number(BigInt(scale) * 1000n).toLocaleString('en') + ' KRW = ' + amount + ' ' + code;
      }).join(' · ') : '';
    };
    input.oninput = update;
    update();
  }
  return {
    panel,
    apply() {
      const next = {
        ...list,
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
        if (value) next.quotes[code] = value;else delete next.quotes[code];
      }
      if (Object.keys(next.quotes).length && !baseQuote(next)) throw Error(labels[1]);
      return next;
    }
  };
}
