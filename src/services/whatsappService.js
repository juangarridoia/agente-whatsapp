const twilio = require('twilio');
const config = require('../config/config');

let client;

function getClient() {
  if (!client) {
    client = twilio(config.twilio.accountSid, config.twilio.authToken);
  }
  return client;
}

async function sendMessage(to, body) {
  try {
    const message = await getClient().messages.create({
      from: config.twilio.whatsappNumber,
      to,
      body,
    });
    console.log(`[WA] Mensaje enviado a ${to}: ${message.sid}`);
    return message;
  } catch (err) {
    console.error(`[WA] Error enviando a ${to}:`, err.message);
    throw err;
  }
}

async function notificarDueno(texto) {
  if (!config.business.ownerPhone) return;
  return sendMessage(config.business.ownerPhone, `🔔 *Notificación del Agente*\n\n${texto}`);
}

module.exports = { sendMessage, notificarDueno };
