<?php

namespace App\Http\Controllers;

use App\Models\Bodycam;
use Illuminate\Http\Request;

class BodycamController extends Controller
{
    /**
     * Gravações submetidas.
     *
     * A supervisão vê as de todo o efetivo; um agente vê as suas. As marcadas
     * como investigação abrem-se a quem é da Unidade de Investigação, que
     * precisa delas para trabalhar o caso. As de Assuntos Internos ficam
     * reservadas à supervisão — é o que lhes dá sentido.
     */
    public function index(Request $request)
    {
        return Bodycam::visibleTo($request->user())->latest('id')->get();
    }

    public function store(Request $request)
    {
        // Cada gravação é um link OU um ficheiro carregado — nunca nenhum dos dois.
        $data = $request->validate([
            'kind' => ['required', 'in:'.implode(',', Bodycam::KINDS)],
            'title' => ['nullable', 'string', 'max:150'],
            'url' => ['nullable', 'required_without:file_url', 'url', 'max:2000'],
            'file_url' => ['nullable', 'required_without:url', 'string', 'max:2000'],
            'file_name' => ['nullable', 'string', 'max:255'],
            'file_size' => ['nullable', 'integer', 'min:0'],
            'mime' => ['nullable', 'string', 'max:100'],
            'has_incident' => ['required', 'boolean'],
            'incident_note' => ['nullable', 'string', 'max:2000'],
        ]);

        $officer = $request->user();
        $data['officer_id'] = $officer->id;
        $data['officer_name'] = $officer->name;
        // Sem ocorrência associada não faz sentido guardar a descrição.
        if (! $data['has_incident']) {
            $data['incident_note'] = null;
        }

        return response()->json(Bodycam::create($data), 201);
    }

    /**
     * Corrigir uma gravação já submetida.
     *
     * Quem a submeteu pode acertar o título, o tipo, o link e a ocorrência —
     * um título mal escrito não obriga a apagar e voltar a submeter.
     */
    public function update(Request $request, Bodycam $bodycam)
    {
        $this->apenasDono($request, $bodycam, 'Só podes editar as tuas próprias gravações.');

        $data = $request->validate([
            'kind' => ['sometimes', 'in:'.implode(',', Bodycam::KINDS)],
            'title' => ['nullable', 'string', 'max:150'],
            'url' => ['nullable', 'url', 'max:2000'],
            'file_url' => ['nullable', 'string', 'max:2000'],
            'file_name' => ['nullable', 'string', 'max:255'],
            'file_size' => ['nullable', 'integer', 'min:0'],
            'mime' => ['nullable', 'string', 'max:100'],
            'has_incident' => ['sometimes', 'boolean'],
            'incident_note' => ['nullable', 'string', 'max:2000'],
        ]);

        // Continua a ter de haver gravação: link ou ficheiro, nunca nenhum.
        $url = array_key_exists('url', $data) ? $data['url'] : $bodycam->url;
        $ficheiro = array_key_exists('file_url', $data) ? $data['file_url'] : $bodycam->file_url;
        abort_if(! $url && ! $ficheiro, 422, 'A gravação tem de ter um link ou um ficheiro.');

        if (array_key_exists('has_incident', $data) && ! $data['has_incident']) {
            $data['incident_note'] = null;
        }

        $bodycam->update($data);

        return $bodycam->fresh();
    }

    /** Um agente remove as suas; a supervisão remove qualquer uma. */
    public function destroy(Request $request, Bodycam $bodycam)
    {
        $this->apenasDono($request, $bodycam, 'Só podes remover as tuas próprias gravações.');
        $bodycam->delete();

        return response()->noContent();
    }

    /** A gravação é de quem a submeteu — a supervisão mexe em qualquer uma. */
    private function apenasDono(Request $request, Bodycam $bodycam, string $mensagem): void
    {
        $officer = $request->user();
        abort_unless(
            $officer->isSupervision() || $bodycam->officer_id === $officer->id,
            403,
            $mensagem
        );
    }
}
