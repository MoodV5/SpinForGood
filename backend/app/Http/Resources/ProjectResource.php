<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProjectResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id, 'name' => $this->name, 'country' => $this->country,
            'region' => $this->region, 'description' => $this->description, 'emoji' => $this->emoji,
            'flag' => $this->flag, 'goal' => $this->goal,
            'current' => $this->initial_amount + (int) $this->donated,
            'currentIncludesContribution' => true, 'selfReturnRate' => $this->return_percent / 100,
            'luckStars' => $this->luck_stars,
        ];
    }
}
