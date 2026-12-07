<?php

namespace Database\Seeders;

use App\Models\CommCode;
use Illuminate\Database\Seeder;

class CommCodeSeeder extends Seeder
{
    /**
     * Popula os códigos de comunicação do DPVA.
     * Idempotente: se já foram importados (existe o 10-99B), não repete.
     * Numa base com códigos antigos, substitui-os por estes.
     */
    public function run(): void
    {
        if (CommCode::where('code', '10-99B')->exists()) {
            return;
        }
        CommCode::query()->delete();

        foreach ($this->codes() as $i => $c) {
            CommCode::create(['position' => $i, 'category' => $c[0], 'code' => $c[1], 'meaning' => $c[2]]);
        }
    }

    private function codes(): array
    {
        $c = [];
        foreach ([
            ['10-3', 'Negativo'],
            ['10-4', 'Afirmativo'],
            ['10-5', 'Abordagem a Viatura (Risco)'],
            ['10-6', 'Ocupado'],
            ['10-7', 'Sair de Patrulha'],
            ['10-8', 'Entrar em Patrulha'],
            ['10-9', 'Repetir a Última Transmissão'],
            ['10-10', 'Tráfico de Drogas'],
            ['10-11', 'Abordagem de Veículo'],
            ['10-12', 'Patrulha em Equipa'],
            ['10-13', 'Disparos Efetuados'],
            ['10-13A', 'Disparos Efetuados (Contra a Polícia)'],
            ['10-14', 'Transporte de Ferido'],
            ['10-15', 'Transporte de Detido'],
            ['10-16', 'Desacatos / Luta em Progresso'],
            ['10-17', 'Furto de Viatura'],
            ['10-18', 'Pessoa Suspeita'],
            ['10-20', 'Localização'],
            ['10-21', 'Uso desnecessário de rádio'],
            ['10-22', 'Ignorar Última Transmissão'],
            ['10-23', 'Chegada ao Local'],
            ['10-24', 'Roubo a um Civil'],
            ['10-25', 'Violência Doméstica'],
            ['10-26', 'Tempo de Chegada ao Local'],
            ['10-27', 'Verificação de Documentos'],
            ['10-28', 'Verificação de Viatura'],
            ['10-29', 'Verificação do Condutor'],
            ['10-30', 'Civil Procurado'],
            ['10-31', 'Civil Não Procurado'],
            ['10-32', 'Pedir Apoio (Urgente)'],
            ['10-33', 'Pedir Apoio (Não Urgente)'],
            ['10-35', 'Criar Perímetro de Segurança'],
            ['10-36', 'Verificação do Interior'],
            ['10-41', 'Entrar de Serviço'],
            ['10-42', 'Sair de Serviço'],
            ['10-43', 'Pedir Informações'],
            ['10-44', 'Civil Ferido'],
            ['10-45', 'Animal Ferido / Morto'],
            ['10-49', 'Homicídio'],
            ['10-50', 'Acidente / Choque de Viação'],
            ['10-51', 'Solicitar Reboque'],
            ['10-52', 'Solicitar Apoio do SEM'],
            ['10-54', 'A - Inconsciente / B - Estável / C - Crítico / D - Sem Pulso'],
            ['10-60', 'Armado com Arma de Fogo'],
            ['10-61', 'Armado com Arma Branca'],
            ['10-62', 'Rapto / Refém'],
            ['10-65', 'Formação de Escolta'],
            ['10-66', 'Condução Perigosa'],
            ['10-69', 'Ativar Unidade Tática'],
            ['10-70', 'Perseguição a Pé'],
            ['10-71', 'Pedir Superior no Local'],
            ['10-72', 'Solicitar Unidade de Investigação'],
            ['10-73', 'Estado da Situação'],
            ['10-74', 'Incêndio / Explosão'],
            ['10-75', 'Corridas Ilegais'],
            ['10-80', 'Perseguição de Veículo'],
            ['10-89', 'Alerta de Bomba'],
            ['10-90', 'Alarme de Assalto'],
            ['10-92', 'Alarme de Fuga da Prisão'],
            ['10-95', 'Suspeito Sob Custódia'],
            ['10-97', 'A Caminho do Local'],
            ['10-99A', 'Botão de Pânico (Urgente)'],
            ['10-99B', 'Botão de Pânico (Não Urgente)'],
        ] as $r) {
            $c[] = ['Códigos 10', $r[0], $r[1]];
        }

        foreach ([
            ['Código 0', 'Crash / Saiu do Jogo'],
            ['Código 1', 'Strobes e Sirenes OFF'],
            ['Código 2', 'Apenas Strobes'],
            ['Código 3', 'Strobes e Sirenes ON'],
            ['Código 4', 'Situação Sob Controlo'],
            ['Código 5', 'Unidades Patrulha Evacuam'],
            ['Código 6', 'Investigar a Área'],
        ] as $r) {
            $c[] = ['Códigos de Resposta', $r[0], $r[1]];
        }

        foreach ([
            ['SINAL 11', 'Radar Ativo em (Localização)'],
            ['SINAL 12', 'Operação STOP (Localização)'],
            ['SINAL 100', 'Prioridade ativa (Sem códigos)'],
            ['ATR', 'Apenas Transmissões Rádio'],
            ['BOLO', 'Be on the Lookout'],
            ['VCB', 'Contacto Visual Perdido'],
            ['WILCO', 'Assim Farei'],
            ['TKS', 'Obrigado / Agradecido'],
        ] as $r) {
            $c[] = ['Termos de Rádio', $r[0], $r[1]];
        }

        foreach ([
            ['A', 'Alfa'], ['B', 'Bravo'], ['C', 'Charlie'], ['D', 'Delta'], ['E', 'Echo'],
            ['F', 'Foxtrot'], ['G', 'Golf'], ['H', 'Hotel'], ['I', 'India'], ['J', 'Juliett'],
            ['K', 'Kilo'], ['L', 'Lima'], ['M', 'Mike'], ['N', 'November'], ['O', 'Oscar'],
            ['P', 'Papa'], ['Q', 'Quebec'], ['R', 'Romeo'], ['S', 'Sierra'], ['T', 'Tango'],
            ['U', 'Uniform'], ['V', 'Victor'], ['W', 'Whiskey'], ['X', 'X-Ray'], ['Y', 'Yankee'], ['Z', 'Zulo'],
        ] as $r) {
            $c[] = ['Alfabeto Fonético', $r[0], $r[1]];
        }

        return $c;
    }
}
