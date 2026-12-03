<?php

namespace App\Modules\Notifications;

use App\Http\Controllers\Controller;
use App\Models\CycleResponsibility;
use App\Models\NotificationItem;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $unreadCount = NotificationItem::where('user_id', $user->id)->whereNull('read_at')->count();

        if ($request->boolean('summary')) {
            return response()->json(['unread_count' => $unreadCount]);
        }

        $notifications = NotificationItem::where('user_id', $user->id)
            ->orderByDesc('created_at')
            ->limit(40)
            ->get();

        $tasks = CycleResponsibility::with(['subject', 'proposer:id,name'])
            ->where('assigned_to', $user->id)
            ->whereIn('status', ['proposed', 'accepted', 'in_progress'])
            ->orderBy('due_date')
            ->get();

        return response()->json([
            'unread_count' => $unreadCount,
            'notifications' => $notifications,
            'tasks' => $tasks,
        ]);
    }

    public function markRead(Request $request, int $id): JsonResponse
    {
        $notif = NotificationItem::where('user_id', $request->user()->id)->findOrFail($id);
        $notif->update(['read_at' => now()]);
        return response()->json(['notification' => $notif]);
    }
}
