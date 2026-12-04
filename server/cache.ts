import crypto from 'crypto';

interface CacheEntry {
  data: any;
  expiry: number;
}

export class AIBoundedCache {
  private cache = new Map<string, CacheEntry>();
  private maxEntries = 100;
  private ttlMs = 10 * 60 * 1000; // 10 minutes

  private normalizeObject(obj: any): any {
    if (obj === null || typeof obj !== 'object') {
      return obj;
    }
    if (Array.isArray(obj)) {
      return obj.map(item => this.normalizeObject(item));
    }
    const sortedKeys = Object.keys(obj).sort();
    const result: Record<string, any> = {};
    for (const key of sortedKeys) {
      result[key] = this.normalizeObject(obj[key]);
    }
    return result;
  }

  public getCacheKey(endpoint: string, model: string, payload: any): string {
    const normalized = this.normalizeObject(payload || {});
    const rawKey = `${endpoint}:${model}:${JSON.stringify(normalized)}`;
    return crypto.createHash('sha256').update(rawKey).digest('hex');
  }

  public get(key: string): any | null {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiry) {
      this.cache.delete(key);
      return null;
    }
    this.cache.delete(key);
    this.cache.set(key, entry);
    return entry.data;
  }

  public set(key: string, data: any): void {
    if (!data) return;
    if (this.cache.has(key)) {
      this.cache.delete(key);
    } else if (this.cache.size >= this.maxEntries) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey !== undefined) {
        this.cache.delete(oldestKey);
      }
    }
    this.cache.set(key, {
      data,
      expiry: Date.now() + this.ttlMs,
    });
  }

  public clear(): void {
    this.cache.clear();
  }
}

export const aiResponseCache = new AIBoundedCache();
