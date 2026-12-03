<?php

namespace App\Modules\AuthRbac;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class UserController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $auth = $request->user();
        if (!$auth->isAdmin() && !$auth->isCoordinator() && !$auth->hasPermission('users.view')) {
            return response()->json(['message' => 'Acceso denegado.'], 403);
        }

        $users = User::with('role')->orderBy('name')->get()->map(fn (User $u) => [
            'id' => $u->id,
            'name' => $u->name,
            'email' => $u->email,
            'phone' => $u->phone,
            'specialty' => $u->specialty,
            'is_active' => $u->is_active,
            'role' => $u->role,
            'permissions' => [],
        ]);

        return response()->json(['users' => $users]);
    }

    public function store(Request $request): JsonResponse
    {
        $auth = $request->user();
        if (!$auth->isAdmin() && !$auth->hasPermission('users.create')) {
            return response()->json(['message' => 'Solo el Administrador puede crear usuarios.'], 403);
        }

        $data = $request->validate([
            'name' => ['required', 'string', 'max:140'],
            'email' => ['required', 'email', 'unique:users,email'],
            'password' => ['required', 'string', 'min:6'],
            'role_id' => ['required', 'exists:roles,id'],
            'phone' => ['nullable', 'string', 'max:40'],
            'specialty' => ['nullable', 'string', 'max:140'],
        ]);

        $user = User::create([
            'name' => $data['name'],
            'email' => $data['email'],
            'password' => $data['password'],
            'role_id' => $data['role_id'],
            'phone' => $data['phone'] ?? null,
            'specialty' => $data['specialty'] ?? null,
            'is_active' => true,
        ]);

        AuditLogger::log('users.created', 'users', 'User', $user->id, ['email' => $user->email]);

        return response()->json(['user' => $user->load('role')], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $auth = $request->user();
        if (!$auth->isAdmin() && !$auth->hasPermission('users.edit')) {
            return response()->json(['message' => 'Acceso denegado.'], 403);
        }

        $user = User::findOrFail($id);
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:140'],
            'role_id' => ['sometimes', 'exists:roles,id'],
            'specialty' => ['nullable', 'string', 'max:140'],
            'phone' => ['nullable', 'string', 'max:40'],
            'is_active' => ['sometimes', 'boolean'],
            'password' => ['nullable', 'string', 'min:6'],
        ]);

        if (empty($data['password'])) {
            unset($data['password']);
        }

        $user->update($data);
        AuditLogger::log('users.updated', 'users', 'User', $user->id);

        return response()->json(['user' => $user->fresh('role')]);
    }
}
