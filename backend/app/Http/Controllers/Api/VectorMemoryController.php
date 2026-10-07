<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\VectorMemoryClient;
use Illuminate\Http\Client\Response;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class VectorMemoryController extends Controller
{
    public function __construct(private VectorMemoryClient $memory) {}

    public function status(): JsonResponse
    {
        return $this->proxy($this->memory->status());
    }

    public function index(Request $request): JsonResponse
    {
        return $this->proxy($this->memory->list($request->only(['limit', 'offset'])));
    }

    public function show(string $memoryId): JsonResponse
    {
        return $this->proxy($this->memory->get($memoryId));
    }

    public function search(Request $request): JsonResponse
    {
        $data = $request->validate([
            'query' => ['required', 'string'],
            'limit' => ['sometimes', 'integer', 'min:1', 'max:50'],
            'min_score' => ['sometimes', 'numeric', 'min:0', 'max:1'],
            'tags' => ['sometimes', 'array', 'max:20'],
            'tags.*' => ['string', 'max:60'],
            'exclude_tags' => ['sometimes', 'array', 'max:20'],
            'exclude_tags.*' => ['string', 'max:60'],
            'source_type' => ['sometimes', 'string'],
            'source_types' => ['sometimes', 'array'],
            'metadata' => ['sometimes', 'array'],
            'updated_after' => ['sometimes', 'string'],
            'updated_before' => ['sometimes', 'string'],
        ]);

        return $this->proxy($this->memory->search($data));
    }

    public function store(Request $request): JsonResponse
    {
        return $this->proxy($this->memory->remember($this->fact($request)));
    }

    public function storeMany(Request $request): JsonResponse
    {
        $data = $request->validate([
            'items' => ['required', 'array', 'min:1', 'max:50'],
            'items.*.content' => ['required', 'string'],
            'items.*.title' => ['sometimes', 'nullable', 'string', 'max:255'],
            'items.*.tags' => ['sometimes', 'array', 'max:20'],
            'items.*.source' => ['sometimes', 'nullable', 'array'],
            'items.*.metadata' => ['sometimes', 'array'],
        ]);

        return $this->proxy($this->memory->rememberMany($data['items']));
    }

    public function update(Request $request, string $memoryId): JsonResponse
    {
        return $this->proxy($this->memory->update($memoryId, $this->fact($request, partial: true)));
    }

    public function destroy(Request $request, string $memoryId): JsonResponse
    {
        return $this->proxy($this->memory->forget($memoryId, $request->boolean('confirm')));
    }

    public function reindex(Request $request): JsonResponse
    {
        $data = $request->validate([
            'force' => ['sometimes', 'boolean'],
        ]);

        return $this->proxy($this->memory->reindex($request->boolean('force') || ($data['force'] ?? false)));
    }

    private function fact(Request $request, bool $partial = false): array
    {
        $rules = [
            'content' => [$partial ? 'sometimes' : 'required', 'string'],
            'title' => ['sometimes', 'nullable', 'string', 'max:255'],
            'tags' => ['sometimes', 'array', 'max:20'],
            'tags.*' => ['string', 'max:60'],
            'source' => ['sometimes', 'nullable', 'array'],
            'source.type' => ['required_with:source', 'in:repository,kaiten,act,url,note'],
            'metadata' => ['sometimes', 'array'],
        ];

        return $request->validate($rules);
    }

    private function proxy(Response $response): JsonResponse
    {
        return response()->json($response->json(), $response->status());
    }
}
