export interface LineCalcInput {
  qty: number;
  unitPrice: number; // integer paise
  discount: number; // integer paise
}

export interface DocumentTotals {
  rawSubtotal: number; // sum of line totals before overall discount
  discountTotal: number; // overall discount applied
  taxableSubtotal: number; // rawSubtotal - discountTotal
  cgst: number; // integer paise
  sgst: number; // integer paise
  taxTotal: number; // cgst + sgst
  grandTotal: number; // taxableSubtotal + taxTotal
}

export function calculateLineTotal(qty: number, unitPricePaise: number, discountPaise = 0): number {
  const safeQty = Math.max(1, Math.round(qty));
  const safePrice = Math.max(0, Math.round(unitPricePaise));
  const gross = safeQty * safePrice;
  const safeDiscount = Math.min(gross, Math.max(0, Math.round(discountPaise)));
  return gross - safeDiscount;
}

export function calculateDocumentTotals(params: {
  items: LineCalcInput[];
  overallDiscountPaise?: number;
  gstEnabled: boolean;
  gstRateBp: number; // e.g. 1800 = 18.00%
}): DocumentTotals {
  const rawSubtotal = params.items.reduce(
    (sum, item) => sum + calculateLineTotal(item.qty, item.unitPrice, item.discount),
    0
  );

  const discountTotal = Math.min(
    rawSubtotal,
    Math.max(0, Math.round(params.overallDiscountPaise ?? 0))
  );
  const taxableSubtotal = rawSubtotal - discountTotal;

  if (!params.gstEnabled || params.gstRateBp <= 0 || taxableSubtotal <= 0) {
    return {
      rawSubtotal,
      discountTotal,
      taxableSubtotal,
      cgst: 0,
      sgst: 0,
      taxTotal: 0,
      grandTotal: taxableSubtotal
    };
  }

  const taxTotal = Math.round((taxableSubtotal * params.gstRateBp) / 10000);
  const cgst = Math.floor(taxTotal / 2);
  const sgst = taxTotal - cgst;

  return {
    rawSubtotal,
    discountTotal,
    taxableSubtotal,
    cgst,
    sgst,
    taxTotal,
    grandTotal: taxableSubtotal + taxTotal
  };
}
