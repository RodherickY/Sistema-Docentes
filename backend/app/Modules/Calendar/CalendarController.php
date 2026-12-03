<?php

namespace App\Modules\Calendar;

use App\Http\Controllers\Controller;
use App\Models\AcademicEvent;
use App\Models\CycleResponsibility;
use App\Services\AuditLogger;
use App\Services\ScheduleResolverService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CalendarController extends Controller
{
    public function __construct(private readonly ScheduleResolverService $resolver)
    {
    }

    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'start' => ['required', 'date'],
            'end' => ['required', 'date', 'after_or_equal:start'],
        ]);

        $user = $request->user();
        $start = Carbon::parse($request->string('start')->toString())->toDateString();
        $end = Carbon::parse($request->string('end')->toString())->toDateString();

        $items = [];

        // 1. Scheduled classes (for teacher: own; for admin/coordinator: all or limited)
        $occurrences = $this->resolver->resolveOccurrences(
            $start,
            $end,
            !$user->isAdmin() && !$user->isCoordinator() ? $user->id : null,
            !$user->isAdmin() && !$user->isCoordinator()
        );

        foreach ($occurrences as $occ) {
            $planTitle = $occ['weekly_plan']?->document_title_snapshot;
            $items[] = [
                'id' => "cls-{$occ['class_schedule_id']}-{$occ['class_date']}",
                'kind' => 'class',
                'title' => ($occ['subject']?->name ?? 'Clase') . ' · ' . ($occ['grade']?->name ?? '') . ' ' . ($occ['section']?->name ?? ''),
                'date' => $occ['class_date'],
                'start_time' => $occ['start_time'],
                'end_time' => $occ['end_time'],
                'subtitle' => $planTitle ? "Sesión: {$planTitle}" : 'Sin sesión vinculada aún',
                'badge' => $occ['status'] === 'cancelled' ? 'Cancelada' : ($planTitle ? 'Planificada' : 'Clase'),
            ];
        }

        // 2. Institutional events
        $events = AcademicEvent::whereDate('start_datetime', '<=', $end)
            ->whereDate('end_datetime', '>=', $start)
            ->orderBy('start_datetime')
            ->get();

        foreach ($events as $ev) {
            $items[] = [
                'id' => "ev-{$ev->id}",
                'kind' => 'event',
                'title' => $ev->title,
                'date' => $ev->start_datetime->toDateString(),
                'start_time' => $ev->all_day ? null : $ev->start_datetime->format('H:i'),
                'end_time' => $ev->all_day ? null : $ev->end_datetime->format('H:i'),
                'subtitle' => $ev->description,
                'badge' => ucfirst($ev->event_type),
            ];
        }

        // 3. Responsibility deadlines
        $respQuery = CycleResponsibility::with(['subject', 'assignee:id,name'])
            ->whereBetween('due_date', [$start, $end]);
        if (!$user->isAdmin() && !$user->isCoordinator()) {
            $respQuery->where('assigned_to', $user->id);
        }

        foreach ($respQuery->get() as $resp) {
            $items[] = [
                'id' => "resp-{$resp->id}",
                'kind' => 'deadline',
                'title' => "Entrega: {$resp->title}",
                'date' => $resp->due_date,
                'start_time' => null,
                'end_time' => null,
                'subtitle' => ($resp->subject?->name ?? '') . ' · ' . ($resp->assignee?->name ?? ''),
                'badge' => 'Vencimiento',
            ];
        }

        return response()->json(['items' => $items]);
    }

    public function storeEvent(Request $request): JsonResponse
    {
        $user = $request->user();
        if (!$user->isAdmin() && !$user->isCoordinator()) {
            return response()->json(['message' => 'Solo Administrador o Coordinador pueden crear eventos institucionales.'], 403);
        }

        $data = $request->validate([
            'academic_year_id' => ['required', 'exists:academic_years,id'],
            'title' => ['required', 'string', 'max:180'],
            'description' => ['nullable', 'string'],
            'event_type' => ['required', 'in:institutional,holiday,deadline,meeting,exam'],
            'start_datetime' => ['required', 'date'],
            'end_datetime' => ['required', 'date', 'after_or_equal:start_datetime'],
            'all_day' => ['boolean'],
        ]);

        $event = AcademicEvent::create([
            'academic_year_id' => $data['academic_year_id'],
            'title' => $data['title'],
            'description' => $data['description'] ?? null,
            'event_type' => $data['event_type'],
            'start_datetime' => $data['start_datetime'],
            'end_datetime' => $data['end_datetime'],
            'all_day' => $data['all_day'] ?? true,
            'created_by' => $user->id,
        ]);

        AuditLogger::log('calendar.event_created', 'calendar', 'AcademicEvent', $event->id);

        return response()->json(['event' => $event], 201);
    }
}
