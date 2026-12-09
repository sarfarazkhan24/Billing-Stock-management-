/**
 * Returns Indian fiscal year string (April 1 - March 31), e.g. "2026-27".
 */
export function getIndianFiscalYear(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = date.getMonth(); // 0-indexed: 0 = Jan, 3 = Apr
  const startYear = month >= 3 ? year : year - 1;
  const endYearShort = String((startYear + 1) % 100).padStart(2, '0');
  return `${startYear}-${endYearShort}`;
}

export function formatDocNumber(prefix: string, fiscalYear: string, seqNo: number): string {
  const cleanPrefix = prefix.trim() || 'DOC';
  return `${cleanPrefix}/${fiscalYear}/${String(seqNo).padStart(4, '0')}`;
}
