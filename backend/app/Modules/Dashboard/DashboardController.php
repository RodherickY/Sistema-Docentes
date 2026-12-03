<?php

namespace App\Modules\Dashboard;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\ClassSchedule;
use App\Models\CollaborationGroup;
use App\Models\CycleResponsibility;
use App\Models\NotificationItem;
use App\Models\PersonalSession;
use App\Models\PlanningCycle;
use App\Models\SharedSession;
use App\Models\SharedSessionVersion;
use App\Models\User;
use App\Services\ScheduleResolverService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function __construct(private readonly ScheduleResolverService $resolver)
    {
    }

    public function index(Request $request): JsonResponse
    {
        $user = $request->user()->load('role');
        $roleSlug = $user->role?->slug ?? 'teacher';

        $unreadNotifications = NotificationItem::where('user_id', $user->id)
            ->whereNull('read_at')
            ->orderByDesc('created_at')
            ->limit(5)
            ->get();

        if ($roleSlug !== 'admin' && $roleSlug !== 'coordinator') {
            $monday = Carbon::now()->startOfWeek(Carbon::MONDAY)->toDateString();
            $sunday = Carbon::parse($monday)->addDays(6)->toDateString();
            $upcomingClasses = $this->resolver->resolveOccurrences($monday, $sunday, $user->id, true);

            $plannedCount = collect($upcomingClasses)->filter(fn ($c) => !empty($c['weekly_plan']))->count();

            $pendingResp = CycleResponsibility::with(['subject', 'proposer:id,name'])
                ->where('assigned_to', $user->id)
                ->whereIn('status', ['proposed', 'accepted'])
                ->orderBy('due_date')
                ->limit(6)
                ->get();

            $recentShared = SharedSession::with(['subject', 'grade', 'author:id,name', 'latestVersion'])
                ->whereHas('group.members', fn ($q) => $q->where('user_id', $user->id))
                ->orderByDesc('updated_at')
                ->limit(5)
                ->get();

            return response()->json([
                'role' => 'teacher',
                'stats' => [
                    'classes_this_week' => count($upcomingClasses),
                    'planned_classes' => $plannedCount,
                    'pending_responsibilities' => $pendingResp->where('status', 'proposed')->count(),
                    'personal_sessions' => PersonalSession::where('user_id', $user->id)->count(),
                ],
                'upcoming_classes' => $upcomingClasses,
                'pending_responsibilities' => $pendingResp,
                'recent_shared_sessions' => $recentShared,
                'unread_notifications' => $unreadNotifications,
            ]);
        }

        if ($roleSlug === 'coordinator') {
            $groups = CollaborationGroup::with(['grade', 'cycles.responsibilities'])
                ->withCount(['members', 'sharedSessions'])
                ->where('is_active', true)
                ->get()
                ->map(function (CollaborationGroup $g) {
                    $allResp = $g->cycles->flatMap->responsibilities;
                    return [
                        'id' => $g->id,
                        'name' => $g->name,
                        'grade_name' => $g->grade?->name ?? '',
                        'members_count' => $g->members_count,
                        'cycles_count' => $g->cycles->count(),
                        'shared_sessions_count' => $g->shared_sessions_count,
                        'completed_responsibilities' => $allResp->where('status', 'completed')->count(),
                        'total_responsibilities' => $allResp->count(),
                    ];
                });

            return response()->json([
                'role' => 'coordinator',
                'stats' => [
                    'active_groups' => $groups->count(),
                    'active_cycles' => PlanningCycle::where('status', 'active')->count(),
                    'shared_sessions' => SharedSession::count(),
                    'active_teachers' => User::where('is_active', true)
                        ->whereHas('role', fn ($q) => $q->where('slug', 'teacher'))
                        ->count(),
                ],
                'groups_overview' => $groups,
                'recent_shared_sessions' => SharedSession::with(['subject', 'grade', 'author:id,name', 'latestVersion'])
                    ->orderByDesc('updated_at')
                    ->limit(6)
                    ->get(),
                'unread_notifications' => $unreadNotifications,
            ]);
        }

        // Admin
        $groups = CollaborationGroup::with(['grade', 'cycles.responsibilities'])
            ->withCount(['members', 'sharedSessions'])
            ->where('is_active', true)
            ->get()
            ->map(function (CollaborationGroup $g) {
                $allResp = $g->cycles->flatMap->responsibilities;
                return [
                    'id' => $g->id,
                    'name' => $g->name,
                    'grade_name' => $g->grade?->name ?? '',
                    'members_count' => $g->members_count,
                    'cycles_count' => $g->cycles->count(),
                    'shared_sessions_count' => $g->shared_sessions_count,
                    'completed_responsibilities' => $allResp->where('status', 'completed')->count(),
                    'total_responsibilities' => $allResp->count(),
                ];
            });

        $logs = AuditLog::with('user:id,name')->orderByDesc('created_at')->limit(8)->get()->map(fn ($l) => [
            'id' => $l->id,
            'action' => $l->action,
            'module' => $l->module,
            'user_name' => $l->user?->name,
            'created_at' => $l->created_at,
        ]);

        return response()->json([
            'role' => 'admin',
            'stats' => [
                'active_users' => User::where('is_active', true)->count(),
                'active_schedules' => ClassSchedule::where('is_active', true)->count(),
                'active_groups' => CollaborationGroup::where('is_active', true)->count(),
                'stored_files' => SharedSessionVersion::count(),
            ],
            'groups_overview' => $groups,
            'recent_shared_sessions' => SharedSession::with(['subject', 'grade', 'author:id,name', 'latestVersion'])
                ->orderByDesc('updated_at')
                ->limit(5)
                ->get(),
            'recent_audit_logs' => $logs,
            'unread_notifications' => $unreadNotifications,
        ]);
    }

    public function auditLogs(Request $request): JsonResponse
    {
        $user = $request->user();
        if (!$user->isAdmin() && !$user->isCoordinator()) {
            return response()->json(['message' => 'Acceso denegado.'], 403);
        }

        $logs = AuditLog::with('user:id,name,email')
            ->orderByDesc('created_at')
            ->limit(100)
            ->get();

        return response()->json(['logs' => $logs]);
    }
}
