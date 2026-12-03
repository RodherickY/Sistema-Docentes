<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('collaboration_groups', function (Blueprint $table) {
            $table->id();
            $table->string('name', 160);
            $table->text('description')->nullable();
            $table->foreignId('academic_year_id')->constrained('academic_years')->cascadeOnDelete();
            $table->foreignId('grade_id')->constrained('grades')->cascadeOnDelete();
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('collaboration_group_members', function (Blueprint $table) {
            $table->id();
            $table->foreignId('group_id')->constrained('collaboration_groups')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('group_role', 32)->default('member'); // coordinator_peer | member
            $table->timestamp('joined_at')->useCurrent();
            $table->timestamps();

            $table->unique(['group_id', 'user_id']);
        });

        Schema::create('planning_cycles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('group_id')->constrained('collaboration_groups')->cascadeOnDelete();
            $table->string('title', 160);
            $table->string('cycle_type', 24)->default('unit'); // weekly | unit | period | custom
            $table->date('start_date');
            $table->date('end_date');
            $table->text('description')->nullable();
            $table->string('status', 24)->default('active'); // draft | active | closed
            $table->foreignId('created_by')->constrained('users')->restrictOnDelete();
            $table->timestamps();
        });

        Schema::create('cycle_responsibilities', function (Blueprint $table) {
            $table->id();
            $table->foreignId('planning_cycle_id')->constrained('planning_cycles')->cascadeOnDelete();
            $table->foreignId('subject_id')->constrained('subjects')->restrictOnDelete();
            $table->string('title', 180);
            $table->text('description')->nullable();
            $table->foreignId('proposed_by')->constrained('users')->restrictOnDelete();
            $table->foreignId('assigned_to')->constrained('users')->restrictOnDelete();
            $table->date('due_date');
            $table->string('status', 24)->default('proposed'); // proposed | accepted | rejected | in_progress | completed
            $table->text('response_note')->nullable();
            $table->timestamp('responded_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();
        });

        Schema::create('shared_sessions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('group_id')->constrained('collaboration_groups')->cascadeOnDelete();
            $table->foreignId('planning_cycle_id')->nullable()->constrained('planning_cycles')->nullOnDelete();
            $table->foreignId('grade_id')->constrained('grades')->restrictOnDelete();
            $table->foreignId('subject_id')->constrained('subjects')->restrictOnDelete();
            $table->foreignId('author_id')->constrained('users')->restrictOnDelete();
            $table->string('title', 200);
            $table->string('unit_name', 140)->nullable();
            $table->text('description')->nullable();
            $table->unsignedInteger('current_version_number')->default(1);
            $table->timestamps();

            $table->index(['group_id', 'subject_id', 'planning_cycle_id'], 'idx_ss_group_subj_cycle');
        });

        Schema::create('shared_session_versions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('shared_session_id')->constrained('shared_sessions')->cascadeOnDelete();
            $table->unsignedInteger('version_number');
            $table->foreignId('uploaded_by')->constrained('users')->restrictOnDelete();
            $table->string('original_filename', 255);
            $table->string('mime_type', 160);
            $table->unsignedBigInteger('original_size_bytes');
            $table->unsignedBigInteger('compressed_size_bytes');
            $table->string('compression_algo', 20)->default('gzip');
            $table->string('storage_path', 255);
            $table->char('sha256_checksum', 64);
            $table->text('change_note')->nullable();
            $table->timestamps();

            $table->unique(['shared_session_id', 'version_number']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('shared_session_versions');
        Schema::dropIfExists('shared_sessions');
        Schema::dropIfExists('cycle_responsibilities');
        Schema::dropIfExists('planning_cycles');
        Schema::dropIfExists('collaboration_group_members');
        Schema::dropIfExists('collaboration_groups');
    }
};
