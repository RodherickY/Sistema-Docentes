<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CheckPermission
{
    public function handle(Request $request, Closure $next, string $permission = ''): Response
    {
        $user = $request->user();
        if (!$user || !$user->is_active) {
            return response()->json(['message' => 'No autenticado o cuenta inactiva.'], 401);
        }

        if ($permission !== '' && !$user->hasPermission($permission)) {
            return response()->json([
                'message' => "No tienes permiso para realizar esta acción ({$permission}).",
            ], 403);
        }

        return $next($request);
    }
}
