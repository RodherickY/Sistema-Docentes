<?php

namespace App\Policies;

use App\Models\PersonalSession;
use App\Models\User;

class PersonalSessionPolicy
{
    public function view(User $user, PersonalSession $session): bool
    {
        return $session->user_id === $user->id;
    }

    public function update(User $user, PersonalSession $session): bool
    {
        return $this->view($user, $session);
    }

    public function delete(User $user, PersonalSession $session): bool
    {
        return $this->view($user, $session);
    }
}
