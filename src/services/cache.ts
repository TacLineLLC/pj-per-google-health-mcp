// Fork: the SQLite payload cache was never used upstream (authenticated payload caching is
// disabled), so it and the better-sqlite3 native dependency were removed. Only the status
// shape remains for google_health_cache_status.

export interface CacheStatus extends Record<string, unknown> {
  enabled: boolean;
  path: string;
  /** Omitted when existing stored entries have not been inspected. */
  entries?: number;
  newest_cached_at?: string;
  http_cache?: {
    size: number;
    hit_count: number;
    miss_count: number;
    hit_rate: number;
    default_ttl_seconds: number;
    bypass_env_var: string;
  };
}

export function disabledCacheStatus(path: string): CacheStatus {
  return { enabled: false, path };
}
