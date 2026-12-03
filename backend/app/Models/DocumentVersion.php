<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DocumentVersion extends Model
{
    protected $fillable = [
        'document_id',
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

    public function document(): BelongsTo
    {
        return $this->belongsTo(Document::class);
    }

    public function uploader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }
}
