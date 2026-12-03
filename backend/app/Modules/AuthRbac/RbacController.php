<?php

namespace App\Modules\AuthRbac;

use App\Http\Controllers\Controller;
use App\Models\Module;
use App\Models\Role;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class RbacController extends Controller
{
    public function matrix(Request $request): JsonResponse
    {
        $auth = $request->user();
        if (!$auth->isAdmin() && !$auth->hasPermission('roles.view')) {
            return response()->json(['message' => 'Acceso denegado a la matriz RBAC.'], 403);
        }

        return response()->json([
            'roles' => Role::with('permissions')->orderBy('id')->get(),
            'modules' => Module::with('permissions')->orderBy('display_order')->get(),
        ]);
    }

    public function storeRole(Request $request): JsonResponse
    {
        $auth = $request->user();
        if (!$auth->isAdmin() && !$auth->hasPermission('roles.manage')) {
            return response()->json(['message' => 'Solo el Administrador puede crear roles.'], 403);
        }

        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:255'],
        ]);

        $slug = Str::slug($data['name'], '_');
        if (Role::where('slug', $slug)->exists()) {
            $slug .= '_' . rand(10, 99);
        }

        $role = Role::create([
            'slug' => $slug,
            'name' => $data['name'],
            'description' => $data['description'] ?? null,
            'is_system' => false,
        ]);

        AuditLogger::log('rbac.role_created', 'roles', 'Role', $role->id, ['slug' => $role->slug]);

        return response()->json(['role' => $role->load('permissions')], 201);
    }

    public function destroyRole(Request $request, int $id): JsonResponse
    {
        $auth = $request->user();
        if (!$auth->isAdmin() && !$auth->hasPermission('roles.manage')) {
            return response()->json(['message' => 'Acceso denegado.'], 403);
        }

        $role = Role::findOrFail($id);
        if ($role->is_system) {
            return response()->json([
                'message' => 'Los roles base del sistema (Administrador, Coordinador académico, Profesor) están protegidos contra eliminación.',
            ], 422);
        }

        $role->delete();
        AuditLogger::log('rbac.role_deleted', 'roles', 'Role', $id);

        return response()->json(['message' => 'Rol eliminado.']);
    }

    public function updateRolePermissions(Request $request, int $id): JsonResponse
    {
        $auth = $request->user();
        if (!$auth->isAdmin() && !$auth->hasPermission('roles.manage')) {
            return response()->json(['message' => 'Solo el Administrador puede editar permisos.'], 403);
        }

        $role = Role::findOrFail($id);
        $data = $request->validate([
            'permission_ids' => ['required', 'array'],
            'permission_ids.*' => ['integer', 'exists:permissions,id'],
        ]);

        $role->permissions()->sync($data['permission_ids']);

        AuditLogger::log('rbac.permissions_updated', 'roles', 'Role', $role->id, [
            'role_slug' => $role->slug,
            'permissions_count' => count($data['permission_ids']),
        ]);

        return response()->json(['role' => $role->fresh('permissions')]);
    }
}
