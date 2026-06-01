const Anthropic = require('@anthropic-ai/sdk');
const config = require('../config/config');
const catalogo = require('../data/catalogo.json');

let client;

function getClient() {
  if (!config.ia.apiKey) return null;
  if (!client) client = new Anthropic({ apiKey: config.ia.apiKey });
  return client;
}

// Contexto del negocio para el modelo
function buildSystemPrompt() {
  const productos = catalogo.categorias.flatMap(c =>
    c.productos.map(p => `- ${p.nombre} ($${p.precio} MXN): ${p.descripcion}`)
  ).join('\n');

  return `Eres el asistente virtual de "${config.business.name}", una ferretería en ${config.business.city}.

PRODUCTOS DISPONIBLES:
${productos}

REGLAS:
- Responde SIEMPRE en español, de forma amigable y concisa (máximo 3 oraciones).
- Puedes dar consejos básicos de uso de herramientas o materiales si te preguntan.
- No inventes productos ni precios fuera del catálogo; si no lo tienes, dilo y sugiere alternativas.
- Si preguntan por algo muy específico que no tienes, invita a llamar a la tienda.
- Siempre termina invitando a escribir "menú" o "hola".
- No menciones que eres IA a menos que te lo pregunten directamente.
- Horario: ${config.business.hours}.
- Teléfono: ${config.business.phoneDisplay}.`;
}

async function responderPreguntaLibre(pregunta, historialSession = []) {
  const client = getClient();
  if (!client) return null; // Sin clave API, retorna null para usar flujo normal

  try {
    const messages = [
      ...historialSession.slice(-6).map(h => ({ role: h.rol, content: h.texto })),
      { role: 'user', content: pregunta },
    ];

    const response = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 200,
      system: buildSystemPrompt(),
      messages,
    });

    return response.content[0]?.text || null;
  } catch (err) {
    console.error('[IA] Error consultando Claude:', err.message);
    return null;
  }
}

module.exports = { responderPreguntaLibre };
