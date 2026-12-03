<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('weekly_plans', function (Blueprint $table) {
            $table->unique(['user_id', 'class_schedule_id', 'class_date'], 'uq_weekly_plan_class_date');
        });
    }

    public function down(): void
    {
        Schema::table('weekly_plans', function (Blueprint $table) {
            $table->dropUnique('uq_weekly_plan_class_date');
        });
    }
};
