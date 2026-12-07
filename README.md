<p align="center">
  <img src="Frontend/public/assets/logo.png" width="140" alt="Emblema da Polícia de Vila Aurora" />
</p>

<h1 align="center">DPVA Portal</h1>
<p align="center"><b>Departamento de Polícia de Vila Aurora</b>: portal web completo para uma força policial de Roleplay</p>

<p align="center">
  <img alt="Angular" src="https://img.shields.io/badge/Angular-18-dd0031?logo=angular&logoColor=white" />
  <img alt="Laravel" src="https://img.shields.io/badge/Laravel-11-ff2d20?logo=laravel&logoColor=white" />
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-336791?logo=postgresql&logoColor=white" />
  <img alt="Tailwind CSS" src="https://img.shields.io/badge/Tailwind_CSS-38bdf8?logo=tailwindcss&logoColor=white" />
  <img alt="discord.js" src="https://img.shields.io/badge/discord.js-14-5865f2?logo=discord&logoColor=white" />
  <img alt="Docker" src="https://img.shields.io/badge/Docker-2496ed?logo=docker&logoColor=white" />
</p>

> **Projeto de portefólio.** Vila Aurora, o departamento, os agentes, o código penal e o
> regulamento são **inteiramente fictícios**. Qualquer semelhança com pessoas ou
> organizações reais é coincidência.

---

## Sobre o projeto

O DPVA Portal é a plataforma de gestão de um departamento de polícia num servidor de
Roleplay. Reúne num só sítio o **site público**, o **portal do cidadão**, o **portal
jurídico**, a **área do agente**, a **formação (FTO)** e o **painel de comando**. As
alterações chegam **em tempo real**, e um **bot de Discord** avisa os canais do
departamento.

| | |
|---|---|
| **Frontend** | Angular 18 (standalone components + signals), Tailwind CSS, Laravel Echo, Tesseract.js |
| **Backend** | Laravel 11, Sanctum (tokens), Reverb (WebSockets), PostgreSQL |
| **Integrações** | Bot de Discord (discord.js 14), OAuth2 do Discord |
| **Deploy** | Imagem Docker única (Angular compilado servido pelo Laravel/Apache), pronta para o Railway |
| **Dimensão** | 44 controladores · 88 migrações · 15 páginas · 24 componentes partilhados |

## Screenshots

<p align="center">
  <img src="docs/screenshots/home.png" alt="Página inicial com o nível de alerta da cidade" width="100%" />
</p>

| Frota | Corpo de Agentes |
|---|---|
| <img src="docs/screenshots/frota.png" alt="Frota" /> | <img src="docs/screenshots/efetivo.png" alt="Corpo de Agentes" /> |
| **Código Penal** | **Recrutamento** |
| <img src="docs/screenshots/codigo-penal.png" alt="Código Penal" /> | <img src="docs/screenshots/recrutamento.png" alt="Formulário de candidatura" /> |
| **Portal do Cidadão** | **Painel de Comando** |
| <img src="docs/screenshots/cidadao.png" alt="Portal do Cidadão" /> | <img src="docs/screenshots/admin.png" alt="Painel de Comando" /> |
| **Área do Agente** | **Portal FTO** |
| <img src="docs/screenshots/agente.png" alt="Área do Agente" /> | <img src="docs/screenshots/fto.png" alt="Relatórios de avaliação FTO" /> |

## Funcionalidades

### Site público
- **Início** com o nível de alerta da cidade (Verde / Amarelo / Vermelho) em tempo real e notícias
- **Frota** com ilustração, especificações e patente mínima de cada viatura
- **Corpo de Agentes** com pesquisa, filtros por patente e unidade, e perfil de cada agente
- **Recrutamento**: candidatura em vários passos, com envio de documentos
- **Código Penal** pesquisável, com coimas e penas

### Portal do cidadão
- Registo com validação pela polícia e código de verificação
- **Queixas** com conversa entre o cidadão e o agente
- **Viaturas apreendidas** e marcação do levantamento
- Pedidos de reunião e de apoio policial a eventos, com documento oficial gerado em PDF

