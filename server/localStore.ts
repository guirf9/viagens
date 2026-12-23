import fs from 'node:fs/promises';
import path from 'node:path';
import type {
  AffiliateStatsSummary,
  SavedFavoriteTrip,
  StoredAffiliateClick,
  StoredSupportMessage,
} from '../src/types/trip.js';
import type { DataStore, StoredUser } from './auth.js';

interface DbShape {
  users: StoredUser[];
  favorites: Record<string, SavedFavoriteTrip[]>;
  supportMessages: StoredSupportMessage[];
  affiliateClicks: StoredAffiliateClick[];
}

const DB_PATH = path.resolve(process.cwd(), '.data', 'fairtryp-db.json');

async function readDb(): Promise<DbShape> {
  try {
    const raw = await fs.readFile(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DbShape>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      favorites: parsed.favorites && typeof parsed.favorites === 'object' ? parsed.favorites : {},
      supportMessages: Array.isArray(parsed.supportMessages) ? parsed.supportMessages : [],
      affiliateClicks: Array.isArray(parsed.affiliateClicks) ? parsed.affiliateClicks : [],
    };
  } catch {
    return { users: [], favorites: {}, supportMessages: [], affiliateClicks: [] };
  }
}

async function writeDb(db: DbShape): Promise<void> {
  await fs.mkdir(path.dirname(DB_PATH), { recursive: true });
  await fs.writeFile(DB_PATH, JSON.stringify(db, null, 2), 'utf8');
}

export const localStore: DataStore = {
  async findUserByEmail(email: string): Promise<StoredUser | null> {
    const db = await readDb();
    const norm = email.trim().toLowerCase();
    return db.users.find((u) => u.email === norm) || null;
  },

  async findUserById(id: string): Promise<StoredUser | null> {
    const db = await readDb();
    return db.users.find((u) => u.id === id) || null;
  },

  async createUser(user: StoredUser): Promise<void> {
    const db = await readDb();
    db.users.push(user);
    await writeDb(db);
  },

  async listFavorites(userId: string): Promise<SavedFavoriteTrip[]> {
    const db = await readDb();
    return (db.favorites[userId] || []).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async saveFavorite(userId: string, favorite: SavedFavoriteTrip): Promise<void> {
    const db = await readDb();
    const list = db.favorites[userId] || [];
    db.favorites[userId] = [favorite, ...list.filter((f) => f.id !== favorite.id)];
    await writeDb(db);
  },

  async deleteFavorite(userId: string, favoriteId: string): Promise<boolean> {
    const db = await readDb();
    const list = db.favorites[userId] || [];
    const next = list.filter((f) => f.id !== favoriteId);
    if (next.length === list.length) return false;
    db.favorites[userId] = next;
    await writeDb(db);
    return true;
  },

  async saveSupportMessage(msg: StoredSupportMessage): Promise<void> {
    const db = await readDb();
    db.supportMessages.unshift(msg);
    await writeDb(db);
  },

  async recordAffiliateClick(click: StoredAffiliateClick): Promise<void> {
    const db = await readDb();
    db.affiliateClicks.unshift(click);
    await writeDb(db);
  },

  async getAffiliateStats(): Promise<AffiliateStatsSummary> {
    const db = await readDb();
    const byPartnerMap = new Map<string, number>();
    const byCategoryMap = new Map<string, number>();
    for (const c of db.affiliateClicks) {
      byPartnerMap.set(c.partner, (byPartnerMap.get(c.partner) || 0) + 1);
      byCategoryMap.set(c.category, (byCategoryMap.get(c.category) || 0) + 1);
    }
    return {
      totalClicks: db.affiliateClicks.length,
      byPartner: Array.from(byPartnerMap.entries())
        .map(([partner, clicks]) => ({ partner, clicks }))
        .sort((a, b) => b.clicks - a.clicks),
      byCategory: Array.from(byCategoryMap.entries())
        .map(([category, clicks]) => ({ category, clicks }))
        .sort((a, b) => b.clicks - a.clicks),
    };
  },
};
