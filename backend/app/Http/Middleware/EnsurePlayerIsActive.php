<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsurePlayerIsActive
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->user()->is_suspended) {
            return response()->json(['code' => 'ACCOUNT_SUSPENDED', 'message' => 'このアカウントは利用停止中です。'], 403);
        }

        return $next($request);
    }
}
