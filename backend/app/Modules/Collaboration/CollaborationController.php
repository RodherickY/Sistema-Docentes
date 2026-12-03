<?php

namespace App\Modules\Collaboration;

use App\Http\Controllers\Controller;
use App\Models\CollaborationGroup;
use App\Models\CollaborationGroupMember;
use App\Models\CycleResponsibility;
use App\Models\NotificationItem;
use App\Models\PlanningCycle;
use App\Models\TeacherAssignment;
use App\Models\User;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CollaborationController extends Controller
{
    public function groups(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = CollaborationGroup::with(['grade', 'academicYear', 'creator:id,name'])
            ->withCount(['members', 'sharedSessions'])
            ->where('is_active', true);

        if (!$user->isAdmin() && !$user->isCoordinator()) {
            $query->whereHas('members', fn ($q) => $q->where('user_id', $user->id));
        }

        return response()->json(['groups' => $query->orderBy('grade_id')->get()]);
    }

    public function storeGroup(Request $request): JsonResponse
    {
        $user = $request->user();
        if ($user->isCoordinator()) {
            return response()->json(['message' => 'El Coordinador académico tiene visibilidad de solo lectura.'], 403);
        }

        $data = $request->validate([
            'name' => ['required', 'string', 'max:160'],
            'description' => ['nullable', 'string'],
            'academic_year_id' => ['required', 'exists:academic_years,id'],
            'grade_id' => ['required', 'exists:grades,id'],
        ]);

        if (!$user->isAdmin()) {
            $hasAssignment = TeacherAssignment::where('teacher_id', $user->id)
                ->where('academic_year_id', $data['academic_year_id'])
                ->where('grade_id', $data['grade_id'])
                ->where('is_active', true)
                ->exists();

            if (!$hasAssignment) {
                return response()->json([
                    'message' => 'Solo puedes crear grupos en grados donde tengas una asignación docente activa en ese periodo.',
                ], 403);
            }
        }

        $group = CollaborationGroup::create([
            'name' => $data['name'],
            'description' => $data['description'] ?? null,
            'academic_year_id' => $data['academic_year_id'],
            'grade_id' => $data['grade_id'],
            'created_by' => $user->id,
            'is_active' => true,
        ]);

        if (!$user->isAdmin()) {
            CollaborationGroupMember::create([
                'group_id' => $group->id,
                'user_id' => $user->id,
                'group_role' => 'coordinator_peer',
            ]);
        }

        AuditLogger::log('collaboration.group_created', 'collaboration', 'CollaborationGroup', $group->id);

        return response()->json(['group' => $group->load(['grade', 'academicYear'])], 201);
    }

    public function showGroup(Request $request, int $id): JsonResponse
    {
        $user = $request->user();
        $group = CollaborationGroup::with([
            'grade',
            'academicYear',
            'creator:id,name',
            'members.user:id,name,email,specialty',
            'cycles.responsibilities.subject',
            'cycles.responsibilities.assignee:id,name',
            'cycles.responsibilities.proposer:id,name',
        ])->findOrFail($id);

        if (!$user->isAdmin() && !$user->isCoordinator()) {
            $isMember = $group->members->contains('user_id', $user->id);
            if (!$isMember) {
                return response()->json(['message' => 'No perteneces a este grupo de colaboración.'], 403);
            }
        }

        // Eligible teachers with active assignment in same grade & year not yet in group
        $memberIds = $group->members->pluck('user_id')->all();
        $eligibleTeacherIds = TeacherAssignment::where('academic_year_id', $group->academic_year_id)
            ->where('grade_id', $group->grade_id)
            ->where('is_active', true)
            ->pluck('teacher_id')
            ->unique()
            ->diff($memberIds)
            ->values();

        $eligibleTeachers = User::whereIn('id', $eligibleTeacherIds)
            ->where('is_active', true)
            ->select(['id', 'name', 'email', 'specialty'])
            ->get();

        return response()->json([
            'group' => $group,
            'eligible_teachers' => $eligibleTeachers,
        ]);
    }

    public function updateGroup(Request $request, int $id): JsonResponse
    {
        if (!$request->user()->isAdmin()) {
            return response()->json(['message' => 'Solo el Administrador puede editar grupos de colaboración.'], 403);
        }

        $group = CollaborationGroup::findOrFail($id);
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:160'],
            'description' => ['nullable', 'string'],
            'is_active' => ['sometimes', 'boolean'],
        ]);
        $group->update($data);

        AuditLogger::log('collaboration.group_updated', 'collaboration', 'CollaborationGroup', $group->id);

        return response()->json(['group' => $group]);
    }

    public function destroyGroup(Request $request, int $id): JsonResponse
    {
        if (!$request->user()->isAdmin()) {
            return response()->json(['message' => 'Solo el Administrador puede eliminar grupos.'], 403);
        }

        $group = CollaborationGroup::findOrFail($id);
        $group->update(['is_active' => false]);
        AuditLogger::log('collaboration.group_deleted', 'collaboration', 'CollaborationGroup', $group->id);

        return response()->json(['message' => 'Grupo eliminado.']);
    }

    public function addMember(Request $request, int $id): JsonResponse
    {
        $auth = $request->user();
        if ($auth->isCoordinator()) {
            return response()->json(['message' => 'El Coordinador tiene visibilidad de solo lectura.'], 403);
        }

        $group = CollaborationGroup::findOrFail($id);
        if (!$auth->isAdmin() && !$group->members()->where('user_id', $auth->id)->exists()) {
            return response()->json(['message' => 'Solo miembros del grupo o el Administrador pueden incorporar docentes.'], 403);
        }

        $data = $request->validate([
            'user_id' => ['required', 'exists:users,id'],
            'group_role' => ['sometimes', 'in:coordinator_peer,member'],
        ]);

        // Strict eligibility rule: teacher must have active assignment in this grade and academic year
        $eligible = TeacherAssignment::where('teacher_id', $data['user_id'])
            ->where('academic_year_id', $group->academic_year_id)
            ->where('grade_id', $group->grade_id)
            ->where('is_active', true)
            ->exists();

        if (!$eligible) {
            return response()->json([
                'message' => 'Solo pueden integrar este grupo profesores con asignación docente activa en el mismo grado y periodo académico.',
            ], 422);
        }

        $member = CollaborationGroupMember::firstOrCreate(
            ['group_id' => $group->id, 'user_id' => $data['user_id']],
            ['group_role' => $data['group_role'] ?? 'member']
        );

        NotificationItem::create([
            'user_id' => $data['user_id'],
            'type' => 'group_invitation',
            'title' => 'Integrado a grupo de colaboración',
            'body' => "Ahora formas parte del grupo \"{$group->name}\".",
            'action_url' => '/collaboration',
            'reference_type' => 'CollaborationGroup',
            'reference_id' => $group->id,
        ]);

        AuditLogger::log('collaboration.member_added', 'collaboration', 'CollaborationGroup', $group->id, ['member_id' => $data['user_id']]);

        return response()->json(['member' => $member->load('user:id,name,email,specialty')], 201);
    }

    public function storeCycle(Request $request, int $id): JsonResponse
    {
        $auth = $request->user();
        if ($auth->isCoordinator()) {
            return response()->json(['message' => 'Solo lectura para Coordinador.'], 403);
        }

        $group = CollaborationGroup::findOrFail($id);
        if (!$auth->isAdmin() && !$group->members()->where('user_id', $auth->id)->exists()) {
            return response()->json(['message' => 'Debes pertenecer al grupo.'], 403);
        }

        $data = $request->validate([
            'title' => ['required', 'string', 'max:160'],
            'cycle_type' => ['required', 'in:weekly,unit,period,custom'],
            'start_date' => ['required', 'date'],
            'end_date' => ['required', 'date', 'after_or_equal:start_date'],
            'description' => ['nullable', 'string'],
        ]);

        $cycle = PlanningCycle::create([
            'group_id' => $group->id,
            'title' => $data['title'],
            'cycle_type' => $data['cycle_type'],
            'start_date' => $data['start_date'],
            'end_date' => $data['end_date'],
            'description' => $data['description'] ?? null,
            'status' => 'active',
            'created_by' => $auth->id,
        ]);

        AuditLogger::log('collaboration.cycle_created', 'collaboration', 'PlanningCycle', $cycle->id);

        return response()->json(['cycle' => $cycle], 201);
    }

    public function storeResponsibility(Request $request, int $cycleId): JsonResponse
    {
        $auth = $request->user();
        if ($auth->isCoordinator()) {
            return response()->json(['message' => 'Solo lectura para Coordinador.'], 403);
        }

        $cycle = PlanningCycle::with('group')->findOrFail($cycleId);
        if (!$auth->isAdmin() && !$cycle->group->members()->where('user_id', $auth->id)->exists()) {
            return response()->json(['message' => 'Debes pertenecer al grupo.'], 403);
        }

        $data = $request->validate([
            'subject_id' => ['required', 'exists:subjects,id'],
            'title' => ['required', 'string', 'max:180'],
            'description' => ['nullable', 'string'],
            'assigned_to' => ['required', 'exists:users,id'],
            'due_date' => ['required', 'date'],
        ]);

        if (!$cycle->group->members()->where('user_id', $data['assigned_to'])->exists()) {
            return response()->json(['message' => 'El docente responsable debe integrar el grupo.'], 422);
        }

        $resp = CycleResponsibility::create([
            'planning_cycle_id' => $cycle->id,
            'subject_id' => $data['subject_id'],
            'title' => $data['title'],
            'description' => $data['description'] ?? null,
            'proposed_by' => $auth->id,
            'assigned_to' => $data['assigned_to'],
            'due_date' => $data['due_date'],
            'status' => 'proposed',
        ]);

        NotificationItem::create([
            'user_id' => $data['assigned_to'],
            'type' => 'responsibility_proposed',
            'title' => 'Nueva responsabilidad propuesta',
            'body' => "{$auth->name} te propuso elaborar: \"{$resp->title}\" (límite {$resp->due_date}).",
            'action_url' => '/notifications',
            'reference_type' => 'CycleResponsibility',
            'reference_id' => $resp->id,
        ]);

        AuditLogger::log('collaboration.responsibility_proposed', 'collaboration', 'CycleResponsibility', $resp->id);

        return response()->json(['responsibility' => $resp->load(['subject', 'assignee:id,name', 'proposer:id,name'])], 201);
    }

    public function respondResponsibility(Request $request, int $id): JsonResponse
    {
        $auth = $request->user();
        if ($auth->isCoordinator()) {
            return response()->json(['message' => 'El Coordinador no modifica acuerdos docentes.'], 403);
        }

        $resp = CycleResponsibility::findOrFail($id);
        if (!$auth->isAdmin() && $resp->assigned_to !== $auth->id) {
            return response()->json(['message' => 'Solo el docente asignado puede responder a esta responsabilidad.'], 403);
        }

        $data = $request->validate([
            'status' => ['required', 'in:accepted,rejected,in_progress,completed'],
            'response_note' => ['nullable', 'string'],
        ]);

        $resp->update([
            'status' => $data['status'],
            'response_note' => $data['response_note'] ?? $resp->response_note,
            'responded_at' => in_array($data['status'], ['accepted', 'rejected'], true) ? now() : $resp->responded_at,
            'completed_at' => $data['status'] === 'completed' ? now() : $resp->completed_at,
        ]);

        if ($resp->proposed_by !== $auth->id) {
            NotificationItem::create([
                'user_id' => $resp->proposed_by,
                'type' => 'responsibility_updated',
                'title' => 'Respuesta a responsabilidad docente',
                'body' => "{$auth->name} marcó \"{$resp->title}\" como {$data['status']}.",
                'action_url' => '/collaboration',
                'reference_type' => 'CycleResponsibility',
                'reference_id' => $resp->id,
            ]);
        }

        AuditLogger::log('collaboration.responsibility_' . $data['status'], 'collaboration', 'CycleResponsibility', $resp->id);

        return response()->json(['responsibility' => $resp->fresh(['subject', 'assignee:id,name'])]);
    }
}
