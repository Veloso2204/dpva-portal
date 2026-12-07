<?php

namespace App\Http\Controllers;

use App\Models\News;
use App\Models\Officer;
use App\Services\Notifier;
use Illuminate\Http\Request;

class NewsController extends Controller
{
    /**
     * Notícias.
     *
     * O público e o efetivo em geral veem apenas as publicadas. A supervisão e
     * quem escreve (Relações Públicas) veem também as que estão a aguardar
     * confirmação, para poderem acompanhá-las.
     */
    public function index(Request $request)
    {
        $officer = $request->user('sanctum');

        if ($officer instanceof Officer && ($officer->isSupervision() || $officer->is_pr)) {
            return News::latest()->limit(100)->get();
        }

        return News::where('status', News::PUBLICADA)->latest()->limit(100)->get();
    }

    /**
     * Cria uma notícia.
     *
     * Escrita pela supervisão sai publicada de imediato; escrita por Relações
     * Públicas fica pendente de confirmação.
     */
    public function store(Request $request)
    {
        $officer = $request->user();
        if (! $officer->isSupervision() && ! $officer->is_pr) {
            abort(403, 'Só Relações Públicas e a supervisão podem escrever notícias.');
        }

        $data = $this->rules($request);
        $data['author'] = $data['author'] ?? $officer->name;
        $data['submitted_by'] = $officer->id;

        if ($officer->isSupervision()) {
            $data['status'] = News::PUBLICADA;
            $data['reviewed_by'] = $officer->name;
        } else {
            $data['status'] = News::PENDENTE;
            app(Notifier::class)->toSupervision('noticia', 'Notícia a aguardar confirmação',
                "{$data['title']} — por {$officer->name}", 'admin:news');
        }

        return response()->json(News::create($data), 201);
    }

    /** Editar o conteúdo. Uma notícia já publicada continua publicada. */
    public function update(Request $request, News $news)
    {
        $this->podeMexer($request, $news);
        $news->update($this->rules($request));

        return $news;
    }

    /**
     * A supervisão confirma ou recusa uma notícia pendente.
     *
     * O autor é avisado nos dois casos — sobretudo quando é recusada, para
     * saber o que corrigir.
     */
    public function review(Request $request, News $news)
    {
        $data = $request->validate([
            'status' => ['required', 'in:'.News::PUBLICADA.','.News::RECUSADA],
            'review_note' => ['nullable', 'string', 'max:500'],
        ]);

        $officer = $request->user();
        $news->update([
            'status' => $data['status'],
            'reviewed_by' => $officer->name,
            'review_note' => $data['review_note'] ?? null,
        ]);

        $publicada = $data['status'] === News::PUBLICADA;
        app(Notifier::class)->toOfficer(
            Officer::find($news->submitted_by),
            'noticia',
            $publicada ? 'A tua notícia foi publicada' : 'A tua notícia foi recusada',
            $publicada ? $news->title : ($news->review_note ?: $news->title),
            'noticias');

        return $news;
    }

    public function destroy(Request $request, News $news)
    {
        $this->podeMexer($request, $news);
        $news->delete();

        return response()->noContent();
    }

    /**
     * A supervisão mexe em qualquer notícia; Relações Públicas apenas nas suas
     * e enquanto não estiverem publicadas.
     */
    private function podeMexer(Request $request, News $news): void
    {
        $officer = $request->user();
        if ($officer->isSupervision()) {
            return;
        }

        $minha = $news->submitted_by === $officer->id;
        if (! $officer->is_pr || ! $minha || $news->status === News::PUBLICADA) {
            abort(403, 'Não podes alterar esta notícia.');
        }
    }

    /** @return array<string,mixed> */
    private function rules(Request $request): array
    {
        return $request->validate([
            'title' => ['required', 'string', 'max:150'],
            'body' => ['required', 'string'],
            'image_url' => ['nullable', 'string'],
            'author' => ['nullable', 'string', 'max:120'],
        ]);
    }
}
