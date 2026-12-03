<?php

use App\Modules\AcademicStructure\AcademicController;
use App\Modules\AcademicStructure\ScheduleController;
use App\Modules\AuthRbac\AuthController;
use App\Modules\AuthRbac\RbacController;
use App\Modules\AuthRbac\UserController;
use App\Modules\Calendar\CalendarController;
use App\Modules\Collaboration\CollaborationController;
use App\Modules\Dashboard\DashboardController;
use App\Modules\Documentation\DocumentController;
use App\Modules\Notifications\NotificationController;
use App\Modules\PersonalSessions\PersonalSessionController;
use App\Modules\SharedSessions\SharedSessionController;
use App\Modules\WeeklyPlanning\WeeklyPlanController;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::get('/health', function () {
        DB::select('SELECT 1');
        return response()->json([
            'status' => 'ok',
            'service' => 'SIGED Modular Monolith API',
            'timestamp' => now()->toIso8601String(),
        ]);
    });

    Route::post('/auth/login', [AuthController::class, 'login']);

    Route::middleware(['auth:sanctum', 'active'])->group(function () {
        // M1: Auth, Users & RBAC Matrix
        Route::get('/auth/me', [AuthController::class, 'me']);
        Route::post('/auth/logout', [AuthController::class, 'logout']);

        Route::get('/users', [UserController::class, 'index'])->middleware('perm:users.view');
        Route::post('/users', [UserController::class, 'store'])->middleware('perm:users.create');
        Route::put('/users/{id}', [UserController::class, 'update'])->middleware('perm:users.edit');

        Route::get('/rbac/matrix', [RbacController::class, 'matrix'])->middleware('perm:roles.view');
        Route::post('/rbac/roles', [RbacController::class, 'storeRole'])->middleware('perm:roles.manage');
        Route::delete('/rbac/roles/{id}', [RbacController::class, 'destroyRole'])->middleware('perm:roles.manage');
        Route::put('/rbac/roles/{id}/permissions', [RbacController::class, 'updateRolePermissions'])->middleware('perm:roles.manage');

        // M2: Academic Structure & Schedules
        Route::get('/academic/catalogs', [AcademicController::class, 'catalogs'])->middleware('perm:academic.view');
        Route::post('/academic/years', [AcademicController::class, 'storeYear'])->middleware('perm:academic.create');
        Route::get('/academic/assignments', [AcademicController::class, 'assignments'])->middleware('perm:academic.view');
        Route::post('/academic/assignments', [AcademicController::class, 'storeAssignment'])->middleware('perm:academic.create');
        Route::delete('/academic/assignments/{id}', [AcademicController::class, 'destroyAssignment'])->middleware('perm:academic.delete');

        Route::get('/schedules', [ScheduleController::class, 'index'])->middleware('perm:schedules.view');
        Route::post('/schedules', [ScheduleController::class, 'store'])->middleware('perm:schedules.create');
        Route::put('/schedules/{id}', [ScheduleController::class, 'update'])->middleware('perm:schedules.edit');
        Route::delete('/schedules/{id}', [ScheduleController::class, 'destroy'])->middleware('perm:schedules.delete');
        Route::post('/schedules/{id}/exceptions', [ScheduleController::class, 'storeException'])->middleware('perm:schedules.edit');

        // M3: Collaboration
        Route::get('/collaboration/groups', [CollaborationController::class, 'groups'])->middleware('perm:collaboration.view');
        Route::post('/collaboration/groups', [CollaborationController::class, 'storeGroup'])->middleware('perm:collaboration.create');
        Route::get('/collaboration/groups/{id}', [CollaborationController::class, 'showGroup'])->middleware('perm:collaboration.view');
        Route::put('/collaboration/groups/{id}', [CollaborationController::class, 'updateGroup'])->middleware('perm:collaboration.edit');
        Route::delete('/collaboration/groups/{id}', [CollaborationController::class, 'destroyGroup'])->middleware('perm:collaboration.delete');
        Route::post('/collaboration/groups/{id}/members', [CollaborationController::class, 'addMember'])->middleware('perm:collaboration.edit');
        Route::post('/collaboration/groups/{id}/cycles', [CollaborationController::class, 'storeCycle'])->middleware('perm:collaboration.create');
        Route::post('/collaboration/cycles/{cycleId}/responsibilities', [CollaborationController::class, 'storeResponsibility'])->middleware('perm:collaboration.create');
        Route::post('/collaboration/responsibilities/{id}/respond', [CollaborationController::class, 'respondResponsibility'])->middleware('perm:collaboration.edit');

        // M4: Shared Sessions Bank
        Route::get('/shared-sessions', [SharedSessionController::class, 'index'])->middleware('perm:shared_sessions.view');
        Route::post('/shared-sessions', [SharedSessionController::class, 'store'])->middleware('perm:shared_sessions.upload');
        Route::post('/shared-sessions/{id}/versions', [SharedSessionController::class, 'storeVersion'])->middleware('perm:shared_sessions.upload');
        Route::get('/shared-sessions/versions/{versionId}/download', [SharedSessionController::class, 'downloadVersion'])->middleware('perm:shared_sessions.download');

        // M5: Personal Sessions (Private RSEC-06)
        Route::get('/personal-sessions', [PersonalSessionController::class, 'index'])->middleware('perm:personal_sessions.view');
        Route::post('/personal-sessions', [PersonalSessionController::class, 'store'])->middleware('perm:personal_sessions.upload');
        Route::post('/personal-sessions/{id}/replace-file', [PersonalSessionController::class, 'replaceFile'])->middleware('perm:personal_sessions.edit');
        Route::get('/personal-sessions/{id}/download', [PersonalSessionController::class, 'download'])->middleware('perm:personal_sessions.download');
        Route::delete('/personal-sessions/{id}', [PersonalSessionController::class, 'destroy'])->middleware('perm:personal_sessions.delete');

        // M6: Weekly Planning
        Route::get('/weekly-plans', [WeeklyPlanController::class, 'index'])->middleware('perm:weekly_planning.view');
        Route::post('/weekly-plans', [WeeklyPlanController::class, 'store'])->middleware('perm:weekly_planning.create');
        Route::patch('/weekly-plans/{id}', [WeeklyPlanController::class, 'update'])->middleware('perm:weekly_planning.edit');
        Route::delete('/weekly-plans/{id}', [WeeklyPlanController::class, 'destroy'])->middleware('perm:weekly_planning.delete');

        // M7: Calendar
        Route::get('/calendar', [CalendarController::class, 'index'])->middleware('perm:calendar.view');
        Route::post('/calendar/events', [CalendarController::class, 'storeEvent'])->middleware('perm:calendar.create');

        // M8: Transversal Documentation
        Route::get('/documents', [DocumentController::class, 'index'])->middleware('perm:documentation.view');
        Route::post('/documents', [DocumentController::class, 'store'])->middleware('perm:documentation.upload');
        Route::post('/documents/{id}/versions', [DocumentController::class, 'storeVersion'])->middleware('perm:documentation.upload');
        Route::get('/documents/versions/{versionId}/download', [DocumentController::class, 'downloadVersion'])->middleware('perm:documentation.download');

        // M9: Tasks & Notifications
        Route::get('/notifications', [NotificationController::class, 'index'])->middleware('perm:notifications.view');
        Route::post('/notifications/{id}/read', [NotificationController::class, 'markRead'])->middleware('perm:notifications.manage');

        // M10: Dashboard & Audit
        Route::get('/dashboard', [DashboardController::class, 'index'])->middleware('perm:dashboard.view');
        Route::get('/audit-logs', [DashboardController::class, 'auditLogs'])->middleware('perm:audit.view');
    });
});
