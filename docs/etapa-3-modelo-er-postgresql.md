# Etapa 3: Modelo Entidad-Relación (PostgreSQL) — SIGED

## 1. Decisiones de Diseño de Datos

1. **Motor:** PostgreSQL 16 (`UTF-8`, zona horaria `UTC` en DB y conversión en capa de presentación/API).
2. **Claves primarias:** `BIGSERIAL` / `BIGINT` para rendimiento en índices y joins relacionales, combinado con UUID públicos opcionales o códigos legibles donde aplique.
3. **Inmutabilidad de Versiones Compartidas:** `shared_sessions` separa la cabecera de metadatos (`shared_sessions`) de cada versión de archivo (`shared_session_versions`). Tanto `personal_sessions` (cuando es referencia compartida) como `weekly_plans` referencian explícitamente `shared_session_version_id` (`ON DELETE RESTRICT`) para garantizar integridad histórica (RSEC / M6: actualizar a `v2` nunca altera planificaciones que apuntan a `v1`).
4. **Privacidad Absoluta (RSEC-06):** `personal_sessions` y `documents` con `scope = 'personal'` están ligados estrictamente a `user_id` / `owner_id`, sin compartición ni lectura por terceros (ni Coordinador ni Administrador en espacio personal).
5. **Compresión Transparente en Servidor:** Toda tabla de archivos binarios (`shared_session_versions`, `personal_sessions` tipo `uploaded`, `document_versions`) almacena:
   - `storage_path` (ruta relativa fuera de `public/`, en volumen privado)
   - `original_filename`, `mime_type` (validado vía magic bytes `finfo`), `original_size_bytes` ($\le 20\text{ MB}$), `compressed_size_bytes`, `compression_algo` (`gzip`), `sha256_checksum`.
6. **RBAC Granular + Contextual:** `roles`, `modules`, `permissions`, `role_permission` y `user_roles` (o `role_id` en `users` + roles protegidos `is_system = true`), complementado con políticas contextuales en Laravel basadas en `teacher_assignments` y `collaboration_group_members`.

---

## 2. Diagrama Entidad-Relación (Mermaid)

```mermaid
erDiagram
    roles ||--o{ users : "has"
    roles ||--o{ role_permission : "grants"
    permissions ||--o{ role_permission : "mapped_to"
    modules ||--o{ permissions : "contains"

    users ||--o{ teacher_assignments : "assigned"
    academic_years ||--o{ teacher_assignments : "scopes"
    grades ||--o{ sections : "has"
    grades ||--o{ teacher_assignments : "for"
    sections ||--o{ teacher_assignments : "for"
    subjects ||--o{ teacher_assignments : "for"
    teacher_assignments ||--o{ class_schedules : "scheduled_in"
    class_schedules ||--o{ schedule_exceptions : "adjusted_by"

    academic_years ||--o{ collaboration_groups : "scopes"
    grades ||--o{ collaboration_groups : "for"
    users ||--o{ collaboration_groups : "creates"
    collaboration_groups ||--o{ collaboration_group_members : "includes"
    users ||--o{ collaboration_group_members : "joins"

    collaboration_groups ||--o{ planning_cycles : "organizes"
    planning_cycles ||--o{ cycle_responsibilities : "tracks"
    subjects ||--o{ cycle_responsibilities : "covers"
    users ||--o{ cycle_responsibilities : "assigned_or_proposed"

    collaboration_groups ||--o{ shared_sessions : "owns"
    planning_cycles ||--o{ shared_sessions : "contextualizes"
    subjects ||--o{ shared_sessions : "categorizes"
    shared_sessions ||--o{ shared_session_versions : "versions"
    users ||--o{ shared_session_versions : "uploads"

    users ||--o{ personal_sessions : "owns_privately"
    shared_sessions ||--o{ personal_sessions : "referenced_by"
    shared_session_versions ||--o{ personal_sessions : "pinned_version"

    users ||--o{ weekly_plans : "plans"
    teacher_assignments ||--o{ weekly_plans : "for_assignment"
    class_schedules ||--o{ weekly_plans : "linked_block"
    shared_session_versions ||--o{ weekly_plans : "uses_shared_v"
    personal_sessions ||--o{ weekly_plans : "uses_personal"

    academic_years ||--o{ academic_events : "has"
    document_categories ||--o{ documents : "classifies"
    documents ||--o{ document_versions : "versions"
    users ||--o{ notifications : "receives"
    users ||--o{ audit_logs : "performs"
```

---

## 3. Catálogo de Tablas y Campos Clave (PostgreSQL)

