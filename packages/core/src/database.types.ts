// Database types for the Supabase "public" schema.
// Regenerate after changing migrations: `pnpm db:types` (needs `pnpm db:start`).

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      audit_log: {
        Row: {
          action: string;
          actor_id: string | null;
          created_at: string;
          details: Json;
          entity: string;
          entity_id: string | null;
          id: number;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      branches: {
        Row: {
          pos_branch_name: string | null;
          accepting_orders: boolean;
          accepts_delivery: boolean;
          accepts_pickup: boolean;
          address_ar: string | null;
          address_en: string | null;
          created_at: string;
          id: string;
          is_active: boolean;
          latitude: number | null;
          location: unknown | null;
          longitude: number | null;
          name_ar: string;
          name_en: string;
          opening_hours: Json;
          phone: string | null;
          slug: string;
          sort_order: number;
          timezone: string;
          updated_at: string;
          whatsapp: string | null;
        };
        Insert: {
          accepting_orders?: boolean;
          accepts_delivery?: boolean;
          accepts_pickup?: boolean;
          address_ar?: string | null;
          address_en?: string | null;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          location?: unknown | null;
          name_ar: string;
          name_en: string;
          opening_hours?: Json;
          phone?: string | null;
          slug: string;
          sort_order?: number;
          timezone?: string;
          updated_at?: string;
          whatsapp?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["branches"]["Insert"]>;
        Relationships: [];
      };
      branch_menu_items: {
        Row: {
          branch_id: string;
          is_available: boolean;
          item_id: string;
          price_override_fils: number | null;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: {
          branch_id: string;
          is_available?: boolean;
          item_id: string;
          price_override_fils?: number | null;
        };
        Update: {
          is_available?: boolean;
          price_override_fils?: number | null;
        };
        Relationships: [];
      };
      delivery_areas: {
        Row: {
          city_ar: string;
          city_en: string;
          created_at: string;
          id: string;
          is_active: boolean;
          name_ar: string;
          name_en: string;
          sort_order: number;
          updated_at: string;
          zone_id: string;
        };
        Insert: {
          city_ar: string;
          city_en: string;
          id?: string;
          is_active?: boolean;
          name_ar: string;
          name_en: string;
          sort_order?: number;
          zone_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["delivery_areas"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "delivery_areas_zone_id_fkey";
            columns: ["zone_id"];
            isOneToOne: false;
            referencedRelation: "delivery_zones";
            referencedColumns: ["id"];
          },
        ];
      };
      delivery_zones: {
        Row: {
          area: unknown;
          area_geojson: Json;
          branch_id: string;
          color: string;
          created_at: string;
          eta_minutes: number;
          fee_fils: number;
          id: string;
          is_active: boolean;
          min_order_fils: number;
          name_ar: string;
          name_en: string;
          sort_order: number;
          updated_at: string;
        };
        Insert: {
          area: unknown;
          branch_id: string;
          color?: string;
          eta_minutes?: number;
          fee_fils?: number;
          id?: string;
          is_active?: boolean;
          min_order_fils?: number;
          name_ar: string;
          name_en: string;
          sort_order?: number;
        };
        Update: Partial<Database["public"]["Tables"]["delivery_zones"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "delivery_zones_branch_id_fkey";
            columns: ["branch_id"];
            isOneToOne: false;
            referencedRelation: "branches";
            referencedColumns: ["id"];
          },
        ];
      };
      customer_addresses: {
        Row: {
          apartment: string | null;
          area: string;
          avenue: string | null;
          block: string;
          building: string;
          created_at: string;
          floor: string | null;
          id: string;
          is_default: boolean;
          label: string | null;
          latitude: number | null;
          longitude: number | null;
          notes: string | null;
          street: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          apartment?: string | null;
          area: string;
          avenue?: string | null;
          block: string;
          building: string;
          floor?: string | null;
          id?: string;
          is_default?: boolean;
          label?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          notes?: string | null;
          street: string;
          user_id?: string;
        };
        Update: Partial<Database["public"]["Tables"]["customer_addresses"]["Insert"]>;
        Relationships: [];
      };
      orders: {
        Row: {
          pos_order_label: string | null;
          accepted_at: string | null;
          address: Json | null;
          branch_id: string;
          cancel_reason: string | null;
          cancelled_at: string | null;
          client_ref: string;
          completed_at: string | null;
          created_at: string;
          customer_id: string | null;
          customer_name: string;
          customer_phone: string;
          delivery_fee_fils: number;
          delivery_area_id: string | null;
          delivery_zone_id: string | null;
          discount_fils: number;
          eta_minutes: number | null;
          id: string;
          notes: string | null;
          order_number: number;
          payment_method: Database["public"]["Enums"]["payment_method"];
          payment_provider_id: string | null;
          payment_status: Database["public"]["Enums"]["payment_status"];
          promo_code: string | null;
          ready_at: string | null;
          status: Database["public"]["Enums"]["order_status"];
          subtotal_fils: number;
          total_fils: number;
          type: Database["public"]["Enums"]["order_type"];
          updated_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [
          {
            foreignKeyName: "orders_branch_id_fkey";
            columns: ["branch_id"];
            isOneToOne: false;
            referencedRelation: "branches";
            referencedColumns: ["id"];
          },
        ];
      };
      payment_providers: {
        Row: {
          created_at: string;
          id: string;
          is_active: boolean;
          is_live: boolean;
          key_hint: string | null;
          kind: "test" | "myfatoorah" | "tap";
          name_ar: string;
          name_en: string;
          sort_order: number;
          updated_at: string;
        };
        Insert: {
          id?: string;
          is_active?: boolean;
          is_live?: boolean;
          kind: "test" | "myfatoorah" | "tap";
          name_ar: string;
          name_en: string;
          sort_order?: number;
        };
        Update: {
          is_active?: boolean;
          is_live?: boolean;
          kind?: "test" | "myfatoorah" | "tap";
          name_ar?: string;
          name_en?: string;
          sort_order?: number;
        };
        Relationships: [];
      };
      payment_provider_secrets: {
        Row: { api_key: string; provider_id: string; updated_at: string };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      payments: {
        Row: {
          amount_fils: number;
          created_at: string;
          currency: string;
          id: string;
          order_id: string;
          paid_at: string | null;
          provider_id: string | null;
          provider_kind: string;
          provider_ref: string | null;
          raw: Json;
          status: "initiated" | "paid" | "failed" | "cancelled";
          updated_at: string;
        };
        Insert: {
          amount_fils: number;
          currency?: string;
          id?: string;
          order_id: string;
          provider_id?: string | null;
          provider_kind: string;
          provider_ref?: string | null;
          raw?: Json;
          status?: "initiated" | "paid" | "failed" | "cancelled";
        };
        Update: {
          provider_ref?: string | null;
          raw?: Json;
        };
        Relationships: [
          {
            foreignKeyName: "payments_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
      promo_codes: {
        Row: {
          branch_id: string | null;
          code: string;
          created_at: string;
          ends_at: string | null;
          first_order_only: boolean;
          id: string;
          is_active: boolean;
          kind: "percent" | "fixed" | "free_delivery";
          max_discount_fils: number | null;
          max_uses: number | null;
          max_uses_per_customer: number | null;
          min_subtotal_fils: number;
          name_ar: string;
          name_en: string;
          starts_at: string | null;
          updated_at: string;
          value: number;
        };
        Insert: {
          branch_id?: string | null;
          code: string;
          ends_at?: string | null;
          first_order_only?: boolean;
          id?: string;
          is_active?: boolean;
          kind: "percent" | "fixed" | "free_delivery";
          max_discount_fils?: number | null;
          max_uses?: number | null;
          max_uses_per_customer?: number | null;
          min_subtotal_fils?: number;
          name_ar: string;
          name_en: string;
          starts_at?: string | null;
          value?: number;
        };
        Update: {
          branch_id?: string | null;
          code?: string;
          ends_at?: string | null;
          first_order_only?: boolean;
          is_active?: boolean;
          kind?: "percent" | "fixed" | "free_delivery";
          max_discount_fils?: number | null;
          max_uses?: number | null;
          max_uses_per_customer?: number | null;
          min_subtotal_fils?: number;
          name_ar?: string;
          name_en?: string;
          starts_at?: string | null;
          value?: number;
        };
        Relationships: [];
      };
      promo_redemptions: {
        Row: {
          created_at: string;
          customer_id: string | null;
          discount_fils: number;
          id: string;
          order_id: string;
          promo_id: string;
        };
        Insert: never;
        Update: never;
        Relationships: [
          {
            foreignKeyName: "promo_redemptions_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: true;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
      order_items: {
        Row: {
          pos_id: string | null;
          id: string;
          item_id: string | null;
          line_total_fils: number;
          name_ar: string;
          name_en: string;
          notes: string | null;
          options: Json;
          order_id: string;
          quantity: number;
          sort_order: number;
          unit_price_fils: number;
        };
        Insert: never;
        Update: never;
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
      order_events: {
        Row: {
          actor_id: string | null;
          created_at: string;
          id: number;
          note: string | null;
          order_id: string;
          status: Database["public"]["Enums"]["order_status"];
        };
        Insert: never;
        Update: never;
        Relationships: [
          {
            foreignKeyName: "order_events_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
      menu_categories: {
        Row: {
          pos_id: string | null;
          created_at: string;
          description_ar: string | null;
          description_en: string | null;
          id: string;
          is_active: boolean;
          name_ar: string;
          name_en: string;
          sort_order: number;
          updated_at: string;
        };
        Insert: {
          description_ar?: string | null;
          description_en?: string | null;
          id?: string;
          is_active?: boolean;
          name_ar: string;
          name_en: string;
          sort_order?: number;
        };
        Update: Partial<Database["public"]["Tables"]["menu_categories"]["Insert"]>;
        Relationships: [];
      };
      menu_items: {
        Row: {
          pickup_price_fils: number | null;
          pos_id: string | null;
          pos_sold_out: boolean;
          calories: number | null;
          category_id: string;
          created_at: string;
          description_ar: string | null;
          description_en: string | null;
          id: string;
          image_path: string | null;
          is_active: boolean;
          is_featured: boolean;
          name_ar: string;
          name_en: string;
          price_fils: number;
          sort_order: number;
          updated_at: string;
        };
        Insert: {
          calories?: number | null;
          category_id: string;
          description_ar?: string | null;
          description_en?: string | null;
          id?: string;
          image_path?: string | null;
          is_active?: boolean;
          is_featured?: boolean;
          name_ar: string;
          name_en: string;
          price_fils: number;
          sort_order?: number;
        };
        Update: Partial<Database["public"]["Tables"]["menu_items"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "menu_items_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "menu_categories";
            referencedColumns: ["id"];
          },
        ];
      };
      modifier_groups: {
        Row: {
          pos_id: string | null;
          created_at: string;
          id: string;
          item_id: string;
          max_select: number;
          min_select: number;
          name_ar: string;
          name_en: string;
          sort_order: number;
        };
        Insert: {
          id?: string;
          item_id: string;
          max_select?: number;
          min_select?: number;
          name_ar: string;
          name_en: string;
          sort_order?: number;
        };
        Update: Partial<Database["public"]["Tables"]["modifier_groups"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "modifier_groups_item_id_fkey";
            columns: ["item_id"];
            isOneToOne: false;
            referencedRelation: "menu_items";
            referencedColumns: ["id"];
          },
        ];
      };
      modifier_options: {
        Row: {
          pickup_price_delta_fils: number | null;
          pos_id: string | null;
          created_at: string;
          group_id: string;
          id: string;
          is_active: boolean;
          name_ar: string;
          name_en: string;
          price_delta_fils: number;
          sort_order: number;
        };
        Insert: {
          group_id: string;
          id?: string;
          is_active?: boolean;
          name_ar: string;
          name_en: string;
          price_delta_fils?: number;
          sort_order?: number;
        };
        Update: Partial<Database["public"]["Tables"]["modifier_options"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "modifier_options_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "modifier_groups";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          full_name: string | null;
          id: string;
          phone: string | null;
          preferred_locale: Database["public"]["Enums"]["app_locale"];
          updated_at: string;
        };
        Insert: never;
        Update: {
          full_name?: string | null;
          phone?: string | null;
          preferred_locale?: Database["public"]["Enums"]["app_locale"];
        };
        Relationships: [];
      };
      settings: {
        Row: {
          is_public: boolean;
          key: string;
          updated_at: string;
          updated_by: string | null;
          value: Json;
        };
        Insert: {
          is_public?: boolean;
          key: string;
          value: Json;
        };
        Update: {
          is_public?: boolean;
          value?: Json;
        };
        Relationships: [];
      };
      staff_roles: {
        Row: {
          branch_id: string | null;
          created_at: string;
          created_by: string | null;
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Insert: {
          branch_id?: string | null;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          branch_id?: string | null;
          role?: Database["public"]["Enums"]["app_role"];
        };
        Relationships: [
          {
            foreignKeyName: "staff_roles_branch_id_fkey";
            columns: ["branch_id"];
            isOneToOne: false;
            referencedRelation: "branches";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      assign_staff_role: {
        Args: {
          p_email: string;
          p_role: Database["public"]["Enums"]["app_role"];
          p_branch_id?: string | null;
        };
        Returns: string;
      };
      get_branch_menu: {
        Args: { p_branch_id: string; p_type?: Database["public"]["Enums"]["order_type"] };
        Returns: Json;
      };
      create_pos_key: { Args: Record<PropertyKey, never>; Returns: string };
      disconnect_pos: { Args: Record<PropertyKey, never>; Returns: undefined };
      pos_connection_status: { Args: Record<PropertyKey, never>; Returns: Json };
      find_delivery_zone: {
        Args: { p_lat: number; p_lng: number };
        Returns: {
          zone_id: string;
          branch_id: string;
          branch_slug: string;
          branch_name_en: string;
          branch_name_ar: string;
          zone_name_en: string;
          zone_name_ar: string;
          fee_fils: number;
          min_order_fils: number;
          eta_minutes: number;
        }[];
      };
      list_delivery_areas: {
        Args: Record<PropertyKey, never>;
        Returns: {
          area_id: string;
          city_en: string;
          city_ar: string;
          name_en: string;
          name_ar: string;
          zone_id: string;
          branch_id: string;
          branch_slug: string;
          branch_name_en: string;
          branch_name_ar: string;
          fee_fils: number;
          min_order_fils: number;
          eta_minutes: number;
        }[];
      };
      save_delivery_zone: { Args: { p_zone: Json }; Returns: string };
      branch_is_open: { Args: { p_branch_id: string; p_at?: string }; Returns: boolean };
      place_order: { Args: { p_order: Json }; Returns: Json };
      cancel_my_order: { Args: { p_order_id: string }; Returns: undefined };
      update_order_status: {
        Args: {
          p_order_id: string;
          p_status: Database["public"]["Enums"]["order_status"];
          p_reason?: string;
        };
        Returns: Database["public"]["Enums"]["order_status"];
      };
      set_payment_provider_key: {
        Args: { p_provider_id: string; p_api_key: string };
        Returns: undefined;
      };
      record_payment_result: {
        Args: { p_payment_id: string; p_status: string; p_provider_ref?: string; p_raw?: Json };
        Returns: string;
      };
      delete_my_account: { Args: Record<PropertyKey, never>; Returns: undefined };
      expire_unpaid_orders: { Args: Record<PropertyKey, never>; Returns: number };
      promo_uses: { Args: { p_promo_id: string; p_customer_id?: string }; Returns: number };
      promo_quote: {
        Args: {
          p_code: string;
          p_branch_id: string;
          p_subtotal_fils: number;
          p_delivery_fee_fils?: number;
        };
        Returns: Json;
      };
      set_accepting_orders: { Args: { p_branch_id: string; p_accepting: boolean }; Returns: boolean };
      order_stats: {
        Args: { p_branch_id?: string };
        Returns: {
          orders_today: number;
          open_orders: number;
          sales_today_fils: number;
          cancelled_today: number;
        }[];
      };
      order_next_status: {
        Args: {
          p_type: Database["public"]["Enums"]["order_type"];
          p_status: Database["public"]["Enums"]["order_status"];
        };
        Returns: Database["public"]["Enums"]["order_status"];
      };
      save_menu_item: { Args: { p_item: Json }; Returns: string };
      can_access_branch: { Args: { p_branch_id: string }; Returns: boolean };
      can_manage_branch: { Args: { p_branch_id: string }; Returns: boolean };
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_owner: { Args: Record<PropertyKey, never>; Returns: boolean };
      is_staff: { Args: Record<PropertyKey, never>; Returns: boolean };
      list_staff: {
        Args: Record<PropertyKey, never>;
        Returns: {
          role_id: string;
          user_id: string;
          email: string;
          full_name: string | null;
          role: Database["public"]["Enums"]["app_role"];
          branch_id: string | null;
          created_at: string;
        }[];
      };
      my_roles: {
        Args: Record<PropertyKey, never>;
        Returns: {
          role: Database["public"]["Enums"]["app_role"];
          branch_id: string | null;
        }[];
      };
    };
    Enums: {
      app_locale: "ar" | "en";
      app_role: "owner" | "admin" | "branch_manager" | "staff";
      order_type: "delivery" | "pickup";
      order_status:
        | "pending"
        | "accepted"
        | "preparing"
        | "ready"
        | "out_for_delivery"
        | "completed"
        | "cancelled";
      payment_method: "cash" | "online";
      payment_status: "unpaid" | "paid" | "refunded";
    };
    CompositeTypes: { [_ in never]: never };
  };
};

type PublicSchema = Database["public"];

export type Tables<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Row"];
export type TablesInsert<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Insert"];
export type TablesUpdate<T extends keyof PublicSchema["Tables"]> =
  PublicSchema["Tables"][T]["Update"];
export type Enums<T extends keyof PublicSchema["Enums"]> = PublicSchema["Enums"][T];
