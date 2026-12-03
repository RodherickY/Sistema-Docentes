<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('personal_sessions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('source_type', 24); // uploaded | shared_ref
            $table->string('title', 200);
            $table->foreignId('subject_id')->nullable()->constrained('subjects')->nullOnDelete();
            $table->foreignId('grade_id')->nullable()->constrained('grades')->nullOnDelete();
            $table->string('unit_name', 140)->nullable();
            $table->text('personal_notes')->nullable();

            // For shared_ref (no physical duplication)
            $table->foreignId('shared_session_id')->nullable()->constrained('shared_sessions')->nullOnDelete();
            $table->foreignId('shared_session_version_id')->nullable()->constrained('shared_session_versions')->restrictOnDelete();

            // For uploaded private files (simple replacement, compressed in private vault)
            $table->string('original_filename', 255)->nullable();
            $table->string('mime_type', 160)->nullable();
            $table->unsignedBigInteger('original_size_bytes')->nullable();
            $table->unsignedBigInteger('compressed_size_bytes')->nullable();
            $table->string('compression_algo', 20)->nullable();
            $table->string('storage_path', 255)->nullable();
            $table->char('sha256_checksum', 64)->nullable();

            $table->unsignedInteger('usage_count')->default(0);
            $table->timestamp('last_used_at')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'source_type', 'updated_at'], 'idx_ps_owner');
        });

        Schema::create('weekly_plans', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('teacher_assignment_id')->constrained('teacher_assignments')->cascadeOnDelete();
            $table->foreignId('class_schedule_id')->nullable()->constrained('class_schedules')->nullOnDelete();
            $table->date('class_date');
            $table->time('start_time');
            $table->time('end_time');
            $table->string('source_origin', 24); // shared | personal
            $table->foreignId('shared_session_version_id')->nullable()->constrained('shared_session_versions')->restrictOnDelete();
            $table->foreignId('personal_session_id')->nullable()->constrained('personal_sessions')->nullOnDelete();
            $table->string('document_title_snapshot', 220);
            $table->string('status', 24)->default('planned'); // planned | taught | rescheduled | cancelled
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'class_date', 'start_time'], 'idx_wp_user_date');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('weekly_plans');
        Schema::dropIfExists('personal_sessions');
    }
};
