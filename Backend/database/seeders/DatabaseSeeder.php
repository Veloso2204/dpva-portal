<?php

namespace Database\Seeders;

use App\Models\AgentAsset;
use App\Models\AlertState;
use App\Models\Appointment;
use App\Models\Civilian;
use App\Models\Complaint;
use App\Models\ImpoundedVehicle;
use App\Models\LegalProfessional;
use App\Models\MopSection;
use App\Models\LegalRequest;
use App\Models\Officer;
use App\Models\PatrolReport;
use App\Models\PenalArticle;
use App\Models\RecruitmentApplication;
use App\Models\TrainingReport;
use App\Models\Vehicle;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // Dados de demonstração (todos fictícios): agentes, frota, código penal,
        // nível de alerta, regulamento, códigos de rádio e algum conteúdo de exemplo.
        (new RosterSeeder())->run(); // quadro de efetivos (fictício)
        $this->seedVehicles();
        $this->seedPenalCode();
        $this->seedAlert();
        $this->seedUnits();
        $this->seedMop();
        (new CommCodeSeeder())->run();
        (new DemoContentSeeder())->run(); // notícias, relatórios FTO e de patrulha
    }

    private function assignDivisionsByRank(): void
    {
        \App\Models\Officer::whereIn('rank', ['Chefe', 'Comandante'])->update(['division' => 'Chefia']);
        \App\Models\Officer::whereIn('rank', ['Tenente', 'Sargento'])->update(['division' => 'Supervisão']);
        \App\Models\Officer::where('rank', 'Coordenador')->update(['division' => 'Coordenação']);
        \App\Models\Officer::whereNotIn('rank', ['Chefe', 'Comandante', 'Tenente', 'Sargento', 'Coordenador'])->update(['division' => 'Patrulha']);
    }

    private function seedUnits(): void
    {
        $units = [
            ['name' => 'Chefia', 'hidden' => true],
            ['name' => 'Supervisão', 'hidden' => true],
            ['name' => 'Coordenação', 'hidden' => true],
            ['name' => 'Patrulha', 'hidden' => false],
            ['name' => 'Unidade de Trânsito', 'hidden' => false],
            ['name' => 'Investigação', 'hidden' => true],
            ['name' => 'Tático', 'hidden' => true],
        ];
        foreach ($units as $u) {
            \App\Models\Unit::create($u);
        }
    }

    private function seedMop(): void
    {
        (new MopSeeder())->run();
    }

    private function seedAgentAssets(): void
    {
        $caio = Officer::where('username', 'caio.moreira')->first();
        $diego = Officer::where('username', 'diego.navarro')->first();
        if ($caio) {
            AgentAsset::create(['officer_id' => $caio->id, 'officer_name' => 'Agente I Caio Moreira', 'kind' => 'Veículo', 'buyer' => 'Departamento', 'purchase_date' => '2025-11-02', 'status' => 'Ativo', 'model' => 'Vapid Stanier', 'plate' => 'VA-14-WS', 'unit' => 'Unidade de Patrulha']);
            AgentAsset::create(['officer_id' => $caio->id, 'officer_name' => 'Agente I Caio Moreira', 'kind' => 'Arma', 'buyer' => 'Departamento', 'purchase_date' => '2025-11-02', 'status' => 'Ativo', 'weapon_class' => 'I', 'model' => 'Glock 19', 'serial' => 'GLK-19-00841']);
            AgentAsset::create(['officer_id' => $caio->id, 'officer_name' => 'Agente I Caio Moreira', 'kind' => 'Equipamento', 'buyer' => 'Departamento', 'purchase_date' => '2025-11-02', 'status' => 'Ativo', 'gear_type' => 'Tazer', 'serial' => 'TZR-2231']);
        }
        if ($diego) {
            AgentAsset::create(['officer_id' => $diego->id, 'officer_name' => 'Agente Principal I Diego Navarro', 'kind' => 'Arma', 'buyer' => 'Agente', 'purchase_date' => '2026-01-15', 'status' => 'Roubado', 'weapon_class' => 'III', 'model' => 'Colt M4A1', 'serial' => 'M4A1-77120']);
        }
    }

    private function seedPatrolReports(): void
    {
        PatrolReport::create(['officer_name' => 'Caio Moreira', 'entry_at' => '2026-08-06 20:00:00', 'exit_at' => '2026-08-06 23:30:00', 'patrol_type' => 'Normal', 'zone' => 'Centro / Zona Portuária', 'zone_x' => 44, 'zone_y' => 58, 'vehicles' => 'Vapid Stanier — Viatura de Patrulha', 'description' => 'Turno tranquilo. Três paragens de trânsito e apoio a uma ocorrência de furto.']);
        PatrolReport::create(['officer_name' => 'Beatriz Lobato', 'entry_at' => '2026-08-05 14:00:00', 'exit_at' => '2026-08-05 18:10:00', 'patrol_type' => 'Trânsito (Interceptor)', 'zone' => 'Autoestrada Costeira', 'zone_x' => 70, 'zone_y' => 30, 'vehicles' => 'Bravado Buffalo — Unidade Intercetora', 'description' => 'Perseguição a veículo em fuga na autoestrada, concluída com detenção.']);
    }

    private function seedOfficers(): void
    {
        $officers = [
            ['name' => 'Helena Matos', 'rank' => 'Chefe', 'badge' => '101', 'division' => 'Chefia', 'status' => 'EM SERVIÇO', 'photo' => '#1c3160', 'is_fto' => true, 'joined' => '2024-01-10', 'role' => 'agent', 'username' => 'helena.matos', 'password' => 'dpva123', 'bio' => 'Chefe da Divisão de Chefia do DPVA.'],
            ['name' => 'Duarte Quintela', 'rank' => 'Chefe', 'badge' => '102', 'division' => 'Chefia', 'status' => 'EM SERVIÇO', 'photo' => '#152443', 'is_fto' => true, 'joined' => '2024-01-10', 'role' => 'agent', 'username' => 'duarte.quintela', 'password' => 'dpva123', 'bio' => 'Chefe da Divisão de Chefia do DPVA.'],
            ['name' => 'Marta Seabra', 'rank' => 'Tenente', 'badge' => '105', 'division' => 'Chefia', 'status' => 'EM SERVIÇO', 'photo' => '#0f1a30', 'is_fto' => true, 'joined' => '2024-01-10', 'role' => 'agent', 'username' => 'marta.seabra', 'password' => 'dpva123', 'bio' => 'Tenente da Divisão de Chefia do DPVA.'],
            ['name' => 'Tomás Albergaria', 'rank' => 'Tenente', 'badge' => '106', 'division' => 'Chefia', 'status' => 'EM SERVIÇO', 'photo' => '#c8952b', 'is_fto' => true, 'joined' => '2024-01-10', 'role' => 'agent', 'username' => 'tomas.albergaria', 'password' => 'dpva123', 'bio' => 'Tenente da Divisão de Chefia do DPVA.'],
            ['name' => 'Raul Fontoura', 'rank' => 'Sargento', 'badge' => '107', 'division' => 'Chefia', 'status' => 'EM SERVIÇO', 'photo' => '#1c3160', 'is_fto' => true, 'joined' => '2024-01-10', 'role' => 'agent', 'username' => 'raul.fontoura', 'password' => 'dpva123', 'bio' => 'Sargento da Divisão de Chefia do DPVA.'],
            ['name' => 'Beatriz Lobato', 'rank' => 'Sargento', 'badge' => '108', 'division' => 'Chefia', 'status' => 'EM SERVIÇO', 'photo' => '#c8952b', 'is_fto' => true, 'joined' => '2024-01-10', 'role' => 'agent', 'username' => 'beatriz.lobato', 'password' => 'dpva123', 'bio' => 'Sargento da Divisão de Chefia do DPVA.'],
            ['name' => 'Nuno Carrilho', 'rank' => 'Coordenador', 'badge' => '112', 'division' => 'Chefia', 'status' => 'EM SERVIÇO', 'photo' => '#152443', 'is_fto' => true, 'joined' => '2024-01-10', 'role' => 'admin', 'username' => 'nuno.carrilho', 'password' => 'dpva123', 'bio' => 'Coordenador da Divisão de Chefia do DPVA.'],
            ['name' => 'Leonor Brandão', 'rank' => 'Coordenador', 'badge' => '113', 'division' => 'Chefia', 'status' => 'EM SERVIÇO', 'photo' => '#0f1a30', 'is_fto' => true, 'joined' => '2024-01-10', 'role' => 'agent', 'username' => 'leonor.brandao', 'password' => 'dpva123', 'bio' => 'Coordenador da Divisão de Chefia do DPVA.'],
            ['name' => 'Diego Navarro', 'rank' => 'Agente Principal I', 'badge' => '143', 'division' => 'Patrulha', 'status' => 'EM SERVIÇO', 'photo' => '#c8952b', 'is_fto' => true, 'joined' => '2024-01-10', 'role' => 'agent', 'username' => 'diego.navarro', 'password' => 'dpva123', 'bio' => 'Agente Principal I da Divisão de Patrulha do DPVA.'],
            ['name' => 'Erik Lindqvist', 'rank' => 'Agente Principal I', 'badge' => '150', 'division' => 'Patrulha', 'status' => 'EM SERVIÇO', 'photo' => '#1c3160', 'is_fto' => true, 'joined' => '2024-01-10', 'role' => 'agent', 'username' => 'erik.lindqvist', 'password' => 'dpva123', 'bio' => 'Agente Principal I da Divisão de Patrulha do DPVA.'],
            ['name' => 'Ricardo Peixoto', 'rank' => 'Agente Principal I', 'badge' => '151', 'division' => 'Patrulha', 'status' => 'EM SERVIÇO', 'photo' => '#152443', 'is_fto' => true, 'joined' => '2024-01-10', 'role' => 'agent', 'username' => 'ricardo.peixoto', 'password' => 'dpva123', 'bio' => 'Agente Principal I da Divisão de Patrulha do DPVA.'],
            ['name' => 'Gonçalo Teixeira', 'rank' => 'Agente Principal I', 'badge' => '160', 'division' => 'Patrulha', 'status' => 'FORA DE SERVIÇO', 'photo' => '#0f1a30', 'is_fto' => true, 'joined' => '2024-01-10', 'role' => 'agent', 'username' => 'goncalo.teixeira', 'password' => 'dpva123', 'bio' => 'Agente Principal I da Divisão de Patrulha do DPVA.'],
            ['name' => 'Filipe Amaral', 'rank' => 'Agente Principal I', 'badge' => '161', 'division' => 'Patrulha', 'status' => 'EM SERVIÇO', 'photo' => '#c8952b', 'is_fto' => true, 'joined' => '2024-01-10', 'role' => 'agent', 'username' => 'filipe.amaral', 'password' => 'dpva123', 'bio' => 'Agente Principal I da Divisão de Patrulha do DPVA.'],
            ['name' => 'Mateo Ribeiro', 'rank' => 'Agente Principal I', 'badge' => '162', 'division' => 'Patrulha', 'status' => 'EM SERVIÇO', 'photo' => '#1c3160', 'is_fto' => true, 'joined' => '2024-01-10', 'role' => 'agent', 'username' => 'mateo.ribeiro', 'password' => 'dpva123', 'bio' => 'Agente Principal I da Divisão de Patrulha do DPVA.'],
            ['name' => 'Zé Carvalhal', 'rank' => 'Agente Principal I', 'badge' => '163', 'division' => 'Patrulha', 'status' => 'EM SERVIÇO', 'photo' => '#152443', 'is_fto' => true, 'joined' => '2024-01-10', 'role' => 'agent', 'username' => 'ze.carvalhal', 'password' => 'dpva123', 'bio' => 'Agente Principal I da Divisão de Patrulha do DPVA.'],
            ['name' => 'Artur Meireles', 'rank' => 'Agente Principal I', 'badge' => '164', 'division' => 'Patrulha', 'status' => 'FORA DE SERVIÇO', 'photo' => '#0f1a30', 'is_fto' => true, 'joined' => '2024-01-10', 'role' => 'agent', 'username' => 'artur.meireles', 'password' => 'dpva123', 'bio' => 'Agente Principal I da Divisão de Patrulha do DPVA.'],
            ['name' => 'Vasco Pestana', 'rank' => 'Agente Principal I', 'badge' => '165', 'division' => 'Patrulha', 'status' => 'EM SERVIÇO', 'photo' => '#c8952b', 'is_fto' => true, 'joined' => '2024-01-10', 'role' => 'agent', 'username' => 'vasco.pestana', 'password' => 'dpva123', 'bio' => 'Agente Principal I da Divisão de Patrulha do DPVA.'],
            ['name' => 'Greta Hoffmann', 'rank' => 'Agente Principal I', 'badge' => '166', 'division' => 'Patrulha', 'status' => 'EM SERVIÇO', 'photo' => '#1c3160', 'is_fto' => true, 'joined' => '2024-01-10', 'role' => 'agent', 'username' => 'greta.hoffmann', 'password' => 'dpva123', 'bio' => 'Agente Principal I da Divisão de Patrulha do DPVA.'],
            ['name' => 'Nathan Brooks', 'rank' => 'Agente Principal I', 'badge' => '167', 'division' => 'Patrulha', 'status' => 'EM SERVIÇO', 'photo' => '#152443', 'is_fto' => true, 'joined' => '2024-01-10', 'role' => 'agent', 'username' => 'nathan.brooks', 'password' => 'dpva123', 'bio' => 'Agente Principal I da Divisão de Patrulha do DPVA.'],
            ['name' => 'Caio Moreira', 'rank' => 'Agente I', 'badge' => '168', 'division' => 'Patrulha', 'status' => 'EM SERVIÇO', 'photo' => '#0f1a30', 'joined' => '2024-01-10', 'role' => 'agent', 'username' => 'caio.moreira', 'password' => 'dpva123', 'bio' => 'Agente I da Divisão de Patrulha do DPVA.'],
            ['name' => 'Hugo Barreiros', 'rank' => 'Agente I', 'badge' => '169', 'division' => 'Patrulha', 'status' => 'FORA DE SERVIÇO', 'photo' => '#c8952b', 'joined' => '2024-01-10', 'role' => 'agent', 'username' => 'hugo.barreiros', 'password' => 'dpva123', 'bio' => 'Agente I da Divisão de Patrulha do DPVA.'],
            ['name' => 'André Falcão', 'rank' => 'Agente I', 'badge' => '170', 'division' => 'Patrulha', 'status' => 'EM SERVIÇO', 'photo' => '#1c3160', 'joined' => '2024-01-10', 'role' => 'agent', 'username' => 'andre.falcao', 'password' => 'dpva123', 'bio' => 'Agente I da Divisão de Patrulha do DPVA.'],
            ['name' => 'Tiago Rebelo', 'rank' => 'Agente I', 'badge' => '171', 'division' => 'Patrulha', 'status' => 'FORA DE SERVIÇO', 'photo' => '#152443', 'joined' => '2024-01-10', 'role' => 'agent', 'username' => 'tiago.rebelo', 'password' => 'dpva123', 'bio' => 'Agente I da Divisão de Patrulha do DPVA.'],
            ['name' => 'Daniel Ashford', 'rank' => 'Agente I', 'badge' => '172', 'division' => 'Patrulha', 'status' => 'FORA DE SERVIÇO', 'photo' => '#0f1a30', 'joined' => '2024-01-10', 'role' => 'agent', 'username' => 'daniel.ashford', 'password' => 'dpva123', 'bio' => 'Agente I da Divisão de Patrulha do DPVA.'],
            ['name' => 'Rui Saldanha', 'rank' => 'Agente I', 'badge' => '173', 'division' => 'Patrulha', 'status' => 'EM SERVIÇO', 'photo' => '#c8952b', 'joined' => '2024-01-10', 'role' => 'agent', 'username' => 'rui.saldanha', 'password' => 'dpva123', 'bio' => 'Agente I da Divisão de Patrulha do DPVA.'],
            ['name' => 'Samuel Prates Lacerda', 'rank' => 'Agente I', 'badge' => '174', 'division' => 'Patrulha', 'status' => 'EM SERVIÇO', 'photo' => '#1c3160', 'joined' => '2024-01-10', 'role' => 'agent', 'username' => 'samuel.lacerda', 'password' => 'dpva123', 'bio' => 'Agente I da Divisão de Patrulha do DPVA.'],
            ['name' => 'Olivia Grant', 'rank' => 'Agente I', 'badge' => '175', 'division' => 'Patrulha', 'status' => 'EM SERVIÇO', 'photo' => '#152443', 'joined' => '2024-01-10', 'role' => 'agent', 'username' => 'olivia.grant', 'password' => 'dpva123', 'bio' => 'Agente I da Divisão de Patrulha do DPVA.'],
            ['name' => 'Bernardo Cunha', 'rank' => 'Agente I', 'badge' => '176', 'division' => 'Patrulha', 'status' => 'EM SERVIÇO', 'photo' => '#0f1a30', 'joined' => '2024-01-10', 'role' => 'agent', 'username' => 'bernardo.cunha', 'password' => 'dpva123', 'bio' => 'Agente I da Divisão de Patrulha do DPVA.'],
            ['name' => 'Ethan Reyes', 'rank' => 'Agente I', 'badge' => '177', 'division' => 'Patrulha', 'status' => 'EM SERVIÇO', 'photo' => '#c8952b', 'joined' => '2024-01-10', 'role' => 'agent', 'username' => 'ethan.reyes', 'password' => 'dpva123', 'bio' => 'Agente I da Divisão de Patrulha do DPVA.'],
            ['name' => 'Lucas Vidal', 'rank' => 'Agente I', 'badge' => '178', 'division' => 'Patrulha', 'status' => 'EM SERVIÇO', 'photo' => '#1c3160', 'joined' => '2024-01-10', 'role' => 'agent', 'username' => 'lucas.vidal', 'password' => 'dpva123', 'bio' => 'Agente I da Divisão de Patrulha do DPVA.'],
            ['name' => 'Owen Fletcher', 'rank' => 'Agente I', 'badge' => '190', 'division' => 'Patrulha', 'status' => 'FORA DE SERVIÇO', 'photo' => '#152443', 'joined' => '2024-01-10', 'role' => 'agent', 'username' => 'owen.fletcher', 'password' => 'dpva123', 'bio' => 'Agente I da Divisão de Patrulha do DPVA.'],
            ['name' => 'Joel Macedo', 'rank' => 'Agente I', 'badge' => '191', 'division' => 'Patrulha', 'status' => 'EM SERVIÇO', 'photo' => '#0f1a30', 'joined' => '2024-01-10', 'role' => 'agent', 'username' => 'joel.macedo', 'password' => 'dpva123', 'bio' => 'Agente I da Divisão de Patrulha do DPVA.'],
            ['name' => 'Afonso Tavares', 'rank' => 'Agente Provisório', 'badge' => '192', 'division' => 'Patrulha', 'status' => 'EM SERVIÇO', 'photo' => '#c8952b', 'is_provisional' => true, 'joined' => '2024-01-10', 'role' => 'agent', 'username' => 'afonso.tavares', 'password' => 'dpva123', 'bio' => 'Agente Provisório da Divisão de Patrulha do DPVA.'],
            ['name' => 'Rafael Gouveia', 'rank' => 'Agente Provisório', 'badge' => '193', 'division' => 'Patrulha', 'status' => 'EM SERVIÇO', 'photo' => '#1c3160', 'is_provisional' => true, 'joined' => '2024-01-10', 'role' => 'agent', 'username' => 'rafael.gouveia', 'password' => 'dpva123', 'bio' => 'Agente Provisório da Divisão de Patrulha do DPVA.'],
            ['name' => 'Noah Whitfield', 'rank' => 'Agente Provisório', 'badge' => '194', 'division' => 'Patrulha', 'status' => 'EM SERVIÇO', 'photo' => '#152443', 'is_provisional' => true, 'joined' => '2024-01-10', 'role' => 'agent', 'username' => 'noah.whitfield', 'password' => 'dpva123', 'bio' => 'Agente Provisório da Divisão de Patrulha do DPVA.'],
            ['name' => 'Luca Benedetti', 'rank' => 'Agente Provisório', 'badge' => '195', 'division' => 'Patrulha', 'status' => 'FORA DE SERVIÇO', 'photo' => '#0f1a30', 'is_provisional' => true, 'joined' => '2024-01-10', 'role' => 'agent', 'username' => 'luca.benedetti', 'password' => 'dpva123', 'bio' => 'Agente Provisório da Divisão de Patrulha do DPVA.'],
            ['name' => 'Vicente Lopes', 'rank' => 'Agente Provisório', 'badge' => '197', 'division' => 'Patrulha', 'status' => 'FORA DE SERVIÇO', 'photo' => '#c8952b', 'is_provisional' => true, 'joined' => '2024-01-10', 'role' => 'agent', 'username' => 'vicente.lopes', 'password' => 'dpva123', 'bio' => 'Agente Provisório da Divisão de Patrulha do DPVA.'],
        ];

        foreach ($officers as $o) {
            // Todas as contas são obrigadas a mudar a password no 1.º login —
            // administradores incluídos, que antes eram a única exceção e ficavam
            // indefinidamente com a password inicial ('dpva123') do seeder.
            $o['must_change_password'] = true;
            $o['email'] = $o['username'].'@dpva.rp';
            $o['uid'] = 'VA-'.strtoupper(substr(md5($o['username']), 0, 8));
            $o['units'] = [$o['division']];
            Officer::create($o);
        }
    }

    private function seedVehicles(): void
    {
        $vehicles = [
            ['name' => 'Vapid Stanier — Viatura de Patrulha', 'unit' => 'Divisão de Patrulha', 'category' => 'Patrulha', 'top_speed' => 210, 'operation' => 'Resposta geral / Proximidade', 'crew' => 2, 'accent' => '#3b82f6', 'description' => 'Viatura padrão de patrulha urbana. Equipada com rádio digital, computador de bordo e barra de luzes LED.'],
            ['name' => 'Bravado Buffalo — Unidade Intercetora', 'unit' => 'Patrulha de Autoestrada', 'category' => 'Interceção', 'top_speed' => 265, 'operation' => 'Perseguição / Interceção', 'crew' => 2, 'accent' => '#e6b64c', 'description' => 'Unidade de alto desempenho para perseguições e interceção rodoviária. Motor V8 e suspensão reforçada.'],
            ['name' => 'Declasse Granger — SUV de Patrulha', 'unit' => 'Divisão de Patrulha', 'category' => 'SUV', 'top_speed' => 185, 'operation' => 'Patrulha / Transporte', 'crew' => 2, 'accent' => '#22c55e', 'description' => 'SUV de patrulha para terrenos difíceis e transporte de equipa.'],
            ['name' => 'Buckingham Maverick — Helicóptero', 'unit' => 'Unidade Aérea "Águia 1"', 'category' => 'Aéreo', 'top_speed' => 250, 'operation' => 'Vigilância aérea / Apoio', 'crew' => 3, 'accent' => '#38bdf8', 'description' => 'Helicóptero de patrulha com câmara térmica, holofote e ligação de vídeo em direto ao comando.'],
            ['name' => 'Brute Riot — Tático / SWAT', 'unit' => 'Unidade Tática (SWAT)', 'category' => 'Tático / SWAT', 'top_speed' => 140, 'operation' => 'Intervenção de alto risco', 'crew' => 8, 'accent' => '#ef4444', 'description' => 'Veículo blindado de intervenção. Transporte de equipa tática, aríete frontal e proteção balística.'],
            ['name' => 'Ubermacht Sentinel — Viatura Descaracterizada', 'unit' => 'Divisão de Investigação', 'category' => 'Interceção', 'top_speed' => 240, 'operation' => 'Vigilância / Investigação', 'crew' => 2, 'accent' => '#94a3b8', 'description' => 'Viatura descaracterizada para vigilância e operações de investigação discretas.'],
        ];

        foreach ($vehicles as $v) {
            Vehicle::create($v);
        }
    }

    private function seedPenalCode(): void
    {
        // Código Penal fictício de Vila Aurora (database/data/penal_code.php).
        foreach (require database_path('data/penal_code.php') as $a) {
            PenalArticle::create($a);
        }
    }

    private function seedAlert(): void
    {
        AlertState::create([
            'level' => 'AMARELO',
            'message' => 'Atividade criminosa moderada reportada na zona portuária. Reforço de patrulhas em curso.',
            'updated_by' => 'Coordenador Nuno Carrilho',
        ]);
    }

    private function seedRecruitment(): void
    {
        RecruitmentApplication::create([
            'character_name' => 'John Doe', 'age' => 24, 'division' => 'Patrulha',
            'motivation' => 'Sempre quis servir a comunidade e manter as ruas seguras.', 'status' => 'Pendente',
        ]);
        RecruitmentApplication::create([
            'character_name' => 'Maria Silva', 'age' => 29, 'division' => 'Investigação',
            'motivation' => 'Tenho experiência prévia e quero contribuir para a resolução de casos.', 'status' => 'Em Entrevista',
        ]);
    }

    private function seedTrainingReports(): void
    {
        TrainingReport::create([
            'trainee_id' => 33, 'trainee_name' => 'Afonso Tavares',
            'fto_id' => 1, 'fto_name' => 'Sgt. Beatriz Lobato',
            'date' => '2026-07-28 22:10:00', 'patrol' => 'Patrulha #14 · Turno Noite',
            'scores' => ['Avaliação Global do Turno' => 4, 'Comunicações via Rádio' => 4, 'Condução e Marcha de Urgência' => 4, 'Abordagens' => 4],
            'summary' => 'Turno com duas paragens de trânsito e apoio a uma ocorrência de furto. Sem incidentes de maior.',
            'strengths' => 'Excelente domínio do código penal e comunicação rádio clara. Manteve a calma numa paragem de risco.',
            'improvements' => 'Precisa de melhorar o posicionamento tático em abordagens a veículos.',
            'recommendation' => 'Satisfatório',
        ]);
        TrainingReport::create([
            'trainee_id' => 33, 'trainee_name' => 'Afonso Tavares',
            'fto_id' => 9, 'fto_name' => 'Principal Diego Navarro',
            'date' => '2026-08-01 15:40:00', 'patrol' => 'Patrulha #09 · Turno Tarde',
            'scores' => ['Avaliação Global do Turno' => 5, 'Comunicações via Rádio' => 5, 'Condução e Marcha de Urgência' => 5, 'Abordagens' => 4],
            'summary' => 'Perseguição controlada a veículo em fuga, concluída com detenção segura. Boa coordenação com a central.',
            'strengths' => 'Grande evolução na condução e no posicionamento. Liderou uma detenção com segurança.',
            'improvements' => 'Continuar a ganhar confiança na tomada de decisão sob pressão.',
            'recommendation' => 'Satisfatório',
        ]);
        TrainingReport::create([
            'trainee_id' => 34, 'trainee_name' => 'Rafael Gouveia',
            'fto_id' => 1, 'fto_name' => 'Sgt. Beatriz Lobato',
            'date' => '2026-08-04 09:20:00', 'patrol' => 'Patrulha #21 · Turno Manhã',
            'scores' => ['Avaliação Global do Turno' => 3, 'Comunicações via Rádio' => 2, 'Condução e Marcha de Urgência' => 2, 'Abordagens' => 3],
            'summary' => 'Patrulha de rotina no centro. Dificuldades nos códigos rádio e na marcha de urgência.',
            'strengths' => 'Boa atitude e vontade de aprender. Trabalha bem em equipa.',
            'improvements' => 'Rever procedimentos rádio (códigos) e condução em perseguição. Necessita mais horas de patrulha.',
            'recommendation' => 'Necessita Melhorar',
        ]);
    }

    private function seedCivilians(): void
    {
        Civilian::create(['full_name' => 'Carlos Mendes', 'nss' => '10023456', 'password' => 'civil123', 'status' => 'Válido', 'reviewed_by' => 'Coordenador Nuno Carrilho']);
        Civilian::create(['full_name' => 'Inês Rocha', 'nss' => '10088231', 'password' => 'civil123', 'status' => 'Válido', 'reviewed_by' => 'Coordenador Nuno Carrilho']);
        Civilian::create(['full_name' => 'Paulo Ferreira', 'nss' => '10099887', 'password' => 'civil123', 'status' => 'Pendente']);
    }

    private function seedComplaints(): void
    {
        Complaint::create([
            'civilian_name' => 'Carlos Mendes', 'nss' => '10023456',
            'subject' => 'Assalto na zona portuária', 'category' => 'Roubo / Furto',
            'description' => 'Fui abordado por dois indivíduos armados perto do cais 4 que levaram a minha carteira e telemóvel.',
            'status' => 'Aberta',
        ]);
        Complaint::create([
            'civilian_name' => 'Inês Rocha', 'nss' => '10088231',
            'subject' => 'Veículo abandonado a bloquear garagem', 'category' => 'Ruído / Ordem Pública',
            'description' => 'Há um carro parado há três dias em frente à minha garagem, impossível sair.',
            'status' => 'Em Análise',
            'response' => 'Uma patrulha foi destacada para verificar o veículo. Obrigado pelo reporte.',
            'responded_by' => 'Agente Caio Moreira',
        ]);
    }

    private function seedImpoundedVehicles(): void
    {
        // Libertação a alguns dias da apreensão; dono ligado ao civil (owner_id).
        ImpoundedVehicle::create(['make' => 'Vapid', 'model' => 'Dominator', 'plate' => 'VA-45-ZK', 'color' => 'Preto', 'reason' => 'Condução perigosa e fuga à autoridade', 'seats' => 2, 'officer' => 'Sgt. Beatriz Lobato', 'impounded_at' => '2026-08-04 23:15:00', 'release_at' => now()->addDays(3), 'owner_id' => 1, 'owner_name' => 'Carlos Mendes', 'owner_nss' => '10023456']);
        ImpoundedVehicle::create(['make' => 'Bravado', 'model' => 'Banshee', 'plate' => 'VA-12-TR', 'color' => 'Vermelho', 'reason' => 'Excesso de velocidade reincidente', 'seats' => 2, 'officer' => 'Agente Caio Moreira', 'impounded_at' => '2026-08-05 17:40:00', 'release_at' => now()->addDays(3), 'owner_id' => 2, 'owner_name' => 'Inês Rocha', 'owner_nss' => '10088231']);
        ImpoundedVehicle::create(['make' => 'Declasse', 'model' => 'Sabre', 'plate' => 'VA-88-QW', 'color' => 'Azul', 'reason' => 'Veículo usado em assalto (apreensão para perícia)', 'seats' => 4, 'officer' => 'Tenente Marta Seabra', 'impounded_at' => '2026-08-06 02:20:00', 'release_at' => now()->addDays(7)]);
    }

    private function seedAppointments(): void
    {
        // Marcação de levantamento para o veículo 2 (Inês Rocha)
        Appointment::create([
            'impound_id' => 2, 'plate' => 'VA-12-TR', 'nss' => '10088231',
            'civilian_name' => 'Inês Rocha', 'scheduled_at' => now()->addDays(2)->setTime(10, 30),
            'status' => 'Pendente',
        ]);
    }

    private function seedLegal(): void
    {
        LegalProfessional::create(['full_name' => 'Dra. Helena Vaz', 'bar_number' => 'ADV-2201', 'type' => 'Advogado', 'password' => 'juri123', 'status' => 'Válido', 'reviewed_by' => 'Coordenador Nuno Carrilho']);
        LegalProfessional::create(['full_name' => 'Dr. Miguel Antunes', 'bar_number' => 'PROC-1180', 'type' => 'Procurador', 'password' => 'juri123', 'status' => 'Válido', 'reviewed_by' => 'Coordenador Nuno Carrilho']);
        LegalProfessional::create(['full_name' => 'Dra. Sofia Nunes', 'bar_number' => 'ADV-2255', 'type' => 'Advogado', 'password' => 'juri123', 'status' => 'Pendente']);

        LegalRequest::create(['officer_name' => 'Agente Caio Moreira', 'type_needed' => 'Advogado', 'subject' => 'Assistência em interrogatório', 'details' => 'Detido pede acompanhamento por advogado antes do interrogatório na esquadra central.', 'status' => 'Pendente']);
        LegalRequest::create(['officer_name' => 'Sgt. Beatriz Lobato', 'type_needed' => 'Procurador', 'subject' => 'Autorização de busca', 'details' => 'Necessária validação de procurador para mandado de busca à zona portuária.', 'status' => 'Aceite', 'handled_by' => 'Dr. Miguel Antunes']);
    }
}
