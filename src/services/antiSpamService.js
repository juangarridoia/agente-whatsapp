// Contador de mensajes por número para detectar spam
const contadores = new Map();

const VENTANA_MS = 60 * 1000;   // 1 minuto
const MAX_MENSAJES = 10;         // máx mensajes por ventana
const BLOQUEO_MS = 5 * 60 * 1000; // bloqueo de 5 minutos

const bloqueados = new Map();

function estaBloquado(phone) {
  const hasta = bloqueados.get(phone);
  if (!hasta) return false;
  if (Date.now() > hasta) {
    bloqueados.delete(phone);
    return false;
  }
  return true;
}

function registrarMensaje(phone) {
  if (estaBloquado(phone)) return false;

  const ahora = Date.now();
  let registro = contadores.get(phone);

  if (!registro || ahora - registro.inicio > VENTANA_MS) {
    registro = { inicio: ahora, count: 0 };
  }

  registro.count++;
  contadores.set(phone, registro);

  if (registro.count > MAX_MENSAJES) {
    bloqueados.set(phone, ahora + BLOQUEO_MS);
    contadores.delete(phone);
    console.warn(`[ANTISPAM] ${phone} bloqueado por 5 minutos`);
    return false;
  }

  return true;
}

// Limpiar contadores viejos cada 5 minutos
setInterval(() => {
  const ahora = Date.now();
  for (const [phone, reg] of contadores.entries()) {
    if (ahora - reg.inicio > VENTANA_MS * 2) contadores.delete(phone);
  }
}, 5 * 60 * 1000);

module.exports = { registrarMensaje, estaBloquado };
