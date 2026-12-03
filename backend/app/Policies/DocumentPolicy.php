<?php

namespace App\Policies;

use App\Models\Document;
use App\Models\User;

class DocumentPolicy
{
    public function view(User $user, Document $document): bool
    {
        return match ($document->scope) {
            'personal' => $document->owner_id === $user->id,
            'institutional' => true,
            'group' => $user->isAdmin()
                || $user->isCoordinator()
                || $document->group?->members()->where('user_id', $user->id)->exists() === true,
            default => false,
        };
    }

    public function update(User $user, Document $document): bool
    {
        return match ($document->scope) {
            'institutional' => $user->isAdmin() || $user->isCoordinator(),
            'group' => $user->isAdmin()
                || (!$user->isCoordinator() && $document->group?->members()->where('user_id', $user->id)->exists() === true),
            default => false,
        };
    }
}
