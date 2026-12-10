import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { createDb } from '$lib/server/db';
import { D1SettingsRepository } from '$lib/server/repositories/settings.repository';

export type ShareDocKind = 'invoice' | 'quotation';

export async function getShareSecret(d1: D1Database): Promise<string> {
  const repo = new D1SettingsRepository(createDb(d1), d1);
  const all = await repo.getAll();
  if (all.share_secret) return all.share_secret;

  const secret = randomBytes(32).toString('hex');
  await repo.setMany({ share_secret: secret });
  return secret;
}

function signPayload(secret: string, kind: ShareDocKind, id: number): string {
  return createHmac('sha256', secret)
    .update(`${kind}:${id}`)
    .digest('base64url')
    .slice(0, 22);
}

export function createShareToken(secret: string, kind: ShareDocKind, id: number): string {
  const prefix = kind === 'invoice' ? 'i' : 'q';
  return `${prefix}-${id}-${signPayload(secret, kind, id)}`;
}

export function verifyShareToken(
  secret: string,
  token: string
): { kind: ShareDocKind; id: number } | null {
  const parts = token.split('-');
  if (parts.length !== 3) return null;
  const [prefix, idStr, sig] = parts;
  if ((prefix !== 'i' && prefix !== 'q') || !sig) return null;
  const id = Number(idStr);
  if (!Number.isInteger(id) || id <= 0) return null;

  const kind: ShareDocKind = prefix === 'i' ? 'invoice' : 'quotation';
  const expected = signPayload(secret, kind, id);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  return { kind, id };
}
