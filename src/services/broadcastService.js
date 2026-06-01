const { getLeadsPorEstado, registrarSeguimiento } = require('./leadsService');
const { sendMessage } = require('./whatsappService');

// Pausa entre mensajes para no saturar la API de Twilio
const DELAY_ENTRE_MENSAJES_MS = 1500;

async function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

/**
 * Envía un mensaje masivo a todos los leads de ciertos estados.
 * @param {string} mensaje - Texto a enviar (soporta *negrita* de WhatsApp)
 * @param {string[]} estados - Filtro de estados: ['nuevo', 'contactado', etc.]
 * @returns {{ enviados, fallidos, omitidos }}
 */
async function enviarBroadcast(mensaje, estados = ['nuevo', 'contactado']) {
  const todos = getLeadsPorEstado();
  const destinatarios = todos.filter(l => estados.includes(l.estado));

  console.log(`[BROADCAST] Enviando a ${destinatarios.length} lead(s)...`);

  let enviados = 0;
  let fallidos = 0;
  const omitidos = todos.length - destinatarios.length;

  for (const lead of destinatarios) {
    try {
      await sendMessage(lead.phone, mensaje);
      registrarSeguimiento(lead.phone, `Broadcast: "${mensaje.substring(0, 60)}..."`);
      enviados++;
      await sleep(DELAY_ENTRE_MENSAJES_MS);
    } catch (err) {
      console.error(`[BROADCAST] Error con ${lead.phone}:`, err.message);
      fallidos++;
    }
  }

  console.log(`[BROADCAST] Completado: ${enviados} enviados, ${fallidos} fallidos, ${omitidos} omitidos`);
  return { enviados, fallidos, omitidos };
}

/**
 * Envía una promoción formateada de forma estándar.
 */
async function enviarPromocion({ titulo, descripcion, precio, vigencia, estados }) {
  const mensaje =
    `🎉 *${titulo}*\n\n` +
    `${descripcion}\n\n` +
    (precio ? `💰 Precio especial: *${precio}*\n` : '') +
    (vigencia ? `⏰ Válido hasta: ${vigencia}\n` : '') +
    `\nEscribe *hola* para aprovechar esta oferta ahora mismo.`;

  return enviarBroadcast(mensaje, estados || ['nuevo', 'contactado']);
}

module.exports = { enviarBroadcast, enviarPromocion };