### M1. Usuarios, Roles y Permisos
- **`roles`**: `id`, `slug` (UNIQUE: `admin`, `coordinator`, `teacher`), `name`, `description`, `is_system` (BOOLEAN, protege roles base contra eliminación), `created_at`, `updated_at`.
- **`modules`**: `id`, `slug` (UNIQUE: `users`, `roles`, `academic`, `schedules`, `collaboration`, `shared_sessions`, `personal_sessions`, `weekly_planning`, `calendar`, `documentation`, `notifications`, `dashboard`, `audit`), `name`, `display_order`.
- **`permissions`**: `id`, `module_id` (FK), `action` (`view`, `create`, `edit`, `delete`, `upload`, `download`, `manage`), `slug` (UNIQUE, ej. `shared_sessions.upload`), `description`.
- **`role_permission`**: `role_id` (FK), `permission_id` (FK), PK compuesta `(role_id, permission_id)`.
- **`users`**: `id`, `name`, `email` (UNIQUE), `password`, `role_id` (FK `roles`), `phone`, `specialty`, `is_active` (BOOLEAN), `last_login_at`, `created_at`, `updated_at`.
- **`personal_access_tokens`**: tabla estándar de Laravel Sanctum.

### M2. Estructura Académica y Horarios
- **`academic_years`**: `id`, `name` (ej. `2026`), `start_date`, `end_date`, `is_active` (BOOLEAN), `created_at`, `updated_at`.
- **`grades`**: `id`, `name` (ej. `5.º Primaria`), `level` (`Inicial`, `Primaria`, `Secundaria`), `order_index`.
- **`sections`**: `id`, `grade_id` (FK), `academic_year_id` (FK), `name` (ej. `A`, `B`, `C`), UNIQUE `(grade_id, academic_year_id, name)`.
- **`subjects`**: `id`, `code` (UNIQUE), `name` (ej. `Matemática`), `area_color` (hex token de categoría).
- **`teacher_assignments`**: `id`, `teacher_id` (FK `users`), `academic_year_id` (FK), `grade_id` (FK), `section_id` (FK), `subject_id` (FK), `is_active` (BOOLEAN), UNIQUE `(teacher_id, academic_year_id, section_id, subject_id)`.
- **`class_schedules`**: `id`, `teacher_assignment_id` (FK), `day_of_week` (SMALLINT 1..7 ISO-8601), `start_time` (TIME), `end_time` (TIME), `classroom` (VARCHAR), `valid_from` (DATE), `valid_to` (DATE NULL), `is_active` (BOOLEAN), `updated_by` (FK `users`), CHECK `end_time > start_time`.
- **`schedule_exceptions`**: `id`, `class_schedule_id` (FK), `original_date` (DATE), `exception_type` (`rescheduled` | `cancelled` | `extra`), `new_date` (DATE NULL), `new_start_time` (TIME NULL), `new_end_time` (TIME NULL), `new_classroom` (VARCHAR NULL), `reason` (TEXT), `created_by` (FK `users`).

### M3. Colaboración Docente
- **`collaboration_groups`**: `id`, `name`, `description`, `academic_year_id` (FK), `grade_id` (FK), `created_by` (FK `users`), `is_active` (BOOLEAN), `created_at`, `updated_at`.
- **`collaboration_group_members`**: `id`, `group_id` (FK), `user_id` (FK), `group_role` (`coordinator_peer` | `member`), `joined_at`, UNIQUE `(group_id, user_id)`. *(Validación de negocio en backend: `user_id` debe tener al menos un `teacher_assignment` activo para el `grade_id` y `academic_year_id` del grupo).*
- **`planning_cycles`**: `id`, `group_id` (FK), `title`, `cycle_type` (`weekly` | `unit` | `period` | `custom`), `start_date`, `end_date`, `description`, `status` (`draft` | `active` | `closed`), `created_by` (FK), CHECK `end_date >= start_date`.
- **`cycle_responsibilities`**: `id`, `planning_cycle_id` (FK), `subject_id` (FK), `title`, `description`, `proposed_by` (FK `users`), `assigned_to` (FK `users`), `due_date` (DATE), `status` (`proposed` | `accepted` | `rejected` | `in_progress` | `completed`), `response_note` (TEXT NULL), `responded_at` (TIMESTAMP NULL), `completed_at` (TIMESTAMP NULL).

### M4. Banco de Sesiones Compartidas
- **`shared_sessions`**: `id`, `group_id` (FK), `planning_cycle_id` (FK NULL), `grade_id` (FK), `subject_id` (FK), `author_id` (FK `users`), `title`, `unit_name`, `description`, `current_version_number` (INT DEFAULT 1), `created_at`, `updated_at`.
- **`shared_session_versions`**: `id`, `shared_session_id` (FK `ON DELETE CASCADE`), `version_number` (INT), `uploaded_by` (FK `users`), `original_filename`, `mime_type`, `original_size_bytes` (BIGINT, CHECK `<= 20971520`), `compressed_size_bytes` (BIGINT), `compression_algo` (`gzip`), `storage_path` (VARCHAR), `sha256_checksum` (CHAR(64)), `change_note` (TEXT NULL), `created_at`, UNIQUE `(shared_session_id, version_number)`.

