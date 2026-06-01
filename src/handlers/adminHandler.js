const express = require('express');
const {
  getLeadsPorEstado,
  actualizarEstadoLead,
  registrarSeguimiento,
} = require('../services/leadsService');
const { ejecutarSeguimientos, reporteDiario } = require('../services/seguimientoService');
const { sendMessage } = require('../services/whatsappService');
const { getAllSessions, deleteSession } = require('../services/sessionService');
const config = require('../config/config');

function authMiddleware(req, res, next) {
  const token = req.headers['x-admin-token'] || req.query.token;
  if (!config.admin.token || token === config.admin.token) return next();
  res.status(401).json({ error: 'No autorizado' });
}

function getLeads(req, res) {
  const leads = getLeadsPorEstado(req.query.estado || null);
  res.json({ total: leads.length, leads });
}

function getResumen(req, res) {
  const todos = getLeadsPorEstado();
  res.json({
    total: todos.length,
    nuevo: todos.filter(l => l.estado === 'nuevo').length,
    contactado: todos.filter(l => l.estado === 'contactado').length,
    ganado: todos.filter(l => l.estado === 'ganado').length,
    perdido: todos.filter(l => l.estado === 'perdido').length,
    sesiones_activas: getAllSessions().length,
  });
}

function patchEstadoLead(req, res) {
  const { phone } = req.params;
  const { estado, nota } = req.body;
  const validos = ['nuevo', 'contactado', 'ganado', 'perdido'];
  if (!validos.includes(estado)) {
    return res.status(400).json({ error: `Estado inválido. Use: ${validos.join(', ')}` });
  }
  const lead = actualizarEstadoLead(decodeURIComponent(phone), estado);
  if (!lead) return res.status(404).json({ error: 'Lead no encontrado' });
  if (nota) registrarSeguimiento(lead.phone, nota);
  res.json({ ok: true, lead });
}

async function postMensaje(req, res) {
  const { phone, mensaje } = req.body;
  if (!phone || !mensaje) {
    return res.status(400).json({ error: 'phone y mensaje son requeridos' });
  }
  try {
    const dest = phone.startsWith('whatsapp:') ? phone : `whatsapp:${phone}`;
    await sendMessage(dest, mensaje);
    registrarSeguimiento(phone, `Mensaje manual: "${mensaje.substring(0, 60)}"`);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function postEjecutarSeguimientos(req, res) {
  res.json({ ok: true, mensaje: 'Seguimientos iniciados en background' });
  ejecutarSeguimientos().catch(err => console.error('[ADMIN] Error seguimientos:', err.message));
}

async function postReporte(req, res) {
  res.json({ ok: true, mensaje: 'Reporte enviado al dueño' });
  reporteDiario().catch(err => console.error('[ADMIN] Error reporte:', err.message));
}

function deleteSesion(req, res) {
  deleteSession(decodeURIComponent(req.params.phone));
  res.json({ ok: true });
}

function registrarRutasAdmin(app) {
  const router = express.Router();
  router.use(authMiddleware);
  router.get('/leads', getLeads);
  router.get('/leads/resumen', getResumen);
  router.patch('/leads/:phone/estado', patchEstadoLead);
  router.post('/mensaje', postMensaje);
  router.post('/seguimientos/ejecutar', postEjecutarSeguimientos);
  router.post('/reporte', postReporte);
  router.delete('/sesion/:phone', deleteSesion);
  app.use('/admin', router);
}

module.exports = { registrarRutasAdmin };
