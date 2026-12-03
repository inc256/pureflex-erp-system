export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18";
  };
  public: {
    Tables: {
      pureflex_demo_state: {
        Row: {
          id: string;
          state: Json;
          updated_at: string;
        };
        Insert: {
          id?: string;
          state?: Json;
          updated_at?: string;
        };
        Update: {
          id?: string;
          state?: Json;
          updated_at?: string;
        };
        Relationships: [];
      };
      audit_log: {
        Row: {
          action: string;
          actor_id: string | null;
          changed_fields: string[] | null;
          created_at: string;
          id: number;
          new_data: Json | null;
          old_data: Json | null;
          record_id: string | null;
          table_name: string;
        };
        Insert: {
          action: string;
          actor_id?: string | null;
          changed_fields?: string[] | null;
          created_at?: string;
          id?: number;
          new_data?: Json | null;
          old_data?: Json | null;
          record_id?: string | null;
          table_name: string;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          changed_fields?: string[] | null;
          created_at?: string;
          id?: number;
          new_data?: Json | null;
          old_data?: Json | null;
          record_id?: string | null;
          table_name?: string;
        };
        Relationships: [
          {
            foreignKeyName: "audit_log_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      company_banking: {
        Row: {
          account_name: string | null;
          account_number: string | null;
          bank_name: string | null;
          branch: string | null;
          id: number;
          mobile_money: string | null;
          payment_instructions: string | null;
          swift_code: string | null;
          updated_at: string;
        };
        Insert: {
          account_name?: string | null;
          account_number?: string | null;
          bank_name?: string | null;
          branch?: string | null;
          id?: number;
          mobile_money?: string | null;
          payment_instructions?: string | null;
          swift_code?: string | null;
          updated_at?: string;
        };
        Update: {
          account_name?: string | null;
          account_number?: string | null;
          bank_name?: string | null;
          branch?: string | null;
          id?: number;
          mobile_money?: string | null;
          payment_instructions?: string | null;
          swift_code?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      company_settings: {
        Row: {
          address: string | null;
          base_currency: string;
          company_name: string;
          deadline_warning_days: number;
          email: string | null;
          extra_fields: Json;
          id: number;
          legal_name: string | null;
          logo_url: string | null;
          registration_no: string | null;
          telephone: string | null;
          tin: string | null;
          updated_at: string;
          website: string | null;
        };
        Insert: {
          address?: string | null;
          base_currency?: string;
          company_name?: string;
          deadline_warning_days?: number;
          email?: string | null;
          extra_fields?: Json;
          id?: number;
          legal_name?: string | null;
          logo_url?: string | null;
          registration_no?: string | null;
          telephone?: string | null;
          tin?: string | null;
          updated_at?: string;
          website?: string | null;
        };
        Update: {
          address?: string | null;
          base_currency?: string;
          company_name?: string;
          deadline_warning_days?: number;
          email?: string | null;
          extra_fields?: Json;
          id?: number;
          legal_name?: string | null;
          logo_url?: string | null;
          registration_no?: string | null;
          telephone?: string | null;
          tin?: string | null;
          updated_at?: string;
          website?: string | null;
        };
        Relationships: [];
      };
      currencies: {
        Row: {
          code: string;
          decimals: number;
          is_active: boolean;
          name: string;
          sort_order: number;
        };
        Insert: {
          code: string;
          decimals?: number;
          is_active?: boolean;
          name: string;
          sort_order?: number;
        };
        Update: {
          code?: string;
          decimals?: number;
          is_active?: boolean;
          name?: string;
          sort_order?: number;
        };
        Relationships: [];
      };
      customers: {
        Row: {
          address: string | null;
          archive_reason: string | null;
          contact_person: string | null;
          created_at: string;
          created_by: string | null;
          custom_fields: Json;
          email: string | null;
          id: string;
          is_archived: boolean;
          name: string;
          notes: string | null;
          phone: string | null;
          reference: string | null;
          tin: string | null;
          updated_at: string;
          version: number;
        };
        Insert: {
          address?: string | null;
          archive_reason?: string | null;
          contact_person?: string | null;
          created_at?: string;
          created_by?: string | null;
          custom_fields?: Json;
          email?: string | null;
          id?: string;
          is_archived?: boolean;
          name: string;
          notes?: string | null;
          phone?: string | null;
          reference?: string | null;
          tin?: string | null;
          updated_at?: string;
          version?: number;
        };
        Update: {
          address?: string | null;
          archive_reason?: string | null;
          contact_person?: string | null;
          created_at?: string;
          created_by?: string | null;
          custom_fields?: Json;
          email?: string | null;
          id?: string;
          is_archived?: boolean;
          name?: string;
          notes?: string | null;
          phone?: string | null;
          reference?: string | null;
          tin?: string | null;
          updated_at?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "customers_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          body: string | null;
          category: string;
          created_at: string;
          dedupe_key: string | null;
          id: string;
          is_read: boolean;
          link: string | null;
          title: string;
          user_id: string;
        };
        Insert: {
          body?: string | null;
          category?: string;
          created_at?: string;
          dedupe_key?: string | null;
          id?: string;
          is_read?: boolean;
          link?: string | null;
          title: string;
          user_id: string;
        };
        Update: {
          body?: string | null;
          category?: string;
          created_at?: string;
          dedupe_key?: string | null;
          id?: string;
          is_read?: boolean;
          link?: string | null;
          title?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      number_sequences: {
        Row: {
          current_year: number;
          doc_type: string;
          include_year: boolean;
          label: string;
          next_value: number;
          padding: number;
          prefix: string;
          reset_yearly: boolean;
          updated_at: string;
        };
        Insert: {
          current_year?: number;
          doc_type: string;
          include_year?: boolean;
          label: string;
          next_value?: number;
          padding?: number;
          prefix: string;
          reset_yearly?: boolean;
          updated_at?: string;
        };
        Update: {
          current_year?: number;
          doc_type?: string;
          include_year?: boolean;
          label?: string;
          next_value?: number;
          padding?: number;
          prefix?: string;
          reset_yearly?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      party_field_definitions: {
        Row: {
          created_at: string;
          entity: string;
          field_key: string;
          field_type: string;
          id: string;
          is_active: boolean;
          is_required: boolean;
          label: string;
          options: string[];
          sort_order: number;
        };
        Insert: {
          created_at?: string;
          entity: string;
          field_key: string;
          field_type?: string;
          id?: string;
          is_active?: boolean;
          is_required?: boolean;
          label: string;
          options?: string[];
          sort_order?: number;
        };
        Update: {
          created_at?: string;
          entity?: string;
          field_key?: string;
          field_type?: string;
          id?: string;
          is_active?: boolean;
          is_required?: boolean;
          label?: string;
          options?: string[];
          sort_order?: number;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          created_at: string;
          email: string;
          full_name: string;
          id: string;
          is_active: boolean;
          job_title: string | null;
          phone: string | null;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          email?: string;
          full_name?: string;
          id: string;
          is_active?: boolean;
          job_title?: string | null;
          phone?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          email?: string;
          full_name?: string;
          id?: string;
          is_active?: boolean;
          job_title?: string | null;
          phone?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      project_categories: {
        Row: {
          created_at: string;
          id: string;
          is_active: boolean;
          name: string;
          sort_order: number;
        };
        Insert: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name: string;
          sort_order?: number;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name?: string;
          sort_order?: number;
        };
        Relationships: [];
      };
      project_comments: {
        Row: {
          author_id: string | null;
          body: string;
          created_at: string;
          event_id: string | null;
          id: string;
          project_id: string;
        };
        Insert: {
          author_id?: string | null;
          body: string;
          created_at?: string;
          event_id?: string | null;
          id?: string;
          project_id: string;
        };
        Update: {
          author_id?: string | null;
          body?: string;
          created_at?: string;
          event_id?: string | null;
          id?: string;
          project_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "project_comments_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_comments_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "project_events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_comments_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "project_overview";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_comments_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      project_events: {
        Row: {
          actor_id: string | null;
          created_at: string;
          description: string | null;
          event_type: string;
          id: string;
          new_value: string | null;
          old_value: string | null;
          project_id: string;
          related_id: string | null;
          title: string;
        };
        Insert: {
          actor_id?: string | null;
          created_at?: string;
          description?: string | null;
          event_type: string;
          id?: string;
          new_value?: string | null;
          old_value?: string | null;
          project_id: string;
          related_id?: string | null;
          title: string;
        };
        Update: {
          actor_id?: string | null;
          created_at?: string;
          description?: string | null;
          event_type?: string;
          id?: string;
          new_value?: string | null;
          old_value?: string | null;
          project_id?: string;
          related_id?: string | null;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "project_events_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_events_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "project_overview";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_events_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      project_issues: {
        Row: {
          created_at: string;
          created_by: string | null;
          description: string | null;
          id: string;
          issue_date: string;
          project_id: string;
          reference: string | null;
          resolution_notes: string | null;
          resolved_at: string | null;
          resolved_by: string | null;
          responsible_id: string | null;
          severity: Database["public"]["Enums"]["issue_severity"];
          status: Database["public"]["Enums"]["issue_status"];
          title: string;
          updated_at: string;
          version: number;
        };
        Insert: {
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          id?: string;
          issue_date?: string;
          project_id: string;
          reference?: string | null;
          resolution_notes?: string | null;
          resolved_at?: string | null;
          resolved_by?: string | null;
          responsible_id?: string | null;
          severity?: Database["public"]["Enums"]["issue_severity"];
          status?: Database["public"]["Enums"]["issue_status"];
          title: string;
          updated_at?: string;
          version?: number;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          id?: string;
          issue_date?: string;
          project_id?: string;
          reference?: string | null;
          resolution_notes?: string | null;
          resolved_at?: string | null;
          resolved_by?: string | null;
          responsible_id?: string | null;
          severity?: Database["public"]["Enums"]["issue_severity"];
          status?: Database["public"]["Enums"]["issue_status"];
          title?: string;
          updated_at?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "project_issues_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_issues_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "project_overview";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_issues_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_issues_resolved_by_fkey";
            columns: ["resolved_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_issues_responsible_id_fkey";
            columns: ["responsible_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      project_members: {
        Row: {
          added_at: string;
          added_by: string | null;
          project_id: string;
          user_id: string;
        };
        Insert: {
          added_at?: string;
          added_by?: string | null;
          project_id: string;
          user_id: string;
        };
        Update: {
          added_at?: string;
          added_by?: string | null;
          project_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "project_members_added_by_fkey";
            columns: ["added_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_members_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "project_overview";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_members_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      project_statuses: {
        Row: {
          created_at: string;
          id: string;
          is_active: boolean;
          is_cancelled: boolean;
          is_completed: boolean;
          is_default: boolean;
          name: string;
          sort_order: number;
          tone: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          is_cancelled?: boolean;
          is_completed?: boolean;
          is_default?: boolean;
          name: string;
          sort_order?: number;
          tone?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          is_cancelled?: boolean;
          is_completed?: boolean;
          is_default?: boolean;
          name?: string;
          sort_order?: number;
          tone?: string;
        };
        Relationships: [];
      };
      projects: {
        Row: {
          archived_at: string | null;
          budget_currency: string;
          category_id: string | null;
          completed_at: string | null;
          created_at: string;
          created_by: string | null;
          customer_id: string | null;
          deadline: string;
          description: string | null;
          duplicated_from: string | null;
          estimated_budget: number | null;
          id: string;
          is_archived: boolean;
          lead_id: string | null;
          name: string;
          reference: string | null;
          start_date: string | null;
          status_id: string;
          updated_at: string;
          version: number;
        };
        Insert: {
          archived_at?: string | null;
          budget_currency?: string;
          category_id?: string | null;
          completed_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          customer_id?: string | null;
          deadline: string;
          description?: string | null;
          duplicated_from?: string | null;
          estimated_budget?: number | null;
          id?: string;
          is_archived?: boolean;
          lead_id?: string | null;
          name: string;
          reference?: string | null;
          start_date?: string | null;
          status_id: string;
          updated_at?: string;
          version?: number;
        };
        Update: {
          archived_at?: string | null;
          budget_currency?: string;
          category_id?: string | null;
          completed_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          customer_id?: string | null;
          deadline?: string;
          description?: string | null;
          duplicated_from?: string | null;
          estimated_budget?: number | null;
          id?: string;
          is_archived?: boolean;
          lead_id?: string | null;
          name?: string;
          reference?: string | null;
          start_date?: string | null;
          status_id?: string;
          updated_at?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "projects_budget_currency_fkey";
            columns: ["budget_currency"];
            isOneToOne: false;
            referencedRelation: "currencies";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "projects_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "project_categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "projects_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "projects_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "projects_duplicated_from_fkey";
            columns: ["duplicated_from"];
            isOneToOne: false;
            referencedRelation: "project_overview";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "projects_duplicated_from_fkey";
            columns: ["duplicated_from"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "projects_lead_id_fkey";
            columns: ["lead_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "projects_status_id_fkey";
            columns: ["status_id"];
            isOneToOne: false;
            referencedRelation: "project_statuses";
            referencedColumns: ["id"];
          },
        ];
      };
      suppliers: {
        Row: {
          address: string | null;
          archive_reason: string | null;
          contact_person: string | null;
          created_at: string;
          created_by: string | null;
          custom_fields: Json;
          email: string | null;
          id: string;
          is_archived: boolean;
          name: string;
          notes: string | null;
          phone: string | null;
          reference: string | null;
          tin: string | null;
          updated_at: string;
          version: number;
        };
        Insert: {
          address?: string | null;
          archive_reason?: string | null;
          contact_person?: string | null;
          created_at?: string;
          created_by?: string | null;
          custom_fields?: Json;
          email?: string | null;
          id?: string;
          is_archived?: boolean;
          name: string;
          notes?: string | null;
          phone?: string | null;
          reference?: string | null;
          tin?: string | null;
          updated_at?: string;
          version?: number;
        };
        Update: {
          address?: string | null;
          archive_reason?: string | null;
          contact_person?: string | null;
          created_at?: string;
          created_by?: string | null;
          custom_fields?: Json;
          email?: string | null;
          id?: string;
          is_archived?: boolean;
          name?: string;
          notes?: string | null;
          phone?: string | null;
          reference?: string | null;
          tin?: string | null;
          updated_at?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: "suppliers_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      user_preferences: {
        Row: {
          pref_key: string;
          updated_at: string;
          user_id: string;
          value: Json;
        };
        Insert: {
          pref_key: string;
          updated_at?: string;
          user_id: string;
          value?: Json;
        };
        Update: {
          pref_key?: string;
          updated_at?: string;
          user_id?: string;
          value?: Json;
        };
        Relationships: [
          {
            foreignKeyName: "user_preferences_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      user_roles: {
        Row: {
          created_at: string;
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      project_overview: {
        Row: {
          archived_at: string | null;
          budget_currency: string | null;
          category_id: string | null;
          category_name: string | null;
          completed_at: string | null;
          created_at: string | null;
          created_by: string | null;
          customer_id: string | null;
          customer_name: string | null;
          days_to_deadline: number | null;
          deadline: string | null;
          description: string | null;
          duplicated_from: string | null;
          estimated_budget: number | null;
          id: string | null;
          is_archived: boolean | null;
          lead_id: string | null;
          lead_name: string | null;
          name: string | null;
          open_issues: number | null;
          reference: string | null;
          start_date: string | null;
          status_id: string | null;
          status_is_cancelled: boolean | null;
          status_is_completed: boolean | null;
          status_name: string | null;
          status_tone: string | null;
          updated_at: string | null;
          urgent_issues: number | null;
          version: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "projects_budget_currency_fkey";
            columns: ["budget_currency"];
            isOneToOne: false;
            referencedRelation: "currencies";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "projects_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "project_categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "projects_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "projects_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "projects_duplicated_from_fkey";
            columns: ["duplicated_from"];
            isOneToOne: false;
            referencedRelation: "project_overview";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "projects_duplicated_from_fkey";
            columns: ["duplicated_from"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "projects_lead_id_fkey";
            columns: ["lead_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "projects_status_id_fkey";
            columns: ["status_id"];
            isOneToOne: false;
            referencedRelation: "project_statuses";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Functions: {
      get_pureflex_demo_state: {
        Args: never;
        Returns: Json;
      };
      replace_pureflex_demo_state: {
        Args: { p_state: Json };
        Returns: undefined;
      };
      replace_pureflex_demo_records: {
        Args: { p_comments: Json; p_records: Json };
        Returns: undefined;
      };
      set_pureflex_demo_preference: {
        Args: { p_key: string; p_payload: Json | null };
        Returns: undefined;
      };
      change_project_deadline: {
        Args: { _deadline: string; _project_id: string; _reason: string };
        Returns: undefined;
      };
      duplicate_project: {
        Args: { _deadline: string; _name: string; _project_id: string };
        Returns: string;
      };
      generate_deadline_notifications: { Args: never; Returns: number };
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"];
          _user_id: string;
        };
        Returns: boolean;
      };
      is_admin: { Args: { _user_id: string }; Returns: boolean };
      is_manager: { Args: { _user_id: string }; Returns: boolean };
      is_staff: { Args: { _user_id: string }; Returns: boolean };
      log_project_event: {
        Args: {
          _desc: string;
          _new: string;
          _old: string;
          _project: string;
          _related?: string;
          _title: string;
          _type: string;
        };
        Returns: undefined;
      };
      next_reference: { Args: { _doc_type: string }; Returns: string };
      notify_user: {
        Args: {
          _body: string;
          _category: string;
          _dedupe?: string;
          _link: string;
          _title: string;
          _user: string;
        };
        Returns: undefined;
      };
      set_project_archived: {
        Args: { _archived: boolean; _project_id: string; _reason: string };
        Returns: undefined;
      };
      severity_rank: {
        Args: { _s: Database["public"]["Enums"]["issue_severity"] };
        Returns: number;
      };
      update_project_status: {
        Args: {
          _description: string;
          _kind?: string;
          _override_reason?: string;
          _project_id: string;
          _status_id: string;
        };
        Returns: undefined;
      };
    };
    Enums: {
      app_role: "admin" | "executive_manager" | "finance" | "technical";
      issue_severity: "low" | "medium" | "high" | "critical";
      issue_status: "open" | "in_progress" | "resolved";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "executive_manager", "finance", "technical"],
      issue_severity: ["low", "medium", "high", "critical"],
      issue_status: ["open", "in_progress", "resolved"],
    },
  },
} as const;
