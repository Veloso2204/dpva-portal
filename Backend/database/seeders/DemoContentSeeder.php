<?php

namespace Database\Seeders;

use App\Models\News;
use App\Models\Officer;
use App\Models\PatrolReport;
use App\Models\TrainingReport;
use Illuminate\Database\Seeder;

/**
 * Conteúdo de demonstração (fictício) para o portal não arrancar vazio:
 * comunicados na página inicial, relatórios FTO dos provisórios e
 * relatórios de patrulha. Idempotente: só corre numa base sem notícias.
 */
class DemoContentSeeder extends Seeder
{
    public function run(): void
    {
        if (News::count() > 0) {
            return;
        }

        $this->news();
        $this->trainingReports();
        $this->patrolReports();
    }

    private function officer(string $username): Officer
    {
        return Officer::where('username', $username)->firstOrFail();
    }

    private function news(): void
    {
        $items = [
            [
                'title' => 'Abertas as candidaturas para a Academia de Outono',
                'body' => "O Departamento de Polícia de Vila Aurora abre um novo ciclo de recrutamento.\n\nProcuramos pessoas com sentido de dever, capacidade de comunicação e vontade de servir a comunidade. As candidaturas são feitas na página de Recrutamento e incluem entrevista, academia e período experimental com acompanhamento FTO.",
                'days' => 6,
            ],
            [
                'title' => 'Nova Unidade de Trânsito reforça a segurança na Via Costeira',
                'body' => "A partir desta semana, a Unidade de Trânsito passa a ter patrulhas permanentes na Via Costeira durante o período noturno.\n\nO objetivo é reduzir os acidentes por excesso de velocidade, que aumentaram nos últimos meses. Pedimos a todos os condutores que respeitem os limites e a sinalização.",
                'days' => 3,
            ],
            [
                'title' => 'Portal do Cidadão: queixas e levantamento de viaturas online',
                'body' => "Já é possível apresentar queixas e marcar o levantamento de viaturas apreendidas diretamente no Portal do Cidadão.\n\nDepois de validada a conta junto do departamento, cada cidadão acompanha o estado dos seus pedidos e conversa com o agente responsável sem sair de casa.",
                'days' => 1,
            ],
        ];

        foreach ($items as $n) {
            $news = News::create([
                'title' => $n['title'], 'body' => $n['body'],
                'author' => 'Chefe Helena Matos', 'status' => News::PUBLICADA,
            ]);
            $news->forceFill(['created_at' => now()->subDays($n['days']), 'updated_at' => now()->subDays($n['days'])])->saveQuietly();
        }
    }

    private function trainingReports(): void
    {
        $fto = $this->officer('beatriz.lobato');
        $diego = $this->officer('diego.navarro');

        $reports = [
            ['owen.fletcher', $fto, 'Patrulha #12 · Turno Noite', 9, [4, 4, 3, 4], 'Satisfatório',
                'Turno com duas paragens de trânsito e apoio a uma ocorrência de furto no centro.',
                'Comunicação rádio clara e bom conhecimento do código penal. Manteve a calma numa abordagem tensa.',
                'Melhorar o posicionamento da viatura nas paragens de trânsito.'],
            ['owen.fletcher', $diego, 'Patrulha #18 · Turno Tarde', 4, [5, 5, 4, 4], 'Satisfatório',
                'Perseguição controlada a um veículo em fuga, terminada com detenção segura.',
                'Grande evolução na condução de urgência. Liderou a detenção com segurança.',
                'Ganhar confiança na tomada de decisão sob pressão.'],
            ['joel.macedo', $fto, 'Patrulha #21 · Turno Manhã', 7, [3, 2, 2, 3], 'Necessita Melhorar',
                'Patrulha de rotina na zona portuária. Dificuldades nos códigos de rádio e na marcha de urgência.',
                'Boa atitude e vontade de aprender. Trabalha bem em equipa.',
                'Rever os códigos de comunicação e fazer mais horas de condução acompanhada.'],
            ['rafael.gouveia', $diego, 'Patrulha #25 · Turno Noite', 2, [4, 3, 4, 4], 'Satisfatório',
                'Turno calmo com fiscalização rodoviária na Via Costeira e um auto de contraordenação.',
                'Abordagens seguras e relatório bem redigido.',
                'Ser mais objetivo nas comunicações via rádio.'],
        ];

        $criterios = ['Avaliação Global do Turno', 'Comunicações via Rádio', 'Condução e Marcha de Urgência', 'Abordagens'];
        foreach ($reports as [$trainee, $ftoOfficer, $patrol, $days, $scores, $rec, $summary, $strengths, $improvements]) {
            $t = $this->officer($trainee);
            TrainingReport::create([
                'trainee_id' => $t->id, 'trainee_name' => $t->name,
                'fto_id' => $ftoOfficer->id, 'fto_name' => $ftoOfficer->rank.' '.$ftoOfficer->name,
                'patrol' => $patrol, 'date' => now()->subDays($days)->setTime(22, 10),
                'scores' => array_combine($criterios, $scores),
                'summary' => $summary, 'strengths' => $strengths, 'improvements' => $improvements,
                'recommendation' => $rec,
            ]);
        }
    }

    private function patrolReports(): void
    {
        $reports = [
            ['caio.moreira', 1, 20, 3.5, 'Normal', 'Centro', 47, 55, 'Vapid Stanier — Viatura de Patrulha',
                'Turno tranquilo. Três paragens de trânsito e apoio a uma ocorrência de furto numa loja de conveniência.'],
            ['beatriz.lobato', 2, 14, 4, 'Trânsito (Interceptor)', 'Via Costeira', 72, 34, 'Bravado Buffalo — Unidade Intercetora',
                'Fiscalização de velocidade na Via Costeira. Uma perseguição terminada com detenção e viatura apreendida.'],
            ['caio.moreira', 3, 21, 3, 'Normal', 'Zona Portuária', 38, 70, 'Vapid Stanier — Viatura de Patrulha',
                'Patrulha preventiva na zona portuária. Identificação de dois suspeitos sem ocorrências a registar.'],
        ];

        foreach ($reports as [$username, $days, $hour, $hours, $type, $zone, $x, $y, $vehicle, $desc]) {
            $o = $this->officer($username);
            $entry = now()->subDays($days)->setTime($hour, 0);
            PatrolReport::create([
                'officer_id' => $o->id, 'officer_name' => $o->name,
                'entry_at' => $entry, 'exit_at' => $entry->copy()->addMinutes((int) ($hours * 60)),
                'patrol_type' => $type, 'zone' => $zone, 'zone_x' => $x, 'zone_y' => $y,
                'vehicles' => $vehicle, 'description' => $desc,
            ]);
        }
    }
}
