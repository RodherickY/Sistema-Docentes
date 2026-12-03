<?php

namespace App\Modules\WeeklyPlanning;

use App\Http\Controllers\Controller;
use App\Models\PersonalSession;
use App\Models\SharedSessionVersion;
use App\Models\TeacherAssignment;
use App\Models\WeeklyPlan;
use App\Services\AuditLogger;
use App\Services\ScheduleResolverService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WeeklyPlanController extends Controller
{
    public function __construct(private readonly ScheduleResolverService $resolver)
    {
    }

    public function index(Request $request): JsonResponse
    {
        $request->validate(['week_start' => ['required', 'date']]);
        $start = Carbon::parse($request->string('week_start')->toString())->toDateString();
        $end = Carbon::parse($start)->addDays(6)->toDateString();

        $occurrences = $this->resolver->resolveOccurrences($start, $end, $request->user()->id, true);

        return response()->json([
            'week_start' => $start,
            'week_end' => $end,
            'occurrences' => $occurrences,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        $data = $request->validate([
            'teacher_assignment_id' => ['required', 'exists:teacher_assignments,id'],
            'class_schedule_id' => ['required', 'exists:class_schedules,id'],
            'class_date' => ['required', 'date'],
            'start_time' => ['required', 'date_format:H:i'],
            'end_time' => ['required', 'date_format:H:i'],
            'source_origin' => ['required', 'in:shared,personal'],
            'shared_session_version_id' => ['nullable', 'exists:shared_session_versions,id'],
            'personal_session_id' => ['nullable', 'exists:personal_sessions,id'],
            'notes' => ['nullable', 'string'],
        ]);

        $assignment = TeacherAssignment::findOrFail($data['teacher_assignment_id']);
        if ($assignment->teacher_id !== $user->id || !$assignment->is_active) {
            return response()->json(['message' => 'Solo puedes planificar tus propias clases asignadas.'], 403);
        }

        $occurrence = collect($this->resolver->resolveOccurrences($data['class_date'], $data['class_date'], $user->id))
            ->first(fn (array $item) => $item['class_schedule_id'] === (int) $data['class_schedule_id']
                && $item['teacher_assignment_id'] === $assignment->id);

        if (!$occurrence || $occurrence['status'] === 'cancelled') {
            return response()->json(['message' => 'La fecha no corresponde a una clase activa de tu horario.'], 422);
        }

        if (substr($occurrence['start_time'], 0, 5) !== $data['start_time']
            || substr($occurrence['end_time'], 0, 5) !== $data['end_time']) {
            return response()->json(['message' => 'El horario de la clase cambió. Actualiza tu semana antes de vincular la sesión.'], 422);
        }

        if (WeeklyPlan::where('user_id', $user->id)
            ->where('class_schedule_id', $data['class_schedule_id'])
            ->whereDate('class_date', $data['class_date'])->exists()) {
            return response()->json(['message' => 'Esta clase ya tiene una sesión vinculada.'], 409);
        }

        $titleSnapshot = 'Sesión planificada';
        $sharedVersionId = $data['shared_session_version_id'] ?? null;
        $personalSessionId = $data['personal_session_id'] ?? null;

        if ($data['source_origin'] === 'shared') {
            if (!$sharedVersionId) {
                return response()->json(['message' => 'Debes indicar la versión exacta de la sesión compartida.'], 422);
            }
            $ver = SharedSessionVersion::with('session.group.members')->findOrFail($sharedVersionId);
            if (!$user->can('view', $ver->session)) {
                return response()->json(['message' => 'No tienes acceso a esa sesión compartida.'], 403);
            }
            if ($ver->session->grade_id !== $assignment->grade_id
                || $ver->session->subject_id !== $assignment->subject_id) {
                return response()->json(['message' => 'La sesión compartida debe corresponder al grado y área de esta clase.'], 422);
            }
            $personalSessionId = null;
            $titleSnapshot = "{$ver->session->title} (v{$ver->version_number})";
        } else {
            if (!$personalSessionId) {
                return response()->json(['message' => 'Debes seleccionar una sesión de Mis Sesiones.'], 422);
            }
            $ps = PersonalSession::findOrFail($personalSessionId);
            if (!$user->can('view', $ps)) {
                return response()->json(['message' => 'Acceso denegado a sesión personal ajena (RSEC-06).'], 403);
            }
            if ($ps->source_type === 'shared_ref') {
                if (!$ps->shared_session_version_id) {
                    return response()->json(['message' => 'La referencia compartida ya no está disponible.'], 422);
                }
                $ver = SharedSessionVersion::with('session.group.members')->findOrFail($ps->shared_session_version_id);
                if (!$user->can('view', $ver->session)) {
                    return response()->json(['message' => 'Ya no tienes acceso a esa sesión compartida.'], 403);
                }
                if ($ver->session->grade_id !== $assignment->grade_id
                    || $ver->session->subject_id !== $assignment->subject_id) {
                    return response()->json(['message' => 'La referencia no corresponde al grado y área de esta clase.'], 422);
                }
                $sharedVersionId = $ver->id;
                $data['source_origin'] = 'shared';
                $titleSnapshot = "{$ver->session->title} (v{$ver->version_number})";
            } else {
                $sharedVersionId = null;
                $titleSnapshot = $ps->title;
            }
        }

        if ($personalSessionId) {
            $ps = PersonalSession::where('id', $personalSessionId)->where('user_id', $user->id)->first();
            if ($ps) {
                $ps->increment('usage_count');
                $ps->update(['last_used_at' => now()]);
            }
        }

        $plan = WeeklyPlan::create([
            'user_id' => $user->id,
            'teacher_assignment_id' => $assignment->id,
            'class_schedule_id' => $data['class_schedule_id'],
            'class_date' => $data['class_date'],
            'start_time' => $occurrence['start_time'],
            'end_time' => $occurrence['end_time'],
            'source_origin' => $data['source_origin'],
            'shared_session_version_id' => $sharedVersionId,
            'personal_session_id' => $personalSessionId,
            'document_title_snapshot' => $titleSnapshot,
            'status' => 'planned',
            'notes' => $data['notes'] ?? null,
        ]);

        AuditLogger::log('weekly_planning.linked', 'weekly_planning', 'WeeklyPlan', $plan->id, [
            'source_origin' => $plan->source_origin,
            'shared_session_version_id' => $plan->shared_session_version_id,
        ]);

        return response()->json(['plan' => $plan->load(['sharedVersion', 'personalSession'])], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $plan = WeeklyPlan::findOrFail($id);
        if ($plan->user_id !== $request->user()->id) {
            return response()->json(['message' => 'Acceso denegado.'], 403);
        }

        $data = $request->validate([
            'status' => ['sometimes', 'in:planned,taught,rescheduled,cancelled'],
            'notes' => ['nullable', 'string'],
        ]);

        $plan->update($data);
        return response()->json(['plan' => $plan]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $plan = WeeklyPlan::findOrFail($id);
        if ($plan->user_id !== $request->user()->id) {
            return response()->json(['message' => 'Acceso denegado.'], 403);
        }
        $plan->delete();
        return response()->json(['message' => 'Planificación retirada de la clase.']);
    }
}
