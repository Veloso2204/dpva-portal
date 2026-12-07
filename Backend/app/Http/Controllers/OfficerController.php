<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\Officer;
use App\Models\TrainingReport;
use App\Services\Notifier;
use App\Support\Badges;
use Illuminate\Http\Request;

class OfficerController extends Controller
{
    public function index(Request $request)
    {
        $officers = Officer::orderBy('id')->get();
        // No efetivo público não expomos credenciais/contactos.
        // Usa o guard 'sanctum' porque esta rota é pública (não corre o middleware auth).
        // Só um agente vê os campos internos: um cidadão ou um advogado com
        // sessão iniciada continua a ver o efetivo como qualquer visitante.
        if (! $request->user('sanctum') instanceof Officer) {
            $officers->makeHidden(['username', 'email', 'must_change_password', 'role']);
        }

        return $officers;
    }

    public function provisional()
    {
        return Officer::where('is_provisional', true)->orderBy('name')->get();
    }

    public function store(Request $request)
    {
        $data = $this->validateOfficer($request);
        // Password inicial por defeito + obrigar a mudar no 1.º login.
        if (empty($data['password'])) {
            $data['password'] = 'dpva123';
            $data['must_change_password'] = true;
        }
        // Gera um UID único se não vier definido.
        if (empty($data['uid'])) {
            $data['uid'] = 'VA-'.strtoupper(substr(md5($data['username'].microtime()), 0, 8));
        }
        $officer = Officer::create($data);

        return response()->json($officer, 201);
    }

    public function show(Officer $officer)
    {
        return $officer;
    }

    public function update(Request $request, Officer $officer)
    {
        $data = $this->validateOfficer($request, $officer->id);
        // Ao editar, se a password vier vazia, mantém a atual (não a altera).
        if (empty($data['password'])) {
            unset($data['password']);
        }

        $eraProvisorio = $officer->rank === 'Agente Provisório' || $officer->is_provisional;
        $officer->update($data);

        // Ao deixar de ser provisório, a formação de campo terminou: os
        // relatórios de FTO saem do Portal FTO mas ficam arquivados — são o
        // percurso de formação do agente, consultável no seu perfil.
        $continuaProvisorio = $officer->rank === 'Agente Provisório' || $officer->is_provisional;
        if ($eraProvisorio && ! $continuaProvisorio) {
            TrainingReport::arquivarDe($officer);
        }

        return $officer;
    }

    /**
     * Indicativo proposto para uma patente: o número livre mais baixo da gama.
     *
     * Serve o ecrã de promoção, que mostra a proposta ao membro da supervisão
     * antes de gravar — quem confirma é sempre uma pessoa.
     */
    public function nextBadge(Request $request)
    {
        $data = $request->validate([
            'rank' => ['required', 'string', 'max:60'],
            'officer_id' => ['nullable', 'integer'],
        ]);

        return Badges::summary($data['rank'], $data['officer_id'] ?? null);
    }

    /**
     * Repoe a password de um agente, sem ele ter de a pedir.
     *
     * O caminho normal e o agente pedir e a chefia aprovar, mas quando ele
     * perde o acesso nao consegue sequer pedir. Fica com a password inicial e
     * obrigado a troca-la no primeiro acesso.
     */
    public function resetPassword(Request $request, Officer $officer)
    {
        $officer->password = 'dpva123';
        $officer->must_change_password = true;
        $officer->save();

        $quem = $request->user();
        AuditLog::create([
            'actor' => $quem->rank.' '.$quem->name,
            'action' => 'Repos password',
            'entity' => 'Agente',
            'detail' => $officer->rank.' '.$officer->name,
        ]);

        app(Notifier::class)->toOfficer($officer, 'conta', 'A tua password foi reposta',
            'Entra com a password inicial e define uma nova.', 'admin:officers');

        return response()->json(['ok' => true]);
    }

    public function destroy(Officer $officer)
    {
        $officer->delete();

        return response()->noContent();
    }

    private function validateOfficer(Request $request, ?int $id = null): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'rank' => ['required', 'string', 'max:60'],
            'badge' => ['required', 'string', 'max:20', 'unique:officers,badge'.($id ? ",$id" : '')],
            'division' => ['required', 'string', 'max:40'],
            'units' => ['nullable', 'array'],
            'units.*' => ['string', 'max:40'],
            // Cargo em cada unidade: {"Unidade de Trânsito": "Coordenador"}
            'unit_roles' => ['nullable', 'array'],
            'unit_roles.*' => ['nullable', 'string', 'in:Coordenador,Supervisor,Formador'],
            'status' => ['required', 'string', 'max:40'],
            'photo' => ['nullable', 'string', 'max:20'],
            'photo_url' => ['nullable', 'string'],
            'bio' => ['nullable', 'string'],
            'joined' => ['nullable', 'date'],
            'role' => ['required', 'in:admin,agent'],
            'username' => ['required', 'string', 'max:60', 'unique:officers,username'.($id ? ",$id" : '')],
            'uid' => ['nullable', 'string', 'max:20', 'unique:officers,uid'.($id ? ",$id" : '')],
            'email' => ['nullable', 'email', 'max:120', 'unique:officers,email'.($id ? ",$id" : '')],
            // Password sempre opcional: na criação usa-se 'dpva123' por defeito; na edição vazia = manter.
            'password' => ['nullable', 'string', 'max:120'],
            'is_fto' => ['boolean'],
            'is_pr' => ['boolean'],
            'is_provisional' => ['boolean'],
            'must_change_password' => ['boolean'],
        ]);
    }
}
