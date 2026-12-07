<?php

namespace App\Support;

use App\Models\Civilian;
use App\Models\Officer;
use App\Services\Notifier;

/**
 * Registo automático de civis a partir dos formulários dos agentes.
 *
 * Vários formulários pedem o nome e o NSS de um cidadão — apreensões, medidas
 * de coação, mandados. Antes, se esse cidadão não constasse do registo, o
 * agente tinha de o registar à parte antes de continuar; agora fica registado
 * ali mesmo, com os dados que já estava a escrever.
 *
 * O estatuto continua a obedecer à regra do registo manual: registado por um
 * membro da supervisão fica logo válido; registado por outro agente fica a
 * aguardar validação. O atalho é no trabalho, não na regra.
 */
class Civilians
{
    /**
     * Devolve o civil com este NSS, criando-o se ainda não existir.
     *
     * Sem NSS não há como identificar ninguém — nesse caso devolve null e o
     * formulário segue como seguia, apenas com o nome escrito à mão.
     */
    public static function garantir(?string $nss, ?string $nome, ?Officer $officer = null): ?Civilian
    {
        $nss = trim((string) $nss);
        $nome = trim((string) $nome);
        if ($nss === '' || $nome === '') {
            return null;
        }

        if ($civil = Civilian::where('nss', $nss)->first()) {
            return $civil;
        }

        $daSupervisao = $officer?->isSupervision() ?? false;

        $civil = Civilian::create([
            'full_name' => $nome,
            'nss' => $nss,
            'password' => 'civil123',
            'must_change_password' => true,
            'registered_by' => $officer?->id,
            'status' => $daSupervisao ? 'Válido' : 'Pendente',
            'reviewed_by' => $daSupervisao ? $officer->name : null,
        ]);

        if ($civil->status === 'Pendente') {
            app(Notifier::class)->toSupervision(
                'civil',
                'Civil registado automaticamente',
                "{$civil->full_name} · NSS {$civil->nss} — criado a partir de um formulário de "
                    .($officer?->name ?? 'um agente').'; falta validar.',
                'admin:civilians'
            );
        }

        return $civil;
    }
}
