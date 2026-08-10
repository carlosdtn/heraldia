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
      heraldia_research_cache: {
        Row: {
          normalized_surname: string;
          locale: "en" | "es";
          research: unknown;
          research_model: string;
          created_at: string;
          expires_at: string;
        };
        Insert: {
          normalized_surname: string;
          locale?: "en" | "es";
          research: unknown;
          research_model: string;
          created_at?: string;
          expires_at: string;
        };
        Update: {
          locale?: "en" | "es";
          research?: unknown;
          research_model?: string;
          created_at?: string;
          expires_at?: string;
        };
        Relationships: [];
      };
      heraldia_emblems: {
        Row: {
          id: string;
          surname: string;
          normalized_surname: string;
          style: string;
          visual_brief: unknown;
          model: string;
          emblem_kind: "canonical" | "personal";
          content_locale: "en" | "es" | null;
          shareable_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          surname: string;
          normalized_surname: string;
          style: string;
          visual_brief: unknown;
          model: string;
          emblem_kind?: "canonical" | "personal";
          content_locale?: "en" | "es" | null;
          shareable_at?: string | null;
          created_at?: string;
        };
        Update: {
          surname?: string;
          normalized_surname?: string;
          style?: string;
          visual_brief?: unknown;
          model?: string;
          emblem_kind?: "canonical" | "personal";
          content_locale?: "en" | "es" | null;
          shareable_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      heraldia_visual_brief_cache: {
        Row: {
          normalized_surname: string;
          style: string;
          locale: "en" | "es";
          visual_brief: unknown;
          research_model: string;
          created_at: string;
          expires_at: string;
        };
        Insert: {
          normalized_surname: string;
          style: string;
          locale?: "en" | "es";
          visual_brief: unknown;
          research_model: string;
          created_at?: string;
          expires_at: string;
        };
        Update: {
          locale?: "en" | "es";
          visual_brief?: unknown;
          research_model?: string;
          created_at?: string;
          expires_at?: string;
        };
        Relationships: [];
      };
      heraldia_surname_pages: {
        Row: {
          normalized_surname: string;
          slug: string;
          display_surname: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          normalized_surname: string;
          slug: string;
          display_surname: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          slug?: string;
          display_surname?: string;
          updated_at?: string;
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
      read_heraldia_research_cache: {
        Args: { p_normalized_surname: string; p_locale: "en" | "es" };
        Returns: Array<{
          research: unknown;
          research_model: string;
          created_at: string;
        }>;
      };
      write_heraldia_research_cache: {
        Args: {
          p_normalized_surname: string;
          p_locale: "en" | "es";
          p_research: unknown;
          p_research_model: string;
          p_ttl_days: number;
        };
        Returns: undefined;
      };
      read_heraldia_visual_brief_cache: {
        Args: {
          p_normalized_surname: string;
          p_style: string;
          p_locale: "en" | "es";
        };
        Returns: Array<{
          visual_brief: unknown;
          research_model: string;
          created_at: string;
        }>;
      };
      write_heraldia_visual_brief_cache: {
        Args: {
          p_normalized_surname: string;
          p_style: string;
          p_locale: "en" | "es";
          p_visual_brief: unknown;
          p_research_model: string;
          p_ttl_days: number;
        };
        Returns: undefined;
      };
      register_heraldia_surname_page: {
        Args: {
          p_normalized_surname: string;
          p_display_surname: string;
          p_base_slug: string;
        };
        Returns: string;
      };
      read_heraldia_surname_page: {
        Args: { p_slug: string; p_locale: "en" | "es" };
        Returns: Array<{
          slug: string;
          normalized_surname: string;
          display_surname: string;
          research: unknown | null;
          research_created_at: string | null;
          research_expires_at: string | null;
        }>;
      };
      list_heraldia_surname_pages: {
        Args: Record<string, never>;
        Returns: Array<{
          slug: string;
          locale: "en" | "es";
          updated_at: string;
        }>;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
