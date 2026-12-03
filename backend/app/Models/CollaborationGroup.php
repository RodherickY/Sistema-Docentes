<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CollaborationGroup extends Model
{
    protected $fillable = [
        'name',
        'description',
        'academic_year_id',
        'grade_id',
        'created_by',
        'is_active',
    ];

    protected function casts(): array
    {
        return ['is_active' => 'boolean'];
    }

    public function academicYear(): BelongsTo
    {
        return $this->belongsTo(AcademicYear::class);
    }

    public function grade(): BelongsTo
    {
        return $this->belongsTo(Grade::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function members(): HasMany
    {
        return $this->hasMany(CollaborationGroupMember::class, 'group_id');
    }

    public function cycles(): HasMany
    {
        return $this->hasMany(PlanningCycle::class, 'group_id')->orderByDesc('start_date');
    }

    public function sharedSessions(): HasMany
    {
        return $this->hasMany(SharedSession::class, 'group_id');
    }
}
