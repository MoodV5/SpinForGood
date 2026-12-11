<?php

namespace Tests\Feature;

use App\Models\CoinTransaction;
use App\Models\SpinLog;
use App\Models\User;
use Database\Seeders\ProjectSeeder;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Symfony\Component\Process\Process;
use Tests\TestCase;

class ConcurrencyTest extends TestCase
{
    use DatabaseMigrations;

    protected function setUp(): void
    {
        parent::setUp();
        if (DB::getDriverName() !== 'mysql') {
            $this->markTestSkipped('Row-lock concurrency is tested against MySQL/InnoDB.');
        }
        $this->seed(ProjectSeeder::class);
    }

    private function runConcurrent(User $user, array $requestIds): array
    {
        $start = (string) (microtime(true) + 1.5);
        $connection = config('database.connections.mysql');
        $processes = array_map(function (string $id) use ($user, $start, $connection): Process {
            $process = new Process([PHP_BINARY, base_path('tests/Fixtures/spin-worker.php'), (string) $user->id, $id, $start], base_path(), [
                'APP_ENV' => 'testing', 'DB_CONNECTION' => 'mysql', 'DB_HOST' => $connection['host'],
                'DB_PORT' => (string) $connection['port'], 'DB_DATABASE' => $connection['database'],
                'DB_USERNAME' => $connection['username'], 'DB_PASSWORD' => $connection['password'],
            ]);
            $process->setTimeout(20);
            $process->start();

            return $process;
        }, $requestIds);

        return array_map(function (Process $process): array {
            $process->wait();
            $this->assertSame(0, $process->getExitCode(), $process->getErrorOutput());

            return json_decode($process->getOutput(), true, flags: JSON_THROW_ON_ERROR);
        }, $processes);
    }

    public function test_simultaneous_duplicate_requests_consume_the_bet_only_once(): void
    {
        $user = User::factory()->create(['coins' => 100]);
        $id = (string) Str::uuid();
        $results = $this->runConcurrent($user, [$id, $id, $id, $id]);
        $this->assertSame([true, true, true, true], array_column($results, 'ok'));
        $this->assertSame(0, $user->fresh()->coins);
        $this->assertSame(1, SpinLog::count());
        $this->assertSame(1, CoinTransaction::count());
    }

    public function test_simultaneous_different_requests_cannot_spend_the_same_balance(): void
    {
        $user = User::factory()->create(['coins' => 100]);
        $results = $this->runConcurrent($user, [(string) Str::uuid(), (string) Str::uuid()]);
        $this->assertSame(1, count(array_filter($results, fn (array $result): bool => $result['ok'])));
        $this->assertSame(0, $user->fresh()->coins);
        $this->assertSame(1, SpinLog::count());
        $this->assertSame(1, CoinTransaction::count());
    }
}
