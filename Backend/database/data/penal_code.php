<?php

// Código Penal de Vila Aurora — conjunto fictício de artigos usado como dados
// de demonstração. O seeder carrega-o numa base nova; para repor o código
// depois de editado no portal usa `php artisan codigo-penal:importar`.

return [
    [
        'article_no' => 1,
        'code' => 'Art. 1.º',
        'title' => 'Agressão',
        'category' => 'Contra Pessoas',
        'severity' => 'Crime',
        'fine' => 1200,
        'jail' => 8,
        'body' => '1. Quem ofender o corpo ou a saúde de outra pessoa, causando-lhe dor ou lesão, sem causa que o justifique.
2. A tentativa é punível.
Punível com pena de prisão de 8 meses e multa de $ 1.200.',
    ],
    [
        'article_no' => 2,
        'code' => 'Art. 2.º',
        'title' => 'Agressão Agravada',
        'category' => 'Contra Pessoas',
        'severity' => 'Crime Grave',
        'fine' => 2500,
        'jail' => 20,
        'body' => '1. A agressão é agravada quando:
a) For cometida com arma ou objeto capaz de causar lesão grave;
b) Resultar em lesão permanente ou perigo para a vida da vítima;
c) For praticada contra agente de autoridade, profissional de saúde ou bombeiro em funções.
Punível com pena de prisão de 20 meses e multa de $ 2.500.',
    ],
    [
        'article_no' => 3,
        'code' => 'Art. 3.º',
        'title' => 'Homicídio Qualificado',
        'category' => 'Contra Pessoas',
        'severity' => 'Crime Grave',
        'fine' => 15000,
        'jail' => 70,
        'body' => '1. Quem matar outra pessoa de forma premeditada ou com especial crueldade.
Punível com pena de prisão de 70 meses e multa de $ 15.000.',
    ],
    [
        'article_no' => 4,
        'code' => 'Art. 4.º',
        'title' => 'Homicídio Simples',
        'category' => 'Contra Pessoas',
        'severity' => 'Crime Grave',
        'fine' => 9000,
        'jail' => 45,
        'body' => '1. Quem matar outra pessoa sem premeditação, nomeadamente em consequência de uma discussão ou de um impulso momentâneo.
Punível com pena de prisão de 45 meses e multa de $ 9.000.',
    ],
    [
        'article_no' => 5,
        'code' => 'Art. 5.º',
        'title' => 'Homicídio por Negligência',
        'category' => 'Contra Pessoas',
        'severity' => 'Crime',
        'fine' => 4000,
        'jail' => 20,
        'body' => '1. Quem causar a morte de outra pessoa por falta de cuidado, sem intenção de a provocar.
Punível com pena de prisão de 20 meses e multa de $ 4.000.',
    ],
    [
        'article_no' => 6,
        'code' => 'Art. 6.º',
        'title' => 'Sequestro',
        'category' => 'Contra Pessoas',
        'severity' => 'Crime Grave',
        'fine' => 6000,
        'jail' => 30,
        'body' => '1. Quem privar outra pessoa da sua liberdade, detendo-a, mantendo-a presa ou impedindo-a de se deslocar.
2. Se a vítima for usada como moeda de troca ou escudo, a pena é aplicada no máximo.
Punível com pena de prisão de 30 meses e multa de $ 6.000.',
    ],
    [
        'article_no' => 7,
        'code' => 'Art. 7.º',
        'title' => 'Ameaça',
        'category' => 'Contra Pessoas',
        'severity' => 'Crime',
        'fine' => 800,
        'jail' => 5,
        'body' => '1. Quem ameaçar outra pessoa com a prática de um crime contra a sua vida, integridade ou bens, de forma a causar-lhe medo.
Punível com pena de prisão de 5 meses e multa de $ 800.',
    ],
    [
        'article_no' => 8,
        'code' => 'Art. 8.º',
        'title' => 'Furto',
        'category' => 'Contra Terceiros',
        'severity' => 'Crime',
        'fine' => 900,
        'jail' => 6,
        'body' => '1. Quem se apropriar de coisa móvel alheia sem violência nem ameaça.
2. O furto de valor superior a $ 5.000 é punido com o dobro da pena.
Punível com pena de prisão de 6 meses e multa de $ 900.',
    ],
    [
        'article_no' => 9,
        'code' => 'Art. 9.º',
        'title' => 'Roubo',
        'category' => 'Contra Terceiros',
        'severity' => 'Crime',
        'fine' => 2000,
        'jail' => 15,
        'body' => '1. Quem subtrair coisa alheia usando violência ou ameaça contra uma pessoa.
Punível com pena de prisão de 15 meses e multa de $ 2.000.',
    ],
    [
        'article_no' => 10,
        'code' => 'Art. 10.º',
        'title' => 'Assalto à Mão Armada',
        'category' => 'Contra Terceiros',
        'severity' => 'Crime Grave',
        'fine' => 7500,
        'jail' => 35,
        'body' => '1. Quem cometer roubo com recurso a arma de fogo ou arma branca.
2. Se o assalto for a estabelecimento comercial ou instituição financeira, acresce metade da pena.
Punível com pena de prisão de 35 meses e multa de $ 7.500.',
    ],
    [
        'article_no' => 11,
        'code' => 'Art. 11.º',
        'title' => 'Recetação',
        'category' => 'Contra Terceiros',
        'severity' => 'Crime',
        'fine' => 1500,
        'jail' => 8,
        'body' => '1. Quem comprar, guardar ou vender bens que sabe, ou devia saber, terem origem criminosa.
Punível com pena de prisão de 8 meses e multa de $ 1.500.',
    ],
    [
        'article_no' => 12,
        'code' => 'Art. 12.º',
        'title' => 'Usurpação de Identidade',
        'category' => 'Contra Terceiros',
        'severity' => 'Crime',
        'fine' => 1800,
        'jail' => 10,
        'body' => '1. Quem se fizer passar por outra pessoa, usando o seu nome ou documentos, para obter vantagem.
Punível com pena de prisão de 10 meses e multa de $ 1.800.',
    ],
    [
        'article_no' => 13,
        'code' => 'Art. 13.º',
        'title' => 'Burla',
        'category' => 'Fraude',
        'severity' => 'Crime',
        'fine' => 2000,
        'jail' => 10,
        'body' => '1. Quem, com intenção de obter enriquecimento ilegítimo, enganar outra pessoa levando-a a sofrer prejuízo patrimonial.
Punível com pena de prisão de 10 meses e multa de $ 2.000.',
    ],
    [
        'article_no' => 14,
        'code' => 'Art. 14.º',
        'title' => 'Falsificação de Documentos',
        'category' => 'Fraude',
        'severity' => 'Crime',
        'fine' => 2500,
        'jail' => 12,
        'body' => '1. Quem fabricar, alterar ou usar documento falso, incluindo cartas de condução, licenças de porte de arma ou matrículas.
Punível com pena de prisão de 12 meses e multa de $ 2.500.',
    ],
    [
        'article_no' => 15,
        'code' => 'Art. 15.º',
        'title' => 'Branqueamento de Capitais',
        'category' => 'Fraude',
        'severity' => 'Crime Grave',
        'fine' => 10000,
        'jail' => 30,
        'body' => '1. Quem converter, transferir ou dissimular dinheiro proveniente de atividade criminosa, para lhe dar aparência legal.
Punível com pena de prisão de 30 meses e multa de $ 10.000.',
    ],
    [
        'article_no' => 16,
        'code' => 'Art. 16.º',
        'title' => 'Corrupção',
        'category' => 'Fraude',
        'severity' => 'Crime Grave',
        'fine' => 8000,
        'jail' => 25,
        'body' => '1. Quem oferecer ou aceitar vantagem indevida em troca de um ato ou omissão de um funcionário público.
2. Se o corrompido for agente de autoridade, a pena é agravada em metade.
Punível com pena de prisão de 25 meses e multa de $ 8.000.',
    ],
    [
        'article_no' => 17,
        'code' => 'Art. 17.º',
        'title' => 'Dano',
        'category' => 'Contra Propriedade',
        'severity' => 'Contraordenação',
        'fine' => 600,
        'jail' => 0,
        'body' => '1. Quem destruir ou danificar coisa alheia, incluindo grafitis em propriedade pública ou privada.
2. O infrator fica obrigado a reparar o dano.
Punível com coima de $ 600.',
    ],
    [
        'article_no' => 18,
        'code' => 'Art. 18.º',
        'title' => 'Invasão de Propriedade',
        'category' => 'Contra Propriedade',
        'severity' => 'Crime',
        'fine' => 750,
        'jail' => 4,
        'body' => '1. Quem entrar ou permanecer em propriedade privada ou área vedada sem autorização do proprietário ou da autoridade.
Punível com pena de prisão de 4 meses e multa de $ 750.',
    ],
    [
        'article_no' => 19,
        'code' => 'Art. 19.º',
        'title' => 'Incêndio',
        'category' => 'Contra Propriedade',
        'severity' => 'Crime Grave',
        'fine' => 6000,
        'jail' => 25,
        'body' => '1. Quem provocar incêndio em edifício, veículo ou floresta, criando perigo para pessoas ou bens.
Punível com pena de prisão de 25 meses e multa de $ 6.000.',
    ],
    [
        'article_no' => 20,
        'code' => 'Art. 20.º',
        'title' => 'Desobediência',
        'category' => 'Administração Pública',
        'severity' => 'Crime',
        'fine' => 700,
        'jail' => 5,
        'body' => '1. Quem não cumprir uma ordem legítima dada por agente de autoridade no exercício das suas funções.
Punível com pena de prisão de 5 meses e multa de $ 700.',
    ],
    [
        'article_no' => 21,
        'code' => 'Art. 21.º',
        'title' => 'Resistência à Autoridade',
        'category' => 'Administração Pública',
        'severity' => 'Crime',
        'fine' => 1500,
        'jail' => 10,
        'body' => '1. Quem usar força física para impedir ou dificultar uma ação policial, nomeadamente uma detenção.
Punível com pena de prisão de 10 meses e multa de $ 1.500.',
    ],
    [
        'article_no' => 22,
        'code' => 'Art. 22.º',
        'title' => 'Fuga à Autoridade',
        'category' => 'Administração Pública',
        'severity' => 'Crime',
        'fine' => 1500,
        'jail' => 10,
        'body' => '1. Quem, depois de receber ordem de paragem, fugir a pé ou num veículo.
2. Se a fuga for feita em veículo e colocar terceiros em perigo, aplica-se também o crime de Condução Perigosa.
Punível com pena de prisão de 10 meses e multa de $ 1.500.',
    ],
    [
        'article_no' => 23,
        'code' => 'Art. 23.º',
        'title' => 'Obstrução à Justiça',
        'category' => 'Administração Pública',
        'severity' => 'Crime',
        'fine' => 1200,
        'jail' => 10,
        'body' => '1. Quem destruir provas, mentir às autoridades ou impedir uma testemunha de colaborar com uma investigação.
Punível com pena de prisão de 10 meses e multa de $ 1.200.',
    ],
    [
        'article_no' => 24,
        'code' => 'Art. 24.º',
        'title' => 'Falsas Declarações',
        'category' => 'Administração Pública',
        'severity' => 'Contraordenação',
        'fine' => 500,
        'jail' => 0,
        'body' => '1. Quem fornecer identidade ou informação falsa a um agente de autoridade quando legitimamente questionado.
Punível com coima de $ 500.',
    ],
    [
        'article_no' => 25,
        'code' => 'Art. 25.º',
        'title' => 'Usurpação de Funções',
        'category' => 'Administração Pública',
        'severity' => 'Crime Grave',
        'fine' => 4000,
        'jail' => 20,
        'body' => '1. Quem se fizer passar por agente de autoridade, nomeadamente usando farda, distintivo ou viatura caracterizada.
Punível com pena de prisão de 20 meses e multa de $ 4.000.',
    ],
    [
        'article_no' => 26,
        'code' => 'Art. 26.º',
        'title' => 'Perturbação da Ordem Pública',
        'category' => 'Ordem Pública',
        'severity' => 'Contraordenação',
        'fine' => 400,
        'jail' => 0,
        'body' => '1. Quem provocar tumulto, ruído excessivo ou comportamento desordeiro em local público.
Punível com coima de $ 400.',
    ],
    [
        'article_no' => 27,
        'code' => 'Art. 27.º',
        'title' => 'Participação em Motim',
        'category' => 'Ordem Pública',
        'severity' => 'Crime',
        'fine' => 2000,
        'jail' => 12,
        'body' => '1. Quem tomar parte em ajuntamento que pratique violência contra pessoas ou propriedade.
Punível com pena de prisão de 12 meses e multa de $ 2.000.',
    ],
    [
        'article_no' => 28,
        'code' => 'Art. 28.º',
        'title' => 'Embriaguez na Via Pública',
        'category' => 'Ordem Pública',
        'severity' => 'Contraordenação',
        'fine' => 300,
        'jail' => 0,
        'body' => '1. Quem se apresentar em local público em estado de embriaguez que perturbe terceiros.
Punível com coima de $ 300.',
    ],
    [
        'article_no' => 29,
        'code' => 'Art. 29.º',
        'title' => 'Tentativa',
        'category' => 'Ordem Pública',
        'severity' => 'Contraordenação',
        'fine' => 0,
        'jail' => 0,
        'body' => '1. A tentativa de um crime é punida com metade da pena prevista para o crime consumado, salvo disposição em contrário.
Punível nos termos do crime tentado.',
    ],
    [
        'article_no' => 30,
        'code' => 'Art. 30.º',
        'title' => 'Posse de Estupefacientes',
        'category' => 'Saúde Pública',
        'severity' => 'Contraordenação',
        'fine' => 500,
        'jail' => 0,
        'body' => '1. Quem tiver consigo substâncias estupefacientes em quantidade compatível com consumo próprio (até 5 unidades).
Punível com coima de $ 500.',
    ],
    [
        'article_no' => 31,
        'code' => 'Art. 31.º',
        'title' => 'Posse para Venda',
        'category' => 'Saúde Pública',
        'severity' => 'Crime',
        'fine' => 3000,
        'jail' => 15,
        'body' => '1. Quem tiver consigo estupefacientes em quantidade superior a 5 unidades ou embalados para venda.
Punível com pena de prisão de 15 meses e multa de $ 3.000.',
    ],
    [
        'article_no' => 32,
        'code' => 'Art. 32.º',
        'title' => 'Tráfico de Estupefacientes',
        'category' => 'Saúde Pública',
        'severity' => 'Crime Grave',
        'fine' => 9000,
        'jail' => 35,
        'body' => '1. Quem cultivar, produzir, transportar ou vender estupefacientes.
2. A pena é agravada se a venda ocorrer junto de escolas ou hospitais.
Punível com pena de prisão de 35 meses e multa de $ 9.000.',
    ],
    [
        'article_no' => 33,
        'code' => 'Art. 33.º',
        'title' => 'Exercício Ilegal de Medicina',
        'category' => 'Saúde Pública',
        'severity' => 'Crime',
        'fine' => 2000,
        'jail' => 10,
        'body' => '1. Quem prestar atos médicos sem habilitação ou fora de estabelecimento autorizado.
Punível com pena de prisão de 10 meses e multa de $ 2.000.',
    ],
    [
        'article_no' => 34,
        'code' => 'Art. 34.º',
        'title' => 'Porte de Arma sem Licença',
        'category' => 'Segurança Pública',
        'severity' => 'Crime',
        'fine' => 2500,
        'jail' => 12,
        'body' => '1. Quem trouxer consigo arma de Classe 1 sem a respetiva licença.
Punível com pena de prisão de 12 meses e multa de $ 2.500.',
    ],
    [
        'article_no' => 35,
        'code' => 'Art. 35.º',
        'title' => 'Posse de Arma Proibida',
        'category' => 'Segurança Pública',
        'severity' => 'Crime Grave',
        'fine' => 6000,
        'jail' => 30,
        'body' => '1. Quem detiver armas de Classe 2 ou superior, ou armas com número de série rasurado.
Punível com pena de prisão de 30 meses e multa de $ 6.000.',
    ],
    [
        'article_no' => 36,
        'code' => 'Art. 36.º',
        'title' => 'Disparo em Via Pública',
        'category' => 'Segurança Pública',
        'severity' => 'Crime',
        'fine' => 2000,
        'jail' => 10,
        'body' => '1. Quem disparar arma de fogo em local público sem justificação legítima.
Punível com pena de prisão de 10 meses e multa de $ 2.000.',
    ],
    [
        'article_no' => 37,
        'code' => 'Art. 37.º',
        'title' => 'Tráfico de Armas',
        'category' => 'Segurança Pública',
        'severity' => 'Crime Grave',
        'fine' => 12000,
        'jail' => 40,
        'body' => '1. Quem comprar, vender ou transportar armas ou munições para fins de comércio ilegal.
Punível com pena de prisão de 40 meses e multa de $ 12.000.',
    ],
    [
        'article_no' => 38,
        'code' => 'Art. 38.º',
        'title' => 'Ameaça Terrorista',
        'category' => 'Segurança Pública',
        'severity' => 'Crime Grave',
        'fine' => 15000,
        'jail' => 60,
        'body' => '1. Quem planear ou ameaçar praticar atos destinados a provocar terror na população, incluindo uso de explosivos.
Punível com pena de prisão de 60 meses e multa de $ 15.000.',
    ],
    [
        'article_no' => 39,
        'code' => 'Art. 39.º',
        'title' => 'Excesso de Velocidade',
        'category' => 'Rodoviário',
        'severity' => 'Contraordenação',
        'fine' => 350,
        'jail' => 0,
        'body' => '1. Quem circular acima do limite de velocidade da via.
2. Acima de 50 km/h do limite, a carta de condução é apreendida.
Punível com coima de $ 350.',
    ],
    [
        'article_no' => 40,
        'code' => 'Art. 40.º',
        'title' => 'Condução sem Habilitação',
        'category' => 'Rodoviário',
        'severity' => 'Crime',
        'fine' => 900,
        'jail' => 5,
        'body' => '1. Quem conduzir veículo motorizado sem carta de condução válida para a respetiva categoria.
Punível com pena de prisão de 5 meses e multa de $ 900.',
    ],
    [
        'article_no' => 41,
        'code' => 'Art. 41.º',
        'title' => 'Condução sob Influência',
        'category' => 'Rodoviário',
        'severity' => 'Crime',
        'fine' => 1200,
        'jail' => 6,
        'body' => '1. Quem conduzir com taxa de álcool igual ou superior a 1,2 g/l ou sob o efeito de estupefacientes.
Punível com pena de prisão de 6 meses e multa de $ 1.200.',
    ],
    [
        'article_no' => 42,
        'code' => 'Art. 42.º',
        'title' => 'Condução Perigosa',
        'category' => 'Rodoviário',
        'severity' => 'Crime',
        'fine' => 1500,
        'jail' => 8,
        'body' => '1. Quem conduzir de forma a criar perigo para a vida ou integridade de terceiros, nomeadamente em contramão ou em corridas ilegais.
Punível com pena de prisão de 8 meses e multa de $ 1.500.',
    ],
    [
        'article_no' => 43,
        'code' => 'Art. 43.º',
        'title' => 'Roubo de Veículo',
        'category' => 'Rodoviário',
        'severity' => 'Crime',
        'fine' => 2500,
        'jail' => 12,
        'body' => '1. Quem se apoderar de veículo alheio, com ou sem o condutor no seu interior.
Punível com pena de prisão de 12 meses e multa de $ 2.500.',
    ],
    [
        'article_no' => 44,
        'code' => 'Art. 44.º',
        'title' => 'Abandono do Local de Acidente',
        'category' => 'Rodoviário',
        'severity' => 'Crime',
        'fine' => 1000,
        'jail' => 6,
        'body' => '1. Quem, tendo participado num acidente, abandonar o local sem prestar auxílio ou se identificar.
Punível com pena de prisão de 6 meses e multa de $ 1.000.',
    ],
    [
        'article_no' => 45,
        'code' => 'Art. 45.º',
        'title' => 'Estacionamento Proibido',
        'category' => 'Rodoviário',
        'severity' => 'Contraordenação',
        'fine' => 150,
        'jail' => 0,
        'body' => '1. Quem estacionar em local proibido, passeio, passadeira ou lugar reservado a emergência.
2. O veículo pode ser rebocado para o parque de apreensões.
Punível com coima de $ 150.',
    ],
];
