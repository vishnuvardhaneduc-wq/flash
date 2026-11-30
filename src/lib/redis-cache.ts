export class RedisCache {
  private static url = process.env.UPSTASH_REDIS_REST_URL
  private static token = process.env.UPSTASH_REDIS_REST_TOKEN

  static async get<T>(key: string): Promise<T | null> {
    if (!this.url || !this.token) return null
    try {
      const res = await fetch(`${this.url}/get/${encodeURIComponent(key)}`, {
        headers: {
          Authorization: `Bearer ${this.token}`,
        },
        cache: "no-store",
      })
      if (!res.ok) return null
      const json = await res.json()
      if (!json.result) return null
      return JSON.parse(json.result) as T
    } catch (err) {
      console.warn(`[RedisCache] GET error for ${key}:`, err)
      return null
    }
  }

  static async set(key: string, value: unknown, ttlSeconds = 60): Promise<boolean> {
    if (!this.url || !this.token) return false
    try {
      const serialized = JSON.stringify(value)
      const res = await fetch(
        `${this.url}/set/${encodeURIComponent(key)}/${encodeURIComponent(serialized)}?ex=${ttlSeconds}`,
        {
          headers: {
            Authorization: `Bearer ${this.token}`,
          },
          cache: "no-store",
        }
      )
      return res.ok
    } catch (err) {
      console.warn(`[RedisCache] SET error for ${key}:`, err)
      return false
    }
  }
}
