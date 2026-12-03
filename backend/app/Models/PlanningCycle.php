<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class PlanningCycle extends Model
{
    protected $fillable = [
        'group_id',
        'title',
        'cycle_type',
        'start_date',
        'end_date',
        'description',
        'status',
        'created_by',
    ];

    public function group(): BelongsTo
    {
        return $this->belongsTo(CollaborationGroup::class, 'group_id');
    }

    public function responsibilities(): HasMany
    {
        return $this->hasMany(CycleResponsibility::class, 'planning_cycle_id')->orderBy('due_date');
    }
}
