const inrFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2
});

/**
 * Format integer paise as Indian Rupees (e.g., 1650000 -> "₹16,500", 12550 -> "₹125.50").
 */
export function formatINR(paise: number, showDecimals = false): string {
  const isNegative = paise < 0;
  const absPaise = Math.abs(Math.round(paise));
  const rupees = absPaise / 100;

  let formatted: string;
  if (showDecimals || absPaise % 100 !== 0) {
    formatted = new Intl.NumberFormat('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(rupees);
  } else {
    formatted = inrFormatter.format(rupees);
  }

  return `${isNegative ? '-' : ''}₹${formatted}`;
}

/**
 * Convert a rupee string/number from UI input to integer paise.
 */
export function rupeesToPaise(rupees: string | number): number {
  const num = typeof rupees === 'number' ? rupees : Number.parseFloat(rupees);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

/**
 * Convert integer paise to rupee string for form inputs.
 */
export function paiseToRupeesInput(paise: number): string {
  const rupees = paise / 100;
  return Number.isInteger(rupees) ? String(rupees) : rupees.toFixed(2);
}
