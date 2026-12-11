<?php

namespace Database\Factories;

use App\Models\Project;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Project> */
class ProjectFactory extends Factory
{
    public function definition(): array
    {
        return ['name' => fake()->words(3, true), 'country' => 'ケニア', 'region' => 'アフリカ',
            'description' => fake()->sentence(), 'emoji' => '💧', 'flag' => '🇰🇪', 'goal' => 100000,
            'initial_amount' => 0, 'return_percent' => 25, 'luck_stars' => 5, 'is_active' => true];
    }
}
