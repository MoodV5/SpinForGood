<?php

namespace App\Http\Controllers;

use App\Http\Requests\AdminAdjustCoinsRequest;
use App\Http\Requests\AdminDeleteUserRequest;
use App\Http\Requests\AdminUpdateUserRequest;
use App\Models\AdminAuditLog;
use App\Models\CoinTransaction;
use App\Models\SpinLog;
use App\Models\User;
use Illuminate\Contracts\View\View;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AdminUserController extends Controller
{
    public function index(Request $request): View
    {
        $filters = $request->validate(['q' => ['nullable', 'string', 'max:100'], 'type' => ['nullable', Rule::in(['registered', 'guest', 'admin'])],
            'status' => ['nullable', Rule::in(['active', 'suspended'])], 'sort' => ['nullable', Rule::in(['newest', 'coins', 'donated', 'spins'])]]);
        $query = User::query();
        $search = trim($filters['q'] ?? '');
        if ($search !== '') {
            $query->where(function ($query) use ($search): void {
                $query->where('name', 'like', '%'.$search.'%')->orWhere('email', 'like', '%'.$search.'%');
                if (ctype_digit($search)) {
                    $query->orWhere('id', $search);
                }
            });
        }
        if (! empty($filters['type'])) {
            if ($filters['type'] === 'admin') {
                $query->where('is_admin', true);
            } else {
                $query->where('is_guest', $filters['type'] === 'guest');
            }
        }
        if (! empty($filters['status'])) {
            $query->where('is_suspended', $filters['status'] === 'suspended');
        }
        $sort = match ($filters['sort'] ?? 'newest') {
            'coins' => 'coins', 'donated' => 'total_donated', 'spins' => 'total_spins', default => 'id',
        };
        $users = $query->orderByDesc($sort)->orderByDesc('id')->paginate(20)->withQueryString();
        $stats = ['total' => User::count(), 'registered' => User::where('is_guest', false)->count(),
            'guests' => User::where('is_guest', true)->count(), 'suspended' => User::where('is_suspended', true)->count(),
            'spins' => (int) User::sum('total_spins'), 'donated' => (int) User::sum('total_donated')];

        return view('admin.users', compact('users', 'stats', 'filters'));
    }

    public function show(User $user): View
    {
        $spins = SpinLog::where('user_id', $user->id)->orderByDesc('sequence')->paginate(10, ['*'], 'spins_page')->withQueryString();
        $transactions = CoinTransaction::where('user_id', $user->id)->orderByDesc('id')->paginate(10, ['*'], 'coins_page')->withQueryString();
        $audits = AdminAuditLog::with('administrator:id,name')->where('user_id', $user->id)->orderByDesc('id')->paginate(10, ['*'], 'audit_page')->withQueryString();

        return view('admin.user', compact('user', 'spins', 'transactions', 'audits'));
    }

    public function update(AdminUpdateUserRequest $request, User $user): RedirectResponse
    {
        DB::transaction(function () use ($request, $user): void {
            $locked = User::query()->lockForUpdate()->findOrFail($user->id);
            if ($locked->is_admin) {
                throw ValidationException::withMessages(['name' => '管理者情報の変更は「管理者設定」から行ってください。']);
            }
            $this->checkVersion($locked, $request->integer('version'));
            $before = $locked->only(['name', 'email']);
            $locked->name = $request->validated('name');
            if (! $locked->is_guest) {
                $locked->email = $request->validated('email');
                if ($locked->isDirty('email')) {
                    $locked->email_verified_at = null;
                }
            }
            $locked->version++;
            $locked->save();
            $this->audit($request, $locked, 'profile_updated', ['before' => $before, 'after' => $locked->only(['name', 'email'])]);
        }, 5);

        return redirect()->route('admin.users.show', $user)->with('success', 'プロフィールを更新しました。');
    }

    public function status(Request $request, User $user): RedirectResponse
    {
        $request->merge(['reason' => trim((string) $request->input('reason'))]);
        $request->validate(['suspended' => ['required', 'boolean'], 'version' => ['required', 'integer', 'min:0'], 'reason' => ['required', 'string', 'max:300'], 'confirm_status' => ['accepted']],
            ['reason.required' => '変更理由を入力してください。']);
        DB::transaction(function () use ($request, $user): void {
            $locked = User::query()->lockForUpdate()->findOrFail($user->id);
            if ($locked->is_admin) {
                throw ValidationException::withMessages(['suspended' => '管理者アカウントの利用状態はこの画面では変更できません。']);
            }
            $this->checkVersion($locked, $request->integer('version'));
            $before = $locked->is_suspended;
            $locked->is_suspended = $request->boolean('suspended');
            $locked->version++;
            $locked->save();
            $this->audit($request, $locked, $locked->is_suspended ? 'suspended' : 'reactivated', ['before' => $before, 'after' => $locked->is_suspended]);
        }, 5);

        return redirect()->route('admin.users.show', $user)->with('success', $request->boolean('suspended') ? 'ユーザーの利用を停止しました。' : 'ユーザーの利用を再開しました。');
    }

    public function adjustCoins(AdminAdjustCoinsRequest $request, User $user): RedirectResponse
    {
        DB::transaction(function () use ($request, $user): void {
            $locked = User::query()->lockForUpdate()->findOrFail($user->id);
            $previous = CoinTransaction::where('user_id', $locked->id)->where('request_id', $request->validated('request_id'))->first();
            if ($previous) {
                $audit = AdminAuditLog::where('user_id', $locked->id)->where('action', 'coins_adjusted')
                    ->where('details->request_id', $request->validated('request_id'))->first();
                if ($previous->type !== 'admin_adjustment' || $previous->amount !== $request->integer('amount') || ! $audit
                    || $audit->admin_id !== $request->user('admin')->id || $audit->reason !== $request->validated('reason')) {
                    throw ValidationException::withMessages(['amount' => 'この要求IDは別の操作で使用済みです。ページを再読み込みしてください。']);
                }

                return;
            }
            $this->checkVersion($locked, $request->integer('version'));
            $before = $locked->coins;
            $balance = $before + $request->integer('amount');
            if ($balance < 0 || $balance > 1000000000) {
                throw ValidationException::withMessages(['amount' => '調整後の残高は0〜1,000,000,000枚にしてください。']);
            }
            $locked->coins = $balance;
            $locked->version++;
            $locked->save();
            CoinTransaction::create(['user_id' => $locked->id, 'request_id' => $request->validated('request_id'), 'type' => 'admin_adjustment',
                'amount' => $request->integer('amount'), 'balance_after' => $balance]);
            $this->audit($request, $locked, 'coins_adjusted', ['amount' => $request->integer('amount'), 'before' => $before, 'after' => $balance, 'request_id' => $request->validated('request_id')]);
        }, 5);

        return redirect()->route('admin.users.show', $user)->with('success', 'コイン残高を調整しました。');
    }

    public function destroy(AdminDeleteUserRequest $request, User $user): RedirectResponse
    {
        DB::transaction(function () use ($request, $user): void {
            $locked = User::query()->lockForUpdate()->findOrFail($user->id);
            if ($locked->is_admin || AdminAuditLog::where('admin_id', $locked->id)->exists()) {
                throw ValidationException::withMessages(['confirm_user_id' => '管理者、または管理者の操作記録があるアカウントは削除できません。']);
            }
            if ($request->integer('confirm_user_id') !== $locked->id) {
                throw ValidationException::withMessages(['confirm_user_id' => '確認用IDが削除対象のユーザーIDと一致しません。']);
            }
            $this->checkVersion($locked, $request->integer('version'));
            $this->audit($request, $locked, 'user_deleted', ['deleted_user_id' => $locked->id,
                'coins' => $locked->coins, 'total_spins' => $locked->total_spins, 'total_donated' => $locked->total_donated]);
            $locked->tokens()->delete();
            DB::table('password_reset_tokens')->where('email', $locked->email)->delete();
            if (config('session.driver') === 'database') {
                DB::connection(config('session.connection'))->table(config('session.table'))->where('user_id', $locked->id)->delete();
            }
            $locked->delete();
        }, 5);

        return redirect()->route('admin.users')->with('success', 'ユーザー #'.$user->id.' とプレイ履歴・コイン履歴を削除しました。管理者の操作記録は保持しています。');
    }

    public function activity(): View
    {
        $audits = AdminAuditLog::with('administrator:id,name')->orderByDesc('id')->paginate(20);
        $subjects = User::whereIn('id', $audits->pluck('user_id'))->get(['id', 'name'])->keyBy('id');

        return view('admin.audit', compact('audits', 'subjects'));
    }

    private function checkVersion(User $user, int $version): void
    {
        if ($user->version !== $version) {
            throw ValidationException::withMessages(['version' => 'このユーザーのデータが更新されています。ページを再読み込みしてから操作してください。']);
        }
    }

    private function audit(Request $request, User $user, string $action, array $details): void
    {
        AdminAuditLog::create(['admin_id' => $request->user('admin')->id, 'user_id' => $user->id, 'action' => $action, 'reason' => $request->input('reason'), 'details' => $details]);
    }
}
