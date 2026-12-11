<?php

namespace App\Services;

use App\Http\Resources\ProjectResource;
use App\Http\Resources\SpinLogResource;
use App\Models\CoinTransaction;
use App\Models\Project;
use App\Models\SpinLog;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Support\Facades\DB;

class GameService
{
    public function __construct(private SlotEngine $engine) {}

    public function spin(User $actor, string $requestId, int $bet, int $projectId): array
    {
        return DB::transaction(function () use ($actor, $requestId, $bet, $projectId): array {
            $user = User::query()->lockForUpdate()->findOrFail($actor->id);
            if ($user->is_suspended) {
                $this->fail('ACCOUNT_SUSPENDED', 'このアカウントは利用停止中です。', 403);
            }
            $previous = CoinTransaction::query()->where('user_id', $user->id)->where('request_id', $requestId)->first();
            if ($previous) {
                $log = SpinLog::query()->where('user_id', $user->id)->where('request_id', $requestId)->first();
                if ($previous->type !== 'spin' || ! $log || $log->bet !== $bet || $log->project_id !== $projectId) {
                    $this->fail('REQUEST_MISMATCH', '同じ要求IDに異なる操作が指定されました。', 409);
                }

                return ['result' => $log->result, 'snapshot' => $this->snapshot($user)];
            }
            $project = Project::query()->where('is_active', true)->find($projectId);
            if (! $project) {
                $this->fail('PROJECT_UNAVAILABLE', 'この支援先は現在選択できません。', 422);
            }
            if ($user->coins < $bet) {
                $this->fail('INSUFFICIENT_COINS', 'コインが足りません。', 422);
            }
            $result = $this->engine->spin($bet, $project->return_percent);
            $user->coins = $user->coins - $bet + $result['payout'];
            $user->total_spins++;
            $user->total_wins += (int) $result['isWin'];
            $user->total_donated += $result['donationAmount'];
            $user->version++;
            $user->save();
            SpinLog::create([
                'user_id' => $user->id, 'project_id' => $project->id, 'request_id' => $requestId,
                'sequence' => $user->total_spins, 'bet' => $bet, 'raw_payout' => $result['rawPayout'],
                'payout' => $result['payout'], 'donation' => $result['donationAmount'],
                'return_percent' => $project->return_percent, 'rules_version' => config('game.rules_version'),
                'project_name' => $project->name, 'result' => $result,
            ]);
            CoinTransaction::create([
                'user_id' => $user->id, 'request_id' => $requestId, 'type' => 'spin',
                'amount' => $result['payout'] - $bet, 'balance_after' => $user->coins,
            ]);

            return ['result' => $result, 'snapshot' => $this->snapshot($user)];
        }, 5);
    }

    public function refill(User $actor, string $requestId): array
    {
        return DB::transaction(function () use ($actor, $requestId): array {
            $user = User::query()->lockForUpdate()->findOrFail($actor->id);
            if ($user->is_suspended) {
                $this->fail('ACCOUNT_SUSPENDED', 'このアカウントは利用停止中です。', 403);
            }
            $previous = CoinTransaction::query()->where('user_id', $user->id)->where('request_id', $requestId)->first();
            if ($previous && $previous->type !== 'refill') {
                $this->fail('REQUEST_MISMATCH', '同じ要求IDに異なる操作が指定されました。', 409);
            }
            if (! $previous) {
                if ($user->coins >= min(config('game.bets'))) {
                    $this->fail('REFILL_NOT_ALLOWED', '無料補充は残高が10コイン未満のときに利用できます。', 422);
                }
                $user->coins += config('game.initial_coins');
                $user->version++;
                $user->save();
                CoinTransaction::create([
                    'user_id' => $user->id, 'request_id' => $requestId, 'type' => 'refill',
                    'amount' => config('game.initial_coins'), 'balance_after' => $user->coins,
                ]);
            }

            return ['snapshot' => $this->snapshot($user)];
        }, 5);
    }

    public function read(User $actor): array
    {
        return DB::transaction(fn (): array => $this->snapshot(User::query()->lockForUpdate()->findOrFail($actor->id)), 5);
    }

