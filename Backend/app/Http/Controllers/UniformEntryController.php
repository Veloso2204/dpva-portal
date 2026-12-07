<?php

namespace App\Http\Controllers;

use App\Models\UniformEntry;
use Illuminate\Http\Request;

class UniformEntryController extends Controller
{
    public function index()
    {
        return UniformEntry::orderBy('position')->orderBy('id')->get();
    }

    public function store(Request $request)
    {
        return response()->json(UniformEntry::create($this->rules($request)), 201);
    }

    public function update(Request $request, UniformEntry $uniformEntry)
    {
        $uniformEntry->update($this->rules($request));

        return $uniformEntry;
    }

    public function destroy(UniformEntry $uniformEntry)
    {
        $uniformEntry->delete();

        return response()->noContent();
    }

    private function rules(Request $request): array
    {
        $data = $request->validate([
            'position' => ['nullable', 'integer', 'min:0'],
            'title' => ['required', 'string', 'max:150'],
            'targets' => ['nullable', 'array'],
            'targets.*' => ['string', 'max:120'],
            'notes' => ['nullable', 'string'],
            'image_url' => ['nullable', 'string'], // data URL da imagem da farda
            'items' => ['nullable', 'array'],
            'items.*.category' => ['required', 'string', 'max:80'],
            'items.*.maleModel' => ['nullable', 'string', 'max:80'],
            'items.*.maleTexture' => ['nullable', 'string', 'max:80'],
            'items.*.femaleModel' => ['nullable', 'string', 'max:80'],
            'items.*.femaleTexture' => ['nullable', 'string', 'max:80'],
        ]);

        // Colunas legadas NOT NULL — mantemos preenchidas para compatibilidade.
        $data['label'] = $data['title'];
        $data['scope'] = 'Unidade';

        return $data;
    }
}
