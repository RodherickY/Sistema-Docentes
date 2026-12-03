<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class WeeklyPlan extends Model
{
    protected $fillable = [
        'user_id',
        'teacher_assignment_id',
        'class_schedule_id',
        'class_date',
        'start_time',
        'end_time',
        'source_origin',
        'shared_session_version_id',
        'personal_session_id',
        'document_title_snapshot',
        'status',
        'notes',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function assignment(): BelongsTo
    {
        return $this->belongsTo(TeacherAssignment::class, 'teacher_assignment_id');
    }

    public function schedule(): BelongsTo
    {
        return $this->belongsTo(ClassSchedule::class, 'class_schedule_id');
    }

    public function sharedVersion(): BelongsTo
    {
        return $this->belongsTo(SharedSessionVersion::class, 'shared_session_version_id');
    }

    public function personalSession(): BelongsTo
    {
        return $this->belongsTo(PersonalSession::class, 'personal_session_id');
    }
}
