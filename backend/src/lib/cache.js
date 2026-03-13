/**
 * 内存缓存，支持 TTL（替代 Redis，适用于单实例 SQLite 项目）
 * 支持：get/set/del/flush、自动过期、命名空间前缀
 */
class MemCache {
  constructor() {
    this.store = new Map();
    // 每 60 秒清理过期键
    this._timer = setInterval(() => this._cleanup(), 60_000);
  }

  /**
   * @param {string} key - 键名
   * @param {any} value - 值
   * @param {number} ttlSec - TTL 秒数（0 = 不过期）
   */
  set(key, value, ttlSec = 300) {
    const expireAt = ttlSec > 0 ? Date.now() + ttlSec * 1000 : 0;
    this.store.set(key, { value, expireAt });
  }

  get(key) {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (entry.expireAt > 0 && Date.now() > entry.expireAt) {
      this.store.delete(key);
      return null;
    }
    return entry.value;
  }

  del(key) {
    this.store.delete(key);
  }

  /** 删除所有匹配前缀的键 */
  delPrefix(prefix) {
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) this.store.delete(key);
    }
  }

  has(key) {
    return this.get(key) !== null;
  }

  /** 递增数值 */
  incr(key, amount = 1, ttlSec = 300) {
    const cur = this.get(key) || 0;
    this.set(key, cur + amount, ttlSec);
    return cur + amount;
  }

  /** 获取或计算（旁路缓存模式） */
  getOrSet(key, computeFn, ttlSec = 300) {
    const cached = this.get(key);
    if (cached !== null) return cached;
    const value = computeFn();
    this.set(key, value, ttlSec);
    return value;
  }

  _cleanup() {
    const now = Date.now();
    for (const [key, entry] of this.store) {
      if (entry.expireAt > 0 && now > entry.expireAt) this.store.delete(key);
    }
  }

  stats() {
    return { size: this.store.size };
  }
}

const cache = new MemCache();
export default cache;
