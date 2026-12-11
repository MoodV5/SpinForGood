<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\GameController;
use App\Http\Middleware\EnsurePlayerIsActive;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function (): void {
    Route::get('health', fn () => response()->json(['status' => 'ok']));
    Route::post('auth/guest', [AuthController::class, 'guest'])->middleware('throttle:auth');
    Route::post('auth/login', [AuthController::class, 'login'])->middleware('throttle:auth');
    Route::post('auth/signup', [AuthController::class, 'signup'])->middleware('throttle:auth');
    Route::middleware(['auth:sanctum', 'throttle:game-api'])->group(function (): void {
        Route::post('auth/logout', [AuthController::class, 'logout']);
        Route::middleware(EnsurePlayerIsActive::class)->group(function (): void {
            Route::post('auth/register', [AuthController::class, 'register'])->middleware('throttle:auth');
            Route::get('projects', [GameController::class, 'projects']);
            Route::get('me', [GameController::class, 'show']);
            Route::get('me/report', [GameController::class, 'report']);
            Route::get('me/spins', [GameController::class, 'history']);
            Route::get('rankings', [GameController::class, 'rankings']);
            Route::post('spins', [GameController::class, 'spin']);
            Route::post('me/refills', [GameController::class, 'refill']);
        });
    });
});
