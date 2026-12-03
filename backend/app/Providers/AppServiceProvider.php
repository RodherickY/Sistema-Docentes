<?php

namespace App\Providers;

use App\Models\Document;
use App\Models\PersonalSession;
use App\Models\SharedSession;
use App\Policies\DocumentPolicy;
use App\Policies\PersonalSessionPolicy;
use App\Policies\SharedSessionPolicy;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Gate::policy(PersonalSession::class, PersonalSessionPolicy::class);
        Gate::policy(SharedSession::class, SharedSessionPolicy::class);
        Gate::policy(Document::class, DocumentPolicy::class);
    }
}