    public function projects(): array
    {
        $donations = SpinLog::query()->selectRaw('project_id, SUM(donation) AS donated')->groupBy('project_id')->pluck('donated', 'project_id');

        return Project::query()->where('is_active', true)->orderBy('id')->get()->map(function (Project $project) use ($donations): array {
            $project->donated = (int) ($donations[$project->id] ?? 0);

            return (new ProjectResource($project))->resolve();
        })->all();
    }

    public function rankings(User $actor): array
    {
        $players = User::query()->orderByDesc('total_donated')->orderBy('id')->limit(10)->get();
        $entries = $players->map(fn (User $user, int $index): array => [
            'rank' => $index + 1, 'name' => $user->name, 'totalDonation' => $user->total_donated,
            'avatar' => '', 'isYou' => $user->id === $actor->id,
        ])->all();
        if (! $players->contains('id', $actor->id)) {
            $rank = User::query()->where(function ($query) use ($actor): void {
                $query->where('total_donated', '>', $actor->total_donated)->orWhere(function ($tied) use ($actor): void {
                    $tied->where('total_donated', $actor->total_donated)->where('id', '<', $actor->id);
                });
            })->count() + 1;
            $entries[] = ['rank' => $rank, 'name' => $actor->name, 'totalDonation' => $actor->total_donated, 'avatar' => '', 'isYou' => true];
        }

        return $entries;
    }

    public function report(User $user, string $timezone = 'Asia/Tokyo'): array
    {
        return DB::transaction(fn (): array => $this->buildReport(User::query()->lockForUpdate()->findOrFail($user->id), $timezone), 5);
    }

    private function buildReport(User $user, string $timezone): array
    {
        $start = CarbonImmutable::now($timezone)->startOfDay()->subDays(13);
        $end = $start->addDays(14);
        $total = (int) SpinLog::query()->where('user_id', $user->id)->where('created_at', '<', $start->utc())->sum('donation');
        $logs = SpinLog::query()->where('user_id', $user->id)->where('created_at', '>=', $start->utc())->where('created_at', '<', $end->utc())->get(['created_at', 'donation']);
        $byDay = $logs->groupBy(fn (SpinLog $log): string => $log->created_at->copy()->timezone($timezone)->format('Y-m-d'));
        $history = [];
        for ($day = 0; $day < 14; $day++) {
            $date = $start->addDays($day);
            $total += (int) ($byDay->get($date->format('Y-m-d'))?->sum('donation') ?? 0);
            $history[] = ['date' => $date->format('n/j'), 'amount' => $total];
        }

        return ['timezone' => $timezone, 'history' => $history, 'totalSpins' => $user->total_spins,
            'totalWins' => $user->total_wins, 'totalDonated' => $user->total_donated,
            'winRate' => $user->total_spins ? $user->total_wins / $user->total_spins : 0];
    }

    private function snapshot(User $user): array
    {
        $donations = SpinLog::query()->where('user_id', $user->id)->selectRaw('project_id, SUM(donation) AS donated')->groupBy('project_id')->pluck('donated', 'project_id')->map(fn ($amount): int => (int) $amount);
        $logs = SpinLog::query()->where('user_id', $user->id)->orderByDesc('sequence')->limit(100)->get();

        return [
            'profile' => ['id' => $user->id, 'name' => $user->name, 'email' => $user->email, 'isGuest' => $user->is_guest],
            'version' => $user->version,
            'state' => ['coins' => $user->coins, 'totalDonated' => $user->total_donated,
                'totalSpins' => $user->total_spins, 'totalWins' => $user->total_wins,
                'donationsByProject' => (object) $donations->all(),
                'slotLogs' => SpinLogResource::collection($logs)->resolve()],
            'projects' => $this->projects(), 'rankings' => $this->rankings($user),
            'history' => $this->buildReport($user, config('game.report_timezone'))['history'],
        ];
    }

    private function fail(string $code, string $message, int $status): never
    {
        throw new HttpResponseException(response()->json(['code' => $code, 'message' => $message], $status));
    }
}
