const { getOrCreateSession } = require('../services/sessionService');
const { procesarMensaje } = require('../flows/flujoVentas');
const { sendMessage } = require('../services/whatsappService');
const { registrarMensaje, estaBloquado } = require('../services/antiSpamService');

async function handleIncomingMessage(req, res) {
  res.status(200).send('<Response></Response>');

  const from = req.body.From;
  const body = (req.body.Body || '').trim();

  if (!from || !body) return;

  // Anti-spam
  if (estaBloquado(from)) {
    console.warn(`[SPAM] Mensaje ignorado de ${from}`);
    return;
  }
  if (!registrarMensaje(from)) {
    await sendMessage(from, 'Estás enviando demasiados mensajes. Por favor espera unos minutos e intenta de nuevo. 🙏').catch(() => {});
    return;
  }

  console.log(`[IN] ${from}: ${body}`);

  try {
    const session = getOrCreateSession(from);
    const respuestas = await procesarMensaje(session, body);

    for (const texto of respuestas) {
      await sendMessage(from, texto);
      if (respuestas.length > 1) await new Promise(r => setTimeout(r, 800));
    }
  } catch (err) {
    console.error('[ERROR] procesando mensaje:', err);
    try {
      await sendMessage(from, 'Lo siento, tuve un pequeño problema. Por favor escribe *hola* para comenzar de nuevo.');
    } catch (_) {}
  }
}

module.exports = { handleIncomingMessage };
