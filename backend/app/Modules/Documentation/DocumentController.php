<?php

namespace App\Modules\Documentation;

use App\Http\Controllers\Controller;
use App\Models\CollaborationGroup;
use App\Models\Document;
use App\Models\DocumentCategory;
use App\Models\DocumentVersion;
use App\Services\AuditLogger;
use App\Services\FileStorageService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\StreamedResponse;

class DocumentController extends Controller
{
    public function __construct(private readonly FileStorageService $storage)
    {
    }

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = Document::with([
            'category',
            'owner:id,name',
            'group:id,name',
            'versions.uploader:id,name',
        ]);

        $query->where(function ($q) use ($user) {
            // 1. Personal: STRICTLY owner only (RSEC-06)
            $q->where(fn ($sub) => $sub->where('scope', 'personal')->where('owner_id', $user->id));

            // 2. Institutional: all authenticated users
            $q->orWhere('scope', 'institutional');

            // 3. Group: members, or Admin/Coordinator global read
            if ($user->isAdmin() || $user->isCoordinator()) {
                $q->orWhere('scope', 'group');
            } else {
                $q->orWhere(function ($sub) use ($user) {
                    $sub->where('scope', 'group')
                        ->whereHas('group.members', fn ($m) => $m->where('user_id', $user->id));
                });
            }
        });

        return response()->json([
            'documents' => $query->orderByDesc('updated_at')->get(),
            'categories' => DocumentCategory::orderBy('name')->get(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        $data = $request->validate([
            'category_id' => ['required', 'exists:document_categories,id'],
            'scope' => ['required', 'in:personal,group,institutional'],
            'group_id' => ['nullable', 'exists:collaboration_groups,id', 'required_if:scope,group'],
            'title' => ['required', 'string', 'max:200'],
            'description' => ['nullable', 'string'],
            'file' => ['required', 'file', 'max:20480'],
        ]);

        if ($data['scope'] === 'institutional' && !$user->isAdmin() && !$user->isCoordinator()) {
            return response()->json(['message' => 'Solo Administrador o Coordinador pueden publicar documentos institucionales.'], 403);
        }

        if ($data['scope'] === 'group') {
            if ($user->isCoordinator()) {
                return response()->json(['message' => 'El Coordinador tiene solo lectura en documentos de grupo.'], 403);
            }
            $group = CollaborationGroup::findOrFail($data['group_id']);
            if (!$user->isAdmin() && !$group->members()->where('user_id', $user->id)->exists()) {
                return response()->json(['message' => 'No perteneces a este grupo.'], 403);
            }
        }

        $stored = $this->storage->validateAndStoreCompressed($request->file('file'), 'documents_' . $data['scope']);

        $doc = DB::transaction(function () use ($data, $user, $stored) {
            $d = Document::create([
                'category_id' => $data['category_id'],
                'scope' => $data['scope'],
                'owner_id' => $user->id,
                'group_id' => $data['scope'] === 'group' ? $data['group_id'] : null,
                'title' => $data['title'],
                'description' => $data['description'] ?? null,
                'current_version_number' => 1,
            ]);

            DocumentVersion::create([
                'document_id' => $d->id,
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

            return $d;
        });

        AuditLogger::log('documents.created', 'documentation', 'Document', $doc->id, ['scope' => $doc->scope]);

        return response()->json(['document' => $doc->load(['category', 'owner:id,name', 'versions'])], 201);
    }

    public function storeVersion(Request $request, int $id): JsonResponse
    {
        $user = $request->user();
        $doc = Document::with('group.members')->findOrFail($id);

        if ($doc->scope === 'personal') {
            return response()->json(['message' => 'Los documentos personales no usan historial multi-versión en MVP.'], 422);
        }
        if (!$user->can('update', $doc)) {
            return response()->json(['message' => 'No puedes versionar este documento.'], 403);
        }

        $request->validate([
            'file' => ['required', 'file', 'max:20480'],
            'change_note' => ['nullable', 'string', 'max:500'],
        ]);

        $stored = $this->storage->validateAndStoreCompressed($request->file('file'), 'documents_' . $doc->scope);

        $ver = DB::transaction(function () use ($doc, $user, $stored, $request) {
            $locked = Document::lockForUpdate()->findOrFail($doc->id);
            $nextVer = $locked->current_version_number + 1;
            $v = DocumentVersion::create([
                'document_id' => $locked->id,
                'version_number' => $nextVer,
                'uploaded_by' => $user->id,
                'original_filename' => $stored['original_filename'],
                'mime_type' => $stored['mime_type'],
                'original_size_bytes' => $stored['original_size_bytes'],
                'compressed_size_bytes' => $stored['compressed_size_bytes'],
                'compression_algo' => $stored['compression_algo'],
                'storage_path' => $stored['storage_path'],
                'sha256_checksum' => $stored['sha256_checksum'],
                'change_note' => $request->input('change_note') ?: "Versión v{$nextVer}",
            ]);
            $locked->update(['current_version_number' => $nextVer]);
            return $v;
        });

        AuditLogger::log('documents.version_created', 'documentation', 'DocumentVersion', $ver->id);

        return response()->json(['version' => $ver], 201);
    }

    public function downloadVersion(Request $request, int $versionId): StreamedResponse
    {
        $user = $request->user();
        $ver = DocumentVersion::with('document.group.members')->findOrFail($versionId);
        $doc = $ver->document;

        if (!$user->can('view', $doc)) {
            abort(403, 'No tienes acceso a este documento.');
        }

        return $this->storage->streamDownload($ver->storage_path, $ver->original_filename, $ver->mime_type);
    }
}
