<?php

namespace Tests\Unit;

use App\Services\SlotEngine;
use InvalidArgumentException;
use Tests\TestCase;

class SlotEngineTest extends TestCase
{
    public function test_jackpot_and_pair_preserve_integer_payout_split(): void
    {
        $engine = new SlotEngine;
        $jackpot = $engine->spin(10, 25, fn (): float => 0.0);
        $this->assertSame([0, 0, 0], $jackpot['reels']);
        $this->assertSame([30, 7, 23], [$jackpot['rawPayout'], $jackpot['payout'], $jackpot['donationAmount']]);
        $values = [0, 0.99, 0, 0, 0.5];
        $pair = $engine->spin(10, 25, function () use (&$values): float {
            return array_shift($values);
        });
        $this->assertSame([0, 1, 0], $pair['reels']);
        $this->assertSame([6, 1, 5], [$pair['rawPayout'], $pair['payout'], $pair['donationAmount']]);
    }

    public function test_loss_always_has_three_distinct_symbols_and_no_payout(): void
    {
        $result = (new SlotEngine)->spin(100, 85, fn (): float => 0.99);
        $this->assertCount(3, array_unique($result['reels']));
        $this->assertFalse($result['isWin']);
        $this->assertSame(0, $result['rawPayout']);
    }

    public function test_seven_jackpot_uses_the_existing_hundred_times_multiplier(): void
    {
        $values = [0, 0, 0.999];
        $result = (new SlotEngine)->spin(100, 25, function () use (&$values): float {
            return array_shift($values);
        });
        $this->assertSame([4, 4, 4], $result['reels']);
        $this->assertSame(10000, $result['rawPayout']);
        $this->assertSame(2500, $result['payout']);
        $this->assertSame(7500, $result['donationAmount']);
    }

    public function test_all_project_rates_and_bets_conserve_the_payout(): void
    {
        foreach ([25, 40, 50, 65, 75, 85] as $rate) {
            foreach ([10, 25, 50, 100] as $bet) {
                for ($index = 0; $index < 40; $index++) {
                    $result = (new SlotEngine)->spin($bet, $rate);
                    $this->assertSame($result['rawPayout'], $result['payout'] + $result['donationAmount']);
                    $this->assertSame((int) floor($result['rawPayout'] * $rate / 100), $result['payout']);
                    $unique = count(array_unique($result['reels']));
                    $this->assertSame($unique < 3, $result['isWin']);
                }
            }
        }
    }

    public function test_unsupported_bet_is_rejected(): void
    {
        $this->expectException(InvalidArgumentException::class);
        (new SlotEngine)->spin(11, 25);
    }
}
