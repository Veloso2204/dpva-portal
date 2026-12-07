<?php

namespace Database\Seeders;

use App\Models\MopSection;
use Illuminate\Database\Seeder;

class MopSeeder extends Seeder
{
    /** Popula o Manual de Operações (MOP) se ainda não existir. Idempotente. */
    public function run(): void
    {
        if (MopSection::count() > 0) {
            return;
        }

        foreach ($this->sections() as $i => $s) {
            MopSection::create(['position' => $i, 'title' => $s['title'], 'body' => $s['body']]);
        }
    }

    public function sections(): array
    {
        return [
            [
                'title' => 'Missão e Valores',
                'body' => "O Departamento de Polícia de Vila Aurora (DPVA) existe para proteger pessoas e bens, prevenir o crime e manter a confiança da comunidade. Este regulamento reúne as regras e procedimentos que todos os agentes devem conhecer e cumprir.

Valores do departamento:
• Integridade — agir com honestidade, dentro e fora de serviço
• Proporcionalidade — usar apenas a força necessária
• Transparência — documentar cada ação relevante
• Serviço — tratar todos os cidadãos com respeito e imparcialidade",
            ],
            [
                'title' => 'Estrutura e Patentes',
                'body' => "Chefia — Chefe e Comandante
Define a estratégia, aprova promoções e representa o departamento.

Supervisão — Tenentes e Sargentos
Acompanha a operação diária e garante o cumprimento das diretrizes.

Coordenação — Coordenadores
Organiza turnos, formações e dá apoio direto aos agentes no terreno.

Agentes — de Agente Provisório a Agente Principal III
Patrulhamento, resposta a ocorrências e contacto com o cidadão.

O efetivo completo pode ser consultado na página do Corpo de Agentes.",
            ],
            [
                'title' => 'Unidades Especializadas',
                'body' => "O acesso a uma unidade exige a patente mínima de Agente II (Agente Principal I no caso do FTO) e aprovação da respetiva coordenação.

Unidade de Trânsito
Fiscalização rodoviária, perseguições e controlo de vias rápidas.

Unidade Tática
Intervenção em situações de alto risco: barricados, reféns e mandados de risco elevado.

Investigação Criminal
Condução de inquéritos, recolha de prova e acompanhamento de processos.

Field Training Officer (FTO)
Formação e avaliação dos agentes provisórios.",
            ],
            [
                'title' => 'Certificações',
                'body' => "Alpha — Meios aéreos
Autoriza a pilotagem do helicóptero do departamento. Patente mínima: Agente III.

Mike — Motociclos
Autoriza a patrulha em motociclo. Patente mínima: Agente II.

Tango — Viaturas de interceção
Autoriza a condução de viaturas de alta performance. Patente mínima: Agente II.",
            ],
            [
                'title' => 'Disciplina',
                'body' => "As infrações ao regulamento são avaliadas pela Supervisão e decididas pela Chefia. Consoante a gravidade, podem resultar em:
• Advertência verbal
• Repreensão registada
• Suspensão de funções
• Despromoção
• Afastamento do departamento

São consideradas infrações graves, entre outras: abuso de autoridade, uso desproporcional da força, corrupção, falsificação de relatórios e discriminação.",
            ],
            [
                'title' => 'Detenção e Direitos do Suspeito',
                'body' => "Antes de qualquer interrogatório, o agente informa o suspeito dos seus direitos:
\"Tem o direito de permanecer em silêncio. O que disser pode ser usado contra si em tribunal. Tem direito a ser assistido por um advogado; se não tiver meios, ser-lhe-á nomeado um.\"

Procedimento:
1. Comunicar os direitos e o motivo da detenção
2. Revista de segurança, com registo de todos os pertences
3. Transporte para a esquadra e registo (fotografia e impressões)
4. Informar o detido das acusações e registar a sua declaração
5. Contactar o apoio jurídico sempre que o detido o solicite",
            ],
            [
                'title' => 'Níveis de Prova',
                'body' => "Suspeita Razoável
Indícios concretos que levam a crer que foi, está a ser ou será cometido um crime. Permite abordar, identificar e reter brevemente o suspeito.

Causa Provável
Prova objetiva que liga o suspeito ao crime. Permite revista pessoal e da viatura e a detenção.

Flagrante Delito
O crime é presenciado por agentes ou testemunhas; equivale a causa provável.",
            ],
            [
                'title' => 'Uso da Força',
                'body' => "A força usada deve ser sempre proporcional à ameaça e terminar assim que a ameaça cessar.

Nível 1 — Presença e comunicação
A presença do agente e as ordens verbais resolvem a situação.

Nível 2 — Meios não letais
Bastão, taser ou técnicas de imobilização perante resistência ativa.

Nível 3 — Força letal
Apenas perante perigo iminente para a vida do agente ou de terceiros.

Qualquer uso de força de nível 2 ou superior é obrigatoriamente descrito no relatório de patrulha.",
            ],
            [
                'title' => 'Mandados e Alertas',
                'body' => "Os pedidos de mandado são feitos no portal, com descrição dos factos e as provas recolhidas (incluindo gravações de bodycam, quando existam).

Mandado de Detenção — emitido pela Supervisão ou Chefia.
Mandado de Busca — emitido pelo Ministério Público através do portal jurídico.

BOLO (Be On the Look Out)
Alerta para todas as unidades sobre um veículo ou pessoa procurada, com descrição e última localização conhecida.",
            ],
            [
                'title' => 'Comunicações',
                'body' => "As comunicações via rádio devem ser curtas, claras e usar os códigos oficiais (ver Códigos de Comunicação). Apenas o supervisor de serviço responde a pedidos de outras forças.

Frequências:
• DPVA — 1.0 a 1.9
• Serviços médicos — 2.0 a 2.9
• Bombeiros — 3.0 a 3.9
• Canal conjunto de emergência — 9.9",
            ],
            [
                'title' => 'Equipamento e Viaturas',
                'body' => "Equipamento individual em patrulha: arma de serviço, taser, bastão, algemas, rádio, lanterna, colete balístico, kit de primeiros socorros e distintivo.

Todo o equipamento atribuído fica registado no inventário do agente no portal. Perdas ou furtos devem ser reportados no próprio turno.

As viaturas do departamento não podem ser modificadas. Viaturas danificadas são retiradas de serviço até reparação. O acesso a cada modelo depende da patente, conforme indicado na página da Frota.",
            ],
            [
                'title' => 'Final de Turno',
                'body' => "Antes de sair de serviço o agente deve:
• Informar a central do fim do turno
• Submeter o relatório de patrulha no portal
• Concluir os registos pendentes (apreensões, queixas, detenções)

Fora de serviço, o agente mantém o dever de agir perante crime grave em flagrante e deve ter uma conduta à altura do prestígio do departamento.",
            ],
        ];
    }
}
