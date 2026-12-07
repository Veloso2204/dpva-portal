<?php

namespace App\Console\Commands;

use App\Models\Vehicle;
use Illuminate\Console\Command;

/**
 * Viaturas de patrulha por patente.
 *
 * Cada viatura tem uma patente mínima; o acesso é cumulativo, por isso quem
 * sobe mantém as de baixo. Corre-se à mão quando a lista do departamento
 * muda — as viaturas já existentes são atualizadas pelo nome, não duplicadas.
 */
class ImportFleetRanks extends Command
{
    protected $signature = 'frota:patentes {--force : Não pedir confirmação}';

    protected $description = 'Cria/atualiza as viaturas de patrulha e a patente mínima de cada uma';

    /** @var array<int,array<string,mixed>> */
    private array $viaturas = [
        [
            'name' => 'Declasse Merit (1991-1996)', 'min_rank' => 'Agente I',
            'category' => 'Patrulha', 'unit' => 'Divisão de Patrulha', 'operation' => 'Patrulha urbana',
            'top_speed' => 180, 'crew' => 2, 'accent' => '#3b82f6',
            'description' => 'Sedan de serviço da primeira dotação. É a viatura com que se começa a patrulhar.',
        ],
        [
            'name' => 'Dundreary Landstalker (1984-1996)', 'min_rank' => 'Agente I',
            'category' => 'SUV', 'unit' => 'Divisão de Patrulha', 'operation' => 'Patrulha / Terreno irregular',
            'top_speed' => 175, 'crew' => 4, 'accent' => '#22c55e',
            'description' => 'SUV de patrulha para terreno irregular e transporte de equipa.',
        ],
        [
            'name' => 'Declasse Merit PPV (2006-2017)', 'min_rank' => 'Agente II',
            'category' => 'Patrulha', 'unit' => 'Divisão de Patrulha', 'operation' => 'Patrulha / Resposta',
            'top_speed' => 200, 'crew' => 2, 'accent' => '#3b82f6',
            'description' => 'Versão policial reforçada do Merit, com suspensão e travagem preparadas para serviço.',
        ],
        [
            'name' => 'Vapid Monarch (1998-2011)', 'min_rank' => 'Agente II',
            'category' => 'Patrulha', 'unit' => 'Divisão de Patrulha', 'operation' => 'Patrulha / Resposta',
            'top_speed' => 205, 'crew' => 2, 'accent' => '#6366f1',
            'description' => 'Sedan de patrulha estável, à vontade em estrada aberta.',
        ],
        [
            'name' => 'Bravado Buffalo STX8 (2010)', 'min_rank' => 'Agente III',
            'category' => 'Interceção', 'unit' => 'Patrulha de Autoestrada', 'operation' => 'Perseguição / Interceção',
            'top_speed' => 250, 'crew' => 2, 'accent' => '#f59e0b',
            'description' => 'Muscle car de interceção. Aceleração para acompanhar fugas em autoestrada.',
        ],
        [
            'name' => 'Bravado Dorado (1998-2003)', 'min_rank' => 'Agente III',
            'category' => 'Interceção', 'unit' => 'Patrulha de Autoestrada', 'operation' => 'Perseguição / Interceção',
            'top_speed' => 240, 'crew' => 2, 'accent' => '#f97316',
            'description' => 'Viatura de interceção de geração anterior, ainda ao serviço pela fiabilidade.',
        ],
        [
            'name' => 'Vapid Scout (2024-2025)', 'min_rank' => 'Agente Principal I',
            'category' => 'SUV', 'unit' => 'Divisão de Patrulha', 'operation' => 'Comando de patrulha / Transporte',
            'top_speed' => 215, 'crew' => 4, 'accent' => '#14b8a6',
            'description' => 'SUV de serviço recente, com espaço para equipamento e transporte de detidos.',
        ],
        [
            'name' => 'Brute Regent XL (2022-2025)', 'min_rank' => 'Agente Principal II',
            'category' => 'SUV', 'unit' => 'Divisão de Patrulha', 'operation' => 'Comando / Apoio a operações',
            'top_speed' => 200, 'crew' => 6, 'accent' => '#a855f7',
            'description' => 'Viatura de maior porte, para apoio a operações e transporte de equipa completa.',
        ],
    ];

    public function handle(): int
    {
        $this->line('Viaturas a criar ou atualizar: <info>'.count($this->viaturas).'</info>');

        if (! $this->option('force') && ! $this->confirm('Atualizar a frota?', false)) {
            $this->comment('Nada foi alterado.');

            return self::SUCCESS;
        }

        foreach ($this->viaturas as $v) {
            $veiculo = Vehicle::firstOrNew(['name' => $v['name']]);
            $novo = ! $veiculo->exists;
            $veiculo->fill($v)->save();

            $this->line(($novo ? '  + criada  ' : '  ~ atualizada ').$v['name'].' <comment>('.$v['min_rank'].' para cima)</comment>');
        }

        $this->info('Frota atualizada.');
        $this->comment('As restantes viaturas continuam sem patente mínima — qualquer patente as conduz, menos o Agente Provisório.');

        return self::SUCCESS;
    }
}
