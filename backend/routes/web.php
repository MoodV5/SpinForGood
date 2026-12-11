<?php

use App\Http\Controllers\AdminAccountController;
use App\Http\Controllers\AdminSessionController;
use App\Http\Controllers\AdminUserController;
use App\Http\Middleware\AdminSecurityHeaders;
use App\Http\Middleware\EnsureAdministrator;
use Illuminate\Support\Facades\Route;

Route::get('/', fn () => response()->json(['service' => 'SpinForGood API', 'version' => 'v1']));
Route::prefix('admin')->name('admin.')->middleware(AdminSecurityHeaders::class)->group(function (): void {
    Route::get('login', [AdminSessionController::class, 'create'])->name('login');
    Route::post('login', [AdminSessionController::class, 'store'])->middleware('throttle:admin-login')->name('login.store');
    Route::post('logout', [AdminSessionController::class, 'destroy'])->name('logout');
    Route::middleware(EnsureAdministrator::class)->group(function (): void {
        Route::redirect('/', '/admin/users');
        Route::get('users', [AdminUserController::class, 'index'])->name('users');
        Route::get('activity', [AdminUserController::class, 'activity'])->name('activity');
        Route::get('account', [AdminAccountController::class, 'edit'])->name('account');
        Route::patch('account', [AdminAccountController::class, 'update'])->middleware('throttle:6,1')->name('account.update');
        Route::get('users/{user}', [AdminUserController::class, 'show'])->name('users.show');
        Route::patch('users/{user}', [AdminUserController::class, 'update'])->name('users.update');
        Route::delete('users/{user}', [AdminUserController::class, 'destroy'])->middleware('throttle:6,1')->name('users.destroy');
        Route::post('users/{user}/status', [AdminUserController::class, 'status'])->name('users.status');
        Route::post('users/{user}/coins', [AdminUserController::class, 'adjustCoins'])->name('users.coins');
    });
});
