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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      app_user_regions: {
        Row: {
          app_user_id: string
          created_at: string
          id: string
          region_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          app_user_id: string
          created_at?: string
          id?: string
          region_name: string
          updated_at?: string
        }
        Update: {
          app_user_id?: string
          created_at?: string
          id?: string
          region_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "app_user_regions_app_user_id_fkey"
            columns: ["app_user_id"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
        ]
      }
      app_users: {
        Row: {
          active: boolean
          created_at: string
          email: string
          full_name: string
          id: string
          must_change_password: boolean
          role: Database["public"]["Enums"]["app_access_role"]
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          email: string
          full_name: string
          id?: string
          must_change_password?: boolean
          role?: Database["public"]["Enums"]["app_access_role"]
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          must_change_password?: boolean
          role?: Database["public"]["Enums"]["app_access_role"]
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      asset_types: {
        Row: {
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      branches: {
        Row: {
          branch_id: string
          branch_name: string
          created_at: string
          id: string
          region_name: string | null
          state: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          branch_id: string
          branch_name: string
          created_at?: string
          id?: string
          region_name?: string | null
          state?: string | null
          updated_at?: string
        }
        Update: {
          branch_id?: string
          branch_name?: string
          created_at?: string
          id?: string
          region_name?: string | null
          state?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      employees: {
        Row: {
          created_at: string
          department: string | null
          employee_id: string
          employee_name: string
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          department?: string | null
          employee_id: string
          employee_name: string
          id?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          department?: string | null
          employee_id?: string
          employee_name?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      masterasset: {
        Row: {
          accops_key: string | null
          asset_category: string | null
          asset_status: string | null
          branch_id: string | null
          branch_name: string | null
          department: string | null
          description: string | null
          employee_id: string | null
          employee_match: string | null
          employee_name: string | null
          ems: string | null
          far_code: string | null
          far_code_match_flag: string | null
          far_code_match_name: string | null
          far_location: string | null
          fs_asset_tag: string | null
          fs_serial_number: string | null
          gkid_as_per_fs: string | null
          gkid_far: string | null
          host_mac_id: string | null
          host_name: string | null
          id: number
          imei_number: string | null
          make: string | null
          managed_by: string | null
          model_name: string | null
          name_as_per_far: string | null
          name_as_per_fs: string | null
          os_office_type: string | null
          pc_count_label: string | null
          physically_available: string | null
          purchase_date: string | null
          region_name: string | null
          remarks: string | null
          remarks_2: string | null
          roit_name: string | null
          sentinelone_installed: string | null
          sentinelone_match: string | null
          serial_number: string | null
          sl_no: string | null
          state: string | null
          sub_department: string | null
          tab_id: string | null
          tl_name: string | null
          zscaler_match: string | null
          zscaler_password: string | null
          zscaler_username: string | null
        }
        ComputedFields: never
        Insert: {
          accops_key?: string | null
          asset_category?: string | null
          asset_status?: string | null
          branch_id?: string | null
          branch_name?: string | null
          department?: string | null
          description?: string | null
          employee_id?: string | null
          employee_match?: string | null
          employee_name?: string | null
          ems?: string | null
          far_code?: string | null
          far_code_match_flag?: string | null
          far_code_match_name?: string | null
          far_location?: string | null
          fs_asset_tag?: string | null
          fs_serial_number?: string | null
          gkid_as_per_fs?: string | null
          gkid_far?: string | null
          host_mac_id?: string | null
          host_name?: string | null
          id: number
          imei_number?: string | null
          make?: string | null
          managed_by?: string | null
          model_name?: string | null
          name_as_per_far?: string | null
          name_as_per_fs?: string | null
          os_office_type?: string | null
          pc_count_label?: string | null
          physically_available?: string | null
          purchase_date?: string | null
          region_name?: string | null
          remarks?: string | null
          remarks_2?: string | null
          roit_name?: string | null
          sentinelone_installed?: string | null
          sentinelone_match?: string | null
          serial_number?: string | null
          sl_no?: string | null
          state?: string | null
          sub_department?: string | null
          tab_id?: string | null
          tl_name?: string | null
          zscaler_match?: string | null
          zscaler_password?: string | null
          zscaler_username?: string | null
        }
        Update: {
          accops_key?: string | null
          asset_category?: string | null
          asset_status?: string | null
          branch_id?: string | null
          branch_name?: string | null
          department?: string | null
          description?: string | null
          employee_id?: string | null
          employee_match?: string | null
          employee_name?: string | null
          ems?: string | null
          far_code?: string | null
          far_code_match_flag?: string | null
          far_code_match_name?: string | null
          far_location?: string | null
          fs_asset_tag?: string | null
          fs_serial_number?: string | null
          gkid_as_per_fs?: string | null
          gkid_far?: string | null
          host_mac_id?: string | null
          host_name?: string | null
          id?: number
          imei_number?: string | null
          make?: string | null
          managed_by?: string | null
          model_name?: string | null
          name_as_per_far?: string | null
          name_as_per_fs?: string | null
          os_office_type?: string | null
          pc_count_label?: string | null
          physically_available?: string | null
          purchase_date?: string | null
          region_name?: string | null
          remarks?: string | null
          remarks_2?: string | null
          roit_name?: string | null
          sentinelone_installed?: string | null
          sentinelone_match?: string | null
          serial_number?: string | null
          sl_no?: string | null
          state?: string | null
          sub_department?: string | null
          tab_id?: string | null
          tl_name?: string | null
          zscaler_match?: string | null
          zscaler_password?: string | null
          zscaler_username?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          department: string | null
          designation: string | null
          email: string
          full_name: string | null
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          department?: string | null
          designation?: string | null
          email: string
          full_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          department?: string | null
          designation?: string | null
          email?: string
          full_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      tickets: {
        Row: {
          asset_description: string | null
          asset_id: number
          created_at: string
          details: NonNullable<Json>
          far_code: string
          id: string
          region_name: string | null
          requester_id: string
          status: string
          ticket_number: number
          ticket_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          asset_description?: string | null
          asset_id: number
          created_at?: string
          details?: NonNullable<Json>
          far_code: string
          id?: string
          region_name?: string | null
          requester_id: string
          status?: string
          ticket_number?: number
          ticket_type: string
          updated_at?: string
        }
        Update: {
          asset_description?: string | null
          asset_id?: number
          created_at?: string
          details?: NonNullable<Json>
          far_code?: string
          id?: string
          region_name?: string | null
          requester_id?: string
          status?: string
          ticket_number?: number
          ticket_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_manage_region: {
        Args: { _region: string; _user_id: string }
        Returns: boolean
      }
      can_view_region: {
        Args: { _region: string; _user_id: string }
        Returns: boolean
      }
      get_asset_dashboard_summary: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_asset_filter_options: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      mark_password_changed: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
    }
    Enums: {
      app_access_role: "user" | "region_admin" | "super_admin"
      app_role: "admin" | "user"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
      app_access_role: ["user", "region_admin", "super_admin"],
      app_role: ["admin", "user"],
    },
  },
} as const
