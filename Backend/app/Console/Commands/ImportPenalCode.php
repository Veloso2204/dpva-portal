<?php

namespace App\Console\Commands;

use App\Models\PenalArticle;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 * Repõe o Código Penal a partir de database/data/penal_code.php.
 *
 * Substitui tudo o que lá está: o Código é um documento único, não um
 * acumular de versões. Corre-se à mão quando o documento é revisto —
 * de propósito fora do arranque, para não apagar edições feitas no portal.
 */
class ImportPenalCode extends Command
{
    protected $signature = 'codigo-penal:importar {--force : Não pedir confirmação}';

    protected $description = 'Substitui o Código Penal pelos artigos de database/data/penal_code.php';

    public function handle(): int
    {
        $ficheiro = database_path('data/penal_code.php');
        if (! is_file($ficheiro)) {
            $this->error('Falta o ficheiro database/data/penal_code.php.');

            return self::FAILURE;
        }

        $artigos = require $ficheiro;
        $atuais = PenalArticle::count();

        $this->line('Artigos no documento: <info>'.count($artigos).'</info>');
        $this->line("Artigos no portal:    <info>{$atuais}</info> (vão ser substituídos)");

        if (! $this->option('force') && ! $this->confirm('Substituir o Código Penal?', false)) {
            $this->comment('Nada foi alterado.');

            return self::SUCCESS;
        }

        DB::transaction(function () use ($artigos) {
            PenalArticle::query()->delete();
            foreach (array_chunk($artigos, 50) as $lote) {
                PenalArticle::insert(array_map(fn ($a) => $a + [
                    'created_at' => now(),
                    'updated_at' => now(),
                ], $lote));
            }
        });

        $this->info('Código Penal atualizado: '.PenalArticle::count().' artigos.');

        return self::SUCCESS;
    }
}
