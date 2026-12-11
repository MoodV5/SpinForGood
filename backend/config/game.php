<?php

return [
    'initial_coins' => 1000,
    'bets' => [10, 25, 50, 100],
    'rules_version' => 1,
    'report_timezone' => 'Asia/Tokyo',
    'symbols' => [
        ['id' => 'cherry', 'emoji' => '🍒', 'name' => 'チェリー', 'probability' => 25, 'multiplier' => 3, 'color' => '#FF4444'],
        ['id' => 'lemon', 'emoji' => '🍋', 'name' => 'レモン', 'probability' => 22, 'multiplier' => 5, 'color' => '#FFD700'],
        ['id' => 'bell', 'emoji' => '🔔', 'name' => 'ベル', 'probability' => 18, 'multiplier' => 10, 'color' => '#DAA520'],
        ['id' => 'diamond', 'emoji' => '💎', 'name' => 'ダイヤ', 'probability' => 8, 'multiplier' => 40, 'color' => '#00BFFF'],
        ['id' => 'seven', 'emoji' => '7️⃣', 'name' => 'セブン', 'probability' => 3, 'multiplier' => 100, 'color' => '#FF0000'],
    ],
];
