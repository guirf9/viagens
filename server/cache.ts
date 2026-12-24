import type { DataStore } from './auth.js';

interface MemEntry {
  value: string;
  expiresAtMs: number;
}

const memCache = new Map<string, MemEntry>();
const MAX_MEM_ENTRIES = 300;

let activeStore: DataStore | null = null;
let activeWaitUntil: ((p: Promise<unknown>) => void) | undefined;

export function setRuntimeCacheStore(
  store: DataStore,
  waitUntil?: (p: Promise<unknown>) => void
): void {
  activeStore = store;
  activeWaitUntil = waitUntil;
}

function setMem(key: string, json: string, ttlSeconds: number): void {
  if (memCache.size >= MAX_MEM_ENTRIES) {
    const firstKey = memCache.keys().next().value;
    if (firstKey) memCache.delete(firstKey);
  }
  memCache.set(key, { value: json, expiresAtMs: Date.now() + ttlSeconds * 1000 });
}

/**
 * Lê cache L1 (RAM) -> L2 (Cloudflare D1 `api_cache` ou `.data/` local).
 * Nunca lança erro; se falhar ou expirar devolve null.
 */
export async function getCachedJson<T>(key: string): Promise<T | null> {
  const now = Date.now();
  const hit = memCache.get(key);
  if (hit) {
    if (hit.expiresAtMs > now) {
      try {
        return JSON.parse(hit.value) as T;
      } catch {
        memCache.delete(key);
      }
    } else {
      memCache.delete(key);
    }
  }

  if (activeStore?.getCache) {
    try {
      const raw = await activeStore.getCache(key);
      if (raw) {
        setMem(key, raw, 300);
        return JSON.parse(raw) as T;
      }
    } catch {
      // ignora erro de leitura de cache
    }
  }
  return null;
}

/**
 * Grava em L1 (RAM) imediatamente e persiste em Cloudflare D1 em segundo plano via waitUntil (0 ms de atraso para o utilizador).
 */
export function setCachedJson(key: string, value: unknown, ttlSeconds: number): void {
  let json: string;
  try {
    json = JSON.stringify(value);
  } catch {
    return;
  }
  setMem(key, json, ttlSeconds);

  if (activeStore?.setCache) {
    const writePromise = activeStore.setCache(key, json, ttlSeconds).catch(() => undefined);
    if (activeWaitUntil) activeWaitUntil(writePromise);
    else void writePromise;
  }
}
