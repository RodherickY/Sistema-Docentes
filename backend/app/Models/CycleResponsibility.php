<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CycleResponsibility extends Model
{
    protected $fillable = [
        'planning_cycle_id',
        'subject_id',
        'title',
        'description',
        'proposed_by',
        'assigned_to',
        'due_date',
        'status',
        'response_note',
        'responded_at',
        'completed_at',
    ];

    protected function casts(): array
    {
        return [
            'responded_at' => 'datetime',
            'completed_at' => 'datetime',
        ];
    }

    public function cycle(): BelongsTo
    {
        return $this->belongsTo(PlanningCycle::class, 'planning_cycle_id');
    }

    public function subject(): BelongsTo
    {
        return $this->belongsTo(Subject::class);
    }

    public function proposer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'proposed_by');
    }

    public function assignee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }
}
