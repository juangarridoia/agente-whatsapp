require('dotenv').config();
const express = require('express');
const config = require('./config/config');
const { handleIncomingMessage } = require('./handlers/webhookHandler');
const { registrarRutasAdmin } = require('./handlers/adminHandler');
const { getAllSessions } = require('./services/sessionService');
const { iniciarCrons } = require('./services/seguimientoService');
const { enviarBroadcast, enviarPromocion } = require('./services/broadcastService');

const app = express();
app.use(express.urlencoded({ extended: false }));
app.use(express.json());

// ─── Webhook WhatsApp ─────────────────────────────
app.post('/webhook', handleIncomingMessage);

// ─── Panel Admin ──────────────────────────────────
registrarRutasAdmin(app);

// ─── Broadcast (POST /broadcast) ─────────────────
app.post('/broadcast', async (req, res) => {
  const { mensaje, estados, tipo, titulo, descripcion, precio, vigencia } = req.body;

  if (tipo === 'promo') {
    if (!titulo || !descripcion) {
      return res.status(400).json({ error: 'titulo y descripcion son requeridos para tipo=promo' });
    }
    const result = await enviarPromocion({ titulo, descripcion, precio, vigencia, estados });
    return res.json(result);
  }

  if (!mensaje) return res.status(400).json({ error: 'mensaje es requerido' });
  const result = await enviarBroadcast(mensaje, estados || ['nuevo', 'contactado']);
  res.json(result);
});

// ─── Health check ─────────────────────────────────
app.get('/', (req, res) => {
  res.json({
    status: 'ok',
    negocio: config.business.name,
    sesiones_activas: getAllSessions().length,
    ia_activa: !!config.ia.apiKey,
    timestamp: new Date().toISOString(),
  });
});

// ─── Iniciar servidor ─────────────────────────────
app.listen(config.server.port, () => {
  console.log(`\n🤖 Agente WhatsApp — ${config.business.name}`);
  console.log(`🌐 Puerto: ${config.server.port}`);
  console.log(`🔗 Webhook: ${config.server.baseUrl}/webhook`);
  console.log(`📊 Admin:   ${config.server.baseUrl}/admin/leads/resumen`);
  console.log(`📡 IA:      ${config.ia.apiKey ? 'activa (Claude Haiku)' : 'inactiva (sin ANTHROPIC_API_KEY)'}`);
  console.log('\n⏰ Iniciando tareas programadas...');
  iniciarCrons();
  console.log('✅ Listo. Esperando mensajes.\n');
});
