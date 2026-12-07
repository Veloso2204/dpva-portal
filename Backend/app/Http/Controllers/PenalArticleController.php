<?php

namespace App\Http\Controllers;

use App\Models\PenalArticle;
use Illuminate\Http\Request;

class PenalArticleController extends Controller
{
    public function index()
    {
        // Pela ordem do documento: o número à parte, porque "Art. 10.º" é
        // texto e por texto vinha antes do "Art. 2.º".
        return PenalArticle::orderByRaw('article_no is null, article_no')->orderBy('code')->get();
    }

    public function store(Request $request)
    {
        return response()->json(PenalArticle::create($this->rules($request)), 201);
    }

    public function show(PenalArticle $penalArticle)
    {
        return $penalArticle;
    }

    public function update(Request $request, PenalArticle $penalArticle)
    {
        $penalArticle->update($this->rules($request));

        return $penalArticle;
    }

    public function destroy(PenalArticle $penalArticle)
    {
        $penalArticle->delete();

        return response()->noContent();
    }

    private function rules(Request $request): array
    {
        return $request->validate([
            'code' => ['required', 'string', 'max:20'],
            'title' => ['required', 'string', 'max:150'],
            'body' => ['nullable', 'string'],
            'category' => ['required', 'string', 'max:60'],
            'article_no' => ['nullable', 'integer', 'min:0'],
            'severity' => ['required', 'string', 'max:40'],
            'fine' => ['required', 'integer', 'min:0'],
            'jail' => ['required', 'integer', 'min:0'],
        ]);
    }
}
