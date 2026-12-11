<?php

namespace App\Http\Controllers;

use App\Http\Requests\AdminLoginRequest;
use Illuminate\Contracts\View\View;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;

class AdminSessionController extends Controller
{
    public function create(Request $request): View|RedirectResponse
    {
        $user = Auth::guard('admin')->user();
        if ($user?->is_admin && ! $user->is_suspended && (int) $request->session()->get('admin_auth_version', 0) === (int) $user->admin_auth_version) {
            return redirect()->route('admin.users');
        }

        return view('admin.login');
    }

    public function store(AdminLoginRequest $request): RedirectResponse
    {
        if (! Auth::guard('admin')->attempt([...$request->safe()->only(['email', 'password']), 'is_admin' => true, 'is_suspended' => false, 'is_guest' => false])) {
            throw ValidationException::withMessages(['email' => 'メールアドレスまたはパスワードを確認してください。管理者アカウントが必要です。']);
        }
        $request->session()->regenerate();
        $request->session()->put('admin_auth_version', (int) Auth::guard('admin')->user()->admin_auth_version);

        return redirect()->intended(route('admin.users'));
    }

    public function destroy(Request $request): RedirectResponse
    {
        Auth::guard('admin')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('admin.login');
    }
}
