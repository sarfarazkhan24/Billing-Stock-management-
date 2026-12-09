const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen'
];

const TENS = [
  '',
  '',
  'Twenty',
  'Thirty',
  'Forty',
  'Fifty',
  'Sixty',
  'Seventy',
  'Eighty',
  'Ninety'
];

function twoDigits(n: number): string {
  if (n === 0) return '';
  if (n < 20) return ONES[n] ?? '';
  const t = Math.floor(n / 10);
  const o = n % 10;
  return `${TENS[t] ?? ''}${o ? ' ' + (ONES[o] ?? '') : ''}`.trim();
}

function integerToIndianWords(num: number): string {
  if (num === 0) return 'Zero';
  const parts: string[] = [];

  const crore = Math.floor(num / 10_000_000);
  if (crore > 0) {
    parts.push(`${integerToIndianWords(crore)} Crore`);
    num %= 10_000_000;
  }

  const lakh = Math.floor(num / 100_000);
  if (lakh > 0) {
    parts.push(`${twoDigits(lakh)} Lakh`);
    num %= 100_000;
  }

  const thousand = Math.floor(num / 1_000);
  if (thousand > 0) {
    parts.push(`${twoDigits(thousand)} Thousand`);
    num %= 1_000;
  }

  const hundred = Math.floor(num / 100);
  if (hundred > 0) {
    parts.push(`${ONES[hundred] ?? ''} Hundred`);
    num %= 100;
  }

  if (num > 0) {
    parts.push(twoDigits(num));
  }

  return parts.join(' ').trim();
}

/**
 * Converts integer paise to Indian Rupees in words.
 */
export function amountInWordsINR(paise: number): string {
  const absPaise = Math.max(0, Math.round(paise));
  const rupees = Math.floor(absPaise / 100);
  const remPaise = absPaise % 100;

  const rupeeWords = `Rupees ${integerToIndianWords(rupees)}`;
  if (remPaise > 0) {
    return `${rupeeWords} and ${twoDigits(remPaise)} Paise Only`;
  }
  return `${rupeeWords} Only`;
}
