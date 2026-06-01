const config = require('../config/config');
const catalogoService = require('../services/catalogoService');
const { updateSession } = require('../services/sessionService');
const { notificarDueno } = require('../services/whatsappService');
const { registrarLead } = require('../services/leadsService');
const { responderPreguntaLibre } = require('../services/iaService');

const PALABRAS_INICIO = ['hola', 'hi', 'hello', 'buenas', 'buen día', 'buenos días', 'buenas tardes', 'buenas noches', 'inicio', 'start', 'comenzar', 'menu', 'menú'];
const PALABRAS_SALIDA = ['adios', 'adiós', 'bye', 'hasta luego', 'salir'];

function normalizar(texto) {
  return texto.toLowerCase().trim().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

function esInicio(texto) {
  const n = normalizar(texto);
  return PALABRAS_INICIO.some(p => n.includes(normalizar(p)));
}

function esSalida(texto) {
  const n = normalizar(texto);
  return PALABRAS_SALIDA.some(p => n === normalizar(p));
}

async function procesarMensaje(session, mensaje) {
  const texto = mensaje.trim();

  if (esInicio(texto) && session.estado !== 'inicio') {
    updateSession(session.phone, { estado: 'bienvenida', nombre: null, carrito: [] });
    return getMensajeBienvenida();
  }

  if (esSalida(texto)) {
    updateSession(session.phone, { estado: 'inicio' });
    return getMensajeDespedida(session.nombre);
  }

  switch (session.estado) {
    case 'inicio':
    case 'bienvenida':
      return await handleBienvenida(session, texto);

    case 'esperando_nombre':
      return await handleNombre(session, texto);

    case 'menu_principal':
      return await handleMenuPrincipal(session, texto);

    case 'viendo_categorias':
      return await handleCategorias(session, texto);

    case 'viendo_productos':
      return await handleProductos(session, texto);

    case 'viendo_detalle':
      return await handleDetalle(session, texto);

    case 'confirmando_pedido':
      return await handleConfirmarPedido(session, texto);

    case 'esperando_info_pedido':
      return await handleInfoPedido(session, texto);

    case 'pedido_enviado':
      return await handlePostPedido(session, texto);

    default: {
      const respuestaIA = await responderPreguntaLibre(texto, session.historial || []);
      if (respuestaIA) {
        const historial = [...(session.historial || []),
          { rol: 'user', texto },
          { rol: 'assistant', texto: respuestaIA },
        ].slice(-12);
        updateSession(session.phone, { historial });
        return [respuestaIA];
      }
      updateSession(session.phone, { estado: 'menu_principal' });
      return [getMenuPrincipal(session.nombre)];
    }
  }
}

// ─── Handlers ────────────────────────────────────────────────────────────

async function handleBienvenida(session, texto) {
  updateSession(session.phone, { estado: 'esperando_nombre' });
  return [
    `¡Bienvenido/a a *${config.business.name}* 🔨\n\nSomos tu ferretería de confianza en ${config.business.city}. Tenemos todo para tu hogar, obra o negocio.\n\n¿Con quién tengo el gusto?`
  ];
}

async function handleNombre(session, texto) {
  const nombre = texto.split(' ')[0];
  updateSession(session.phone, { nombre, estado: 'menu_principal' });
  return [
    `¡Mucho gusto, *${nombre}*! 😊`,
    getMenuPrincipal(nombre)
  ];
}

async function handleMenuPrincipal(session, texto) {
  const opcion = texto.trim();

  if (opcion === '1') {
    updateSession(session.phone, { estado: 'viendo_categorias' });
    return [`*Nuestro Catálogo* 🗂️\n\nElige una sección:\n\n${catalogoService.formatMenuCategorias()}\n\n0️⃣ Volver al menú`];
  }

  if (opcion === '2') {
    const promos = catalogoService.getPromocionesActivas();
    if (promos.length === 0) {
      return [`No hay promociones activas en este momento. ¡Próximamente habrá ofertas!\n\n${getMenuPrincipal(session.nombre)}`];
    }
    const textoPromos = promos.map(p => `🏷️ *${p.nombre}*\n${p.descripcion}`).join('\n\n');
    return [`*Promociones de la semana* 🏷️\n\n${textoPromos}\n\nEscribe *catálogo* para ver productos o *menú* para volver.`];
  }

  if (opcion === '3') {
    updateSession(session.phone, { estado: 'esperando_info_pedido', tipoPedido: 'cotizacion' });
    return [`Claro, ${session.nombre || 'amigo/a'}. Dime qué necesitas (producto, cantidad y para qué lo usas si sabes) y te preparo una cotización al momento. 📋`];
  }

  if (opcion === '4') {
    return [
      `*Información de la tienda* 📍\n\n` +
      `🏪 *${config.business.name}*\n` +
      `📞 ${config.business.phoneDisplay}\n` +
      `⏰ Horario: ${config.business.hours}\n` +
      `📦 Hacemos entregas a domicilio (consultar zona y costo)\n\n` +
      `¿En qué más te ayudo?`
    ];
  }

  return [getMenuPrincipal(session.nombre)];
}

async function handleCategorias(session, texto) {
  if (texto === '0') {
    updateSession(session.phone, { estado: 'menu_principal' });
    return [getMenuPrincipal(session.nombre)];
  }

  const categorias = catalogoService.getCategorias();
  const idx = parseInt(texto) - 1;
  if (isNaN(idx) || idx < 0 || idx >= categorias.length) {
    return [`Por favor elige un número del 1 al ${categorias.length} o *0* para volver.`];
  }

  const cat = categorias[idx];
  updateSession(session.phone, { estado: 'viendo_productos', categoriaActual: cat.id });
  return [
    `${cat.emoji} *${cat.nombre}*\n\n${catalogoService.formatListaProductos(cat)}\n\n_Escribe el número del producto para ver detalles_\n0️⃣ Volver a categorías`
  ];
}

async function handleProductos(session, texto) {
  if (texto === '0') {
    updateSession(session.phone, { estado: 'viendo_categorias' });
    return [`*Categorías* 🗂️\n\n${catalogoService.formatMenuCategorias()}\n\n0️⃣ Volver al menú`];
  }

  const categorias = catalogoService.getCategorias();
  const cat = categorias.find(c => c.id === session.categoriaActual);
  if (!cat) {
    updateSession(session.phone, { estado: 'menu_principal' });
    return [getMenuPrincipal(session.nombre)];
  }

  const idx = parseInt(texto) - 1;
  if (isNaN(idx) || idx < 0 || idx >= cat.productos.length) {
    return [`Por favor elige un número del 1 al ${cat.productos.length} o *0* para volver.`];
  }

  const producto = cat.productos[idx];
  updateSession(session.phone, { estado: 'viendo_detalle', productoActual: producto.id });

  const detalle = catalogoService.formatProductoDetalle(producto);
  const accion = producto.disponible
    ? `\n\n¿Qué quieres hacer?\n1️⃣ Agregar al pedido\n2️⃣ Pedir más información\n0️⃣ Volver`
    : `\n\n⚠️ _Temporalmente sin existencia_\n2️⃣ Avisar cuando haya\n0️⃣ Volver`;

  return [`${detalle}${accion}`];
}

async function handleDetalle(session, texto) {
  if (texto === '0') {
    updateSession(session.phone, { estado: 'viendo_productos' });
    const categorias = catalogoService.getCategorias();
    const cat = categorias.find(c => c.id === session.categoriaActual);
    return cat
      ? [`${cat.emoji} *${cat.nombre}*\n\n${catalogoService.formatListaProductos(cat)}\n\n0️⃣ Volver a categorías`]
      : [getMenuPrincipal(session.nombre)];
  }

  if (texto === '1') {
    const producto = catalogoService.getProductoPorId(session.productoActual);
    if (!producto || !producto.disponible) return ['Ese producto no tiene existencia. Elige otro.'];

    const carrito = [...(session.carrito || [])];
    if (!carrito.find(c => c.id === producto.id)) {
      carrito.push({ id: producto.id, nombre: producto.nombre, precio: producto.precio });
    }
    updateSession(session.phone, { carrito, estado: 'confirmando_pedido' });

    const total = carrito.reduce((s, p) => s + p.precio, 0);
    const items = carrito.map(p => `• ${p.nombre} — ${catalogoService.formatPrecio(p.precio)}`).join('\n');

    return [
      `🛒 *Tu pedido*\n\n${items}\n\n💰 *Total aprox.: ${catalogoService.formatPrecio(total)}*\n_(los precios pueden variar según cantidad)_\n\n1️⃣ Confirmar y apartar\n2️⃣ Seguir viendo productos\n3️⃣ Vaciar pedido\n0️⃣ Volver`
    ];
  }

  if (texto === '2') {
    updateSession(session.phone, { estado: 'esperando_info_pedido', tipoPedido: 'info_producto' });
    return [`¿Qué necesitas saber sobre este producto? Escribe tu pregunta y te respondo enseguida. 🙋`];
  }

  return [`Por favor elige 1, 2 o 0.`];
}

async function handleConfirmarPedido(session, texto) {
  if (texto === '0') {
    updateSession(session.phone, { estado: 'menu_principal' });
    return [getMenuPrincipal(session.nombre)];
  }

  if (texto === '1') {
    updateSession(session.phone, { estado: 'esperando_info_pedido', tipoPedido: 'apartar' });
    return [
      `¡Perfecto! Para apartar tu pedido necesito:\n\n📛 Tu nombre completo y\n📍 ¿Recoges en tienda o necesitas envío a domicilio?\n\nEscríbelo y lo confirmo al momento.`
    ];
  }

  if (texto === '2') {
    updateSession(session.phone, { estado: 'viendo_categorias' });
    return [`*Categorías* 🗂️\n\n${catalogoService.formatMenuCategorias()}\n\n0️⃣ Volver al menú`];
  }

  if (texto === '3') {
    updateSession(session.phone, { carrito: [], estado: 'menu_principal' });
    return [`Pedido vaciado. ¿En qué más te ayudo?\n\n${getMenuPrincipal(session.nombre)}`];
  }

  return [`Por favor elige 1, 2, 3 o 0.`];
}

async function handleInfoPedido(session, texto) {
  const tipoPedido = session.tipoPedido || 'apartar';
  updateSession(session.phone, { estado: 'pedido_enviado', infoAdicional: texto });

  const carrito = session.carrito || [];
  const productoIds = carrito.map(p => p.id);

  registrarLead({ ...session, negocio: texto }, productoIds);

  const itemsTexto = carrito.length > 0
    ? carrito.map(p => `• ${p.nombre} — ${catalogoService.formatPrecio(p.precio)}`).join('\n')
    : 'Solicita cotización / información';

  const tipoTexto = tipoPedido === 'apartar' ? '🛒 Apartado' : tipoPedido === 'cotizacion' ? '📋 Cotización' : '❓ Consulta';

  await notificarDueno(
    `📩 *${tipoTexto} nuevo*\n\n` +
    `👤 ${session.nombre || 'Sin nombre'} — ${session.phone}\n` +
    `📝 Info: ${texto}\n` +
    `🧾 Productos:\n${itemsTexto}`
  );

  const total = carrito.reduce((s, p) => s + p.precio, 0);
  const resumenProductos = carrito.length > 0
    ? carrito.map(p => `  • ${p.nombre} — ${catalogoService.formatPrecio(p.precio)}`).join('\n')
    : null;

  let confirmacion;
  if (tipoPedido === 'apartar') {
    confirmacion =
      `✅ *¡Pedido apartado correctamente!*\n\n` +
      `📋 *Resumen de tu pedido:*\n${resumenProductos}\n` +
      `💰 *Total estimado: ${catalogoService.formatPrecio(total)}*\n` +
      `_(precio final puede variar según disponibilidad)_\n\n` +
      `📍 *Tus datos:* ${texto}\n\n` +
      `Un asesor de *${config.business.name}* te contactará pronto para confirmar disponibilidad y coordinar el pago o entrega.\n\n` +
      `📞 ${config.business.phoneDisplay}\n` +
      `⏰ ${config.business.hours}`;
  } else {
    confirmacion =
      `✅ *¡Solicitud recibida!*\n\n` +
      (resumenProductos ? `📋 Productos consultados:\n${resumenProductos}\n\n` : '') +
      `📝 Tu consulta: _${texto}_\n\n` +
      `Te respondemos a la brevedad.\n\n` +
      `📞 ${config.business.phoneDisplay}\n` +
      `⏰ ${config.business.hours}`;
  }

  return [confirmacion];
}

async function handlePostPedido(session, texto) {
  updateSession(session.phone, { estado: 'menu_principal' });
  return [`¿Hay algo más en lo que pueda ayudarte?\n\n${getMenuPrincipal(session.nombre)}`];
}

// ─── Mensajes estáticos ──────────────────────────────────────────────────

function getMensajeBienvenida() {
  return [
    `¡Hola! Bienvenido/a a *${config.business.name}* 🔨\n\nTu ferretería de confianza. ¿Con quién tengo el gusto?`
  ];
}

function getMensajeDespedida(nombre) {
  return [
    `¡Hasta pronto, ${nombre || 'amigo/a'}! 👋\n\nRecuerda que en *${config.business.name}* encontrarás todo lo que necesitas. ¡Fue un placer atenderte!`
  ];
}

function getMenuPrincipal(nombre) {
  return (
    `${nombre ? `¿En qué te ayudo, *${nombre}*?` : '¿En qué te ayudo?'} 🔧\n\n` +
    `1️⃣ Ver catálogo de productos\n` +
    `2️⃣ Promociones y ofertas\n` +
    `3️⃣ Pedir cotización\n` +
    `4️⃣ Horario y ubicación\n\n` +
    `_Escribe el número de tu opción_`
  );
}

module.exports = { procesarMensaje };
