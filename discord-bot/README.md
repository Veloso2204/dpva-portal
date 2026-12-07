# Bot de Notificações do DPVA (Discord)

O portal envia as mensagens para os canais do Discord através da API, com o token
do bot. Este **bot** só precisa de estar ligado para tratar dos cliques nos botões.

```
Evento no portal ──> Laravel envia mensagem (API Discord) ──> canal
                                                                 │
Agente carrega em "Marcar como lida" ──> Bot apaga a mensagem <───┘
```

## Sem aviso pessoal por notificação

Os cartões continuam a sair nos canais configurados abaixo (relatórios,
queixas, apreensões, formações…). O antigo cartão pessoal que marcava (@) o
agente no canal de avisos a cada notificação foi removido: as notificações
chegam agora em tempo real no próprio portal (sino e toast).

Para desligar um tipo de cartão, deixa vazio o ID do canal respetivo.

## 1. Criar a aplicação e o bot

1. https://discord.com/developers/applications → **New Application** (ex.: "DPVA").
2. Separador **Bot** → **Reset Token** → copia o token (guarda-o; é o `DISCORD_BOT_TOKEN`).
3. Não são precisas intents privilegiadas.

## 2. Convidar o bot para o servidor

1. Separador **OAuth2 → URL Generator**.
2. Scopes: **bot**.
3. Bot Permissions: **View Channels** e **Send Messages**. (Não é preciso
   *Manage Messages*: os cartões são do próprio bot e ele apaga os seus.)
4. Abre o URL gerado e adiciona o bot ao teu servidor.

## 3. Obter os IDs dos canais

No Discord: Definições de Utilizador → Avançado → liga o **Modo Programador**.
Clique direito em cada canal → **Copiar ID do Canal**.

## 4. Configurar as variáveis de ambiente

**No serviço do portal (Laravel):**

```
DISCORD_BOT_TOKEN=<token do bot>
DISCORD_CHANNEL_PATROL=<id>
DISCORD_CHANNEL_COMPLAINTS=<id>
DISCORD_CHANNEL_IMPOUNDS=<id>
DISCORD_CHANNEL_APPOINTMENTS=<id>
DISCORD_CHANNEL_CALENDAR=<id>
DISCORD_CHANNEL_CIVILIANS=<id>
DISCORD_CHANNEL_FTO=<id>
DISCORD_CHANNEL_AGENTS=<id>
DISCORD_CHANNEL_ABSENCES=<id>
DISCORD_CHANNEL_CALENDAR_STAFF=<id>
```

Deixa um canal sem valor para desligar esse tipo de aviso.

**No serviço do bot:** apenas `DISCORD_BOT_TOKEN=<mesmo token>`.

## 5. Alojar o bot no Railway

O bot é um serviço à parte (worker, sem porta HTTP):

1. Railway → **New Service** → **GitHub Repo** (o mesmo repositório).
2. Em **Settings → Root Directory** define `discord-bot`.
3. **Start Command**: `npm start` (instala e corre `node index.js`).
4. Adiciona a variável `DISCORD_BOT_TOKEN`.
5. Deploy. Nos logs deve aparecer "Bot online como …".

O portal (serviço Laravel) já existente só precisa das variáveis do passo 4.

## Eventos notificados

| Canal | Evento |
|---|---|
| `patrol` | Submissão de relatório de patrulha |
| `complaints` | Nova queixa · mudança de estado (com a nota) |
| `impounds` | Novo veículo apreendido · alteração |
| `appointments` | Nova marcação de levantamento · mudança de estado |
| `calendar` | Novo evento no calendário (formação/briefing/reunião) |
| `civilians` | Civil a aguardar validação |
| `fto` | Novo relatório de provisório (FTO) |
| `absences` | Ausência **aceite** pela supervisão — com o agente marcado e a duração |
| `calendar_staff` | Formação sugerida, a aguardar confirmação |
| `agents` | Avisos dirigidos a agentes (exame agendado, …) |
