import { z } from 'zod';

export const almirahSpecsSchema = z.object({
  doors: z.string().trim().max(30).optional().default(''),
  gauge: z.string().trim().max(20).optional().default(''),
  mirror: z.string().trim().max(20).optional().default(''),
  color: z.string().trim().max(40).optional().default('')
});

export const generalSpecsSchema = z.object({
  dimensions: z.string().trim().max(60).optional().default(''),
  material: z.string().trim().max(60).optional().default(''),
  seating_capacity: z.string().trim().max(30).optional().default('')
});

export type ProductSpecs = Record<string, string | undefined>;

export function isAlmirahCategory(categoryName: string | undefined | null): boolean {
  return (categoryName ?? '').toLowerCase().includes('almirah');
}

export function parseSpecsJson(raw: string | null | undefined): ProductSpecs {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const out: ProductSpecs = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === 'string' && v.trim() !== '') {
          out[k] = v.trim();
        }
      }
      return out;
    }
  } catch {
    // ignore malformed json
  }
  return {};
}

export function formatSpecTags(specs: ProductSpecs): string[] {
  const tags: string[] = [];
  if (specs.doors) tags.push(specs.doors);
  if (specs.gauge) tags.push(specs.gauge);
  if (specs.mirror === 'Yes') tags.push('Mirror');
  if (specs.color) tags.push(specs.color);
  if (specs.dimensions) tags.push(specs.dimensions);
  if (specs.material) tags.push(specs.material);
  if (specs.seating_capacity) tags.push(specs.seating_capacity);
  return tags;
}

export function formatSpecSummary(specs: ProductSpecs): string {
  return formatSpecTags(specs).join(' • ');
}
