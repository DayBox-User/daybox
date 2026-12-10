// Decimal coefficient and scale, plus an optional divisor for exact cross rates.
export function dec(value) {
  const text = String(value ?? '0');
  const parts = /^(-?)(\d+)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(text);
  if (!parts) throw Error('Invalid decimal: ' + text);
  const [, sign, whole, fraction = '', exponent = '0'] = parts;
  const scale = fraction.length - Number(exponent);
  if (Math.abs(scale) > 10000) throw Error('Decimal exceeds supported precision');
  const coefficient = BigInt(sign + whole + fraction);
  return scale < 0 ? [coefficient * 10n ** BigInt(-scale), 0, 1n] : [coefficient, scale, 1n];
}
const power = n => 10n ** BigInt(n);
const gcd = (a, b) => {
  while (b) [a, b] = [b, a % b];
  return a < 0n ? -a : a;
};
function reduced(n, s, d) {
  const factor = gcd(n, d);
  return [n / factor, s, d / factor];
}
export function mul([a, s, d = 1n], [b, t, f = 1n]) {
  return reduced(a * b, s + t, d * f);
}
export function divide([a, s, d = 1n], [b, t, f = 1n]) {
  return reduced(a * power(t) * f, s, d * b);
}
export function plus([a, s, d = 1n], [b, t, f = 1n]) {
  const scale = Math.max(s, t);
  return reduced(a * power(scale - s) * f + b * power(scale - t) * d, scale, d * f);
}
export const negate = ([a, s, d]) => [-a, s, d];
export function decimal([n, s, d = 1n], digits) {
  const denominator = power(s) * d;
  const rounded = ((n < 0n ? -n : n) * power(digits) * 2n + denominator) / (2n * denominator);
  const raw = rounded.toString().padStart(digits + 1, '0');
  return (n < 0n && rounded ? '-' : '') + (digits ? raw.slice(0, -digits) + '.' + raw.slice(-digits) : raw);
}
export function fmt(value, currency) {
  const digits = new Intl.NumberFormat('en', {
    style: 'currency',
    currency
  }).resolvedOptions().maximumFractionDigits;
  const text = decimal(value, digits);
  return (text.startsWith('-') ? '−' : '') + currency + ' ' + text.replace('-', '').replace(/^\d+/, s => s.replace(/\B(?=(\d{3})+(?!\d))/g, ','));
}
// Number of foreign units used for a bank quotation in KRW.
export const bankUnit = currency => ['JPY','VND','IDR','KHR'].includes(currency) ? 100 : 1;
function quotedPerThousand(list,currency) {
  const amount=list.bankRates?.[currency];
  if(amount) return divide(dec(1000 * bankUnit(currency)),dec(amount));
  if(list.quotes?.[currency]) return dec(list.quotes[currency]);
}
export function baseQuote(list) {
  if (list.baseCurrency === 'KRW') return dec('1000');
  const quoted=quotedPerThousand(list,list.baseCurrency);
  if (quoted) return quoted;
  if (list.rates?.KRW) return mul(dec('1000'), dec(list.rates.KRW));
}
export function rateFor(list, currency) {
  if (currency === list.baseCurrency) return dec('1');
  const base = baseQuote(list);
  if (base && currency === 'KRW') return divide(base, dec('1000'));
  const quoted=quotedPerThousand(list,currency);
  if (base && quoted) return divide(base,quoted);
  if (list.rates?.[currency]) return dec(list.rates[currency]);
}
export function bankDisplay(list,currency) {
  if(list.bankRates?.[currency]) return list.bankRates[currency];
  const units=dec(bankUnit(currency)*1000);
  const quote=quotedPerThousand(list,currency);
  if(quote) return decimal(divide(units,quote),18).replace(/\.?0+$/,'');
  const base=baseQuote(list), rate=rateFor(list,currency);
  if(!base || !rate) return '';
  return decimal(divide(mul(units,rate),base),18).replace(/\.?0+$/,'');
}
export function totals(list, items) {
  let sum = dec('0'),
    paid = dec('0');
  const missing = new Set();
  for (const item of items) {
    if(item.payment && item.payment.currency===list.baseCurrency){
      const fixed=dec(item.payment.amount);
      paid=plus(paid,fixed);
      sum=plus(sum,fixed);
      continue;
    }
    const currency = item.currency || list.baseCurrency,
      rate = rateFor(list, currency);
    if (!rate) {
      missing.add(currency);
      continue;
    }
    const units = dec(list.quantityEnabled === false ? '1' : item.quantity || '1');
    const value = mul(mul(dec(item.unitPrice || '0'), units), rate);
    sum = plus(sum, value);
    if (item.paid ?? item.completed) paid = plus(paid, value);
  }
  return {
    sum,
    paid,
    missing
  };
}
export const unpaid = result => plus(result.sum, negate(result.paid));
