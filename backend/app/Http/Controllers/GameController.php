<?php

namespace App\Http\Controllers;

use App\Http\Requests\RefillRequest;
use App\Http\Requests\SpinRequest;
use App\Http\Resources\SpinLogResource;
use App\Models\SpinLog;
use App\Services\GameService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class GameController extends Controller
{
    public function __construct(private GameService $game) {}

    public function show(Request $request): JsonResponse
    {
        return response()->json($this->game->read($request->user()));
    }

    public function projects(): JsonResponse
    {
        return response()->json(['data' => $this->game->projects()]);
    }

    public function spin(SpinRequest $request): JsonResponse
    {
        return response()->json($this->game->spin($request->user(), $request->validated('requestId'), (int) $request->validated('bet'), (int) $request->validated('projectId')));
    }

    public function refill(RefillRequest $request): JsonResponse
    {
        return response()->json($this->game->refill($request->user(), $request->validated('requestId')));
    }

    public function history(Request $request): AnonymousResourceCollection
    {
        $input = $request->validate(['perPage' => ['sometimes', 'integer', 'min:1', 'max:100'], 'page' => ['sometimes', 'integer', 'min:1']]);

        return SpinLogResource::collection(SpinLog::query()->where('user_id', $request->user()->id)->orderByDesc('sequence')->paginate($input['perPage'] ?? 30));
    }

    public function report(Request $request): JsonResponse
    {
        $input = $request->validate(['timezone' => ['sometimes', 'timezone']]);

        return response()->json($this->game->report($request->user()->fresh(), $input['timezone'] ?? config('game.report_timezone')));
    }

    public function rankings(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->game->rankings($request->user()->fresh())]);
    }
}
