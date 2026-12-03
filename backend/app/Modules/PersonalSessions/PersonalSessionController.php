<?php

namespace App\Modules\PersonalSessions;

use App\Http\Controllers\Controller;
use App\Models\PersonalSession;
use App\Models\SharedSessionVersion;
use App\Services\AuditLogger;
use App\Services\FileStorageService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

class PersonalSessionController extends Controller
{
    public function __construct(private readonly FileStorageService $storage)
    {
    }

    /**
     * RSEC-06: Strict owner-only listing. Neither Coordinator nor Admin can view private sessions.
     */
    public function index(Request $request): JsonResponse
    {
        $sessions = PersonalSession::with(['subject', 'grade', 'sharedSession', 'sharedVersion'])
            ->where('user_id', $request->user()->id)
            ->orderByDesc('updated_at')
            ->get();

        return response()->json(['sessions' => $sessions]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        $data = $request->validate([
            'source_type' => ['required', 'in:uploaded,shared_ref'],
            'title' => ['required', 'string', 'max:200'],
            'subject_id' => ['nullable', 'exists:subjects,id'],
            'grade_id' => ['nullable', 'exists:grades,id'],
            'unit_name' => ['nullable', 'string', 'max:140'],
            'personal_notes' => ['nullable', 'string'],
            'shared_session_id' => ['nullable', 'exists:shared_sessions,id', 'required_if:source_type,shared_ref'],
            'shared_session_version_id' => ['nullable', 'exists:shared_session_versions,id', 'required_if:source_type,shared_ref'],
            'file' => ['nullable', 'file', 'max:20480', 'required_if:source_type,uploaded'],
        ]);

        if ($data['source_type'] === 'shared_ref') {
            $version = SharedSessionVersion::with('session.group.members')
                ->findOrFail($data['shared_session_version_id']);

            if (!$user->can('view', $version->session)) {
                return response()->json(['message' => 'No tienes acceso a esta sesión compartida.'], 403);
            }

            // Reference only — zero physical duplication
            $ps = PersonalSession::create([
                'user_id' => $user->id,
                'source_type' => 'shared_ref',
                'title' => $data['title'],
                'subject_id' => $data['subject_id'] ?? $version->session->subject_id,
                'grade_id' => $data['grade_id'] ?? $version->session->grade_id,
                'unit_name' => $data['unit_name'] ?? $version->session->unit_name,
                'personal_notes' => $data['personal_notes'] ?? null,
                'shared_session_id' => $version->shared_session_id,
                'shared_session_version_id' => $version->id,
            ]);

            AuditLogger::log('personal_sessions.reference_saved', 'personal_sessions', 'PersonalSession', $ps->id);
            return response()->json(['session' => $ps->load(['subject', 'grade', 'sharedSession', 'sharedVersion'])], 201);
        }

        $stored = $this->storage->validateAndStoreCompressed($request->file('file'), 'personal_sessions');

        $ps = PersonalSession::create([
            'user_id' => $user->id,
            'source_type' => 'uploaded',
            'title' => $data['title'],
            'subject_id' => $data['subject_id'] ?? null,
            'grade_id' => $data['grade_id'] ?? null,
            'unit_name' => $data['unit_name'] ?? null,
            'personal_notes' => $data['personal_notes'] ?? null,
            'original_filename' => $stored['original_filename'],
            'mime_type' => $stored['mime_type'],
            'original_size_bytes' => $stored['original_size_bytes'],
            'compressed_size_bytes' => $stored['compressed_size_bytes'],
            'compression_algo' => $stored['compression_algo'],
            'storage_path' => $stored['storage_path'],
            'sha256_checksum' => $stored['sha256_checksum'],
        ]);

        AuditLogger::log('personal_sessions.uploaded', 'personal_sessions', 'PersonalSession', $ps->id);

        return response()->json(['session' => $ps->load(['subject', 'grade'])], 201);
    }

    /**
     * Simple replacement (no version history in MVP)
     */
    public function replaceFile(Request $request, int $id): JsonResponse
    {
        $ps = PersonalSession::findOrFail($id);
        if (!$request->user()->can('update', $ps)) {
            return response()->json(['message' => 'Acceso denegado (RSEC-06).'], 403);
        }
        if ($ps->source_type !== 'uploaded') {
            return response()->json(['message' => 'Solo los documentos propios subidos admiten reemplazo directo.'], 422);
        }

        $request->validate(['file' => ['required', 'file', 'max:20480']]);
        $stored = $this->storage->validateAndStoreCompressed($request->file('file'), 'personal_sessions');

        $oldPath = $ps->storage_path;
        $ps->update([
            'original_filename' => $stored['original_filename'],
            'mime_type' => $stored['mime_type'],
            'original_size_bytes' => $stored['original_size_bytes'],
            'compressed_size_bytes' => $stored['compressed_size_bytes'],
            'compression_algo' => $stored['compression_algo'],
            'storage_path' => $stored['storage_path'],
            'sha256_checksum' => $stored['sha256_checksum'],
        ]);
        $this->storage->deleteQuietly($oldPath);

        AuditLogger::log('personal_sessions.file_replaced', 'personal_sessions', 'PersonalSession', $ps->id);

        return response()->json(['session' => $ps->fresh(['subject', 'grade'])]);
    }

    public function download(Request $request, int $id): StreamedResponse
    {
        $ps = PersonalSession::findOrFail($id);
        if (!$request->user()->can('view', $ps)) {
            abort(403, 'Acceso denegado: espacio estrictamente privado (RSEC-06).');
        }
        if ($ps->source_type !== 'uploaded' || !$ps->storage_path) {
            abort(422, 'Esta entrada es una referencia compartida; descarga la versión desde el banco compartido.');
        }

        return $this->storage->streamDownload($ps->storage_path, $ps->original_filename, $ps->mime_type);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $ps = PersonalSession::findOrFail($id);
        if (!$request->user()->can('delete', $ps)) {
            return response()->json(['message' => 'Acceso denegado (RSEC-06).'], 403);
        }

        $oldPath = $ps->storage_path;
        $ps->delete();
        if ($ps->source_type === 'uploaded') {
            $this->storage->deleteQuietly($oldPath);
        }

        AuditLogger::log('personal_sessions.deleted', 'personal_sessions', 'PersonalSession', $id);
        return response()->json(['message' => 'Sesión personal eliminada.']);
    }
}
