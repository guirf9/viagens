import type {
  AffiliateStatsSummary,
  SavedFavoriteTrip,
  StoredAffiliateClick,
  StoredSupportMessage,
} from '../src/types/trip.js';
import type { DataStore, StoredUser } from '../server/auth.js';
import type { D1Database } from './types.js';

interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  created_at: string;
}

interface FavoriteRow {
  id: string;
  payload_json: string;
}

export function createD1Store(db: D1Database): DataStore {
  return {
    async findUserByEmail(email: string): Promise<StoredUser | null> {
      const row = await db
        .prepare('SELECT id, name, email, password_hash, created_at FROM users WHERE email = ? LIMIT 1')
        .bind(email.toLowerCase())
        .first<UserRow>();
      if (!row) return null;
      return {
        id: row.id,
        name: row.name,
        email: row.email,
        passwordHash: row.password_hash,
        createdAt: row.created_at,
      };
    },

    async findUserById(id: string): Promise<StoredUser | null> {
      const row = await db
        .prepare('SELECT id, name, email, password_hash, created_at FROM users WHERE id = ? LIMIT 1')
        .bind(id)
        .first<UserRow>();
      if (!row) return null;
      return {
        id: row.id,
        name: row.name,
        email: row.email,
        passwordHash: row.password_hash,
        createdAt: row.created_at,
      };
    },

    async createUser(user: StoredUser): Promise<void> {
      await db
        .prepare(
          'INSERT INTO users (id, name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)'
        )
        .bind(user.id, user.name, user.email.toLowerCase(), user.passwordHash, user.createdAt)
        .run();
    },

    async listFavorites(userId: string): Promise<SavedFavoriteTrip[]> {
      const res = await db
        .prepare(
          'SELECT id, payload_json FROM favorite_trips WHERE user_id = ? ORDER BY created_at DESC'
        )
        .bind(userId)
        .all<FavoriteRow>();
      const out: SavedFavoriteTrip[] = [];
      for (const row of res.results || []) {
        try {
          out.push(JSON.parse(row.payload_json) as SavedFavoriteTrip);
        } catch {
          // ignora registos corrompidos
        }
      }
      return out;
    },

    async saveFavorite(userId: string, favorite: SavedFavoriteTrip): Promise<void> {
      await db
        .prepare(
          `INSERT INTO favorite_trips (id, user_id, title, route_label, dates_label, total_price, payload_json, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          favorite.id,
          userId,
          favorite.title,
          favorite.routeLabel,
          favorite.datesLabel,
          favorite.totalPrice,
          JSON.stringify(favorite),
          favorite.createdAt
        )
        .run();
    },

    async deleteFavorite(userId: string, favoriteId: string): Promise<boolean> {
      const res = await db
        .prepare('DELETE FROM favorite_trips WHERE id = ? AND user_id = ?')
        .bind(favoriteId, userId)
        .run();
      return (res.meta?.changes ?? 0) > 0;
    },

    async saveSupportMessage(msg: StoredSupportMessage): Promise<void> {
      await db
        .prepare(
          `INSERT INTO support_messages (id, name, email, category, subject, message, lang, emailed, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          msg.id,
          msg.name,
          msg.email,
          msg.category,
          msg.subject,
          msg.message,
          msg.lang || 'pt',
          msg.emailed ? 1 : 0,
          msg.createdAt
        )
        .run();
    },

    async recordAffiliateClick(click: StoredAffiliateClick): Promise<void> {
      await db
        .prepare(
          `INSERT INTO affiliate_clicks (id, partner, category, city, target_host, lang, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          click.id,
          click.partner,
          click.category,
          click.city,
          click.targetHost,
          click.lang || 'pt',
          click.createdAt
        )
        .run();
    },

    async getAffiliateStats(): Promise<AffiliateStatsSummary> {
      const [totRow, partnerRes, catRes] = await Promise.all([
        db.prepare('SELECT COUNT(*) AS total FROM affiliate_clicks').first<{ total?: number }>(),
        db
          .prepare(
            'SELECT partner, COUNT(*) AS clicks FROM affiliate_clicks GROUP BY partner ORDER BY clicks DESC LIMIT 30'
          )
          .all<{ partner: string; clicks: number }>(),
        db
          .prepare(
            'SELECT category, COUNT(*) AS clicks FROM affiliate_clicks GROUP BY category ORDER BY clicks DESC LIMIT 20'
          )
          .all<{ category: string; clicks: number }>(),
      ]);
      return {
        totalClicks: Number(totRow?.total ?? 0),
        byPartner: (partnerRes.results || []).map((r) => ({
          partner: r.partner,
          clicks: Number(r.clicks),
        })),
        byCategory: (catRes.results || []).map((r) => ({
          category: r.category,
          clicks: Number(r.clicks),
        })),
      };
    },
  };
}
