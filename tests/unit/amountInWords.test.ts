import { describe, it, expect } from 'vitest';
import { amountInWordsINR } from '$lib/pdf/amountInWords';

describe('amountInWordsINR', () => {
  it('formats zero, thousands, lakhs, and paise', () => {
    expect(amountInWordsINR(0)).toBe('Rupees Zero Only');
    expect(amountInWordsINR(1650000)).toBe('Rupees Sixteen Thousand Five Hundred Only');
    expect(amountInWordsINR(12500000)).toBe('Rupees One Lakh Twenty Five Thousand Only');
    expect(amountInWordsINR(12550)).toBe('Rupees One Hundred Twenty Five and Fifty Paise Only');
  });
});
