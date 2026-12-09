export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type IndustryType =
  | "gym_fitness"
  | "it_software"
  | "startup"
  | "agency"
  | "retail"
  | "healthcare"
  | "education"
  | "other";

export type SubscriptionTier = "starter" | "growth" | "enterprise";
export type OrganizationStatus = "active" | "suspended" | "archived";
export type BranchStatus = "active" | "inactive";
export type MemberStatus = "invited" | "active" | "suspended";
export type RoleScope = "platform" | "organization" | "branch";
export type EmploymentType =
  | "full_time"
  | "part_time"
  | "contract"
  | "intern"
  | "freelance";
export type EmployeeStatus = "onboarding" | "active" | "on_leave" | "terminated";
export type DocumentCategory =
  | "contract"
  | "id_proof"
  | "certification"
  | "tax_form"
  | "other";
export type ShiftStatus = "scheduled" | "completed" | "missed" | "cancelled";
export type AttendanceStatus =
  | "present"
  | "late"
  | "half_day"
  | "absent"
  | "on_leave";
export type AttendanceSource = "web" | "mobile" | "manual_admin";
export type LeaveRequestStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "cancelled";
export type ColorToken = "violet" | "blue" | "lavender" | "emerald" | "amber";

export interface Database {
  public: {
    Tables: {
      organizations: {
        Row: {
          id: string;
          name: string;
          slug: string;
          industry: IndustryType;
          legal_name: string | null;
          email: string | null;
          phone: string | null;
          website: string | null;
          logo_path: string | null;
          timezone: string;
          currency: string;
          subscription_tier: SubscriptionTier;
          status: OrganizationStatus;
          settings: Json;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          industry: IndustryType;
          legal_name?: string | null;
          email?: string | null;
          phone?: string | null;
          website?: string | null;
          logo_path?: string | null;
          timezone?: string;
          currency?: string;
          subscription_tier?: SubscriptionTier;
          status?: OrganizationStatus;
          settings?: Json;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          industry?: IndustryType;
          legal_name?: string | null;
          email?: string | null;
          phone?: string | null;
          website?: string | null;
          logo_path?: string | null;
          timezone?: string;
          currency?: string;
          subscription_tier?: SubscriptionTier;
          status?: OrganizationStatus;
          settings?: Json;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      branches: {
        Row: {
          id: string;
          organization_id: string;
          name: string;
          code: string;
          is_headquarters: boolean;
          email: string | null;
          phone: string | null;
          address_line1: string | null;
          address_line2: string | null;
          city: string | null;
          state: string | null;
          postal_code: string | null;
          country: string;
          timezone: string;
          status: BranchStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          name: string;
          code: string;
          is_headquarters?: boolean;
          email?: string | null;
          phone?: string | null;
          address_line1?: string | null;
          address_line2?: string | null;
          city?: string | null;
          state?: string | null;
          postal_code?: string | null;
          country?: string;
          timezone?: string;
          status?: BranchStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          name?: string;
          code?: string;
          is_headquarters?: boolean;
          email?: string | null;
          phone?: string | null;
          address_line1?: string | null;
          address_line2?: string | null;
          city?: string | null;
          state?: string | null;
          postal_code?: string | null;
          country?: string;
          timezone?: string;
          status?: BranchStatus;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "branches_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          }
        ];
      };
      organization_modules: {
        Row: {
          id: string;
          organization_id: string;
          module_key: string;
          enabled: boolean;
          config: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          module_key: string;
          enabled?: boolean;
          config?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          module_key?: string;
          enabled?: boolean;
          config?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "organization_modules_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          }
        ];
      };
      user_profiles: {
        Row: {
          id: string;
          email: string;
          full_name: string;
          avatar_path: string | null;
          phone: string | null;
          is_super_admin: boolean;
          default_organization_id: string | null;
          default_branch_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email: string;
          full_name: string;
          avatar_path?: string | null;
          phone?: string | null;
          is_super_admin?: boolean;
          default_organization_id?: string | null;
          default_branch_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          full_name?: string;
          avatar_path?: string | null;
          phone?: string | null;
          is_super_admin?: boolean;
          default_organization_id?: string | null;
          default_branch_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      permissions: {
        Row: {
          key: string;
          module_key: string;
          description: string;
        };
        Insert: {
          key: string;
          module_key: string;
          description: string;
        };
        Update: {
          key?: string;
          module_key?: string;
          description?: string;
        };
        Relationships: [];
      };
      roles: {
        Row: {
          id: string;
          organization_id: string | null;
          slug: string;
          name: string;
          description: string | null;
          scope: RoleScope;
          industry_tag: string | null;
          is_system: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id?: string | null;
          slug: string;
          name: string;
          description?: string | null;
          scope?: RoleScope;
          industry_tag?: string | null;
          is_system?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string | null;
          slug?: string;
          name?: string;
          description?: string | null;
          scope?: RoleScope;
          industry_tag?: string | null;
          is_system?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "roles_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          }
        ];
      };
      role_permissions: {
        Row: {
          role_id: string;
          permission_key: string;
        };
        Insert: {
          role_id: string;
          permission_key: string;
        };
        Update: {
          role_id?: string;
          permission_key?: string;
        };
        Relationships: [
          {
            foreignKeyName: "role_permissions_role_id_fkey";
            columns: ["role_id"];
            isOneToOne: false;
            referencedRelation: "roles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "role_permissions_permission_key_fkey";
            columns: ["permission_key"];
            isOneToOne: false;
            referencedRelation: "permissions";
            referencedColumns: ["key"];
          }
        ];
      };
      organization_members: {
        Row: {
          id: string;
          organization_id: string;
          user_id: string;
          role_id: string;
          primary_branch_id: string | null;
          all_branches: boolean;
          status: MemberStatus;
          invited_by: string | null;
          joined_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          user_id: string;
          role_id: string;
          primary_branch_id?: string | null;
          all_branches?: boolean;
          status?: MemberStatus;
          invited_by?: string | null;
          joined_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          user_id?: string;
          role_id?: string;
          primary_branch_id?: string | null;
          all_branches?: boolean;
          status?: MemberStatus;
          invited_by?: string | null;
          joined_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "organization_members_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "organization_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "user_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "organization_members_role_id_fkey";
            columns: ["role_id"];
            isOneToOne: false;
            referencedRelation: "roles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "organization_members_primary_branch_id_fkey";
            columns: ["primary_branch_id"];
            isOneToOne: false;
            referencedRelation: "branches";
            referencedColumns: ["id"];
          }
        ];
      };
      member_branch_access: {
        Row: {
          member_id: string;
          branch_id: string;
        };
        Insert: {
          member_id: string;
          branch_id: string;
        };
        Update: {
          member_id?: string;
          branch_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "member_branch_access_member_id_fkey";
            columns: ["member_id"];
            isOneToOne: false;
            referencedRelation: "organization_members";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "member_branch_access_branch_id_fkey";
            columns: ["branch_id"];
            isOneToOne: false;
            referencedRelation: "branches";
            referencedColumns: ["id"];
          }
        ];
      };
      audit_logs: {
        Row: {
          id: string;
          organization_id: string | null;
          branch_id: string | null;
          actor_user_id: string | null;
          action: string;
          entity_type: string;
          entity_id: string | null;
          metadata: Json;
          ip_address: string | null;
          user_agent: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          organization_id?: string | null;
          branch_id?: string | null;
          actor_user_id?: string | null;
          action: string;
          entity_type: string;
          entity_id?: string | null;
          metadata?: Json;
          ip_address?: string | null;
          user_agent?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string | null;
          branch_id?: string | null;
          actor_user_id?: string | null;
          action?: string;
          entity_type?: string;
          entity_id?: string | null;
          metadata?: Json;
          ip_address?: string | null;
          user_agent?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      departments: {
        Row: {
          id: string;
          organization_id: string;
          branch_id: string | null;
          name: string;
          code: string;
          description: string | null;
          status: BranchStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          branch_id?: string | null;
          name: string;
          code: string;
          description?: string | null;
          status?: BranchStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          branch_id?: string | null;
          name?: string;
          code?: string;
          description?: string | null;
          status?: BranchStatus;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "departments_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "departments_branch_id_fkey";
            columns: ["branch_id"];
            isOneToOne: false;
            referencedRelation: "branches";
            referencedColumns: ["id"];
          }
        ];
      };
      employees: {
        Row: {
          id: string;
          organization_id: string;
          branch_id: string;
          department_id: string | null;
          user_id: string | null;
          member_id: string | null;
          employee_code: string;
          first_name: string;
          last_name: string;
          email: string;
          phone: string | null;
          job_title: string;
          employment_type: EmploymentType;
          status: EmployeeStatus;
          hire_date: string;
          termination_date: string | null;
          manager_employee_id: string | null;
          emergency_contact: Json;
          metadata: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          branch_id: string;
          department_id?: string | null;
          user_id?: string | null;
          member_id?: string | null;
          employee_code: string;
          first_name: string;
          last_name: string;
          email: string;
          phone?: string | null;
          job_title: string;
          employment_type?: EmploymentType;
          status?: EmployeeStatus;
          hire_date?: string;
          termination_date?: string | null;
          manager_employee_id?: string | null;
          emergency_contact?: Json;
          metadata?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          branch_id?: string;
          department_id?: string | null;
          user_id?: string | null;
          member_id?: string | null;
          employee_code?: string;
          first_name?: string;
          last_name?: string;
          email?: string;
          phone?: string | null;
          job_title?: string;
          employment_type?: EmploymentType;
          status?: EmployeeStatus;
          hire_date?: string;
          termination_date?: string | null;
          manager_employee_id?: string | null;
          emergency_contact?: Json;
          metadata?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "employees_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "employees_branch_id_fkey";
            columns: ["branch_id"];
            isOneToOne: false;
            referencedRelation: "branches";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "employees_department_id_fkey";
            columns: ["department_id"];
            isOneToOne: false;
            referencedRelation: "departments";
            referencedColumns: ["id"];
          }
        ];
      };
      employee_documents: {
        Row: {
          id: string;
          organization_id: string;
          branch_id: string;
          employee_id: string;
          title: string;
          category: DocumentCategory;
          storage_path: string;
          mime_type: string;
          file_size_bytes: number;
          uploaded_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          branch_id: string;
          employee_id: string;
          title: string;
          category?: DocumentCategory;
          storage_path: string;
          mime_type: string;
          file_size_bytes: number;
          uploaded_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          branch_id?: string;
          employee_id?: string;
          title?: string;
          category?: DocumentCategory;
          storage_path?: string;
          mime_type?: string;
          file_size_bytes?: number;
          uploaded_by?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "employee_documents_employee_id_fkey";
            columns: ["employee_id"];
            isOneToOne: false;
            referencedRelation: "employees";
            referencedColumns: ["id"];
          }
        ];
      };
      shift_templates: {
        Row: {
          id: string;
          organization_id: string;
          branch_id: string | null;
          name: string;
          code: string;
          start_time: string;
          end_time: string;
          break_minutes: number;
          grace_minutes: number;
          color_token: ColorToken;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          branch_id?: string | null;
          name: string;
          code: string;
          start_time: string;
          end_time: string;
          break_minutes?: number;
          grace_minutes?: number;
          color_token?: ColorToken;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          branch_id?: string | null;
          name?: string;
          code?: string;
          start_time?: string;
          end_time?: string;
          break_minutes?: number;
          grace_minutes?: number;
          color_token?: ColorToken;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      shift_assignments: {
        Row: {
          id: string;
          organization_id: string;
          branch_id: string;
          employee_id: string;
          shift_template_id: string | null;
          shift_date: string;
          start_time: string;
          end_time: string;
          notes: string | null;
          status: ShiftStatus;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          branch_id: string;
          employee_id: string;
          shift_template_id?: string | null;
          shift_date: string;
          start_time: string;
          end_time: string;
          notes?: string | null;
          status?: ShiftStatus;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          branch_id?: string;
          employee_id?: string;
          shift_template_id?: string | null;
          shift_date?: string;
          start_time?: string;
          end_time?: string;
          notes?: string | null;
          status?: ShiftStatus;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "shift_assignments_employee_id_fkey";
            columns: ["employee_id"];
            isOneToOne: false;
            referencedRelation: "employees";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "shift_assignments_branch_id_fkey";
            columns: ["branch_id"];
            isOneToOne: false;
            referencedRelation: "branches";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "shift_assignments_shift_template_id_fkey";
            columns: ["shift_template_id"];
            isOneToOne: false;
            referencedRelation: "shift_templates";
            referencedColumns: ["id"];
          }
        ];
      };
      attendance_records: {
        Row: {
          id: string;
          organization_id: string;
          branch_id: string;
          employee_id: string;
          shift_assignment_id: string | null;
          attendance_date: string;
          clock_in_at: string | null;
          clock_out_at: string | null;
          break_minutes: number;
          worked_minutes: number;
          overtime_minutes: number;
          status: AttendanceStatus;
          source: AttendanceSource;
          notes: string | null;
          approved_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          branch_id: string;
          employee_id: string;
          shift_assignment_id?: string | null;
          attendance_date?: string;
          clock_in_at?: string | null;
          clock_out_at?: string | null;
          break_minutes?: number;
          worked_minutes?: number;
          overtime_minutes?: number;
          status?: AttendanceStatus;
          source?: AttendanceSource;
          notes?: string | null;
          approved_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          branch_id?: string;
          employee_id?: string;
          shift_assignment_id?: string | null;
          attendance_date?: string;
          clock_in_at?: string | null;
          clock_out_at?: string | null;
          break_minutes?: number;
          worked_minutes?: number;
          overtime_minutes?: number;
          status?: AttendanceStatus;
          source?: AttendanceSource;
          notes?: string | null;
          approved_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "attendance_records_employee_id_fkey";
            columns: ["employee_id"];
            isOneToOne: false;
            referencedRelation: "employees";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attendance_records_branch_id_fkey";
            columns: ["branch_id"];
            isOneToOne: false;
            referencedRelation: "branches";
            referencedColumns: ["id"];
          }
        ];
      };
      leave_types: {
        Row: {
          id: string;
          organization_id: string;
          name: string;
          code: string;
          annual_allowance_days: number;
          requires_approval: boolean;
          is_paid: boolean;
          color_token: ColorToken;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          name: string;
          code: string;
          annual_allowance_days?: number;
          requires_approval?: boolean;
          is_paid?: boolean;
          color_token?: ColorToken;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          name?: string;
          code?: string;
          annual_allowance_days?: number;
          requires_approval?: boolean;
          is_paid?: boolean;
          color_token?: ColorToken;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      leave_balances: {
        Row: {
          id: string;
          organization_id: string;
          employee_id: string;
          leave_type_id: string;
          year: number;
          allocated_days: number;
          used_days: number;
          pending_days: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          employee_id: string;
          leave_type_id: string;
          year: number;
          allocated_days?: number;
          used_days?: number;
          pending_days?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          employee_id?: string;
          leave_type_id?: string;
          year?: number;
          allocated_days?: number;
          used_days?: number;
          pending_days?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "leave_balances_employee_id_fkey";
            columns: ["employee_id"];
            isOneToOne: false;
            referencedRelation: "employees";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "leave_balances_leave_type_id_fkey";
            columns: ["leave_type_id"];
            isOneToOne: false;
            referencedRelation: "leave_types";
            referencedColumns: ["id"];
          }
        ];
      };
      leave_requests: {
        Row: {
          id: string;
          organization_id: string;
          branch_id: string;
          employee_id: string;
          leave_type_id: string;
          start_date: string;
          end_date: string;
          total_days: number;
          reason: string;
          status: LeaveRequestStatus;
          reviewed_by: string | null;
          reviewed_at: string | null;
          reviewer_notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          branch_id: string;
          employee_id: string;
          leave_type_id: string;
          start_date: string;
          end_date: string;
          total_days: number;
          reason: string;
          status?: LeaveRequestStatus;
          reviewed_by?: string | null;
          reviewed_at?: string | null;
          reviewer_notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          branch_id?: string;
          employee_id?: string;
          leave_type_id?: string;
          start_date?: string;
          end_date?: string;
          total_days?: number;
          reason?: string;
          status?: LeaveRequestStatus;
          reviewed_by?: string | null;
          reviewed_at?: string | null;
          reviewer_notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "leave_requests_employee_id_fkey";
            columns: ["employee_id"];
            isOneToOne: false;
            referencedRelation: "employees";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "leave_requests_leave_type_id_fkey";
            columns: ["leave_type_id"];
            isOneToOne: false;
            referencedRelation: "leave_types";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "leave_requests_branch_id_fkey";
            columns: ["branch_id"];
            isOneToOne: false;
            referencedRelation: "branches";
            referencedColumns: ["id"];
          }
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      bootstrap_organization: {
        Args: {
          p_user_id: string;
          p_org_name: string;
          p_org_slug: string;
          p_industry: string;
          p_timezone?: string;
          p_currency?: string;
          p_hq_name?: string;
          p_hq_code?: string;
          p_hq_city?: string | null;
          p_hq_country?: string;
          p_modules?: Json;
        };
        Returns: {
          organization_id: string;
          branch_id: string;
          member_id: string;
        }[];
      };
      auth_is_super_admin: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      auth_is_org_member: {
        Args: { p_org_id: string };
        Returns: boolean;
      };
      auth_has_org_permission: {
        Args: { p_org_id: string; p_permission: string };
        Returns: boolean;
      };
      auth_has_branch_access: {
        Args: { p_org_id: string; p_branch_id: string };
        Returns: boolean;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
