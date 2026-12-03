<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SharedSessionVersion extends Model
{
    protected $fillable = [
        'shared_session_id',
        'version_number',
        'uploaded_by',
        'original_filename',
        'mime_type',
        'original_size_bytes',
        'compressed_size_bytes',
        'compression_algo',
        'storage_path',
        'sha256_checksum',
        'change_note',
    ];

    protected $hidden = ['storage_path', 'sha256_checksum'];

    public function session(): BelongsTo
    {
        return $this->belongsTo(SharedSession::class, 'shared_session_id');
    }

    public function uploader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }
}
