// Almacena sesiones en memoria (para producción usar Redis o DB)
const sessions = new Map();

const SESSION_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutos

function getSession(phone) {
  const session = sessions.get(phone);
  if (!session) return null;

  // Expirar sesión inactiva
  if (Date.now() - session.lastActivity > SESSION_TIMEOUT_MS) {
    sessions.delete(phone);
    return null;
  }

  session.lastActivity = Date.now();
  return session;
}

function createSession(phone) {
  const session = {
    phone,
    estado: 'inicio',
    nombre: null,
    negocio: null,
    carrito: [],
    historial: [],
    lastActivity: Date.now(),
    createdAt: Date.now(),
  };
  sessions.set(phone, session);
  return session;
}

function getOrCreateSession(phone) {
  return getSession(phone) || createSession(phone);
}

function updateSession(phone, updates) {
  const session = getOrCreateSession(phone);
  Object.assign(session, updates, { lastActivity: Date.now() });
  sessions.set(phone, session);
  return session;
}

function deleteSession(phone) {
  sessions.delete(phone);
}

function getAllSessions() {
  return Array.from(sessions.values());
}

// Limpiar sesiones expiradas cada 10 minutos
setInterval(() => {
  const now = Date.now();
  for (const [phone, session] of sessions.entries()) {
    if (now - session.lastActivity > SESSION_TIMEOUT_MS) {
      sessions.delete(phone);
    }
  }
}, 10 * 60 * 1000);

module.exports = { getSession, createSession, getOrCreateSession, updateSession, deleteSession, getAllSessions };