### M5. Mis Sesiones (Privado)
- **`personal_sessions`**: `id`, `user_id` (FK `users`), `source_type` (`uploaded` | `shared_ref`), `title`, `subject_id` (FK NULL), `grade_id` (FK NULL), `unit_name` (VARCHAR NULL), `personal_notes` (TEXT NULL), `shared_session_id` (FK NULL `ON DELETE SET NULL`), `shared_session_version_id` (FK NULL `ON DELETE RESTRICT`), `original_filename` (VARCHAR NULL), `mime_type` (VARCHAR NULL), `original_size_bytes` (BIGINT NULL), `compressed_size_bytes` (BIGINT NULL), `compression_algo` (VARCHAR NULL), `storage_path` (VARCHAR NULL), `sha256_checksum` (CHAR(64) NULL), `usage_count` (INT DEFAULT 0), `last_used_at` (TIMESTAMP NULL), `created_at`, `updated_at`.
  - *Nota:* Cuando `source_type = 'shared_ref'`, `storage_path` es `NULL` (sin duplicación física). Cuando `source_type = 'uploaded'`, reemplazo simple actualiza el archivo del registro y elimina el blob anterior.

### M6. Mi Planificación Semanal
- **`weekly_plans`**: `id`, `user_id` (FK `users`), `teacher_assignment_id` (FK), `class_schedule_id` (FK NULL), `class_date` (DATE), `start_time` (TIME), `end_time` (TIME), `source_origin` (`shared` | `personal`), `shared_session_version_id` (FK NULL `ON DELETE RESTRICT`), `personal_session_id` (FK NULL `ON DELETE SET NULL`), `document_title_snapshot` (VARCHAR), `status` (`planned` | `taught` | `rescheduled` | `cancelled`), `notes` (TEXT NULL), `created_at`, `updated_at`.

### M7. Calendario Académico
- **`academic_events`**: `id`, `academic_year_id` (FK), `title`, `description`, `event_type` (`institutional` | `holiday` | `deadline` | `meeting` | `exam`), `start_datetime` (TIMESTAMP), `end_datetime` (TIMESTAMP), `all_day` (BOOLEAN), `created_by` (FK `users`), `created_at`, `updated_at`.

### M8. Documentación Transversal
- **`document_categories`**: `id`, `slug` (UNIQUE), `name`, `description`.
- **`documents`**: `id`, `category_id` (FK), `scope` (`personal` | `group` | `institutional`), `owner_id` (FK `users`), `group_id` (FK NULL), `title`, `description`, `current_version_number` (INT DEFAULT 1), `created_at`, `updated_at`.
- **`document_versions`**: `id`, `document_id` (FK `ON DELETE CASCADE`), `version_number` (INT), `uploaded_by` (FK `users`), `original_filename`, `mime_type`, `original_size_bytes` (BIGINT CHECK `<= 20971520`), `compressed_size_bytes`, `compression_algo`, `storage_path`, `sha256_checksum`, `change_note`, `created_at`, UNIQUE `(document_id, version_number)`.

### M9. Tareas y Notificaciones + Auditoría
- **`notifications`**: `id`, `user_id` (FK `users`), `type` (VARCHAR), `title`, `body`, `action_url` (VARCHAR NULL), `reference_type` (VARCHAR NULL), `reference_id` (BIGINT NULL), `read_at` (TIMESTAMP NULL), `created_at`.
- **`audit_logs`**: `id`, `user_id` (FK NULL), `action` (VARCHAR), `module` (VARCHAR), `entity_type` (VARCHAR NULL), `entity_id` (BIGINT NULL), `metadata` (JSONB), `ip_address` (INET / VARCHAR), `user_agent` (TEXT), `created_at`.

---

## 4. Índices Críticos de Rendimiento

- `idx_teacher_assignments_lookup`: `(teacher_id, academic_year_id, grade_id, is_active)`
- `idx_class_schedules_assignment_day`: `(teacher_assignment_id, day_of_week, is_active)`
- `idx_shared_sessions_group_subject`: `(group_id, subject_id, planning_cycle_id)`
- `idx_personal_sessions_owner`: `(user_id, source_type, updated_at DESC)`
- `idx_weekly_plans_user_date`: `(user_id, class_date, start_time)`
- `idx_notifications_user_unread`: `(user_id, read_at, created_at DESC)`
- `idx_audit_logs_module_created`: `(module, created_at DESC)`
