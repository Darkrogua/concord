<?php

namespace App\Services;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;

class VectorMemoryClient
{
    public function status(): Response
    {
        return $this->request('GET', '/memory');
    }

    public function list(array $query): Response
    {
        return $this->request('GET', '/memory/items', query: $query);
    }

    public function get(string $id): Response
    {
        return $this->request('GET', '/memory/items/'.$id);
    }

    public function search(array $payload): Response
    {
        return $this->request('POST', '/memory/search', $payload);
    }

    public function remember(array $payload): Response
    {
        return $this->request('POST', '/memory/items', $payload);
    }

    public function rememberMany(array $items): Response
    {
        return $this->request('POST', '/memory/items/bulk', ['items' => $items]);
    }

    public function update(string $id, array $payload): Response
    {
        return $this->request('PATCH', '/memory/items/'.$id, $payload);
    }

    public function forget(string $id, bool $confirm): Response
    {
        return $this->request('DELETE', '/memory/items/'.$id, query: ['confirm' => $confirm ? '1' : '0']);
    }

    public function reindex(bool $force): Response
    {
        return $this->request('POST', '/memory/reindex', ['force' => $force]);
    }

    private function request(string $method, string $path, ?array $json = null, array $query = []): Response
    {
        $pending = Http::baseUrl(rtrim((string) config('services.vector_memory.url'), '/'))
            ->withToken((string) config('services.vector_memory.token'))
            ->acceptJson()
            ->timeout((int) config('services.vector_memory.timeout'));

        if ($query !== []) {
            $pending = $pending->withQueryParameters($query);
        }

        try {
            return $json === null
                ? $pending->send($method, $path)
                : $pending->send($method, $path, ['json' => $json]);
        } catch (ConnectionException) {
            abort(response()->json([
                'error' => [
                    'code' => 'VECTOR_MEMORY_UNAVAILABLE',
                    'message' => 'Сервис векторной памяти недоступен.',
                ],
            ], 503));
        }
    }
}
