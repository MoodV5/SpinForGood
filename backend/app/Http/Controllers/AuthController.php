<?php

namespace App\Http\Controllers;

use App\Http\Requests\GuestRequest;
use App\Http\Requests\LoginRequest;
use App\Http\Requests\RegisterRequest;
use App\Models\CoinTransaction;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    public function guest(GuestRequest $request): JsonResponse
    {
        $hash = hash('sha256', strtolower($request->validated('installationKey')));
        $token = DB::transaction(function () use ($hash): string {
            $user = User::firstOrCreate(['installation_hash' => $hash], ['name' => 'ゲスト']);
            $locked = User::query()->lockForUpdate()->findOrFail($user->id);
            abort_if($locked->is_suspended, 403, 'このアカウントは利用停止中です。');
            if (! $locked->is_guest) {
                abort(401, '登録済みのアカウントにはメールアドレスとパスワードでログインしてください。');
            }
            if ($user->wasRecentlyCreated) {
                CoinTransaction::create(['user_id' => $locked->id, 'request_id' => (string) Str::uuid(),
                    'type' => 'initial', 'amount' => $locked->coins, 'balance_after' => $locked->coins]);
            }
            $locked->tokens()->where('name', 'installation')->delete();

            return $locked->createToken('installation')->plainTextToken;
        }, 5);

        return response()->json(['token' => $token, 'userId' => User::where('installation_hash', $hash)->value('id')]);
    }

    public function signup(RegisterRequest $request): JsonResponse
    {
        return DB::transaction(function () use ($request): JsonResponse {
            $user = new User($request->safe()->only(['name', 'email', 'password']));
            $user->is_guest = false;
            $user->save();
            $user->refresh();
            CoinTransaction::create(['user_id' => $user->id, 'request_id' => (string) Str::uuid(),
                'type' => 'initial', 'amount' => $user->coins, 'balance_after' => $user->coins]);

            return response()->json(['token' => $user->createToken('mobile')->plainTextToken, 'userId' => $user->id], 201);
        }, 5);
    }

    public function register(RegisterRequest $request): JsonResponse
    {
        return DB::transaction(function () use ($request): JsonResponse {
            $user = User::query()->lockForUpdate()->findOrFail($request->user()->id);
            if (! $user->is_guest) {
                return response()->json(['code' => 'ALREADY_REGISTERED', 'message' => 'このアカウントは登録済みです。'], 409);
            }
            $user->fill($request->safe()->only(['name', 'email', 'password']));
            $user->is_guest = false;
            $user->version++;
            $user->save();

            return response()->json(['message' => 'アカウントを登録しました。']);
        }, 5);
    }

    public function login(LoginRequest $request): JsonResponse
    {
        $user = User::query()->where('email', $request->validated('email'))->first();
        if (! $user || ! $user->password || ! Hash::check($request->validated('password'), $user->password)) {
            return response()->json(['code' => 'INVALID_CREDENTIALS', 'message' => 'メールアドレスまたはパスワードが違います。'], 422);
        }

        if ($user->is_suspended) {
            return response()->json(['code' => 'ACCOUNT_SUSPENDED', 'message' => 'このアカウントは利用停止中です。'], 403);
        }

        return response()->json(['token' => $user->createToken($request->validated('deviceName', 'mobile'))->plainTextToken, 'userId' => $user->id]);
    }

    public function logout(Request $request): JsonResponse
    {
        DB::transaction(function () use ($request): void {
            $user = User::query()->lockForUpdate()->findOrFail($request->user()->id);
            $token = $request->user()->currentAccessToken();
            if ($token->name === 'installation') {
                $user->installation_hash = null;
                $user->save();
            }
            $token->delete();
        }, 5);

        return response()->json(['message' => 'ログアウトしました。']);
    }
}
