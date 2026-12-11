<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class SpinLogResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->sequence, 'requestId' => $this->request_id, 'bet' => $this->bet,
            'payout' => $this->payout, 'donation' => $this->donation,
            'symbols' => array_column($this->result['symbols'], 'emoji'),
            'projectId' => (string) $this->project_id, 'projectName' => $this->project_name,
            'timestamp' => $this->created_at->toISOString(), 'rulesVersion' => $this->rules_version,
        ];
    }
}
