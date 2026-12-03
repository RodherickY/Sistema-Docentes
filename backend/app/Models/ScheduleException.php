<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ScheduleException extends Model
{
    protected $fillable = [
        'class_schedule_id',
        'original_date',
        'exception_type',
        'new_date',
        'new_start_time',
        'new_end_time',
        'new_classroom',
        'reason',
        'created_by',
    ];

    public function schedule(): BelongsTo
    {
        return $this->belongsTo(ClassSchedule::class, 'class_schedule_id');
    }
}
