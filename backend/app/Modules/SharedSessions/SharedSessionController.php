<?php

namespace App\Modules\SharedSessions;

use App\Http\Controllers\Controller;
use App\Models\CollaborationGroup;
use App\Models\NotificationItem;
use App\Models\PlanningCycle;
use App\Models\SharedSession;
use App\Models\SharedSessionVersion;
use App\Services\AuditLogger;
use App\Services\FileStorageService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SharedSessionController extends Controller
{
    public function __construct(private readonly FileStorageService $storage)
    {
    }

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = SharedSession::with([
            'group:id,name',
            'grade',
            'subject',
            'author:id,name',
            'planningCycle:id,title',
            'latestVersion.uploader:id,name',
            'versions.uploader:id,name',
        ]);

        if (!$user->isAdmin() && !$user->isCoordinator()) {
            $query->whereHas('group.members', fn ($q) => $q->where('user_id', $user->id));
        }

        if ($request->filled('group_id')) {
            $query->where('group_id', $request->integer('group_id'));
        }
        if ($request->filled('subject_id')) {
            $query->where('subject_id', $request->integer('subject_id'));
        }

        return response()->json(['sessions' => $query->orderByDesc('updated_at')->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        $data = $request->validate([
            'group_id' => ['required', 'exists:collaboration_groups,id'],
            'planning_cycle_id' => ['nullable', 'exists:planning_cycles,id'],
            'subject_id' => ['required', 'exists:subjects,id'],
            'title' => ['required', 'string', 'max:200'],
            'unit_name' => ['nullable', 'string', 'max:140'],
            'description' => ['nullable', 'string'],
            'file' => ['required', 'file', 'max:20480'],
        ]);

        $group = CollaborationGroup::with('members')->findOrFail($data['group_id']);
        if (!$user->can('create', [SharedSession::class, $group])) {
            return response()->json(['message' => 'No perteneces a este grupo de colaboración.'], 403);
        }
        if (isset($data['planning_cycle_id'])
            && !PlanningCycle::whereKey($data['planning_cycle_id'])->where('group_id', $group->id)->exists()) {
            return response()->json(['message' => 'El ciclo de planificación debe pertenecer al grupo seleccionado.'], 422);
        }

        $stored = $this->storage->validateAndStoreCompressed($request->file('file'), 'shared_sessions');

        $session = DB::transaction(function () use ($data, $group, $user, $stored) {
            $sess = SharedSession::create([
                'group_id' => $group->id,
                'planning_cycle_id' => $data['planning_cycle_id'] ?? null,
                'grade_id' => $group->grade_id,
                'subject_id' => $data['subject_id'],
                'author_id' => $user->id,
                'title' => $data['title'],
                'unit_name' => $data['unit_name'] ?? null,
                'description' => $data['description'] ?? null,
                'current_version_number' => 1,
            ]);

            SharedSessionVersion::create([
                'shared_session_id' => $sess->id,
                'version_number' => 1,
                'uploaded_by' => $user->id,
                'original_filename' => $stored['original_filename'],
                'mime_type' => $stored['mime_type'],
                'original_size_bytes' => $stored['original_size_bytes'],
                'compressed_size_bytes' => $stored['compressed_size_bytes'],
                'compression_algo' => $stored['compression_algo'],
                'storage_path' => $stored['storage_path'],
                'sha256_checksum' => $stored['sha256_checksum'],
                'change_note' => 'Versión inicial v1',
            ]);

            return $sess;
        });

        // Notify peers in the group
        foreach ($group->members as $member) {
            if ($member->user_id !== $user->id) {
                NotificationItem::create([
                    'user_id' => $member->user_id,
                    'type' => 'shared_session_uploaded',
                    'title' => 'Nueva sesión compartida en tu grupo',
                    'body' => "{$user->name} publicó \"{$session->title}\" (v1) en {$group->name}.",
                    'action_url' => '/collaboration',
                    'reference_type' => 'SharedSession',
                    'reference_id' => $session->id,
                ]);
            }
        }

        AuditLogger::log('shared_sessions.created', 'shared_sessions', 'SharedSession', $session->id, [
            'version' => 1,
            'original_bytes' => $stored['original_size_bytes'],
            'compressed_bytes' => $stored['compressed_size_bytes'],
        ]);

        return response()->json([
            'session' => $session->load(['group', 'grade', 'subject', 'author:id,name', 'latestVersion', 'versions']),
        ], 201);
    }

    public function storeVersion(Request $request, int $id): JsonResponse
    {
        $user = $request->user();
        $session = SharedSession::with('group.members')->findOrFail($id);
        if (!$user->can('update', $session)) {
            return response()->json(['message' => 'No perteneces al grupo propietario de esta sesión.'], 403);
        }

        $request->validate([
            'file' => ['required', 'file', 'max:20480'],
            'change_note' => ['nullable', 'string', 'max:500'],
        ]);

        $stored = $this->storage->validateAndStoreCompressed($request->file('file'), 'shared_sessions');

        $version = DB::transaction(function () use ($session, $user, $stored, $request) {
            $locked = SharedSession::lockForUpdate()->findOrFail($session->id);
            $nextVer = $locked->current_version_number + 1;

            $ver = SharedSessionVersion::create([
                'shared_session_id' => $locked->id,
                'version_number' => $nextVer,
                'uploaded_by' => $user->id,
                'original_filename' => $stored['original_filename'],
                'mime_type' => $stored['mime_type'],
                'original_size_bytes' => $stored['original_size_bytes'],
                'compressed_size_bytes' => $stored['compressed_size_bytes'],
                'compression_algo' => $stored['compression_algo'],
                'storage_path' => $stored['storage_path'],
                'sha256_checksum' => $stored['sha256_checksum'],
                'change_note' => $request->input('change_note') ?: "Actualización v{$nextVer}",
            ]);

            $locked->update(['current_version_number' => $nextVer]);
            return $ver;
        });

        AuditLogger::log('shared_sessions.version_created', 'shared_sessions', 'SharedSessionVersion', $version->id, [
            'shared_session_id' => $session->id,
            'version_number' => $version->version_number,
        ]);

        return response()->json(['version' => $version->load('uploader:id,name')], 201);
    }

    public function downloadVersion(Request $request, int $versionId): StreamedResponse
    {
        $user = $request->user();
        $version = SharedSessionVersion::with('session.group.members')->findOrFail($versionId);

        if (!$user->can('view', $version->session)) {
            abort(403, 'No tienes acceso a las sesiones de este grupo.');
        }

        AuditLogger::log('shared_sessions.downloaded', 'shared_sessions', 'SharedSessionVersion', $version->id);

        return $this->storage->streamDownload(
            $version->storage_path,
            $version->original_filename,
            $version->mime_type
        );
    }
}
