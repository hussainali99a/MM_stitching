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
      audit_logs: {
        Row: {
          actor_id: string | null
          changed_fields: string[]
          created_at: string
          id: string
          operation: string
          record_id: string | null
          shop_id: string
          table_name: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          changed_fields?: string[]
          created_at?: string
          id?: string
          operation: string
          record_id?: string | null
          shop_id: string
          table_name: string
        }
        Update: {
          actor_id?: string | null
          changed_fields?: string[]
          created_at?: string
          id?: string
          operation?: string
          record_id?: string | null
          shop_id?: string
          table_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      booking_items: {
        Row: {
          booking_id: string
          button_option: string | null
          created_at: string
          cutting_status: string
          cutting_scheduled: boolean
          fitting: string
          garment_category_id: string | null
          garment_name: string
          garment_type_id: string
          id: string
          instructions: string
          measurement_mode: string
          measurement_unit: string
          measurement_override: Json | null
          quantity: number
          shop_id: string
          subtotal: number | null
          unit_price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          button_option?: string | null
          created_at?: string
          cutting_status?: string
          cutting_scheduled?: boolean
          fitting: string
          garment_category_id?: string | null
          garment_name: string
          garment_type_id: string
          id?: string
          instructions?: string
          measurement_mode: string
          measurement_unit: string
          measurement_override?: Json | null
          quantity: number
          shop_id: string
          subtotal?: never
          unit_price: number
          updated_at?: string
        }
        Update: {
          booking_id?: string
          button_option?: string | null
          created_at?: string
          cutting_status?: string
          cutting_scheduled?: boolean
          fitting?: string
          garment_category_id?: string | null
          garment_name?: string
          garment_type_id?: string
          id?: string
          instructions?: string
          measurement_mode?: string
          measurement_unit?: string
          measurement_override?: Json | null
          quantity?: number
          shop_id?: string
          subtotal?: never
          unit_price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "booking_items_shop_id_booking_id_fkey"
            columns: ["shop_id", "booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["shop_id", "id"]
          },
          {
            foreignKeyName: "booking_items_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_items_shop_id_garment_category_id_fkey"
            columns: ["shop_id", "garment_category_id"]
            isOneToOne: false
            referencedRelation: "garment_categories"
            referencedColumns: ["shop_id", "id"]
          },
        ]
      }
      booking_measurement_snapshots: {
        Row: {
          booking_item_id: string
          created_at: string
          id: string
          measurement_version_id: string | null
          shop_id: string
          snapshot: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          booking_item_id: string
          created_at?: string
          id?: string
          measurement_version_id?: string | null
          shop_id: string
          snapshot: NonNullable<Json>
        }
        Update: {
          booking_item_id?: string
          created_at?: string
          id?: string
          measurement_version_id?: string | null
          shop_id?: string
          snapshot?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "booking_measurement_snapshots_shop_id_booking_item_id_fkey"
            columns: ["shop_id", "booking_item_id"]
            isOneToOne: true
            referencedRelation: "booking_items"
            referencedColumns: ["shop_id", "id"]
          },
          {
            foreignKeyName: "booking_measurement_snapshots_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "booking_measurement_snapshots_shop_id_measurement_version__fkey"
            columns: ["shop_id", "measurement_version_id"]
            isOneToOne: false
            referencedRelation: "measurement_versions"
            referencedColumns: ["shop_id", "id"]
          },
        ]
      }
      bookings: {
        Row: {
          booking_date: string
          created_at: string
          created_by: string | null
          customer_id: string
          cutting_date: string | null
          delivery_date: string
          id: string
          idempotency_key: string
          is_urgent: boolean
          manual_slip_number: string | null
          notes: string | null
          shop_id: string
          slip_number: number
          status: string
          total_amount: number
          trial_date: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          booking_date?: string
          created_at?: string
          created_by?: string | null
          customer_id: string
          cutting_date?: string | null
          delivery_date: string
          id?: string
          idempotency_key: string
          is_urgent?: boolean
          manual_slip_number?: string | null
          notes?: string | null
          shop_id: string
          slip_number: number
          status?: string
          total_amount: number
          trial_date?: string | null
          updated_at?: string
        }
        Update: {
          booking_date?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string
          cutting_date?: string | null
          delivery_date?: string
          id?: string
          idempotency_key?: string
          is_urgent?: boolean
          manual_slip_number?: string | null
          notes?: string | null
          shop_id?: string
          slip_number?: number
          status?: string
          total_amount?: number
          trial_date?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookings_shop_id_customer_id_fkey"
            columns: ["shop_id", "customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["shop_id", "id"]
          },
          {
            foreignKeyName: "bookings_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          address: string | null
          created_at: string
          first_name: string
          id: string
          mobile: string | null
          notes: string | null
          serial_number: number
          shop_id: string
          surname: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          first_name: string
          id?: string
          mobile?: string | null
          notes?: string | null
          serial_number?: number
          shop_id: string
          surname: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          created_at?: string
          first_name?: string
          id?: string
          mobile?: string | null
          notes?: string | null
          serial_number?: number
          shop_id?: string
          surname?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customers_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      old_register_records: {
        Row: {
          address: string | null
          created_at: string
          customer_id: string | null
          first_name: string
          garment_type_id: string | null
          garment_description: string | null
          garment_type: string | null
          historical_notes: string | null
          id: string
          measurement_fields: Json
          measurement_mode: string | null
          measurement_unit: string | null
          mobile: string | null
          old_slip_number: string
          shop_id: string
          surname: string
          updated_at: string
        }
        Insert: {
          address?: string | null
          created_at?: string
          customer_id?: string | null
          first_name: string
          garment_type_id?: string | null
          garment_description?: string | null
          garment_type?: string | null
          historical_notes?: string | null
          id?: string
          measurement_fields?: Json
          measurement_mode?: string | null
          measurement_unit?: string | null
          mobile?: string | null
          old_slip_number: string
          shop_id: string
          surname: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          created_at?: string
          customer_id?: string | null
          first_name?: string
          garment_type_id?: string | null
          garment_description?: string | null
          garment_type?: string | null
          historical_notes?: string | null
          id?: string
          measurement_fields?: Json
          measurement_mode?: string | null
          measurement_unit?: string | null
          mobile?: string | null
          old_slip_number?: string
          shop_id?: string
          surname?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "old_register_records_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "old_register_records_shop_id_customer_id_fkey"
            columns: ["shop_id", "customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["shop_id", "id"]
          },
        ]
      }
      employees: {
        Row: {
          created_at: string
          full_name: string
          id: string
          is_active: boolean
          job_title: string | null
          mobile: string | null
          shop_id: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name: string
          id?: string
          is_active?: boolean
          job_title?: string | null
          mobile?: string | null
          shop_id: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
          is_active?: boolean
          job_title?: string | null
          mobile?: string | null
          shop_id?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "employees_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          amount: number
          category: string
          created_at: string
          created_by: string | null
          description: string
          expense_date: string
          id: string
          notes: string | null
          shop_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          category: string
          created_at?: string
          created_by?: string | null
          description: string
          expense_date?: string
          id?: string
          notes?: string | null
          shop_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string
          expense_date?: string
          id?: string
          notes?: string | null
          shop_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "expenses_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      garment_categories: {
        Row: {
          created_at: string
          default_charge: number
          garment_type_id: string
          id: string
          is_active: boolean
          measurement_fields: NonNullable<Json>
          name: string
          shop_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          default_charge?: number
          garment_type_id: string
          id?: string
          is_active?: boolean
          measurement_fields?: NonNullable<Json>
          name: string
          shop_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          default_charge?: number
          garment_type_id?: string
          id?: string
          is_active?: boolean
          measurement_fields?: NonNullable<Json>
          name?: string
          shop_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "garment_categories_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      garment_customizations: {
        Row: {
          booking_item_id: string
          created_at: string
          customization_type: string
          details: NonNullable<Json>
          id: string
          shop_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          booking_item_id: string
          created_at?: string
          customization_type: string
          details?: NonNullable<Json>
          id?: string
          shop_id: string
          updated_at?: string
        }
        Update: {
          booking_item_id?: string
          created_at?: string
          customization_type?: string
          details?: NonNullable<Json>
          id?: string
          shop_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "garment_customizations_shop_id_booking_item_id_fkey"
            columns: ["shop_id", "booking_item_id"]
            isOneToOne: false
            referencedRelation: "booking_items"
            referencedColumns: ["shop_id", "id"]
          },
          {
            foreignKeyName: "garment_customizations_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory: {
        Row: {
          created_at: string
          id: string
          name: string
          quantity: number
          reorder_level: number
          shop_id: string
          sku: string | null
          unit: string
          unit_cost: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          quantity?: number
          reorder_level?: number
          shop_id: string
          sku?: string | null
          unit?: string
          unit_cost?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          quantity?: number
          reorder_level?: number
          shop_id?: string
          sku?: string | null
          unit?: string
          unit_cost?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_items: {
        Row: {
          booking_item_id: string
          created_at: string
          description: string
          id: string
          invoice_id: string
          quantity: number
          shop_id: string
          subtotal: number | null
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          booking_item_id: string
          created_at?: string
          description: string
          id?: string
          invoice_id: string
          quantity: number
          shop_id: string
          subtotal?: never
          unit_price: number
        }
        Update: {
          booking_item_id?: string
          created_at?: string
          description?: string
          id?: string
          invoice_id?: string
          quantity?: number
          shop_id?: string
          subtotal?: never
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoice_items_shop_id_booking_item_id_fkey"
            columns: ["shop_id", "booking_item_id"]
            isOneToOne: false
            referencedRelation: "booking_items"
            referencedColumns: ["shop_id", "id"]
          },
          {
            foreignKeyName: "invoice_items_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_items_shop_id_invoice_id_fkey"
            columns: ["shop_id", "invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["shop_id", "id"]
          },
        ]
      }
      invoices: {
        Row: {
          balance_amount: number | null
          bill_book_number: number
          booking_id: string
          created_at: string
          discount_amount: number
          id: string
          paid_amount: number
          shop_id: string
          total_amount: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          balance_amount?: never
          bill_book_number?: number
          booking_id: string
          created_at?: string
          discount_amount?: number
          id?: string
          paid_amount?: number
          shop_id: string
          total_amount: number
          updated_at?: string
        }
        Update: {
          balance_amount?: never
          bill_book_number?: number
          booking_id?: string
          created_at?: string
          discount_amount?: number
          id?: string
          paid_amount?: number
          shop_id?: string
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_shop_id_booking_id_fkey"
            columns: ["shop_id", "booking_id"]
            isOneToOne: true
            referencedRelation: "bookings"
            referencedColumns: ["shop_id", "id"]
          },
          {
            foreignKeyName: "invoices_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      measurement_profiles: {
        Row: {
          created_at: string
          customer_id: string
          garment_category_id: string
          id: string
          measurement_mode: string
          measurement_unit: string
          shop_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id: string
          garment_category_id: string
          id?: string
          measurement_mode: string
          measurement_unit: string
          shop_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          garment_category_id?: string
          id?: string
          measurement_mode?: string
          measurement_unit?: string
          shop_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "measurement_profiles_shop_id_customer_id_fkey"
            columns: ["shop_id", "customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["shop_id", "id"]
          },
          {
            foreignKeyName: "measurement_profiles_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "measurement_profiles_shop_id_garment_category_id_fkey"
            columns: ["shop_id", "garment_category_id"]
            isOneToOne: false
            referencedRelation: "garment_categories"
            referencedColumns: ["shop_id", "id"]
          },
        ]
      }
      measurement_templates: {
        Row: {
          created_at: string
          fields: NonNullable<Json>
          garment_category_id: string
          id: string
          measurement_mode: string
          measurement_unit: string
          name: string
          shop_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fields?: NonNullable<Json>
          garment_category_id: string
          id?: string
          measurement_mode?: string
          measurement_unit?: string
          name: string
          shop_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          fields?: NonNullable<Json>
          garment_category_id?: string
          id?: string
          measurement_mode?: string
          measurement_unit?: string
          name?: string
          shop_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "measurement_templates_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "measurement_templates_shop_id_garment_category_id_fkey"
            columns: ["shop_id", "garment_category_id"]
            isOneToOne: false
            referencedRelation: "garment_categories"
            referencedColumns: ["shop_id", "id"]
          },
        ]
      }
      measurement_values: {
        Row: {
          created_at: string
          field_key: string
          field_label: string
          id: string
          measurement_version_id: string
          shop_id: string
          value: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          field_key: string
          field_label: string
          id?: string
          measurement_version_id: string
          shop_id: string
          value?: number | null
        }
        Update: {
          created_at?: string
          field_key?: string
          field_label?: string
          id?: string
          measurement_version_id?: string
          shop_id?: string
          value?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "measurement_values_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "measurement_values_shop_id_measurement_version_id_fkey"
            columns: ["shop_id", "measurement_version_id"]
            isOneToOne: false
            referencedRelation: "measurement_versions"
            referencedColumns: ["shop_id", "id"]
          },
        ]
      }
      measurement_versions: {
        Row: {
          created_at: string
          created_by: string | null
          garment_name: string
          id: string
          measurement_mode: string
          measurement_profile_id: string
          measurement_unit: string
          shop_id: string
          version_number: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          garment_name: string
          id?: string
          measurement_mode: string
          measurement_profile_id: string
          measurement_unit: string
          shop_id: string
          version_number: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          garment_name?: string
          id?: string
          measurement_mode?: string
          measurement_profile_id?: string
          measurement_unit?: string
          shop_id?: string
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "measurement_versions_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "measurement_versions_shop_id_measurement_profile_id_fkey"
            columns: ["shop_id", "measurement_profile_id"]
            isOneToOne: false
            referencedRelation: "measurement_profiles"
            referencedColumns: ["shop_id", "id"]
          },
        ]
      }
      order_status_history: {
        Row: {
          booking_id: string
          changed_by: string | null
          created_at: string
          id: string
          new_status: string
          old_status: string | null
          shop_id: string
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          changed_by?: string | null
          created_at?: string
          id?: string
          new_status: string
          old_status?: string | null
          shop_id: string
        }
        Update: {
          booking_id?: string
          changed_by?: string | null
          created_at?: string
          id?: string
          new_status?: string
          old_status?: string | null
          shop_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_status_history_shop_id_booking_id_fkey"
            columns: ["shop_id", "booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["shop_id", "id"]
          },
          {
            foreignKeyName: "order_status_history_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          id: string
          idempotency_key: string
          invoice_id: string
          payment_method: string
          received_at: string
          received_by: string | null
          reference: string | null
          shop_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          idempotency_key?: string
          invoice_id: string
          payment_method?: string
          received_at?: string
          received_by?: string | null
          reference?: string | null
          shop_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          idempotency_key?: string
          invoice_id?: string
          payment_method?: string
          received_at?: string
          received_by?: string | null
          reference?: string | null
          shop_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_shop_id_invoice_id_fkey"
            columns: ["shop_id", "invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["shop_id", "id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string | null
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          full_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      shop_memberships: {
        Row: {
          created_at: string
          is_active: boolean
          role: string
          shop_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          is_active?: boolean
          role: string
          shop_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          is_active?: boolean
          role?: string
          shop_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shop_memberships_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_settings: {
        Row: {
          default_cutting_days: number
          default_delivery_days: number
          measurement_unit: string
          shop_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          default_cutting_days?: number
          default_delivery_days?: number
          measurement_unit?: string
          shop_id: string
          updated_at?: string
        }
        Update: {
          default_cutting_days?: number
          default_delivery_days?: number
          measurement_unit?: string
          shop_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shop_settings_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: true
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      shops: {
        Row: {
          address: string | null
          contact: string | null
          created_at: string
          id: string
          name: string
          next_slip_number: number
          slip_prefix: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          contact?: string | null
          created_at?: string
          id?: string
          name: string
          next_slip_number?: number
          slip_prefix?: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          contact?: string | null
          created_at?: string
          id?: string
          name?: string
          next_slip_number?: number
          slip_prefix?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      search_paid_customer_page: {
        Args: {
          p_limit?: number
          p_offset?: number
          p_search?: string
          p_shop_id: string
        }
        Returns: {
          bill_book_number: number
          booking_id: string
          customer_id: string
          first_name: string
          invoice_id: string
          mobile: string | null
          order_status: string
          paid_amount: number
          paid_at: string | null
          payment_count: number
          slip_number: string
          surname: string
          total_amount: number
          total_records: number
        }[]
      }
      save_old_register_record: {
        Args: {
          p_address: string | null
          p_customer_id: string | null
          p_first_name: string
          p_garment_description: string | null
          p_garment_type: string | null
          p_garment_type_id: string | null
          p_historical_notes: string | null
          p_measurement_fields: Json
          p_measurement_mode: string | null
          p_measurement_unit: string | null
          p_mobile: string | null
          p_old_slip_number: string
          p_record_id: string | null
          p_shop_id: string
          p_surname: string
        }
        Returns: {
          customer_id: string
          record_id: string
        }[]
      }
      search_old_register_page: {
        Args: {
          p_limit?: number
          p_offset?: number
          p_search?: string
          p_shop_id: string
        }
        Returns: {
          address: string | null
          created_at: string
          customer_id: string | null
          first_name: string
          garment_type_id: string | null
          garment_description: string | null
          garment_type: string | null
          historical_notes: string | null
          id: string
          measurement_fields: Json
          measurement_mode: string | null
          measurement_unit: string | null
          mobile: string | null
          old_slip_number: string
          surname: string
          total_records: number
          updated_at: string
        }[]
      }
      accept_admin_invitation: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      admin_signup_available: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      bootstrap_initial_admin: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      cancel_admin_invitation: {
        Args: { p_email: string; p_invited_by: string }
        Returns: undefined
      }
      create_admin_invitation:
        | {
            Args: { p_email: string; p_invited_by: string }
            Returns: undefined
          }
        | {
            Args: { p_email: string; p_invited_by: string; p_role: string }
            Returns: undefined
          }
      create_booking: {
        Args: {
          p_advance_amount: number
          p_booking_date: string
          p_customer_id: string
          p_delivery_date: string
          p_idempotency_key: string
          p_is_urgent: boolean
          p_items: Json
          p_shop_id: string
        }
        Returns: {
          booking_id: string
          slip_number: number
        }[]
      }
      create_booking_with_customer: {
        Args: {
          p_address: string | null
          p_advance_amount: number
          p_booking_date: string
          p_customer_id: string | null
          p_delivery_date: string
          p_discount_amount: number
          p_first_name: string
          p_idempotency_key: string
          p_is_urgent: boolean
          p_items: Json
          p_mobile: string | null
          p_shop_id: string
          p_surname: string
          p_trial_date: string | null
        }
        Returns: {
          bill_book_number: number
          booking_id: string
          customer_id: string
          slip_number: number
        }[]
      }
      create_measurement_version: {
        Args: {
          p_customer_id: string
          p_fields: Json
          p_garment_name: string
          p_garment_type_id: string
          p_measurement_mode: string
          p_measurement_unit: string
          p_shop_id: string
        }
        Returns: string
      }
      create_measurement_versions: {
        Args: { p_customer_id: string; p_shop_id: string; p_versions: Json }
        Returns: string[]
      }
      provision_initial_shop: {
        Args: { p_owner_id: string; p_shop_name: string }
        Returns: string
      }
      record_payment: {
        Args: {
          p_amount: number
          p_idempotency_key: string
          p_invoice_id: string
          p_payment_method: string
          p_reference: string | null
          p_shop_id: string
        }
        Returns: {
          balance_amount: number
          payment_id: string
        }[]
      }
      save_measurement_set: {
        Args: {
          p_address: string | null
          p_customer_id: string | null
          p_first_name: string
          p_mobile: string
          p_shop_id: string
          p_surname: string
          p_versions: Json
        }
        Returns: {
          customer_id: string
          version_ids: string[]
        }[]
      }
      update_shop_settings: {
        Args: {
          p_address: string | null
          p_contact: string | null
          p_default_cutting_days: number
          p_default_delivery_days: number
          p_measurement_unit: string
          p_name: string
          p_shop_id: string
        }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
