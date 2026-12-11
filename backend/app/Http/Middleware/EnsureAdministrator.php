<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class EnsureAdministrator
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = Auth::guard('admin')->user();
        if (! $user) {
            return redirect()->guest(route('admin.login'));
        }
        abort_unless($user->is_admin && ! $user->is_suspended, 403, '管理画面へのアクセス権がありません。');
        if ((int) $request->session()->get('admin_auth_version', 0) !== (int) $user->admin_auth_version) {
            Auth::guard('admin')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            return redirect()->route('admin.login')->with('success', 'アカウント情報が再設定されました。もう一度ログインしてください。');
        }

        return $next($request);
    }
}
