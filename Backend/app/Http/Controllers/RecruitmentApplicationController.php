<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\Civilian;
use App\Models\Officer;
use App\Models\RecruitmentApplication;
use App\Models\RecruitmentApplicationEvent;
use App\Models\RecruitmentApplicationMessage;
use App\Services\Notifier;
use App\Support\Agentes;
use App\Support\Auditoria;
use App\Support\Civilians;
use App\Support\Ranks;
use App\Support\Recrutamento;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class RecruitmentApplicationController extends Controller
{
    /** Lista sem os ficheiros embutidos (pesados) — abrem-se à parte, no show. */
    public function index()
    {
        return RecruitmentApplication::latest()->get()->map(fn ($a) => $a->semFicheiros());
    }

    public function store(Request $request)
    {
        abort_unless(Recrutamento::aberto(), 422,
            'As candidaturas estão fechadas de momento. Acompanha a página de recrutamento.');

        $data = $request->validate([
            'civilian_id' => ['nullable', 'integer'],
            'civilian_name' => ['nullable', 'string', 'max:120'],
            'full_name' => ['required', 'string', 'max:120'],
            'nss' => ['required', 'string', 'max:40'],
            'age' => ['required', 'integer', 'min:18', 'max:99'],
            'phone' => ['required', 'string', 'max:40'],
            'discord' => ['required', 'string', 'max:80'],
            'education' => ['required', 'string', 'max:120'],
            'presentation' => ['required', 'string'],
            'motivations' => ['required', 'string'],
            'objectives' => ['required', 'string'],
            'other' => ['nullable', 'string'],
            'documents' => ['required', 'array', 'max:20'],
            'documents.*.kind' => ['required', 'in:'.implode(',', array_keys(RecruitmentApplication::DOCUMENTOS))],
            'documents.*.name' => ['nullable', 'string', 'max:200'],
            'documents.*.data' => ['required', 'string', 'starts_with:data:'],
        ], [
            'documents.required' => 'Anexa o documento de identificação e a carta de condução.',
        ]);

        $anexados = array_column($data['documents'], 'kind');
        foreach (RecruitmentApplication::DOCUMENTOS_OBRIGATORIOS as $tipo) {
            if (! in_array($tipo, $anexados, true)) {
                throw ValidationException::withMessages([
                    'documents' => 'Falta anexar: '.RecruitmentApplication::DOCUMENTOS[$tipo].'.',
                ]);
            }
        }
        $data['documents'] = array_map(fn ($d) => [
            'kind' => $d['kind'], 'name' => $d['name'] ?? null, 'data' => $d['data'],
        ], array_values($data['documents']));
        $data['status'] = RecruitmentApplication::NOVA;

        // Quem se candidata fica logo no registo de civis: é assim que depois
        // entra no portal e acompanha o estado da candidatura.
        if ($civil = Civilians::garantir($data['nss'], $data['full_name'])) {
            $data['civilian_id'] = $civil->id;
            $data['civilian_name'] = $data['civilian_name'] ?? $civil->full_name;
        }

        $candidatura = RecruitmentApplication::create($data);
        // O percurso começa aqui: a entrada também fica no histórico.
        $candidatura->events()->create([
            'status' => RecruitmentApplication::NOVA,
            'actor' => $candidatura->full_name,
            'note' => 'Candidatura submetida.',
        ]);

        app(Notifier::class)->toSupervision('candidatura', 'Nova candidatura de recrutamento',
            "{$candidatura->full_name} · NSS {$candidatura->nss}", 'admin:applications');

        return response()->json($candidatura, 201);
    }

    public function show(RecruitmentApplication $recruitment)
    {
        // Abre os documentos anexos (dados pessoais): fica registado quem viu.
        Auditoria::registar('Consultou', 'Candidatura', 'Abriu a candidatura com os documentos anexos', [
            'entity_id' => (string) $recruitment->id, 'entity_label' => $recruitment->full_name,
        ]);

        return $recruitment;
    }

    /**
     * Faz a candidatura andar para o estado seguinte.
     *
     * Só se aceitam os passos que fazem sentido a partir de onde ela está, e
     * uma recusa tem sempre de ser explicada — é o que o candidato vai ler.
     */
    public function update(Request $request, RecruitmentApplication $recruitment)
    {
        $data = $request->validate([
            'status' => ['required', 'in:'.implode(',', array_keys(RecruitmentApplication::SEGUINTES))],
            'note' => ['nullable', 'string', 'max:1000'],
        ]);

        abort_unless(
            $recruitment->podeSeguirPara($data['status']),
            422,
            "Uma candidatura em \"{$recruitment->status}\" não pode passar a \"{$data['status']}\"."
        );

        if (in_array($data['status'], RecruitmentApplication::COM_MOTIVO, true) && blank($data['note'] ?? null)) {
            throw ValidationException::withMessages([
                'note' => 'Explica o motivo da decisão — é o que o candidato vai ler.',
            ]);
        }

        $officer = $request->user();
        $recruitment->registarEstado($data['status'], $officer->rank.' '.$officer->name, $data['note'] ?? null);

        // Chegar ao fim do percurso é entrar no efetivo: o candidato passa a
        // agente provisório sem ninguém ter de o registar à mão outra vez.
        if ($data['status'] === RecruitmentApplication::APROVADA) {
            $this->admitir($recruitment);
        }

        return $recruitment->fresh();
    }

    /**
     * Anula o último passo da candidatura (uma decisão tomada por engano).
     *
     * A candidatura volta ao estado anterior e o percurso guarda as duas
     * coisas: o passo, marcado como anulado, e a anulação, com o motivo. Se o
     * passo era a aprovação, o agente provisório que ela criou sai do efetivo —
     * mas só enquanto for provisório: depois disso já tem vida própria no
     * departamento e tem de ser tratado à mão.
     */
    public function anular(Request $request, RecruitmentApplication $recruitment)
    {
        $data = $request->validate([
            'note' => ['required', 'string', 'max:1000'],
        ], [
            'note.required' => 'Explica porque é que o passo vai ser anulado.',
        ]);

        $anterior = $recruitment->estadoAnterior();
        abort_unless($anterior, 422, 'Esta candidatura não tem nenhum passo que se possa anular.');

        $agente = $recruitment->status === RecruitmentApplication::APROVADA && $recruitment->officer_id
            ? Officer::find($recruitment->officer_id)
            : null;
        if ($agente && ! ($agente->is_provisional || $agente->rank === Ranks::PROVISIONAL)) {
            abort(422, "O agente {$agente->name} já não é provisório. Anula a aprovação só depois de tratar do agente no Painel.");
        }

        $quem = $request->user();
        $actor = $quem->rank.' '.$quem->name;
        $anulado = $recruitment->status;

        DB::transaction(function () use ($recruitment, $agente, $anterior, $anulado, $actor, $data) {
            if ($agente) {
                $agente->tokens()->delete();
                $agente->delete();
            }

            $recruitment->passosEfetivos()->last()?->update(['reverted_at' => now()]);
            $recruitment->update(['status' => $anterior, 'officer_id' => null]);
            $recruitment->events()->create([
                'status' => $anterior,
                'kind' => RecruitmentApplicationEvent::ANULACAO,
                'actor' => $actor,
                'note' => "Anulado «{$anulado}»: {$data['note']}",
            ]);

            RecruitmentApplicationMessage::create([
                'recruitment_application_id' => $recruitment->id,
                'sender' => RecruitmentApplicationMessage::DEPARTAMENTO,
                'sender_name' => 'Departamento de Polícia',
                'body' => $anulado === RecruitmentApplication::APROVADA
                    ? "A aprovação da tua candidatura foi anulada por engano do departamento e a conta de agente foi desativada. A candidatura voltou a «{$anterior}» — vais ser contactado."
                    : "A decisão «{$anulado}» foi revista pelo departamento. A candidatura voltou a «{$anterior}».",
            ]);
        });

        AuditLog::create([
            'actor' => $actor,
            'action' => 'Anulou passo',
            'entity' => 'Candidatura',
            'detail' => "{$recruitment->full_name}: {$anulado} → {$anterior}"
                .($agente ? " (removido o agente #{$agente->badge} {$agente->name})" : ''),
        ]);

        return $recruitment->fresh();
    }

    /**
     * Conversa da candidatura.
     *
     * Falam os dois lados: o candidato, na sua candidatura, e o comando, que é
     * quem trata do recrutamento. É por aqui que se combina a entrevista ou se
     * pede um documento que ficou a faltar.
     */
    public function message(Request $request, RecruitmentApplication $recruitment)
    {
        $data = $request->validate([
            'body' => ['nullable', 'string', 'max:1000', 'required_without:image_url'],
            'image_url' => ['nullable', 'string', 'max:4000000'],
        ], [
            'body.required_without' => 'Escreve alguma coisa ou anexa uma imagem.',
        ]);

        $user = $request->user();

        if ($user instanceof Civilian) {
            abort_unless(
                $recruitment->civilian_id === $user->id || $recruitment->nss === $user->nss,
                403,
                'Esta candidatura não é tua.'
            );
            $quem = RecruitmentApplicationMessage::CANDIDATO;
            $nome = $user->full_name;
        } else {
            $quem = RecruitmentApplicationMessage::DEPARTAMENTO;
            $nome = $user->rank.' '.$user->name;
        }

        RecruitmentApplicationMessage::create([
            'recruitment_application_id' => $recruitment->id,
            'sender' => $quem,
            'sender_name' => $nome,
            'body' => $data['body'] ?? null,
            'image_url' => $data['image_url'] ?? null,
        ]);

        if ($quem === RecruitmentApplicationMessage::CANDIDATO) {
            app(Notifier::class)->toSupervision('candidatura', 'Nova mensagem numa candidatura',
                "{$recruitment->full_name} · NSS {$recruitment->nss}", 'admin:applications');
        }

        return $recruitment->fresh();
    }

    /** Põe o candidato aprovado no efetivo e diz-lho na própria candidatura. */
    private function admitir(RecruitmentApplication $candidatura): void
    {
        $agente = Agentes::daCandidatura($candidatura);
        // Guarda quem entrou: é o que permite anular a aprovação por engano.
        if ($agente) {
            $candidatura->update(['officer_id' => $agente->id]);
        }

        $texto = $agente
            ? "Bem-vindo ao departamento. Ficaste registado como {$agente->rank} com o indicativo "
                ."{$agente->badge}. Entra no portal com o utilizador {$agente->username} e a password "
                .'inicial dada pelo departamento — vais ter de a mudar no primeiro acesso.'
            : 'Candidatura aprovada. Já existe um agente com este nome no efetivo, por isso a conta '
                .'tem de ser criada pelo comando.';

        RecruitmentApplicationMessage::create([
            'recruitment_application_id' => $candidatura->id,
            'sender' => RecruitmentApplicationMessage::DEPARTAMENTO,
            'sender_name' => 'Departamento de Polícia',
            'body' => $texto,
        ]);

        if ($agente) {
            app(Notifier::class)->toSupervision('candidatura', 'Novo agente provisório',
                "{$agente->name} · indicativo {$agente->badge} — entrou pelo recrutamento", 'admin:officers');
        } else {
            app(Notifier::class)->toSupervision('candidatura', 'Candidatura aprovada sem conta criada',
                "{$candidatura->full_name} — já existe um agente com este nome", 'admin:officers');
        }
    }

    public function destroy(RecruitmentApplication $recruitment)
    {
        $recruitment->delete();

        return response()->noContent();
    }
}
