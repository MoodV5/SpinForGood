<?php

namespace App\Http\Controllers;

use App\Http\Requests\AdminAccountRequest;
use App\Services\AdministratorCredentials;
use Illuminate\Contracts\View\View;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class AdminAccountController extends Controller
{
    public function edit(Request $request): View
    {
        return view('admin.account', ['administrator' => $request->user('admin')]);
    }

    public function update(AdminAccountRequest $request, AdministratorCredentials $credentials): RedirectResponse
    {
        $credentials->reset($request->user('admin'), $request->safe()->only(['name', 'email', 'password', 'reason']), $request->integer('version'), $request->validated('current_password'));
        Auth::guard('admin')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('admin.login')->with('success', '管理者アカウントを再設定しました。新しい情報でログインしてください。');
    }
}
