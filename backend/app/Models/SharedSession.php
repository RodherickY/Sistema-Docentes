<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class SharedSession extends Model
{
    protected $fillable = [
        'group_id',
        'planning_cycle_id',
        'grade_id',
        'subject_id',
        'author_id',
        'title',
        'unit_name',
        'description',
        'current_version_number',
    ];

    public function group(): BelongsTo
    {
        return $this->belongsTo(CollaborationGroup::class, 'group_id');
    }

    public function planningCycle(): BelongsTo
    {
        return $this->belongsTo(PlanningCycle::class, 'planning_cycle_id');
    }

    public function grade(): BelongsTo
    {
        return $this->belongsTo(Grade::class);
    }

    public function subject(): BelongsTo
    {
        return $this->belongsTo(Subject::class);
    }

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'author_id');
    }

    public function versions(): HasMany
    {
        return $this->hasMany(SharedSessionVersion::class)->orderByDesc('version_number');
    }

    public function latestVersion(): HasOne
    {
        return $this->hasOne(SharedSessionVersion::class)->latestOfMany('version_number');
    }
}
