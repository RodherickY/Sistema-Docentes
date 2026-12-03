<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Module extends Model
{
    protected $fillable = ['slug', 'name', 'display_order'];

    public function permissions(): HasMany
    {
        return $this->hasMany(Permission::class)->orderBy('id');
    }
}
