const fs = require('fs');
const path = require('path');

const LEADS_FILE = path.join(__dirname, '../data/leads.json');

function cargarLeads() {
  if (!fs.existsSync(LEADS_FILE)) {
    fs.writeFileSync(LEADS_FILE, JSON.stringify({ leads: [] }, null, 2), 'utf8');
  }
  try {
    return JSON.parse(fs.readFileSync(LEADS_FILE, 'utf8'));
  } catch {
    return { leads: [] };
  }
}

function guardarLeads(data) {
  fs.writeFileSync(LEADS_FILE, JSON.stringify(data, null, 2), 'utf8');
}

function registrarLead(session, productoIds = []) {
  const data = cargarLeads();
  const existente = data.leads.findIndex(l => l.phone === session.phone);

  const lead = {
    id: existente >= 0 ? data.leads[existente].id : `lead_${Date.now()}`,
    phone: session.phone,
    nombre: session.nombre || null,
    negocio: session.negocio || null,
    productosInteresados: productoIds,
    carrito: session.carrito || [],
    estado: 'nuevo',           // nuevo | contactado | ganado | perdido
    seguimientos: [],
    creadoEn: existente >= 0 ? data.leads[existente].creadoEn : new Date().toISOString(),
    actualizadoEn: new Date().toISOString(),
  };

  if (existente >= 0) {
    data.leads[existente] = { ...data.leads[existente], ...lead };
  } else {
    data.leads.push(lead);
  }

  guardarLeads(data);
  return lead;
}

function actualizarEstadoLead(phone, nuevoEstado) {
  const data = cargarLeads();
  const lead = data.leads.find(l => l.phone === phone);
  if (lead) {
    lead.estado = nuevoEstado;
    lead.actualizadoEn = new Date().toISOString();
    guardarLeads(data);
  }
  return lead;
}

function registrarSeguimiento(phone, nota) {
  const data = cargarLeads();
  const lead = data.leads.find(l => l.phone === phone);
  if (lead) {
    lead.seguimientos.push({ fecha: new Date().toISOString(), nota });
    lead.actualizadoEn = new Date().toISOString();
    guardarLeads(data);
  }
  return lead;
}

function getLeadsPorEstado(estado) {
  const data = cargarLeads();
  if (!estado) return data.leads;
  return data.leads.filter(l => l.estado === estado);
}

function getLeadsPendientesSeguimiento(horasDesde = 24) {
  const data = cargarLeads();
  const limite = Date.now() - horasDesde * 60 * 60 * 1000;
  return data.leads.filter(l => {
    if (l.estado === 'ganado' || l.estado === 'perdido') return false;
    const ultimoContacto = l.seguimientos.length > 0
      ? new Date(l.seguimientos[l.seguimientos.length - 1].fecha).getTime()
      : new Date(l.creadoEn).getTime();
    return ultimoContacto < limite;
  });
}

module.exports = {
  registrarLead,
  actualizarEstadoLead,
  registrarSeguimiento,
  getLeadsPorEstado,
  getLeadsPendientesSeguimiento,
};
