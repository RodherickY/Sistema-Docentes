<?php

namespace App\Services;

use App\Models\AuditLog;
use Illuminate\Support\Facades\Auth;

class AuditLogger
{
    public static function log(
        string $action,
        string $module,
        ?string $entityType = null,
        ?int $entityId = null,
        array $metadata = [],
        ?int $userId = null
    ): void {
        try {
            $req = request();
            AuditLog::create([
                'user_id' => $userId ?? Auth::id(),
                'action' => $action,
                'module' => $module,
                'entity_type' => $entityType,
                'entity_id' => $entityId,
                'metadata' => $metadata,
                'ip_address' => $req?->ip(),
                'user_agent' => $req?->userAgent(),
            ]);
        } catch (\Throwable) {
            // Do not break business transaction if audit log insertion fails unexpectedly
        }
    }
}
