<?php

namespace App\Support;

/**
 * Cargos do Departamento de Justiça.
 *
 * Mantém em sintonia com Frontend/src/app/core/models/models.ts. O cargo é
 * escolhido no registo e o comando pode corrigi-lo depois — é ele que diz, no
 * portal e no Discord, com quem se está a falar.
 */
class Doj
{
    /** Do topo para a base, por ramo: direção, foro, MP, advocacia e AFA. */
    public const CARGOS = [
        'Diretor',
        'Vice-diretor',
        'Juiz-Presidente',
        'Juiz',
        'Juiz de Apelação',
        'Procurador Geral',
        'Procurador',
        'Diretora da Ordem de Advogados',
        'Advogado de Estado',
        'Diretor-AFA',
        'Vice-diretor AFA',
        'Auditor Fiscal',
    ];

    /**
     * Cargo antigo, mantido só para quem já estava registado com ele.
     *
     * Não se oferece a quem se regista agora, mas continua a ser um valor
     * válido: invalidá-lo trancava contas que existem.
     */
    public const LEGADOS = ['Advogado'];

    /** @return array<int,string> todos os valores aceites na coluna do cargo */
    public static function aceites(): array
    {
        return array_merge(self::CARGOS, self::LEGADOS);
    }

    /** Regra de validação pronta a usar. */
    public static function regra(): string
    {
        return 'in:'.implode(',', self::aceites());
    }
}
