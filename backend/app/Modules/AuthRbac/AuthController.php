<?php

namespace App\Modules\AuthRbac;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::with('role.permissions')->where('email', $data['email'])->first();

        if (!$user || !Hash::check($data['password'], $user->password)) {
            AuditLogger::log('auth.login_failed', 'users', null, null, ['email' => $data['email']]);
            return response()->json(['message' => 'Credenciales inválidas.'], 401);
        }

        if (!$user->is_active) {
            return response()->json(['message' => 'Tu cuenta se encuentra desactivada.'], 403);
        }

        $user->forceFill(['last_login_at' => now()])->save();
        $token = $user->createToken('siged-web')->plainTextToken;

        AuditLogger::log('auth.login', 'users', 'User', $user->id, ['role' => $user->role?->slug], $user->id);

        return response()->json([
            'token' => $token,
            'user' => $this->formatUser($user),
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        $user = $request->user()->load('role.permissions');
        return response()->json(['user' => $this->formatUser($user)]);
    }

    public function logout(Request $request): JsonResponse
    {
        $user = $request->user();
        $user?->currentAccessToken()?->delete();
        if ($user) {
            AuditLogger::log('auth.logout', 'users', 'User', $user->id, [], $user->id);
        }
        return response()->json(['message' => 'Sesión cerrada correctamente.']);
    }

    private function formatUser(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $user->phone,
            'specialty' => $user->specialty,
            'is_active' => $user->is_active,
            'role' => $user->role,
            'permissions' => $user->effectivePermissionSlugs(),
        ];
    }
}
