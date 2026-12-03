<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PersonalSession extends Model
{
    protected $fillable = [
        'user_id',
        'source_type',
        'title',
        'subject_id',
        'grade_id',
        'unit_name',
        'personal_notes',
        'shared_session_id',
        'shared_session_version_id',
        'original_filename',
        'mime_type',
        'original_size_bytes',
        'compressed_size_bytes',
        'compression_algo',
        'storage_path',
        'sha256_checksum',
        'usage_count',
        'last_used_at',
    ];

    protected $hidden = ['storage_path', 'sha256_checksum'];

    protected function casts(): array
    {
        return ['last_used_at' => 'datetime'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function subject(): BelongsTo
    {
        return $this->belongsTo(Subject::class);
    }

    public function grade(): BelongsTo
    {
        return $this->belongsTo(Grade::class);
    }

    public function sharedSession(): BelongsTo
    {
        return $this->belongsTo(SharedSession::class);
    }

    public function sharedVersion(): BelongsTo
    {
        return $this->belongsTo(SharedSessionVersion::class, 'shared_session_version_id');
    }
}
