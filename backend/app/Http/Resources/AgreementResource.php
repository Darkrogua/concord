<?php

namespace App\Http\Resources;

use App\Enums\AgreementStatus;
use App\Models\Agreement;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Agreement */
class AgreementResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $user = $request->user();
        $isAuthor = $user && $this->author_id === $user->id;
        $isGuest = ! $user;

        return [
            'id' => $this->id,
            'title' => $this->title,
            'description' => $this->description,
            'status' => $this->status?->value ?? $this->status,
            'status_label' => $this->status instanceof AgreementStatus ? $this->status->label() : $this->status,
            'deadline' => $this->deadline,
            'publish_date' => $this->publish_date,
            'is_approved' => $this->is_approved,
            'completed_at' => $this->completed_at,
            'public_token' => $isAuthor ? $this->public_token : null,
            'author' => $this->whenLoaded('author', fn () => [
                'id' => $this->author->id,
                'name' => $this->author->name,
                'avatar_url' => $this->author->avatar_url,
            ]),
            'signature' => $this->whenLoaded('signature'),
            'project' => $this->whenLoaded('project'),
            'sections' => SectionResource::collection($this->whenLoaded('sections')),
            'is_author' => $isAuthor,
            'is_favorite' => $user && (
                array_key_exists('is_favorite', $this->resource->getAttributes())
                    ? (bool) $this->resource->getAttributes()['is_favorite']
                    : $this->favorites()->where('user_id', $user->id)->exists()
            ),
            'is_guest' => $isGuest,
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}
