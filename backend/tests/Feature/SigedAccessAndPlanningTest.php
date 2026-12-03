<?php

namespace Tests\Feature;

use App\Models\AcademicYear;
use App\Models\ClassSchedule;
use App\Models\CollaborationGroup;
use App\Models\CollaborationGroupMember;
use App\Models\Document;
use App\Models\DocumentCategory;
use App\Models\DocumentVersion;
use App\Models\Grade;
use App\Models\Module;
use App\Models\Permission;
use App\Models\PersonalSession;
use App\Models\Role;
use App\Models\Section;
use App\Models\SharedSessionVersion;
use App\Models\Subject;
use App\Models\TeacherAssignment;
use App\Models\User;
use App\Models\WeeklyPlan;
use App\Services\FileStorageService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;
use ZipArchive;

class SigedAccessAndPlanningTest extends TestCase
{
    use RefreshDatabase;

    public function test_role_permission_changes_and_inactive_accounts_are_enforced(): void
    {
        $role = Role::create(['slug' => 'teacher', 'name' => 'Profesor', 'is_system' => true]);
        $user = $this->user($role, 'profesor@example.test');
        Sanctum::actingAs($user);

        $this->getJson('/api/v1/users')->assertForbidden();

        $role->permissions()->attach($this->permission('users.view')->id);
        $this->getJson('/api/v1/users')->assertOk();

        $user->update(['is_active' => false]);
        $this->getJson('/api/v1/users')->assertUnauthorized();
    }

    public function test_private_session_is_invisible_and_cannot_be_downloaded_by_another_user(): void
    {
        $role = Role::create(['slug' => 'teacher', 'name' => 'Profesor', 'is_system' => true]);
        $role->permissions()->attach([
            $this->permission('personal_sessions.view')->id,
            $this->permission('personal_sessions.download')->id,
        ]);
        $owner = $this->user($role, 'duena@example.test');
        $other = $this->user($role, 'otro@example.test');
        $private = PersonalSession::create([
            'user_id' => $owner->id,
            'source_type' => 'uploaded',
            'title' => 'Archivo privado',
            'original_filename' => 'privado.pdf',
            'mime_type' => 'application/pdf',
            'storage_path' => 'vault/test/private.bin.gz',
        ]);

        Sanctum::actingAs($other);
        $this->getJson('/api/v1/personal-sessions')->assertOk()->assertJsonCount(0, 'sessions');
        $this->getJson("/api/v1/personal-sessions/{$private->id}/download")->assertForbidden();
    }

    public function test_even_admin_cannot_list_or_download_another_users_personal_document(): void
    {
        $teacherRole = Role::create(['slug' => 'teacher', 'name' => 'Profesor', 'is_system' => true]);
        $adminRole = Role::create(['slug' => 'admin', 'name' => 'Administrador', 'is_system' => true]);
        $owner = $this->user($teacherRole, 'documento@example.test');
        $admin = $this->user($adminRole, 'admin@example.test');
        $category = DocumentCategory::create(['slug' => 'rubricas', 'name' => 'Rúbricas']);
        $document = Document::create([
            'category_id' => $category->id,
            'scope' => 'personal',
            'owner_id' => $owner->id,
            'title' => 'Rúbrica privada',
            'current_version_number' => 1,
        ]);
        $version = DocumentVersion::create([
            'document_id' => $document->id,
            'version_number' => 1,
            'uploaded_by' => $owner->id,
            'original_filename' => 'rubrica.pdf',
            'mime_type' => 'application/pdf',
            'original_size_bytes' => 10,
            'compressed_size_bytes' => 10,
            'compression_algo' => 'gzip',
            'storage_path' => 'vault/test/rubrica.bin.gz',
            'sha256_checksum' => str_repeat('0', 64),
        ]);

        Sanctum::actingAs($admin);
        $this->getJson('/api/v1/documents')->assertOk()->assertJsonCount(0, 'documents');
        $this->getJson("/api/v1/documents/versions/{$version->id}/download")->assertForbidden();
    }

    public function test_personal_pdf_round_trip_preserves_original_bytes(): void
    {
        $role = Role::create(['slug' => 'teacher', 'name' => 'Profesor', 'is_system' => true]);
        $role->permissions()->attach([
            $this->permission('personal_sessions.upload')->id,
            $this->permission('personal_sessions.download')->id,
            $this->permission('personal_sessions.delete')->id,
        ]);
        Sanctum::actingAs($this->user($role, 'archivo@example.test'));

        $bytes = "%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n";
        $upload = $this->post('/api/v1/personal-sessions', [
            'source_type' => 'uploaded',
            'title' => 'Sesión de prueba',
            'file' => UploadedFile::fake()->createWithContent('sesion.pdf', $bytes),
        ], ['Accept' => 'application/json'])->assertCreated();

        $id = $upload->json('session.id');
        $path = storage_path('app/private/'.PersonalSession::findOrFail($id)->storage_path);
        $this->assertFileExists($path);
        $this->assertSame($bytes, $this->get("/api/v1/personal-sessions/{$id}/download")->streamedContent());

        $this->deleteJson("/api/v1/personal-sessions/{$id}")->assertOk();
        $this->assertFileDoesNotExist($path);
    }

