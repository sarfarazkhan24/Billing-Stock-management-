import { eq, lt } from 'drizzle-orm';
import type { AppDatabase } from '$lib/server/db';
import { admin, sessions } from '$lib/server/db/schema';

export const SESSION_DURATION_DAYS = 90;
export const SESSION_COOKIE_NAME = 'ellora_sid';

export interface AdminRecord {
  id: number;
  username: string;
  password_hash: string;
}

export interface SessionWithAdmin {
  sessionId: number;
  adminId: number;
  username: string;
  expiresAt: string;
}

export interface AuthRepository {
  findAdminByUsername(username: string): Promise<AdminRecord | null>;
  createSession(adminId: number, tokenHash: string, expiresAt: string): Promise<void>;
  findSessionByTokenHash(tokenHash: string): Promise<SessionWithAdmin | null>;
  extendSession(sessionId: number, newExpiresAt: string): Promise<void>;
  deleteSessionById(sessionId: number): Promise<void>;
  deleteExpiredSessions(nowIso: string): Promise<void>;
}

export class D1AuthRepository implements AuthRepository {
  constructor(private readonly db: AppDatabase) {}

  async findAdminByUsername(username: string): Promise<AdminRecord | null> {
    const rows = await this.db
      .select({
        id: admin.id,
        username: admin.username,
        password_hash: admin.password_hash
      })
      .from(admin)
      .where(eq(admin.username, username))
      .limit(1);
    return rows[0] ?? null;
  }

  async createSession(adminId: number, tokenHash: string, expiresAt: string): Promise<void> {
    await this.db.insert(sessions).values({
      admin_id: adminId,
      token_hash: tokenHash,
      expires_at: expiresAt
    });
  }

  async findSessionByTokenHash(tokenHash: string): Promise<SessionWithAdmin | null> {
    const rows = await this.db
      .select({
        sessionId: sessions.id,
        adminId: admin.id,
        username: admin.username,
        expiresAt: sessions.expires_at
      })
      .from(sessions)
      .innerJoin(admin, eq(sessions.admin_id, admin.id))
      .where(eq(sessions.token_hash, tokenHash))
      .limit(1);
    return rows[0] ?? null;
  }

  async extendSession(sessionId: number, newExpiresAt: string): Promise<void> {
    await this.db
      .update(sessions)
      .set({ expires_at: newExpiresAt })
      .where(eq(sessions.id, sessionId));
  }

  async deleteSessionById(sessionId: number): Promise<void> {
    await this.db.delete(sessions).where(eq(sessions.id, sessionId));
  }

  async deleteExpiredSessions(nowIso: string): Promise<void> {
    await this.db.delete(sessions).where(lt(sessions.expires_at, nowIso));
  }
}

export function computeExpiryIso(days = SESSION_DURATION_DAYS): string {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}
