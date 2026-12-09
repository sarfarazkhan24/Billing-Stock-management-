import { describe, it, expect } from 'vitest';
import { calculateLineTotal, calculateDocumentTotals } from '$lib/utils/billing';

describe('billing & GST calculations', () => {
  it('calculates line totals and clamps excessive discount', () => {
    expect(calculateLineTotal(2, 1280000, 0)).toBe(2560000);
    expect(calculateLineTotal(2, 1280000, 60000)).toBe(2500000);
    expect(calculateLineTotal(1, 50000, 99999)).toBe(0);
  });

  it('computes CGST + SGST on taxable subtotal after overall discount', () => {
    const totals = calculateDocumentTotals({
      items: [
        { qty: 2, unitPrice: 100000, discount: 0 }, // 2000.00
        { qty: 1, unitPrice: 50000, discount: 10000 } // 400.00
      ],
      overallDiscountPaise: 40000, // -400.00 -> taxable = 2000.00
      gstEnabled: true,
      gstRateBp: 1800
    });

    expect(totals.rawSubtotal).toBe(240000);
    expect(totals.discountTotal).toBe(40000);
    expect(totals.taxableSubtotal).toBe(200000);
    expect(totals.cgst).toBe(18000);
    expect(totals.sgst).toBe(18000);
    expect(totals.taxTotal).toBe(36000);
    expect(totals.grandTotal).toBe(236000);
  });

  it('handles odd-paise GST split so cgst + sgst equals taxTotal', () => {
    const totals = calculateDocumentTotals({
      items: [{ qty: 1, unitPrice: 10005, discount: 0 }],
      gstEnabled: true,
      gstRateBp: 1800
    });
    expect(totals.cgst + totals.sgst).toBe(totals.taxTotal);
    expect(totals.grandTotal).toBe(totals.taxableSubtotal + totals.taxTotal);
  });

  it('computes clean non-GST bill when gstEnabled is false', () => {
    const totals = calculateDocumentTotals({
      items: [{ qty: 1, unitPrice: 150000, discount: 0 }],
      gstEnabled: false,
      gstRateBp: 1800
    });
    expect(totals.taxTotal).toBe(0);
    expect(totals.grandTotal).toBe(150000);
  });
});
