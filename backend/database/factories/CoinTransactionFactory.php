<?php

namespace Database\Factories;

use App\Models\CoinTransaction;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<CoinTransaction> */
class CoinTransactionFactory extends Factory
{
    public function definition(): array
    {
        return ['user_id' => User::factory(), 'request_id' => fake()->uuid(), 'type' => 'refill', 'amount' => 1000, 'balance_after' => 1000];
    }
}
