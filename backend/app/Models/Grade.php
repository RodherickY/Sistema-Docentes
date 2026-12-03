<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Grade extends Model
{
    protected $fillable = ['name', 'level', 'order_index'];

    public function sections(): HasMany
    {
        return $this->hasMany(Section::class);
    }
}
