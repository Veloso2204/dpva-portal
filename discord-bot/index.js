// Bot do DPVA — trata dos cliques nos botões das notificações do portal.
//
// As mensagens (cartão + botão) são enviadas pelo portal Laravel diretamente à
// API do Discord com o token deste bot. O bot só precisa de estar ligado ao
// gateway para receber os cliques.
//
// Botão "Marcar como lida" (custom_id `notif_read:<idDoAgente>`): só o agente
// marcado no cartão o pode carregar; ao carregar, a mensagem é apagada.
require('dotenv').config();
const { Client, GatewayIntentBits, MessageFlags } = require('discord.js');

const PREFIXO_LIDA = 'notif_read:';

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once('ready', () => {
  console.log(`[DPVA] Bot online como ${client.user.tag}`);
});

client.on('interactionCreate', async (interaction) => {
  if (!interaction.isButton()) return;
  if (!interaction.customId.startsWith(PREFIXO_LIDA)) return;

  // O cartão traz o dono no próprio botão — mais ninguém o pode dispensar.
  const dono = interaction.customId.slice(PREFIXO_LIDA.length);
  if (dono && interaction.user.id !== dono) {
    await interaction.reply({
      content: 'Esta notificação não é tua — só o agente marcado a pode marcar como lida.',
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  try {
    // Confirma a interação e apaga o cartão. A ordem importa: o Discord exige
    // resposta em 3 s, e apagar a mensagem só depois evita o "interaction failed".
    await interaction.deferUpdate();
    await interaction.message.delete();
  } catch (e) {
    console.error('[DPVA] Falha a apagar a notificação:', e.message);
  }
});

if (!process.env.DISCORD_BOT_TOKEN) {
  console.error('[DPVA] Falta a variável DISCORD_BOT_TOKEN.');
  process.exit(1);
}
client.login(process.env.DISCORD_BOT_TOKEN);
