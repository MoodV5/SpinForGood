<?php

namespace App\Services;

use InvalidArgumentException;

class SlotEngine
{
    /** @return array{reels: array<int>, symbols: array<array>, isWin: bool, matchCount: int, rawPayout: int, payout: int, donationAmount: int} */
    public function spin(int $bet, int $returnPercent, ?callable $random = null): array
    {
        if (! in_array($bet, config('game.bets'), true) || $returnPercent < 0 || $returnPercent > 100) {
            throw new InvalidArgumentException('Invalid spin parameters');
        }
        $random ??= fn (): float => random_int(0, 999999999) / 1000000000;
        $luck = 1 - $returnPercent / 100;
        $symbols = config('game.symbols');
        $weights = array_column($symbols, 'probability');
        if ($random() < $luck * 0.8 + 0.1) {
            if ($random() < $luck * 0.4) {
                $first = $this->weightedIndex($weights, $random);
                $reels = [$first, $first, $first];
                $matches = 3;
            } else {
                $first = $this->weightedIndex($weights, $random);
                $weights[$first] = 0;
                $odd = $this->weightedIndex($weights, $random);
                $reels = [$first, $first, $first];
                $reels[(int) floor($random() * 3)] = $odd;
                $matches = 2;
            }
        } else {
            $reels = [];
            for ($index = 0; $index < 3; $index++) {
                $chosen = $this->weightedIndex($weights, $random);
                $reels[] = $chosen;
                $weights[$chosen] = 0;
            }
            $matches = 0;
            $first = $reels[0];
        }
        $raw = $matches === 3 ? $bet * $symbols[$first]['multiplier'] : ($matches === 2 ? intdiv($bet * $symbols[$first]['multiplier'], 5) : 0);
        $payout = intdiv($raw * $returnPercent, 100);

        return [
            'reels' => $reels, 'symbols' => array_map(fn (int $index): array => $symbols[$index], $reels),
            'isWin' => $matches >= 2, 'matchCount' => $matches, 'rawPayout' => $raw,
            'payout' => $payout, 'donationAmount' => $raw - $payout,
        ];
    }

    /** @param array<int> $weights */
    private function weightedIndex(array $weights, callable $random): int
    {
        $target = $random() * array_sum($weights);
        foreach ($weights as $index => $weight) {
            $target -= $weight;
            if ($target < 0) {
                return $index;
            }
        }
        throw new InvalidArgumentException('Random value must be in [0, 1)');
    }
}
