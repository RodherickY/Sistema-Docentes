<?php

namespace App\Modules\AcademicStructure;

use App\Http\Controllers\Controller;
use App\Models\ClassSchedule;
use App\Models\NotificationItem;
use App\Models\ScheduleException;
use App\Models\TeacherAssignment;
use App\Services\AuditLogger;
use App\Services\ScheduleResolverService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ScheduleController extends Controller
{
    public function __construct(private readonly ScheduleResolverService $resolver)
    {
    }

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $teacherId = !$user->isAdmin() && !$user->isCoordinator()
            ? $user->id
            : ($request->filled('teacher_id') ? $request->integer('teacher_id') : null);

        $schedulesQuery = ClassSchedule::with([
            'assignment.teacher:id,name,email',
            'assignment.grade',
            'assignment.section',
            'assignment.subject',
            'exceptions',
        ])->where('is_active', true);

        if ($teacherId !== null) {
            $schedulesQuery->whereHas('assignment', fn ($q) => $q->where('teacher_id', $teacherId));
        }

        $occurrences = [];
        if ($request->filled('week_start')) {
            $start = Carbon::parse($request->string('week_start')->toString())->toDateString();
            $end = Carbon::parse($start)->addDays(6)->toDateString();
            $occurrences = $this->resolver->resolveOccurrences($start, $end, $teacherId, !$user->isAdmin() && !$user->isCoordinator());
        }

        return response()->json([
            'schedules' => $schedulesQuery->orderBy('day_of_week')->orderBy('start_time')->get(),
            'occurrences' => $occurrences,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        if (!$request->user()->isAdmin()) {
            return response()->json(['message' => 'Solo el Administrador puede registrar horarios.'], 403);
        }

        $data = $request->validate([
            'teacher_assignment_id' => ['required', 'exists:teacher_assignments,id'],
            'day_of_week' => ['required', 'integer', 'between:1,7'],
            'start_time' => ['required', 'date_format:H:i'],
            'end_time' => ['required', 'date_format:H:i', 'after:start_time'],
            'classroom' => ['nullable', 'string', 'max:80'],
            'valid_from' => ['nullable', 'date'],
            'valid_to' => ['nullable', 'date'],
        ]);

        $assignment = TeacherAssignment::with('academicYear')->findOrFail($data['teacher_assignment_id']);

        $schedule = ClassSchedule::create([
            'teacher_assignment_id' => $assignment->id,
            'day_of_week' => $data['day_of_week'],
            'start_time' => $data['start_time'],
            'end_time' => $data['end_time'],
            'classroom' => $data['classroom'] ?? null,
            'valid_from' => $data['valid_from'] ?? $assignment->academicYear->start_date,
            'valid_to' => $data['valid_to'] ?? $assignment->academicYear->end_date,
            'is_active' => true,
            'updated_by' => $request->user()->id,
        ]);

        AuditLogger::log('schedules.created', 'schedules', 'ClassSchedule', $schedule->id);

        return response()->json(['schedule' => $schedule->load('assignment')], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        if (!$request->user()->isAdmin()) {
            return response()->json(['message' => 'Solo el Administrador puede modificar horarios.'], 403);
        }

        $schedule = ClassSchedule::findOrFail($id);
        $data = $request->validate([
            'day_of_week' => ['sometimes', 'integer', 'between:1,7'],
            'start_time' => ['sometimes', 'date_format:H:i'],
            'end_time' => ['sometimes', 'date_format:H:i'],
            'classroom' => ['nullable', 'string', 'max:80'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $data['updated_by'] = $request->user()->id;
        $schedule->update($data);

        AuditLogger::log('schedules.updated', 'schedules', 'ClassSchedule', $schedule->id);

        return response()->json(['schedule' => $schedule->fresh('assignment')]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        if (!$request->user()->isAdmin()) {
            return response()->json(['message' => 'Acceso denegado.'], 403);
        }

        $schedule = ClassSchedule::findOrFail($id);
        $schedule->update(['is_active' => false, 'updated_by' => $request->user()->id]);
        AuditLogger::log('schedules.deleted', 'schedules', 'ClassSchedule', $id);

        return response()->json(['message' => 'Bloque horario desactivado.']);
    }

    public function storeException(Request $request, int $id): JsonResponse
    {
        if (!$request->user()->isAdmin()) {
            return response()->json(['message' => 'Solo el Administrador puede reprogramar o cancelar fechas.'], 403);
        }

        $schedule = ClassSchedule::with('assignment.subject')->findOrFail($id);
        $data = $request->validate([
            'original_date' => ['required', 'date'],
            'exception_type' => ['required', 'in:rescheduled,cancelled,extra'],
            'new_date' => ['nullable', 'date', 'required_if:exception_type,rescheduled'],
            'new_start_time' => ['nullable', 'date_format:H:i'],
            'new_end_time' => ['nullable', 'date_format:H:i'],
            'new_classroom' => ['nullable', 'string', 'max:80'],
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        $exception = ScheduleException::create([
            'class_schedule_id' => $schedule->id,
            'original_date' => $data['original_date'],
            'exception_type' => $data['exception_type'],
            'new_date' => $data['new_date'] ?? null,
            'new_start_time' => $data['new_start_time'] ?? null,
            'new_end_time' => $data['new_end_time'] ?? null,
            'new_classroom' => $data['new_classroom'] ?? null,
            'reason' => $data['reason'] ?? null,
            'created_by' => $request->user()->id,
        ]);

        if ($schedule->assignment) {
            NotificationItem::create([
                'user_id' => $schedule->assignment->teacher_id,
                'type' => 'schedule_change',
                'title' => 'Actualización de horario',
                'body' => sprintf(
                    'Tu clase de %s del %s fue marcada como "%s". %s',
                    $schedule->assignment->subject?->name ?? 'Curso',
                    $data['original_date'],
                    $data['exception_type'] === 'cancelled' ? 'Cancelada' : 'Reprogramada',
                    $data['reason'] ?? ''
                ),
                'action_url' => '/weekly-planning',
                'reference_type' => 'ScheduleException',
                'reference_id' => $exception->id,
            ]);
        }

        AuditLogger::log('schedules.exception_created', 'schedules', 'ScheduleException', $exception->id);

        return response()->json(['exception' => $exception], 201);
    }
}
