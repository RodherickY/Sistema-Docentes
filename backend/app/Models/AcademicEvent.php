<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AcademicEvent extends Model
{
    protected $fillable = [
        'academic_year_id',
        'title',
        'description',
        'event_type',
        'start_datetime',
        'end_datetime',
        'all_day',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'all_day' => 'boolean',
            'start_datetime' => 'datetime',
            'end_datetime' => 'datetime',
        ];
    }

    public function academicYear(): BelongsTo
    {
        return $this->belongsTo(AcademicYear::class);
    }
}
