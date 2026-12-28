import fs from 'node:fs/promises';
import path from 'node:path';

interface CacheEntry<T = unknown> {
  value: T;
  expiresAt: number;
}

export class TravelCache {
  private mem = new Map<string, CacheEntry>();
  private inFlight = new Map<string, Promise<unknown>>();
  private maxEntries: number;
  private filePath: string | null;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(opts?: { maxEntries?: number; filePath?: string | null }) {
    this.maxEntries = opts?.maxEntries ?? 600;
    this.filePath = opts?.filePath?.trim() ? path.resolve(opts.filePath.trim()) : null;
  }

  async loadFromDisk(): Promise<void> {
    if (!this.filePath) return;
    try {
      const raw = await fs.readFile(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Record<string, CacheEntry>;
      const now = Date.now();
      for (const [k, entry] of Object.entries(parsed)) {
        if (entry && typeof entry.expiresAt === 'number' && entry.expiresAt > now) {
          this.mem.set(k, entry);
        }
      }
    } catch {
      // Cache file does not exist yet
    }
  }

  private scheduleDiskFlush(): void {
    if (!this.filePath || this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      void this.flushToDisk();
    }, 1500);
  }

  async flushToDisk(): Promise<void> {
    if (!this.filePath) return;
    try {
      const now = Date.now();
      const obj: Record<string, CacheEntry> = {};
      for (const [k, v] of this.mem.entries()) {
        if (v.expiresAt > now) obj[k] = v;
      }
      await fs.mkdir(path.dirname(this.filePath), { recursive: true });
      await fs.writeFile(this.filePath, JSON.stringify(obj), 'utf8');
    } catch {
      // Ignore disk persistence errors
    }
  }

  get<T>(key: string): T | null {
    const entry = this.mem.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
      this.mem.delete(key);
      return null;
    }
    // Refresh LRU order
    this.mem.delete(key);
    this.mem.set(key, entry);
    return entry.value as T;
  }

  set<T>(key: string, value: T, ttlSeconds: number): void {
    if (this.mem.size >= this.maxEntries) {
      const oldestKey = this.mem.keys().next().value;
      if (oldestKey) this.mem.delete(oldestKey);
    }
    this.mem.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
    this.scheduleDiskFlush();
  }

  /**
   * Deduplica pedidos simultâneos idênticos (singleflight) para evitar abrir 2 tabs para a mesma pesquisa.
   */
  async coalesce<T>(key: string, loader: () => Promise<T>): Promise<T> {
    const existing = this.inFlight.get(key);
    if (existing) return existing as Promise<T>;
    const p = loader().finally(() => {
      this.inFlight.delete(key);
    });
    this.inFlight.set(key, p);
    return p;
  }

  size(): number {
    return this.mem.size;
  }
}
