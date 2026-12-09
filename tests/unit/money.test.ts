import { describe, it, expect } from 'vitest';
import { formatINR, rupeesToPaise, paiseToRupeesInput } from '$lib/utils/money';

describe('money utilities', () => {
  it('formats paise with Indian digit grouping', () => {
    expect(formatINR(0)).toBe('₹0');
    expect(formatINR(1650000)).toBe('₹16,500');
    expect(formatINR(10000000)).toBe('₹1,00,000');
    expect(formatINR(12550)).toBe('₹125.50');
    expect(formatINR(-50000)).toBe('-₹500');
  });

  it('converts rupees to integer paise without floating-point drift', () => {
    expect(rupeesToPaise('19.99')).toBe(1999);
    expect(rupeesToPaise(16500)).toBe(1650000);
    expect(rupeesToPaise('invalid')).toBe(0);
  });

  it('converts paise to input string', () => {
    expect(paiseToRupeesInput(1650000)).toBe('16500');
    expect(paiseToRupeesInput(12550)).toBe('125.50');
  });
});
