<?php

namespace Database\Factories;

use App\Models\Project;
use App\Models\SpinLog;
use App\Models\User;
use App\Services\SlotEngine;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<SpinLog> */
class SpinLogFactory extends Factory
{
    public function definition(): array
    {
        $result = app(SlotEngine::class)->spin(10, 25, fn (): float => 0.0);

        return ['user_id' => User::factory(), 'project_id' => Project::factory(), 'request_id' => fake()->uuid(),
            'sequence' => 1, 'bet' => 10, 'raw_payout' => $result['rawPayout'], 'payout' => $result['payout'],
            'donation' => $result['donationAmount'], 'return_percent' => 25, 'rules_version' => 1,
            'project_name' => 'テスト支援先', 'result' => $result];
    }
}
