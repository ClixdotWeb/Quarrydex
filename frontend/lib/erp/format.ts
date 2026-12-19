// Display helpers. Server values arrive as decimal strings; UI totals are summed in paise (integers)
// so the Dr/Cr difference indicator never shows float noise like 0.0000001.

export const num = (v: unknown): number => {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/,/g, ''));
  return Number.isFinite(n) ? n : 0;
};

export const toPaise = (v: unknown) => Math.round(num(v) * 100);
export const fromPaise = (p: number) => p / 100;

export const inr = (v: unknown, opts: { blankZero?: boolean } = {}) => {
  const n = num(v);
  if (opts.blankZero && n === 0) return '';
  return n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

export const rupees = (v: unknown) => '₹ ' + inr(v);

export const qtyFmt = (v: unknown, unit?: string) => {
  const s = num(v).toLocaleString('en-IN', { maximumFractionDigits: 3 });
  return unit ? `${s} ${unit}` : s;
};

export const rateFmt = (v: unknown) => num(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 4 });

export const pct = (v: unknown) => `${num(v).toLocaleString('en-IN', { maximumFractionDigits: 3 })}%`;

/** Business date in IST (matches the backend default). */
export const todayIST = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());

export const firstOfMonthIST = () => todayIST().slice(0, 8) + '01';

export const dateFmt = (v: string | Date | null | undefined) => {
  if (!v) return '';
  const s = typeof v === 'string' ? v.slice(0, 10) : v.toISOString().slice(0, 10);
  const [y, m, d] = s.split('-');
  return `${d}-${m}-${y}`;
};

/** Debit/credit display: positive = Dr, negative = Cr (Tally style). */
export const drCr = (signed: unknown) => {
  const n = num(signed);
  if (n === 0) return '0.00';
  return `${inr(Math.abs(n))} ${n > 0 ? 'Dr' : 'Cr'}`;
};

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function twoDigits(n: number) {
  return n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]}${n % 10 ? ' ' + ONES[n % 10] : ''}`;
}
function threeDigits(n: number) {
  const h = Math.floor(n / 100);
  const r = n % 100;
  return [h ? `${ONES[h]} Hundred` : '', r ? twoDigits(r) : ''].filter(Boolean).join(' ');
}

/** Indian numbering in words: 1,25,430.50 → "Rupees One Lakh Twenty Five Thousand Four Hundred Thirty and Fifty Paise Only". */
export function amountInWords(v: unknown) {
  const paiseTotal = toPaise(v);
  let rupeesPart = Math.floor(paiseTotal / 100);
  const paise = paiseTotal % 100;
  if (rupeesPart === 0 && paise === 0) return 'Rupees Zero Only';
  const parts: string[] = [];
  const crore = Math.floor(rupeesPart / 10000000);
  rupeesPart %= 10000000;
  const lakh = Math.floor(rupeesPart / 100000);
  rupeesPart %= 100000;
  const thousand = Math.floor(rupeesPart / 1000);
  rupeesPart %= 1000;
  if (crore) parts.push(`${threeDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (rupeesPart) parts.push(threeDigits(rupeesPart));
  const r = parts.length ? `Rupees ${parts.join(' ')}` : 'Rupees Zero';
  return `${r}${paise ? ` and ${twoDigits(paise)} Paise` : ''} Only`;
}
