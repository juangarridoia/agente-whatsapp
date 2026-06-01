const cron = require('node-cron');
const config = require('../config/config');
const { getLeadsPendientesSeguimiento, registrarSeguimiento } = require('./leadsService');
const { sendMessage, notificarDueno } = require('./whatsappService');

// Mensajes de seguimiento escalonados según días sin contacto
const MENSAJES_SEGUIMIENTO = [
  {
    diasDesde: 1,
    mensaje: (nombre) =>
      `¡Hola${nombre ? ` ${nombre}` : ''}! 👋 Te escribe *${config.business.name}*.\n\nAyer estuviste viendo algunos de nuestros productos. ¿Pudiste encontrar lo que necesitabas?\n\nSi tienes dudas sobre precios, disponibilidad o envíos, con gusto te ayudo. Escribe *menú* para continuar. 🔧`,
  },
  {
    diasDesde: 3,
    mensaje: (nombre) =>
      `Hola${nombre ? ` ${nombre}` : ''} 🔨 Somos *${config.business.name}*.\n\nEsta semana tenemos ofertas en pintura y material eléctrico. ¿Sigues necesitando algo para tu proyecto?\n\nEscribe *hola* para ver las promociones.`,
  },
  {
    diasDesde: 7,
    mensaje: (nombre) =>
      `¡Hola${nombre ? ` ${nombre}` : ''}! Último recordatorio de *${config.business.name}* 🏪\n\nSi en algún momento necesitas herramientas, material de construcción, plomería o pintura, aquí estamos.\n\n📞 ${config.business.phoneDisplay}\n⏰ ${config.business.hours}\n\n¡Que tu proyecto salga excelente! 💪`,
  },
];

async function ejecutarSeguimientos() {
  const pendientes = getLeadsPendientesSeguimiento(24);
  if (pendientes.length === 0) return;

  console.log(`[SEGUIMIENTO] Procesando ${pendientes.length} lead(s) pendiente(s)...`);

  for (const lead of pendientes) {
    const diasDesdeCreacion = Math.floor(
      (Date.now() - new Date(lead.creadoEn).getTime()) / (1000 * 60 * 60 * 24)
    );

    const mensajeConfig = MENSAJES_SEGUIMIENTO.find(m => m.diasDesde === diasDesdeCreacion)
      || (diasDesdeCreacion > 7 ? null : MENSAJES_SEGUIMIENTO[0]);

    if (!mensajeConfig) {
      // Más de 7 días → marcar como perdido automáticamente
      const { actualizarEstadoLead } = require('./leadsService');
      actualizarEstadoLead(lead.phone, 'perdido');
      console.log(`[SEGUIMIENTO] Lead ${lead.phone} marcado como perdido (>7 días)`);
      continue;
    }

    try {
      const texto = mensajeConfig.mensaje(lead.nombre);
      await sendMessage(lead.phone, texto);
      registrarSeguimiento(lead.phone, `Seguimiento automático día ${diasDesdeCreacion}`);
      console.log(`[SEGUIMIENTO] Enviado a ${lead.phone} (día ${diasDesdeCreacion})`);
    } catch (err) {
      console.error(`[SEGUIMIENTO] Error con ${lead.phone}:`, err.message);
    }
  }
}

async function reporteDiario() {
  const { getLeadsPorEstado } = require('./leadsService');
  const todos = getLeadsPorEstado();
  const nuevos = todos.filter(l => l.estado === 'nuevo').length;
  const contactados = todos.filter(l => l.estado === 'contactado').length;
  const ganados = todos.filter(l => l.estado === 'ganado').length;
  const perdidos = todos.filter(l => l.estado === 'perdido').length;

  const reporte =
    `📊 *Reporte diario — ${config.business.name}*\n\n` +
    `📥 Leads nuevos: ${nuevos}\n` +
    `📞 Contactados: ${contactados}\n` +
    `✅ Ganados: ${ganados}\n` +
    `❌ Perdidos: ${perdidos}\n` +
    `📋 Total histórico: ${todos.length}\n\n` +
    `_${new Date().toLocaleDateString('es-MX', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}_`;

  await notificarDueno(reporte);
}

function iniciarCrons() {
  // Seguimientos: cada hora de 9am a 7pm
  cron.schedule('0 9-19 * * *', () => {
    ejecutarSeguimientos().catch(err =>
      console.error('[CRON] Error en seguimientos:', err.message)
    );
  });

  // Reporte diario: cada día a las 8pm
  cron.schedule('0 20 * * *', () => {
    reporteDiario().catch(err =>
      console.error('[CRON] Error en reporte diario:', err.message)
    );
  });

  console.log('[CRON] Tareas programadas activas: seguimientos + reporte diario');
}

module.exports = { iniciarCrons, ejecutarSeguimientos, reporteDiario };
