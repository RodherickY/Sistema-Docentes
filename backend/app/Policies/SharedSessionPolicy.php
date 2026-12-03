<?php

namespace App\Policies;

use App\Models\CollaborationGroup;
use App\Models\SharedSession;
use App\Models\User;

class SharedSessionPolicy
{
    public function view(User $user, SharedSession $session): bool
    {
        return $user->isAdmin()
            || $user->isCoordinator()
            || $session->group->members()->where('user_id', $user->id)->exists();
    }

    public function create(User $user, CollaborationGroup $group): bool
    {
        return $user->isAdmin()
            || (!$user->isCoordinator() && $group->members()->where('user_id', $user->id)->exists());
    }

    public function update(User $user, SharedSession $session): bool
    {
        return $this->create($user, $session->group);
    }
}