### Portal jurídico (advogados e procuradores)
- Pedidos de apoio jurídico feitos pelos agentes, com conversa
- **Mandados** (detenção, busca) com provas anexas e impressão
- Gestão do Código Penal, reservada ao procurador

### Área do agente
- **Relatórios de patrulha** com a zona marcada num mapa
- **Inventário** (armas, viaturas, equipamento), com leitura do **nº de série por OCR** a partir de uma captura de ecrã
- Gravações de bodycam, pedidos de ausência, exames e medidas de coação (calendário)
- Regulamento interno, códigos de rádio, guia de fardamento e manuais do Google Docs embutidos
- **Propostas de promoção** com votação e comentários do comando

### Formação (FTO)
- Relatórios de avaliação dos agentes provisórios (competências de 1 a 5, recomendação final)
- Histórico por formando e exportação em PDF

### Painel de comando
- Gestão de agentes, patentes, unidades, frota e nível de alerta
- Fluxo de recrutamento com cronologia, mensagens e anulação do último passo
- **Registo de auditoria** de todas as ações, com retenção configurável
- Pedidos de reposição de password, notícias e calendário de formações

### Transversal
- **Tempo real**: cada alteração é difundida pelo Reverb e as listas abertas atualizam-se sozinhas
- **Notificações** no portal e no Discord (mensagens com botões "lida / não lida")
- Permissões por papel, patente e unidade (middlewares `EnsureRank`, `EnsureAccountType`, …)
- Passwords com hash bcrypt e mudança obrigatória no primeiro login

## Estrutura

```
DPVA-Portal/
├── Frontend/       Angular 18: páginas, serviços (API, tempo real, OCR) e componentes partilhados
├── Backend/        API Laravel 11: controladores, modelos, migrações e seeders com dados fictícios
├── discord-bot/    Bot discord.js que trata os botões das mensagens enviadas pela API
├── docker/         Configuração do Apache/PHP e entrypoint (API ou Reverb, conforme APP_ROLE)
└── Dockerfile      Imagem única: build do Angular + Laravel
```

## Correr localmente

**Requisitos:** Node.js 18+, PHP 8.2+ (com `pdo_pgsql`), Composer e PostgreSQL.

### 1. Backend

```bash
cd Backend
cp .env.example .env
composer install
php artisan key:generate
# cria a base de dados "dpva_portal" no PostgreSQL e ajusta DB_* no .env
php artisan migrate --seed        # tabelas + agentes, frota, código penal, regulamento e conteúdo de exemplo
php artisan serve                 # http://localhost:8000
```

Opcional, para as atualizações em tempo real: preenche `REVERB_*`, põe
`BROADCAST_CONNECTION=reverb` no `.env` e corre `php artisan reverb:start`.

### 2. Frontend

```bash
cd Frontend
npm install
npm start                         # http://localhost:4200
```

### Contas de demonstração

Todas usam a password **`dpva123`**:

| Perfil | Utilizador | Acesso |
|---|---|---|
| Comando (admin) | `helena.matos` | Tudo, incluindo o painel de comando |
| Sargento / FTO | `beatriz.lobato` | Área do agente e portal FTO |
| Agente | `caio.moreira` | Área do agente |

Localmente o Discord é opcional (`DISCORD_REQUIRED=false` na API e `requireDiscord: false`
no `environment.ts`). Em produção, cada conta tem de ligar o Discord antes de usar o portal.

## Deploy

O `Dockerfile` compila o Angular e junta-o ao Laravel numa só imagem servida pelo Apache.
O mesmo contentor arranca como **API** ou como **servidor Reverb**, conforme a variável
`APP_ROLE`, o que permite ter dois serviços no Railway a partir do mesmo repositório. O bot
de Discord tem o seu próprio `Dockerfile` (ver [`discord-bot/README.md`](discord-bot/README.md)).

## Notas

- O mapa dos relatórios de patrulha é do universo de GTA V (© Rockstar Games) e serve
  apenas de ilustração.
- O código penal, o regulamento, os agentes, os civis e as matrículas são dados de exemplo
  criados para esta demonstração.
