import { describe, it, expect } from 'vitest';
import { getIndianFiscalYear, formatDocNumber } from '$lib/utils/fiscalYear';

describe('Indian fiscal year & document numbering', () => {
  it('switches fiscal year on April 1', () => {
    expect(getIndianFiscalYear(new Date('2026-03-31T12:00:00Z'))).toBe('2025-26');
    expect(getIndianFiscalYear(new Date('2026-04-01T12:00:00Z'))).toBe('2026-27');
    expect(getIndianFiscalYear(new Date('2026-12-10T12:00:00Z'))).toBe('2026-27');
    expect(getIndianFiscalYear(new Date('2027-01-15T12:00:00Z'))).toBe('2026-27');
  });

  it('pads sequence numbers to 4 digits', () => {
    expect(formatDocNumber('INV', '2026-27', 1)).toBe('INV/2026-27/0001');
    expect(formatDocNumber('QT', '2026-27', 42)).toBe('QT/2026-27/0042');
  });
});
