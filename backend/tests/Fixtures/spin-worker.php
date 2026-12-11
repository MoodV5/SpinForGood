<?php

use App\Models\User;
use App\Services\GameService;
use App\Services\SlotEngine;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Http\Exceptions\HttpResponseException;

require dirname(__DIR__, 2).'/vendor/autoload.php';
$app = require dirname(__DIR__, 2).'/bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();
$app->instance(SlotEngine::class, new class extends SlotEngine
{
    public function spin(int $bet, int $returnPercent, ?callable $random = null): array
    {
        return parent::spin($bet, $returnPercent, fn (): float => 0.99);
    }
});
while (microtime(true) < (float) $argv[3]) {
    usleep(1000);
}
try {
    $result = $app->make(GameService::class)->spin(User::findOrFail((int) $argv[1]), $argv[2], 100, 1);
    echo json_encode(['ok' => true, 'result' => $result['result']], JSON_THROW_ON_ERROR);
} catch (HttpResponseException $exception) {
    echo json_encode(['ok' => false, 'status' => $exception->getResponse()->getStatusCode()], JSON_THROW_ON_ERROR);
}