    public function test_docx_upload_requires_word_contents_inside_the_zip(): void
    {
        $role = Role::create(['slug' => 'teacher', 'name' => 'Profesor', 'is_system' => true]);
        $role->permissions()->attach([
            $this->permission('personal_sessions.upload')->id,
            $this->permission('personal_sessions.download')->id,
            $this->permission('personal_sessions.delete')->id,
        ]);
        Sanctum::actingAs($this->user($role, 'word@example.test'));

        $validPath = tempnam(sys_get_temp_dir(), 'siged-word-');
        $invalidPath = tempnam(sys_get_temp_dir(), 'siged-zip-');
        $storedPath = null;
        try {
            $zip = new ZipArchive();
            $zip->open($validPath, ZipArchive::OVERWRITE);
            $zip->addFromString('[Content_Types].xml', '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
            $zip->addFromString('_rels/.rels', '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
            $zip->addFromString('word/document.xml', '<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Sesión</w:t></w:r></w:p></w:body></w:document>');
            $zip->close();

            $zip->open($invalidPath, ZipArchive::OVERWRITE);
            $zip->addFromString('random.txt', 'Este archivo no es Word.');
            $zip->close();

            $this->post('/api/v1/personal-sessions', [
                'source_type' => 'uploaded', 'title' => 'ZIP disfrazado',
                'file' => new UploadedFile($invalidPath, 'falso.docx', null, null, true),
            ], ['Accept' => 'application/json'])->assertUnprocessable()->assertJsonValidationErrors('file');

            $created = $this->post('/api/v1/personal-sessions', [
                'source_type' => 'uploaded', 'title' => 'Documento Word',
                'file' => new UploadedFile($validPath, 'sesion.docx', null, null, true),
            ], ['Accept' => 'application/json'])->assertCreated();
            $id = $created->json('session.id');
            $storedPath = PersonalSession::findOrFail($id)->storage_path;
            $this->assertSame(
                file_get_contents($validPath),
                $this->get("/api/v1/personal-sessions/{$id}/download")->streamedContent()
            );
            $this->deleteJson("/api/v1/personal-sessions/{$id}")->assertOk();
        } finally {
            @unlink($validPath);
            @unlink($invalidPath);
            app(FileStorageService::class)->deleteQuietly($storedPath);
        }
    }

    public function test_weekly_plan_must_match_an_active_class_and_cannot_be_duplicated(): void
    {
        $role = Role::create(['slug' => 'teacher', 'name' => 'Profesor', 'is_system' => true]);
        $role->permissions()->attach($this->permission('weekly_planning.create')->id);
        $teacher = $this->user($role, 'planificador@example.test');
        $year = AcademicYear::create([
            'name' => '2026', 'start_date' => '2026-03-01', 'end_date' => '2026-12-20',
        ]);
        $grade = Grade::create(['name' => '5.º', 'level' => 'Primaria']);
        $section = Section::create([
            'grade_id' => $grade->id, 'academic_year_id' => $year->id, 'name' => 'A',
        ]);
        $subject = Subject::create(['code' => 'MAT', 'name' => 'Matemática']);
        $assignment = TeacherAssignment::create([
            'teacher_id' => $teacher->id,
            'academic_year_id' => $year->id,
            'grade_id' => $grade->id,
            'section_id' => $section->id,
            'subject_id' => $subject->id,
            'is_active' => true,
        ]);
        $schedule = ClassSchedule::create([
            'teacher_assignment_id' => $assignment->id,
            'day_of_week' => 1,
            'start_time' => '08:00',
            'end_time' => '09:30',
            'valid_from' => '2026-03-01',
            'valid_to' => '2026-12-20',
            'is_active' => true,
        ]);
        $personal = PersonalSession::create([
            'user_id' => $teacher->id, 'source_type' => 'uploaded', 'title' => 'Ficha propia',
        ]);
        $payload = [
            'teacher_assignment_id' => $assignment->id,
            'class_schedule_id' => $schedule->id,
            'class_date' => '2026-12-07',
            'start_time' => '08:00',
            'end_time' => '09:30',
            'source_origin' => 'personal',
            'personal_session_id' => $personal->id,
        ];
        Sanctum::actingAs($teacher);

        $this->postJson('/api/v1/weekly-plans', array_replace($payload, ['class_date' => '2026-12-08']))
            ->assertUnprocessable();
        $this->postJson('/api/v1/weekly-plans', array_replace($payload, ['start_time' => '10:00']))
            ->assertUnprocessable();
        $this->postJson('/api/v1/weekly-plans', $payload)->assertCreated();
        $this->postJson('/api/v1/weekly-plans', $payload)->assertStatus(409);

        $coordinatorRole = Role::create([
            'slug' => 'coordinator', 'name' => 'Coordinador académico', 'is_system' => true,
        ]);
        $coordinatorRole->permissions()->attach([
            $this->permission('schedules.view')->id,
            $this->permission('calendar.view')->id,
        ]);
        Sanctum::actingAs($this->user($coordinatorRole, 'coordinador@example.test'));
        $this->getJson('/api/v1/schedules?week_start=2026-12-07')
            ->assertOk()->assertJsonPath('occurrences.0.weekly_plan', null)
            ->assertDontSee('Ficha propia');
        $this->getJson('/api/v1/calendar?start=2026-12-07&end=2026-12-07')
            ->assertOk()->assertDontSee('Ficha propia');
    }

    public function test_shared_version_update_keeps_the_planned_version_immutable(): void
    {
        $role = Role::create(['slug' => 'teacher', 'name' => 'Profesor', 'is_system' => true]);
        $role->permissions()->attach([
            $this->permission('shared_sessions.upload')->id,
            $this->permission('shared_sessions.download')->id,
            $this->permission('weekly_planning.create')->id,
        ]);
        $teacher = $this->user($role, 'versiones@example.test');
        $year = AcademicYear::create([
            'name' => '2026', 'start_date' => '2026-03-01', 'end_date' => '2026-12-20',
        ]);
        $grade = Grade::create(['name' => '5.º', 'level' => 'Primaria']);
        $section = Section::create([
            'grade_id' => $grade->id, 'academic_year_id' => $year->id, 'name' => 'A',
        ]);
        $subject = Subject::create(['code' => 'MAT', 'name' => 'Matemática']);
        $assignment = TeacherAssignment::create([
            'teacher_id' => $teacher->id,
            'academic_year_id' => $year->id,
            'grade_id' => $grade->id,
            'section_id' => $section->id,
            'subject_id' => $subject->id,
            'is_active' => true,
        ]);
        $schedule = ClassSchedule::create([
            'teacher_assignment_id' => $assignment->id,
            'day_of_week' => 1,
            'start_time' => '08:00',
            'end_time' => '09:30',
            'valid_from' => '2026-03-01',
            'valid_to' => '2026-12-20',
            'is_active' => true,
        ]);
        $group = CollaborationGroup::create([
            'name' => 'Equipo 5.º',
            'academic_year_id' => $year->id,
            'grade_id' => $grade->id,
            'created_by' => $teacher->id,
            'is_active' => true,
        ]);
        CollaborationGroupMember::create([
            'group_id' => $group->id, 'user_id' => $teacher->id, 'group_role' => 'member',
        ]);
        Sanctum::actingAs($teacher);

        $firstBytes = "%PDF-1.4\nprimera version\n%%EOF\n";
        $secondBytes = "%PDF-1.4\nsegunda version\n%%EOF\n";
        $storedPaths = [];
        try {
            $created = $this->post('/api/v1/shared-sessions', [
                'group_id' => $group->id,
                'subject_id' => $subject->id,
                'title' => 'Fracciones',
                'file' => UploadedFile::fake()->createWithContent('fracciones-v1.pdf', $firstBytes),
            ], ['Accept' => 'application/json'])->assertCreated();
            $sessionId = $created->json('session.id');
            $v1 = SharedSessionVersion::where('shared_session_id', $sessionId)->firstOrFail();
            $storedPaths[] = $v1->storage_path;

            $this->postJson('/api/v1/weekly-plans', [
                'teacher_assignment_id' => $assignment->id,
                'class_schedule_id' => $schedule->id,
                'class_date' => '2026-12-07',
                'start_time' => '08:00',
                'end_time' => '09:30',
                'source_origin' => 'shared',
                'shared_session_version_id' => $v1->id,
            ])->assertCreated();

            $updated = $this->post("/api/v1/shared-sessions/{$sessionId}/versions", [
                'file' => UploadedFile::fake()->createWithContent('fracciones-v2.pdf', $secondBytes),
            ], ['Accept' => 'application/json'])->assertCreated();
            $v2 = SharedSessionVersion::findOrFail($updated->json('version.id'));
            $storedPaths[] = $v2->storage_path;

            $this->assertSame(1, $v1->version_number);
            $this->assertSame(2, $v2->version_number);
            $this->assertSame($v1->id, WeeklyPlan::firstOrFail()->shared_session_version_id);
            $this->assertSame($firstBytes, $this->get("/api/v1/shared-sessions/versions/{$v1->id}/download")->streamedContent());
            $this->assertSame($secondBytes, $this->get("/api/v1/shared-sessions/versions/{$v2->id}/download")->streamedContent());
        } finally {
            foreach ($storedPaths as $path) {
                app(FileStorageService::class)->deleteQuietly($path);
            }
        }
    }

    private function user(Role $role, string $email): User
    {
        return User::create([
            'name' => 'Docente',
            'email' => $email,
            'password' => 'secret123',
            'role_id' => $role->id,
            'is_active' => true,
        ]);
    }

    private function permission(string $slug): Permission
    {
        [$moduleSlug, $action] = explode('.', $slug, 2);
        $module = Module::firstOrCreate(['slug' => $moduleSlug], ['name' => $moduleSlug]);

        return Permission::firstOrCreate(
            ['slug' => $slug],
            ['module_id' => $module->id, 'action' => $action]
        );
    }
}
