export type RoleSlug = "admin" | "coordinator" | "teacher" | string;

export interface Role {
  id: number;
  slug: RoleSlug;
  name: string;
  description?: string | null;
  is_system: boolean;
  permissions?: Permission[];
}

export interface Permission {
  id: number;
  module_id: number;
  action: string;
  slug: string;
  description?: string | null;
}

export interface ModuleItem {
  id: number;
  slug: string;
  name: string;
  display_order: number;
  permissions: Permission[];
}

export interface User {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  specialty?: string | null;
  is_active: boolean;
  role: Role;
  permissions: string[];
}

export interface AcademicYear {
  id: number;
  name: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
}

export interface Grade {
  id: number;
  name: string;
  level: string;
  order_index: number;
}

export interface Section {
  id: number;
  grade_id: number;
  academic_year_id: number;
  name: string;
  grade?: Grade;
}

export interface Subject {
  id: number;
  code: string;
  name: string;
  area_color: string;
}

export interface TeacherAssignment {
  id: number;
  teacher_id: number;
  academic_year_id: number;
  grade_id: number;
  section_id: number;
  subject_id: number;
  is_active: boolean;
  teacher?: { id: number; name: string; email: string; specialty?: string };
  academic_year?: AcademicYear;
  grade?: Grade;
  section?: Section;
  subject?: Subject;
}

export interface ClassSchedule {
  id: number;
  teacher_assignment_id: number;
  day_of_week: number;
  start_time: string;
  end_time: string;
  classroom?: string | null;
  valid_from: string;
  valid_to?: string | null;
  is_active: boolean;
  assignment?: TeacherAssignment;
}

export interface ScheduleOccurrence {
  class_schedule_id: number;
  teacher_assignment_id: number;
  class_date: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  classroom?: string | null;
  status: "scheduled" | "rescheduled" | "cancelled" | "extra";
  exception_reason?: string | null;
  subject?: Subject;
  grade?: Grade;
  section?: Section;
  teacher?: { id: number; name: string };
  weekly_plan?: WeeklyPlan | null;
}

export interface CollaborationGroup {
  id: number;
  name: string;
  description?: string | null;
  academic_year_id: number;
  grade_id: number;
  created_by: number;
  is_active: boolean;
  grade?: Grade;
  academic_year?: AcademicYear;
  creator?: { id: number; name: string };
  members?: GroupMember[];
  cycles?: PlanningCycle[];
  members_count?: number;
  shared_sessions_count?: number;
}

export interface GroupMember {
  id: number;
  group_id: number;
  user_id: number;
  group_role: "coordinator_peer" | "member";
  joined_at: string;
  user?: { id: number; name: string; email: string; specialty?: string };
}

export interface PlanningCycle {
  id: number;
  group_id: number;
  title: string;
  cycle_type: "weekly" | "unit" | "period" | "custom";
  start_date: string;
  end_date: string;
  description?: string | null;
  status: "draft" | "active" | "closed";
  responsibilities?: CycleResponsibility[];
}

export interface CycleResponsibility {
  id: number;
  planning_cycle_id: number;
  subject_id: number;
  title: string;
  description?: string | null;
  proposed_by: number;
  assigned_to: number;
  due_date: string;
  status: "proposed" | "accepted" | "rejected" | "in_progress" | "completed";
  response_note?: string | null;
  responded_at?: string | null;
  completed_at?: string | null;
  subject?: Subject;
  assignee?: { id: number; name: string };
  proposer?: { id: number; name: string };
}

export interface SharedSessionVersion {
  id: number;
  shared_session_id: number;
  version_number: number;
  uploaded_by: number;
  original_filename: string;
  mime_type: string;
  original_size_bytes: number;
  compressed_size_bytes: number;
  compression_algo: string;
  change_note?: string | null;
  created_at: string;
  uploader?: { id: number; name: string };
}

export interface SharedSession {
  id: number;
  group_id: number;
  planning_cycle_id?: number | null;
  grade_id: number;
  subject_id: number;
  author_id: number;
  title: string;
  unit_name?: string | null;
  description?: string | null;
  current_version_number: number;
  created_at: string;
  updated_at: string;
  group?: { id: number; name: string };
  grade?: Grade;
  subject?: Subject;
  author?: { id: number; name: string };
  planning_cycle?: { id: number; title: string };
  versions?: SharedSessionVersion[];
  latest_version?: SharedSessionVersion;
}

export interface PersonalSession {
  id: number;
  user_id: number;
  source_type: "uploaded" | "shared_ref";
  title: string;
  subject_id?: number | null;
  grade_id?: number | null;
  unit_name?: string | null;
  personal_notes?: string | null;
  shared_session_id?: number | null;
  shared_session_version_id?: number | null;
  original_filename?: string | null;
  mime_type?: string | null;
  original_size_bytes?: number | null;
  compressed_size_bytes?: number | null;
  usage_count: number;
  last_used_at?: string | null;
  created_at: string;
  updated_at: string;
  subject?: Subject;
  grade?: Grade;
  shared_session?: SharedSession;
  shared_version?: SharedSessionVersion;
}

export interface WeeklyPlan {
  id: number;
  user_id: number;
  teacher_assignment_id: number;
  class_schedule_id?: number | null;
  class_date: string;
  start_time: string;
  end_time: string;
  source_origin: "shared" | "personal";
  shared_session_version_id?: number | null;
  personal_session_id?: number | null;
  document_title_snapshot: string;
  status: "planned" | "taught" | "rescheduled" | "cancelled";
  notes?: string | null;
  shared_version?: SharedSessionVersion & { session?: SharedSession };
  personal_session?: PersonalSession;
}

export interface AcademicEvent {
  id: number;
  academic_year_id: number;
  title: string;
  description?: string | null;
  event_type: "institutional" | "holiday" | "deadline" | "meeting" | "exam";
  start_datetime: string;
  end_datetime: string;
  all_day: boolean;
}

export interface DocumentCategory {
  id: number;
  slug: string;
  name: string;
  description?: string | null;
}

export interface DocumentVersion {
  id: number;
  document_id: number;
  version_number: number;
  uploaded_by: number;
  original_filename: string;
  mime_type: string;
  original_size_bytes: number;
  compressed_size_bytes: number;
  change_note?: string | null;
  created_at: string;
  uploader?: { id: number; name: string };
}

export interface TransversalDocument {
  id: number;
  category_id: number;
  scope: "personal" | "group" | "institutional";
  owner_id: number;
  group_id?: number | null;
  title: string;
  description?: string | null;
  current_version_number: number;
  created_at: string;
  category?: DocumentCategory;
  owner?: { id: number; name: string };
  group?: { id: number; name: string };
  versions?: DocumentVersion[];
}

export interface NotificationItem {
  id: number;
  user_id: number;
  type: string;
  title: string;
  body: string;
  action_url?: string | null;
  read_at?: string | null;
  created_at: string;
}

export interface AuditLogItem {
  id: number;
  user_id?: number | null;
  action: string;
  module: string;
  entity_type?: string | null;
  entity_id?: number | null;
  metadata?: Record<string, unknown>;
  ip_address?: string | null;
  created_at: string;
  user?: { id: number; name: string; email: string };
}
