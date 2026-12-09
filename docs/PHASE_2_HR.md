# Gym HRMS — Phase 2 Core HR Documentation

## Migration
Apply `supabase/migrations/202612080003_phase2_core_hr.sql` after the Phase 1 migrations.

## Implemented Capabilities
- **Employees & Departments (`/employees`)**:
  - Branch-scoped employee directory, search, department management, and employment types (`full_time`, `part_time`, `contract`, `intern`, `freelance`).
  - Automatic linking to `organization_members` / `user_profiles` when work email matches.
  - Secure document vault stored in Supabase Storage (`employee-documents` bucket prefixed by `<organization_id>/<employee_id>/...`) with short-lived signed download URLs and MIME/size validation (`PDF`, `PNG`, `JPEG` up to 15 MB).
- **Shift Scheduling (`/shifts`)**:
  - Reusable shift templates (start/end, break minutes, grace period, overnight support).
  - Branch shift roster assignments and completion tracking.
- **Staff Attendance (`/attendance`)**:
  - Self-service employee Clock In / Clock Out with automatic grace-period lateness detection and worked/overtime minute calculation.
  - Manager/HR manual attendance logging and adjustments.
- **Leave Management (`/leave`)**:
  - Configurable leave policies (annual allowance, paid/unpaid, approval requirement).
  - Real-time leave balances (`allocated_days`, `used_days`, `pending_days`), leave request submission, self-service cancellation, and Manager/HR approve/reject workflows.
