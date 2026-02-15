export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      analytics_sessions: {
        Row: {
          actions_count: number | null
          bot_id: string
          created_at: string
          duration_seconds: number | null
          ended_at: string | null
          id: string
          started_at: string
          telegram_id: number
          telegram_user_id: string | null
        }
        Insert: {
          actions_count?: number | null
          bot_id: string
          created_at?: string
          duration_seconds?: number | null
          ended_at?: string | null
          id?: string
          started_at?: string
          telegram_id: number
          telegram_user_id?: string | null
        }
        Update: {
          actions_count?: number | null
          bot_id?: string
          created_at?: string
          duration_seconds?: number | null
          ended_at?: string | null
          id?: string
          started_at?: string
          telegram_id?: number
          telegram_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "analytics_sessions_bot_id_fkey"
            columns: ["bot_id"]
            isOneToOne: false
            referencedRelation: "bots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analytics_sessions_telegram_user_id_fkey"
            columns: ["telegram_user_id"]
            isOneToOne: false
            referencedRelation: "telegram_users"
            referencedColumns: ["id"]
          },
        ]
      }
      bot_preview_settings: {
        Row: {
          bot_id: string
          created_at: string
          id: string
          updated_at: string
          welcome_image_url: string | null
          welcome_message: string | null
        }
        Insert: {
          bot_id: string
          created_at?: string
          id?: string
          updated_at?: string
          welcome_image_url?: string | null
          welcome_message?: string | null
        }
        Update: {
          bot_id?: string
          created_at?: string
          id?: string
          updated_at?: string
          welcome_image_url?: string | null
          welcome_message?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bot_preview_settings_bot_id_fkey"
            columns: ["bot_id"]
            isOneToOne: true
            referencedRelation: "bots"
            referencedColumns: ["id"]
          },
        ]
      }
      bot_sessions: {
        Row: {
          bot_id: string
          created_at: string
          current_node_id: string | null
          id: string
          telegram_user_id: number
          updated_at: string
          variables: Json | null
        }
        Insert: {
          bot_id: string
          created_at?: string
          current_node_id?: string | null
          id?: string
          telegram_user_id: number
          updated_at?: string
          variables?: Json | null
        }
        Update: {
          bot_id?: string
          created_at?: string
          current_node_id?: string | null
          id?: string
          telegram_user_id?: number
          updated_at?: string
          variables?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "bot_sessions_bot_id_fkey"
            columns: ["bot_id"]
            isOneToOne: false
            referencedRelation: "bots"
            referencedColumns: ["id"]
          },
        ]
      }
      bots: {
        Row: {
          created_at: string
          id: string
          name: string
          status: Database["public"]["Enums"]["bot_status"]
          token_encrypted: string
          unknown_input_handler: Json | null
          updated_at: string
          user_id: string
          webhook_url: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          status?: Database["public"]["Enums"]["bot_status"]
          token_encrypted: string
          unknown_input_handler?: Json | null
          updated_at?: string
          user_id: string
          webhook_url?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          status?: Database["public"]["Enums"]["bot_status"]
          token_encrypted?: string
          unknown_input_handler?: Json | null
          updated_at?: string
          user_id?: string
          webhook_url?: string | null
        }
        Relationships: []
      }
      campaigns: {
        Row: {
          bot_id: string
          created_at: string
          delivered_count: number | null
          disable_link_preview: boolean | null
          flow_id: string | null
          id: string
          media_type: string | null
          media_url: string | null
          message_template: Json | null
          name: string
          opened_count: number | null
          schedule: string | null
          segment_id: string | null
          segmentation: Json | null
          sent_count: number | null
          status: Database["public"]["Enums"]["campaign_status"]
          updated_at: string
        }
        Insert: {
          bot_id: string
          created_at?: string
          delivered_count?: number | null
          disable_link_preview?: boolean | null
          flow_id?: string | null
          id?: string
          media_type?: string | null
          media_url?: string | null
          message_template?: Json | null
          name: string
          opened_count?: number | null
          schedule?: string | null
          segment_id?: string | null
          segmentation?: Json | null
          sent_count?: number | null
          status?: Database["public"]["Enums"]["campaign_status"]
          updated_at?: string
        }
        Update: {
          bot_id?: string
          created_at?: string
          delivered_count?: number | null
          disable_link_preview?: boolean | null
          flow_id?: string | null
          id?: string
          media_type?: string | null
          media_url?: string | null
          message_template?: Json | null
          name?: string
          opened_count?: number | null
          schedule?: string | null
          segment_id?: string | null
          segmentation?: Json | null
          sent_count?: number | null
          status?: Database["public"]["Enums"]["campaign_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaigns_bot_id_fkey"
            columns: ["bot_id"]
            isOneToOne: false
            referencedRelation: "bots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaigns_flow_id_fkey"
            columns: ["flow_id"]
            isOneToOne: false
            referencedRelation: "flows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaigns_segment_id_fkey"
            columns: ["segment_id"]
            isOneToOne: false
            referencedRelation: "segments"
            referencedColumns: ["id"]
          },
        ]
      }
      delayed_messages: {
        Row: {
          bot_id: string
          chat_id: number
          created_at: string
          execute_at: string
          flow_id: string
          id: string
          node_id: string
          status: string
          telegram_user_id: number
        }
        Insert: {
          bot_id: string
          chat_id: number
          created_at?: string
          execute_at: string
          flow_id: string
          id?: string
          node_id: string
          status?: string
          telegram_user_id: number
        }
        Update: {
          bot_id?: string
          chat_id?: number
          created_at?: string
          execute_at?: string
          flow_id?: string
          id?: string
          node_id?: string
          status?: string
          telegram_user_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "delayed_messages_bot_id_fkey"
            columns: ["bot_id"]
            isOneToOne: false
            referencedRelation: "bots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delayed_messages_flow_id_fkey"
            columns: ["flow_id"]
            isOneToOne: false
            referencedRelation: "flows"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          bot_id: string
          button_label: string | null
          campaign_id: string | null
          created_at: string
          flow_id: string | null
          id: string
          payload: Json | null
          telegram_user_id: string | null
          type: string
        }
        Insert: {
          bot_id: string
          button_label?: string | null
          campaign_id?: string | null
          created_at?: string
          flow_id?: string | null
          id?: string
          payload?: Json | null
          telegram_user_id?: string | null
          type: string
        }
        Update: {
          bot_id?: string
          button_label?: string | null
          campaign_id?: string | null
          created_at?: string
          flow_id?: string | null
          id?: string
          payload?: Json | null
          telegram_user_id?: string | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_bot_id_fkey"
            columns: ["bot_id"]
            isOneToOne: false
            referencedRelation: "bots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_flow_id_fkey"
            columns: ["flow_id"]
            isOneToOne: false
            referencedRelation: "flows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_telegram_user_id_fkey"
            columns: ["telegram_user_id"]
            isOneToOne: false
            referencedRelation: "telegram_users"
            referencedColumns: ["id"]
          },
        ]
      }
      flow_snapshots: {
        Row: {
          created_at: string
          flow_id: string
          id: string
          snapshot: Json
          version: number
        }
        Insert: {
          created_at?: string
          flow_id: string
          id?: string
          snapshot: Json
          version: number
        }
        Update: {
          created_at?: string
          flow_id?: string
          id?: string
          snapshot?: Json
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "flow_snapshots_flow_id_fkey"
            columns: ["flow_id"]
            isOneToOne: false
            referencedRelation: "flows"
            referencedColumns: ["id"]
          },
        ]
      }
      flows: {
        Row: {
          bot_id: string
          content: Json
          created_at: string
          id: string
          is_active: boolean
          name: string
          notes: string | null
          unknown_input_handler: Json | null
          updated_at: string
          version: number
        }
        Insert: {
          bot_id: string
          content?: Json
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          notes?: string | null
          unknown_input_handler?: Json | null
          updated_at?: string
          version?: number
        }
        Update: {
          bot_id?: string
          content?: Json
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          notes?: string | null
          unknown_input_handler?: Json | null
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "flows_bot_id_fkey"
            columns: ["bot_id"]
            isOneToOne: false
            referencedRelation: "bots"
            referencedColumns: ["id"]
          },
        ]
      }
      media: {
        Row: {
          bot_id: string
          created_at: string
          file_key: string
          id: string
          metadata: Json | null
          name: string
          size: number | null
          type: string
          url: string
        }
        Insert: {
          bot_id: string
          created_at?: string
          file_key: string
          id?: string
          metadata?: Json | null
          name: string
          size?: number | null
          type: string
          url: string
        }
        Update: {
          bot_id?: string
          created_at?: string
          file_key?: string
          id?: string
          metadata?: Json | null
          name?: string
          size?: number | null
          type?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "media_bot_id_fkey"
            columns: ["bot_id"]
            isOneToOne: false
            referencedRelation: "bots"
            referencedColumns: ["id"]
          },
        ]
      }
      segments: {
        Row: {
          bot_id: string
          cached_count: number | null
          created_at: string
          expression: Json
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          bot_id: string
          cached_count?: number | null
          created_at?: string
          expression?: Json
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          bot_id?: string
          cached_count?: number | null
          created_at?: string
          expression?: Json
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "segments_bot_id_fkey"
            columns: ["bot_id"]
            isOneToOne: false
            referencedRelation: "bots"
            referencedColumns: ["id"]
          },
        ]
      }
      tag_analytics_widgets: {
        Row: {
          bot_id: string
          created_at: string
          id: string
          name: string
          tags: string[]
          updated_at: string
        }
        Insert: {
          bot_id: string
          created_at?: string
          id?: string
          name: string
          tags?: string[]
          updated_at?: string
        }
        Update: {
          bot_id?: string
          created_at?: string
          id?: string
          name?: string
          tags?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tag_analytics_widgets_bot_id_fkey"
            columns: ["bot_id"]
            isOneToOne: false
            referencedRelation: "bots"
            referencedColumns: ["id"]
          },
        ]
      }
      telegram_users: {
        Row: {
          bot_id: string
          created_at: string
          custom_vars: Json | null
          first_name: string | null
          id: string
          language: string | null
          last_active: string | null
          last_name: string | null
          tags: string[] | null
          telegram_id: number
          username: string | null
        }
        Insert: {
          bot_id: string
          created_at?: string
          custom_vars?: Json | null
          first_name?: string | null
          id?: string
          language?: string | null
          last_active?: string | null
          last_name?: string | null
          tags?: string[] | null
          telegram_id: number
          username?: string | null
        }
        Update: {
          bot_id?: string
          created_at?: string
          custom_vars?: Json | null
          first_name?: string | null
          id?: string
          language?: string | null
          last_active?: string | null
          last_name?: string | null
          tags?: string[] | null
          telegram_id?: number
          username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "telegram_users_bot_id_fkey"
            columns: ["bot_id"]
            isOneToOne: false
            referencedRelation: "bots"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      bot_status: "active" | "inactive" | "error"
      campaign_status:
        | "draft"
        | "scheduled"
        | "sending"
        | "completed"
        | "cancelled"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      bot_status: ["active", "inactive", "error"],
      campaign_status: [
        "draft",
        "scheduled",
        "sending",
        "completed",
        "cancelled",
      ],
    },
  },
} as const
