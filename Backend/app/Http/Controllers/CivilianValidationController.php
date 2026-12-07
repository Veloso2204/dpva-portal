<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\Civilian;
use App\Models\CivilianValidationCode;
use App\Models\Officer;
use App\Services\Notifier;
use App\Support\Ranks;
use Illuminate\Http\Request;

/**
 * Validação presencial de um cidadão por código.
 *
 * O caminho normal é a supervisão validar o civil no painel. Sem ninguém da
 * supervisão ao serviço, a queixa ficava parada; por isso o cidadão gera no
 * seu portal um código de seis dígitos e dita-o ao agente que o atende. O
 * agente insere-o e o civil fica válido na hora.
 *
 * O código prova a presença: só quem tem sessão iniciada no portal do cidadão
 * o consegue gerar, e ele morre em minutos.
 */
class CivilianValidationController extends Controller
{
    /**
     * O cidadão gera o seu código.
     *
     * Cada pedido substitui o anterior — só há um código vivo de cada vez.
     */
    public function emitir(Request $request)
    {
        $civil = $request->user();
        abort_if($civil->status === 'Válido', 422, 'A tua conta já está validada.');

        ['codigo' => $codigo, 'registo' => $registo] = CivilianValidationCode::emitirPara($civil);

        return [
            'code' => $codigo,
            'expires_at' => $registo->expires_at,
            'status' => $civil->status,
        ];
    }

    /**
     * Estado da validação, para o portal do cidadão acompanhar.
     *
     * Devolve o estado da conta e se ainda há código vivo — nunca o código,
     * que só existe em claro na resposta que o gerou.
     */
    public function estado(Request $request)
    {
        $civil = $request->user();
        $codigo = CivilianValidationCode::where('civilian_id', $civil->id)->utilizavel()->latest('id')->first();

        return [
            'status' => $civil->status,
            'civilian' => $civil->fresh(),
            'active' => (bool) $codigo,
            'expires_at' => $codigo?->expires_at,
        ];
    }

    /**
     * O agente valida o cidadão com o código que este lhe ditou.
     *
     * Só de Agente I para cima, como no registo de civis, e sempre com registo
     * de auditoria: o bypass existe para destravar o atendimento, não para
     * contornar a supervisão sem deixar rasto.
     */
    public function validar(Request $request, Civilian $civilian)
    {
        $officer = $request->user();
        abort_if(
            $officer->is_provisional || $officer->rank === Ranks::PROVISIONAL,
            403,
            'Só a partir de Agente I é possível validar civis.'
        );

        $data = $request->validate([
            'code' => ['required', 'string', 'size:6'],
            // O agente assume por escrito que não há supervisão para validar.
            'no_supervision' => ['accepted'],
        ], [
            'no_supervision.accepted' => 'Confirma que não há supervisão presente antes de usar o código.',
        ]);

        if ($civilian->status === 'Válido') {
            return $civilian;   // outro agente (ou a supervisão) chegou primeiro
        }

        $codigo = CivilianValidationCode::where('civilian_id', $civilian->id)
            ->utilizavel()->latest('id')->first();

        abort_if(! $codigo, 422, 'Este cidadão não tem nenhum código válido. Peça-lhe para gerar um novo no portal.');

        if (! $codigo->confere($data['code'])) {
            $codigo->increment('attempts');
            $restantes = CivilianValidationCode::MAX_TENTATIVAS - $codigo->attempts;

            abort(422, $restantes > 0
                ? "Código errado. Restam {$restantes} tentativa(s)."
                : 'Código errado demasiadas vezes. Peça ao cidadão para gerar um novo.');
        }

        // A partir daqui é uma validação a sério: fica tudo registado.
        $supervisaoAoServico = Officer::whereIn('rank', Ranks::COMMAND)
            ->where('status', 'EM SERVIÇO')->exists();

        $codigo->update([
            'consumed_at' => now(),
            'officer_id' => $officer->id,
            'officer_name' => $officer->rank.' '.$officer->name,
            'supervision_on_duty' => $supervisaoAoServico,
        ]);

        $civilian->update([
            'status' => 'Válido',
            'reviewed_by' => $officer->name.' (código presencial)',
        ]);

        AuditLog::create([
            'actor' => $officer->rank.' '.$officer->name,
            'action' => 'Validou por código',
            'entity' => 'Civil',
            'detail' => "{$civilian->full_name} · NSS {$civilian->nss} — validação presencial sem supervisão"
                .($supervisaoAoServico ? ' (havia supervisão ao serviço)' : ''),
        ]);

        // A supervisão fica sempre a saber, e sabe quando o motivo não bate certo.
        app(Notifier::class)->toSupervision(
            'civil',
            $supervisaoAoServico ? 'Validação por código com supervisão ao serviço' : 'Civil validado por código',
            "{$civilian->full_name} · NSS {$civilian->nss} — {$officer->rank} {$officer->name}",
            'admin:civilians'
        );

        return $civilian->fresh();
    }
}
