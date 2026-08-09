export type Database = {
  public: {
    Tables: {
      heraldia_rate_limits: {
        Row: {
          client_key: string;
          limit_kind: string;
          window_date: string;
          request_count: number;
          active_count: number;
          last_started_at: string | null;
          lease_expires_at: string | null;
        };
        Insert: {
          client_key: string;
          limit_kind: string;
          window_date: string;
          request_count?: number;
          active_count?: number;
          last_started_at?: string | null;
          lease_expires_at?: string | null;
        };
        Update: {
          request_count?: number;
          active_count?: number;
          last_started_at?: string | null;
          lease_expires_at?: string | null;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      acquire_heraldia_rate_limit: {
        Args: {
          p_client_key: string;
          p_limit_kind: string;
          p_daily_limit: number;
          p_cooldown_seconds: number;
          p_max_concurrent: number;
          p_lease_timeout_seconds: number;
        };
        Returns: Array<{
          allowed: boolean;
          reason: string | null;
          request_count: number;
          remaining: number;
          retry_after_seconds: number;
          window_date: string;
        }>;
      };
      release_heraldia_rate_limit: {
        Args: {
          p_client_key: string;
          p_limit_kind: string;
          p_window_date: string;
        };
        Returns: undefined;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
