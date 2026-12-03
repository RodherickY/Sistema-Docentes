<?php

namespace Database\Seeders;

use App\Models\AcademicEvent;
use App\Models\AcademicYear;
use App\Models\AuditLog;
use App\Models\ClassSchedule;
use App\Models\CollaborationGroup;
use App\Models\CollaborationGroupMember;
use App\Models\CycleResponsibility;
use App\Models\Document;
use App\Models\DocumentCategory;
use App\Models\DocumentVersion;
use App\Models\Grade;
use App\Models\Module;
use App\Models\NotificationItem;
use App\Models\Permission;
use App\Models\PersonalSession;
use App\Models\PlanningCycle;
use App\Models\Role;
use App\Models\Section;
use App\Models\SharedSession;
use App\Models\SharedSessionVersion;
use App\Models\Subject;
use App\Models\TeacherAssignment;
use App\Models\User;
use App\Models\WeeklyPlan;
use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        if (Role::count() > 0) {
            return;
        }

        // 1. Base Protected Roles (M1)
        $adminRole = Role::create([
            'slug' => 'admin',
            'name' => 'Administrador',
            'description' => 'Control total de usuarios, matriz RBAC, estructura académica, horarios y grupos.',
            'is_system' => true,
        ]);
        $coordRole = Role::create([
            'slug' => 'coordinator',
            'name' => 'Coordinador académico',
            'description' => 'Visibilidad global de solo lectura sobre grupos, ciclos, sesiones compartidas y avances.',
            'is_system' => true,
        ]);
        $teacherRole = Role::create([
            'slug' => 'teacher',
            'name' => 'Profesor',
            'description' => 'Colaboración por grado, banco de sesiones, espacio personal privado y planificación semanal.',
            'is_system' => true,
        ]);

        // 2. Modules & Granular Permissions (CU-02B)
        $catalog = [
            ['slug' => 'dashboard', 'name' => 'Dashboard', 'actions' => ['view']],
            ['slug' => 'users', 'name' => 'Usuarios', 'actions' => ['view', 'create', 'edit', 'delete']],
            ['slug' => 'roles', 'name' => 'Roles y Permisos', 'actions' => ['view', 'manage']],
            ['slug' => 'academic', 'name' => 'Estructura Académica', 'actions' => ['view', 'create', 'edit', 'delete']],
            ['slug' => 'schedules', 'name' => 'Horarios', 'actions' => ['view', 'create', 'edit', 'delete']],
            ['slug' => 'collaboration', 'name' => 'Colaboración Docente', 'actions' => ['view', 'create', 'edit', 'delete']],
            ['slug' => 'shared_sessions', 'name' => 'Banco de Sesiones Compartidas', 'actions' => ['view', 'upload', 'download']],
            ['slug' => 'personal_sessions', 'name' => 'Mis Sesiones (Privado)', 'actions' => ['view', 'upload', 'edit', 'delete', 'download']],
            ['slug' => 'weekly_planning', 'name' => 'Mi Planificación Semanal', 'actions' => ['view', 'create', 'edit', 'delete']],
            ['slug' => 'calendar', 'name' => 'Calendario Académico', 'actions' => ['view', 'create']],
            ['slug' => 'documentation', 'name' => 'Documentación Transversal', 'actions' => ['view', 'upload', 'download']],
            ['slug' => 'notifications', 'name' => 'Tareas y Notificaciones', 'actions' => ['view', 'manage']],
            ['slug' => 'audit', 'name' => 'Auditoría', 'actions' => ['view']],
        ];

        $allPermIds = [];
        $coordPermIds = [];
        $teacherPermIds = [];

        foreach ($catalog as $idx => $modDef) {
            $mod = Module::create([
                'slug' => $modDef['slug'],
                'name' => $modDef['name'],
                'display_order' => $idx + 1,
            ]);

            foreach ($modDef['actions'] as $action) {
                $slug = "{$modDef['slug']}.{$action}";
                $perm = Permission::create([
                    'module_id' => $mod->id,
                    'action' => $action,
                    'slug' => $slug,
                    'description' => "{$modDef['name']}: {$action}",
                ]);
                $allPermIds[] = $perm->id;

                // Coordinator: global read-only + calendar/institutional docs
                if (
                    in_array($action, ['view', 'download'], true) && $modDef['slug'] !== 'personal_sessions'
                    || in_array($slug, ['calendar.create', 'documentation.upload', 'notifications.manage'], true)
                ) {
                    $coordPermIds[] = $perm->id;
                }

                // Teacher permissions
                if (in_array($modDef['slug'], [
                    'dashboard', 'academic', 'schedules', 'collaboration',
                    'shared_sessions', 'personal_sessions', 'weekly_planning',
                    'documentation', 'notifications',
                ], true) && !($modDef['slug'] === 'academic' && $action !== 'view')
                    && !($modDef['slug'] === 'schedules' && $action !== 'view')
                ) {
                    $teacherPermIds[] = $perm->id;
                } elseif ($slug === 'calendar.view') {
                    $teacherPermIds[] = $perm->id;
                }
            }
        }

        $adminRole->permissions()->sync($allPermIds);
        $coordRole->permissions()->sync($coordPermIds);
        $teacherRole->permissions()->sync($teacherPermIds);

        // 3. Users
        $admin = User::create([
            'name' => 'Elena Vargas (Admin)',
            'email' => 'admin@siged.local',
            'password' => 'Siged2026!',
            'role_id' => $adminRole->id,
            'specialty' => 'Dirección Académica TI',
        ]);
        $coord = User::create([
            'name' => 'Roberto Silva (Coordinador)',
            'email' => 'coordinador@siged.local',
            'password' => 'Siged2026!',
            'role_id' => $coordRole->id,
            'specialty' => 'Coordinación Primaria',
        ]);
        $carlos = User::create([
            'name' => 'Carlos Mendoza',
            'email' => 'carlos.mendoza@siged.local',
            'password' => 'Siged2026!',
            'role_id' => $teacherRole->id,
            'specialty' => 'Matemática 5.º Primaria',
        ]);
        $lucia = User::create([
            'name' => 'Lucía Paredes',
            'email' => 'lucia.paredes@siged.local',
            'password' => 'Siged2026!',
            'role_id' => $teacherRole->id,
            'specialty' => 'Comunicación 5.º Primaria',
        ]);
        $marco = User::create([
            'name' => 'Marco Quispe',
            'email' => 'marco.quispe@siged.local',
            'password' => 'Siged2026!',
            'role_id' => $teacherRole->id,
            'specialty' => 'Ciencia y Tecnología 5.º Primaria',
        ]);

        // 4. Academic Structure (M2)
        $year2026 = AcademicYear::create([
            'name' => '2026',
            'start_date' => '2026-03-01',
            'end_date' => '2026-12-20',
            'is_active' => true,
        ]);

        $grade5 = Grade::create(['name' => '5.º Primaria', 'level' => 'Primaria', 'order_index' => 5]);
        $grade6 = Grade::create(['name' => '6.º Primaria', 'level' => 'Primaria', 'order_index' => 6]);

        $sections5 = [];
        foreach (['A', 'B', 'C', 'D', 'E'] as $letter) {
            $sections5[$letter] = Section::create([
                'grade_id' => $grade5->id,
                'academic_year_id' => $year2026->id,
                'name' => $letter,
            ]);
        }
        Section::create(['grade_id' => $grade6->id, 'academic_year_id' => $year2026->id, 'name' => 'A']);

        $math = Subject::create(['code' => 'MAT', 'name' => 'Matemática', 'area_color' => '#6366F1']);
        $comm = Subject::create(['code' => 'COM', 'name' => 'Comunicación', 'area_color' => '#059669']);
        $sci = Subject::create(['code' => 'CYT', 'name' => 'Ciencia y Tecnología', 'area_color' => '#D97706']);
        $soc = Subject::create(['code' => 'PS', 'name' => 'Personal Social', 'area_color' => '#0284C7']);

        // Assignments across 5.º A-E
        $aCarlosA = TeacherAssignment::create([
            'teacher_id' => $carlos->id, 'academic_year_id' => $year2026->id,
            'grade_id' => $grade5->id, 'section_id' => $sections5['A']->id, 'subject_id' => $math->id,
        ]);
        $aCarlosB = TeacherAssignment::create([
            'teacher_id' => $carlos->id, 'academic_year_id' => $year2026->id,
            'grade_id' => $grade5->id, 'section_id' => $sections5['B']->id, 'subject_id' => $math->id,
        ]);
        $aLuciaC = TeacherAssignment::create([
            'teacher_id' => $lucia->id, 'academic_year_id' => $year2026->id,
            'grade_id' => $grade5->id, 'section_id' => $sections5['C']->id, 'subject_id' => $comm->id,
        ]);
        $aMarcoE = TeacherAssignment::create([
            'teacher_id' => $marco->id, 'academic_year_id' => $year2026->id,
            'grade_id' => $grade5->id, 'section_id' => $sections5['E']->id, 'subject_id' => $sci->id,
        ]);

        // Schedules
        $schedCarlosMon = ClassSchedule::create([
            'teacher_assignment_id' => $aCarlosA->id, 'day_of_week' => 1,
            'start_time' => '08:00', 'end_time' => '09:30', 'classroom' => 'Aula 501-A',
            'valid_from' => '2026-03-01', 'valid_to' => '2026-12-20', 'updated_by' => $admin->id,
        ]);
        ClassSchedule::create([
            'teacher_assignment_id' => $aCarlosB->id, 'day_of_week' => 2,
            'start_time' => '09:45', 'end_time' => '11:15', 'classroom' => 'Aula 501-B',
            'valid_from' => '2026-03-01', 'valid_to' => '2026-12-20', 'updated_by' => $admin->id,
        ]);
        ClassSchedule::create([
            'teacher_assignment_id' => $aCarlosA->id, 'day_of_week' => 4,
            'start_time' => '08:00', 'end_time' => '09:30', 'classroom' => 'Aula 501-A',
            'valid_from' => '2026-03-01', 'valid_to' => '2026-12-20', 'updated_by' => $admin->id,
        ]);
        ClassSchedule::create([
            'teacher_assignment_id' => $aLuciaC->id, 'day_of_week' => 1,
            'start_time' => '10:00', 'end_time' => '11:30', 'classroom' => 'Aula 501-C',
            'valid_from' => '2026-03-01', 'valid_to' => '2026-12-20', 'updated_by' => $admin->id,
        ]);
        ClassSchedule::create([
            'teacher_assignment_id' => $aMarcoE->id, 'day_of_week' => 3,
            'start_time' => '08:00', 'end_time' => '09:30', 'classroom' => 'Lab Ciencias',
            'valid_from' => '2026-03-01', 'valid_to' => '2026-12-20', 'updated_by' => $admin->id,
        ]);

        // 5. Collaboration Group + Cycle + Responsibilities (M3)
        $group5 = CollaborationGroup::create([
            'name' => 'Equipo Docentes 5.º Primaria (A–E)',
            'description' => 'Acuerdo colaborativo para distribuir sesiones base por área curricular y compartir versiones.',
            'academic_year_id' => $year2026->id,
            'grade_id' => $grade5->id,
            'created_by' => $carlos->id,
        ]);

        CollaborationGroupMember::create(['group_id' => $group5->id, 'user_id' => $carlos->id, 'group_role' => 'coordinator_peer']);
        CollaborationGroupMember::create(['group_id' => $group5->id, 'user_id' => $lucia->id, 'group_role' => 'member']);
        CollaborationGroupMember::create(['group_id' => $group5->id, 'user_id' => $marco->id, 'group_role' => 'member']);

        $cycle = PlanningCycle::create([
            'group_id' => $group5->id,
            'title' => 'Unidad 4 — Cierre del Año Escolar',
            'cycle_type' => 'unit',
            'start_date' => Carbon::now()->startOfWeek()->toDateString(),
            'end_date' => Carbon::now()->startOfWeek()->addDays(19)->toDateString(),
            'description' => 'Elaboración distribuida de sesiones finales de Matemática, Comunicación y Ciencia.',
            'status' => 'active',
            'created_by' => $carlos->id,
        ]);

        CycleResponsibility::create([
            'planning_cycle_id' => $cycle->id,
            'subject_id' => $math->id,
            'title' => 'Sesión: Fracciones equivalentes y problemas',
            'proposed_by' => $carlos->id,
            'assigned_to' => $carlos->id,
            'due_date' => Carbon::now()->addDays(3)->toDateString(),
            'status' => 'completed',
            'responded_at' => now(),
            'completed_at' => now(),
        ]);

        CycleResponsibility::create([
            'planning_cycle_id' => $cycle->id,
            'subject_id' => $comm->id,
            'title' => 'Sesión: Comprensión lectora de textos argumentativos',
            'proposed_by' => $carlos->id,
            'assigned_to' => $lucia->id,
            'due_date' => Carbon::now()->addDays(5)->toDateString(),
            'status' => 'proposed',
        ]);

        CycleResponsibility::create([
            'planning_cycle_id' => $cycle->id,
            'subject_id' => $sci->id,
            'title' => 'Sesión: Ecosistemas y cadenas tróficas',
            'proposed_by' => $carlos->id,
            'assigned_to' => $marco->id,
            'due_date' => Carbon::now()->addDays(6)->toDateString(),
            'status' => 'accepted',
            'responded_at' => now(),
        ]);

        // 6. Real Sample PDF files stored compressed in private vault (M4 + M5 + M8)
        $samplePdf1 = $this->storeSeedPdf('shared_sessions', 'Sesion_Fracciones_5to_v1.pdf', 'SIGED - Sesion de Aprendizaje: Fracciones Equivalentes (5to Primaria)');
        $sharedSess = SharedSession::create([
            'group_id' => $group5->id,
            'planning_cycle_id' => $cycle->id,
            'grade_id' => $grade5->id,
            'subject_id' => $math->id,
            'author_id' => $carlos->id,
            'title' => 'Fracciones equivalentes y problemas contextualizados',
            'unit_name' => 'Unidad 4',
            'description' => 'Sesión base para las secciones 5.º A–E con ejercicios graduados.',
            'current_version_number' => 1,
        ]);
        $sharedV1 = SharedSessionVersion::create([
            'shared_session_id' => $sharedSess->id,
            'version_number' => 1,
            'uploaded_by' => $carlos->id,
            'original_filename' => $samplePdf1['original_filename'],
            'mime_type' => $samplePdf1['mime_type'],
            'original_size_bytes' => $samplePdf1['original_size_bytes'],
            'compressed_size_bytes' => $samplePdf1['compressed_size_bytes'],
            'compression_algo' => 'gzip',
            'storage_path' => $samplePdf1['storage_path'],
            'sha256_checksum' => $samplePdf1['sha256_checksum'],
            'change_note' => 'Versión inicial consensuada por el equipo de 5.º',
        ]);

        // Personal Session: 1 shared ref (no file duplication) + 1 private uploaded file
        PersonalSession::create([
            'user_id' => $carlos->id,
            'source_type' => 'shared_ref',
            'title' => 'Fracciones equivalentes (Ref. Banco)',
            'subject_id' => $math->id,
            'grade_id' => $grade5->id,
            'unit_name' => 'Unidad 4',
            'personal_notes' => 'Agregar 2 retos extra para 5.º A.',
            'shared_session_id' => $sharedSess->id,
            'shared_session_version_id' => $sharedV1->id,
            'usage_count' => 1,
            'last_used_at' => now(),
        ]);

        $privatePdf = $this->storeSeedPdf('personal_sessions', 'Guia_Privada_Carlos_5A.pdf', 'SIGED - Guia Privada de Ejercicios Carlos Mendoza');
        PersonalSession::create([
            'user_id' => $carlos->id,
            'source_type' => 'uploaded',
            'title' => 'Ficha de refuerzo privado 5.º A',
            'subject_id' => $math->id,
            'grade_id' => $grade5->id,
            'unit_name' => 'Unidad 4',
            'personal_notes' => 'Material privado solo para mi sección A.',
            'original_filename' => $privatePdf['original_filename'],
            'mime_type' => $privatePdf['mime_type'],
            'original_size_bytes' => $privatePdf['original_size_bytes'],
            'compressed_size_bytes' => $privatePdf['compressed_size_bytes'],
            'compression_algo' => 'gzip',
            'storage_path' => $privatePdf['storage_path'],
            'sha256_checksum' => $privatePdf['sha256_checksum'],
        ]);

        // 7. Weekly Plan linking Monday of current week to SharedSession v1 (M6)
        $mondayDate = Carbon::now()->startOfWeek(Carbon::MONDAY)->toDateString();
        WeeklyPlan::create([
            'user_id' => $carlos->id,
            'teacher_assignment_id' => $aCarlosA->id,
            'class_schedule_id' => $schedCarlosMon->id,
            'class_date' => $mondayDate,
            'start_time' => '08:00',
            'end_time' => '09:30',
            'source_origin' => 'shared',
            'shared_session_version_id' => $sharedV1->id,
            'document_title_snapshot' => "{$sharedSess->title} (v1)",
            'status' => 'planned',
            'notes' => 'Vinculada al bloque de 5.º A.',
        ]);

        // 8. Institutional Events (M7)
        AcademicEvent::create([
            'academic_year_id' => $year2026->id,
            'title' => 'Jornada de Reflexión Pedagógica',
            'description' => 'Reunión general de docentes y coordinación académica.',
            'event_type' => 'meeting',
            'start_datetime' => Carbon::now()->addDays(4)->setTime(14, 0),
            'end_datetime' => Carbon::now()->addDays(4)->setTime(16, 30),
            'all_day' => false,
            'created_by' => $coord->id,
        ]);
        AcademicEvent::create([
            'academic_year_id' => $year2026->id,
            'title' => 'Cierre de Notas Unidad 4',
            'description' => 'Fecha límite institucional.',
            'event_type' => 'deadline',
            'start_datetime' => Carbon::now()->addDays(12)->startOfDay(),
            'end_datetime' => Carbon::now()->addDays(12)->endOfDay(),
            'all_day' => true,
            'created_by' => $admin->id,
        ]);

        // 9. Transversal Documentation (M8)
        $catInst = DocumentCategory::create(['slug' => 'normativa', 'name' => 'Normativa y Reglamentos']);
        DocumentCategory::create(['slug' => 'rubricas', 'name' => 'Rúbricas e Instrumentos']);
        DocumentCategory::create(['slug' => 'actas', 'name' => 'Actas de Reunión']);

        $instPdf = $this->storeSeedPdf('documents_institutional', 'Lineamientos_Academicos_2026.pdf', 'SIGED - Lineamientos Academicos Institucionales 2026');
        $instDoc = Document::create([
            'category_id' => $catInst->id,
            'scope' => 'institutional',
            'owner_id' => $coord->id,
            'title' => 'Lineamientos de Planificación Curricular 2026',
            'description' => 'Documento oficial de la institución para todo el cuerpo docente.',
            'current_version_number' => 1,
        ]);
        DocumentVersion::create([
            'document_id' => $instDoc->id,
            'version_number' => 1,
            'uploaded_by' => $coord->id,
            'original_filename' => $instPdf['original_filename'],
            'mime_type' => $instPdf['mime_type'],
            'original_size_bytes' => $instPdf['original_size_bytes'],
            'compressed_size_bytes' => $instPdf['compressed_size_bytes'],
            'compression_algo' => 'gzip',
            'storage_path' => $instPdf['storage_path'],
            'sha256_checksum' => $instPdf['sha256_checksum'],
            'change_note' => 'Publicación oficial 2026',
        ]);

        // 10. Notifications & Audit Seed (M9 / M10)
        NotificationItem::create([
            'user_id' => $lucia->id,
            'type' => 'responsibility_proposed',
            'title' => 'Nueva responsabilidad propuesta',
            'body' => 'Carlos Mendoza te propuso elaborar la sesión de Comunicación para Unidad 4.',
            'action_url' => '/notifications',
        ]);
        NotificationItem::create([
            'user_id' => $carlos->id,
            'type' => 'welcome',
            'title' => 'Bienvenido a SIGED 2026',
            'body' => 'Tu horario de 5.º A/B y el grupo de colaboración están listos.',
            'action_url' => '/weekly-planning',
        ]);

        AuditLog::create([
            'user_id' => $admin->id,
            'action' => 'system.seeded',
            'module' => 'users',
            'entity_type' => 'AcademicYear',
            'entity_id' => $year2026->id,
            'metadata' => ['note' => 'Inicialización del entorno MVP SIGED'],
        ]);
    }

    private function storeSeedPdf(string $scope, string $filename, string $textLine): array
    {
        $safeText = str_replace(['\\', '(', ')'], ['\\\\', '\\(', '\\)'], $textLine);
        $stream = "BT /F1 14 Tf 50 720 Td ({$safeText}) Tj ET\n";
        $objects = [
            '<< /Type /Catalog /Pages 2 0 R >>',
            '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
            '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
            "<< /Length ".strlen($stream)." >>\nstream\n{$stream}endstream",
            '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
        ];

        $pdfContent = "%PDF-1.4\n";
        $offsets = [];
        foreach ($objects as $index => $body) {
            $offsets[] = strlen($pdfContent);
            $pdfContent .= ($index + 1)." 0 obj\n{$body}\nendobj\n";
        }
        $xrefOffset = strlen($pdfContent);
        $pdfContent .= "xref\n0 6\n0000000000 65535 f \n";
        foreach ($offsets as $offset) {
            $pdfContent .= sprintf("%010d 00000 n \n", $offset);
        }
        $pdfContent .= "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n{$xrefOffset}\n%%EOF\n";

        $compressed = gzencode($pdfContent, 6);
        $relPath = sprintf('vault/%s/%s/%s.bin.gz', $scope, now()->format('Y/m'), Str::uuid()->toString());
        $fullPath = storage_path('app/private/' . $relPath);
        if (!is_dir(dirname($fullPath))) {
            mkdir(dirname($fullPath), 0775, true);
        }
        file_put_contents($fullPath, $compressed);

        return [
            'original_filename' => $filename,
            'mime_type' => 'application/pdf',
            'original_size_bytes' => strlen($pdfContent),
            'compressed_size_bytes' => strlen($compressed),
            'storage_path' => $relPath,
            'sha256_checksum' => hash('sha256', $pdfContent),
        ];
    }
}
